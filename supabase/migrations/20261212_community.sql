-- ===== 1. Iscrizione online ai tornei =====
-- a) chi invia la lista a un torneo diventa subito un giocatore del torneo (o aggiorna la sua iscrizione)
create or replace function public.adlg_submission_to_player() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid; pf public.profiles;
begin
  if new.user_id is null or new.tournament_id is null or coalesce(new.review_status, '') = 'rejected' then return new; end if;
  select * into pf from public.profiles where id = new.user_id;
  select id into v_id from public.tournament_players where tournament_id = new.tournament_id and user_id = new.user_id limit 1;
  if v_id is null then
    insert into public.tournament_players (tournament_id, user_id, submission_id, name, first_name, last_name, club, list_id)
    values (new.tournament_id, new.user_id, new.id,
            coalesce(nullif(btrim(concat_ws(' ', pf.first_name, pf.last_name)), ''), nullif(new.player_name, ''), '—'),
            nullif(pf.first_name, ''), nullif(pf.last_name, ''), coalesce(new.club, pf.club), new.list_id);
  else
    update public.tournament_players set submission_id = new.id, list_id = new.list_id, club = coalesce(club, new.club, pf.club) where id = v_id;
  end if;
  return new;
end $$;
drop trigger if exists submission_to_player on public.submissions;
create trigger submission_to_player after insert on public.submissions for each row execute function public.adlg_submission_to_player();

-- b) iscrizione anche senza lista: il giocatore registrato si iscrive o si ritira da solo
create or replace function public.adlg_register_self(p_tournament uuid, p_club text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid; pf public.profiles; t public.tournaments;
begin
  if v_uid is null then raise exception 'accesso richiesto'; end if;
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null or not t.published then raise exception 'torneo non disponibile'; end if;
  if coalesce(t.end_date, t.event_date) < current_date then raise exception 'torneo concluso'; end if;
  select id into v_id from public.tournament_players where tournament_id = p_tournament and user_id = v_uid limit 1;
  if v_id is not null then
    update public.tournament_players set dropped = false, club = coalesce(nullif(btrim(p_club), ''), club) where id = v_id;
    return v_id;
  end if;
  select * into pf from public.profiles where id = v_uid;
  if coalesce(pf.last_name, '') = '' then raise exception 'completa nome e cognome nel profilo'; end if;
  insert into public.tournament_players (tournament_id, user_id, name, first_name, last_name, club)
  values (p_tournament, v_uid, btrim(concat_ws(' ', pf.first_name, pf.last_name)), nullif(pf.first_name, ''), pf.last_name, coalesce(nullif(btrim(p_club), ''), pf.club))
  returning id into v_id;
  return v_id;
end $$;
create or replace function public.adlg_unregister_self(p_tournament uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  select id into v_id from public.tournament_players where tournament_id = p_tournament and user_id = v_uid limit 1;
  if v_id is null then return; end if;
  if exists (select 1 from public.tournament_games g where g.p1 = v_id or g.p2 = v_id) then
    update public.tournament_players set dropped = true where id = v_id; -- già abbinato: resta in classifica come ritirato
  else
    delete from public.tournament_players where id = v_id;
  end if;
end $$;
create or replace function public.adlg_my_registrations() returns table (tournament_id uuid, dropped boolean, list_id int)
language sql stable security definer set search_path = '' as $$
  select p.tournament_id, p.dropped, p.list_id from public.tournament_players p where p.user_id = (select auth.uid())
$$;
revoke all on function public.adlg_register_self(uuid, text), public.adlg_unregister_self(uuid), public.adlg_my_registrations() from public, anon;
grant execute on function public.adlg_register_self(uuid, text), public.adlg_unregister_self(uuid), public.adlg_my_registrations() to authenticated;

-- ===== 3. Scheda del giocatore (dai tornei pubblicati) =====
create or replace function public.adlg_player_card(p_elo int default null, p_player uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_elo int := p_elo; v jsonb;
begin
  if v_elo is null and p_player is not null then select elo_no into v_elo from public.tournament_players where id = p_player; end if;
  with me as (
    select p.* from public.tournament_players p join public.tournaments t on t.id = p.tournament_id
     where public.adlg_pairings_visible(t.id) and t.name !~* '^test'
       and ((v_elo is not null and p.elo_no = v_elo) or (v_elo is null and p.id = p_player))
  ), gm as (
    select m.id pid, m.tournament_id, g.round, g.table_no,
           case when g.p1 = m.id then g.p2 else g.p1 end opp,
           case when g.p2 is null then 'B' when g.r1 is null then null
                when g.p1 = m.id then g.r1 else (case g.r1 when 'W' then 'L' when 'L' then 'W' else 'D' end) end res
      from me m join public.tournament_games g on (g.p1 = m.id or g.p2 = m.id)
  )
  select jsonb_build_object(
    'elo', (select to_jsonb(e) - 'updated_at' from public.adlg_elo e where e.player_no = v_elo),
    'name', (select name from me order by created_at desc limit 1),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
        'tournament', t.name, 'tournament_id', t.id, 'date', t.event_date, 'location', t.location, 'list_id', m.list_id, 'club', m.club,
        'games', coalesce((select jsonb_agg(jsonb_build_object('round', x.round, 'res', x.res, 'opp', o.name, 'opp_list', o.list_id, 'opp_elo', o.elo_no) order by x.round)
                            from gm x left join public.tournament_players o on o.id = x.opp where x.pid = m.id), '[]'::jsonb))
        order by t.event_date desc)
      from me m join public.tournaments t on t.id = m.tournament_id), '[]'::jsonb)) into v;
  return v;
end $$;
grant execute on function public.adlg_player_card(int, uuid) to anon, authenticated;

-- ===== 10. Analisi della partita condivisibile =====
create table if not exists public.coach_shares (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  data jsonb not null check (pg_column_size(data) < 400000),
  created_at timestamptz not null default now()
);
alter table public.coach_shares enable row level security;
drop policy if exists "analisi: chi ha il link la vede" on public.coach_shares;
create policy "analisi: chi ha il link la vede" on public.coach_shares for select to anon, authenticated using (true);
drop policy if exists "analisi: crea la tua" on public.coach_shares;
create policy "analisi: crea la tua" on public.coach_shares for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "analisi: elimina la tua" on public.coach_shares;
create policy "analisi: elimina la tua" on public.coach_shares for delete to authenticated using (created_by = (select auth.uid()));
grant select on public.coach_shares to anon, authenticated; grant insert, delete on public.coach_shares to authenticated;

-- ===== 11. Meta dei tornei: risultati degli eserciti nei tornei reali =====
create or replace function public.adlg_meta(p_months int default 12) returns table (list_id int, games int, w int, d int, l int, players int)
language sql stable security definer set search_path = '' as $$
  with r as (
    select a.list_id, a.id pid, case g.r1 when 'W' then 'W' when 'L' then 'L' else 'D' end res
      from public.tournament_games g join public.tournaments t on t.id = g.tournament_id
      join public.tournament_players a on a.id = g.p1
     where g.p2 is not null and g.r1 is not null and t.published and t.name !~* '^test'
       and coalesce(t.event_date, current_date) >= current_date - make_interval(months => greatest(1, least(p_months, 120)))
    union all
    select b.list_id, b.id, case g.r1 when 'W' then 'L' when 'L' then 'W' else 'D' end
      from public.tournament_games g join public.tournaments t on t.id = g.tournament_id
      join public.tournament_players b on b.id = g.p2
     where g.p2 is not null and g.r1 is not null and t.published and t.name !~* '^test'
       and coalesce(t.event_date, current_date) >= current_date - make_interval(months => greatest(1, least(p_months, 120)))
  )
  select list_id, count(*)::int, count(*) filter (where res = 'W')::int, count(*) filter (where res = 'D')::int, count(*) filter (where res = 'L')::int, count(distinct pid)::int
    from r where list_id is not null group by list_id order by count(*) desc
$$;
grant execute on function public.adlg_meta(int) to anon, authenticated;

-- ===== 13. Revisione degli stendardi (solo admin) =====
create table if not exists public.adlg_banner_review (
  list_id int primary key,
  note text check (char_length(note) <= 500),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.adlg_banner_review enable row level security;
drop policy if exists "stendardi: admin" on public.adlg_banner_review;
create policy "stendardi: admin" on public.adlg_banner_review for all to authenticated using ((select public.adlg_is_admin())) with check ((select public.adlg_is_admin()));
grant select, insert, update, delete on public.adlg_banner_review to authenticated;
