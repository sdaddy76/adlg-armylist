-- Libreria di liste pubbliche, squadre, quota d'iscrizione, promemoria scadenza liste
alter table public.armylists add column if not exists is_public boolean not null default false,
  add column if not exists public_note text, add column if not exists published_at timestamptz;
create index if not exists armylists_public_idx on public.armylists (list_id) where is_public;

alter table public.tournaments add column if not exists team_size integer,
  add column if not exists fee numeric(8,2), add column if not exists fee_link text, add column if not exists fee_note text,
  add column if not exists reminder_days integer default 3;
alter table public.tournament_players add column if not exists team text,
  add column if not exists paid boolean not null default false, add column if not exists paid_at timestamptz;

create table if not exists public.adlg_reminder_log (tournament_id uuid not null, user_id uuid not null, sent_at timestamptz not null default now(), primary key (tournament_id, user_id));
alter table public.adlg_reminder_log enable row level security;

-- liste pubblicate da tutti i giocatori, con l'esito nei tornei in cui sono state usate
create or replace function public.adlg_public_lists(p_list integer default null, p_limit integer default 200)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r->>'published_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', a.id, 'name', a.name, 'list_id', a.list_id, 'points', a.points, 'total', a.total, 'note', a.public_note,
      'published_at', a.published_at, 'data', a.data, 'mine', a.owner = (select auth.uid()),
      'author', coalesce(nullif(trim(coalesce(pr.first_name, '') || ' ' || left(coalesce(pr.last_name, ''), 1) || case when coalesce(pr.last_name, '') <> '' then '.' else '' end), ''), pr.display_name, '?'),
      'results', coalesce((select jsonb_agg(jsonb_build_object('tournament', t.name, 'date', t.event_date,
          'w', (select count(*) from public.tournament_games g where (g.p1 = tp.id and g.r1 = 'W') or (g.p2 = tp.id and g.r1 = 'L')),
          'd', (select count(*) from public.tournament_games g where (g.p1 = tp.id or g.p2 = tp.id) and g.p2 is not null and g.r1 = 'D'),
          'l', (select count(*) from public.tournament_games g where (g.p1 = tp.id and g.r1 = 'L') or (g.p2 = tp.id and g.r1 = 'W'))))
        from public.submissions s join public.tournament_players tp on tp.submission_id = s.id join public.tournaments t on t.id = tp.tournament_id
        where s.armylist_id = a.id and t.name !~* '^test' and public.adlg_pairings_visible(t.id)), '[]'::jsonb)) r
    from public.armylists a left join public.profiles pr on pr.id = a.owner
    where a.is_public and (p_list is null or a.list_id = p_list)
    order by a.published_at desc nulls last limit greatest(1, least(coalesce(p_limit, 200), 500))) q;
$$;
grant execute on function public.adlg_public_lists(integer, integer) to anon, authenticated;

-- il giocatore indica la propria squadra
create or replace function public.adlg_set_my_team(p_tournament uuid, p_team text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select closed from public.tournaments where id = p_tournament) then raise exception 'torneo chiuso'; end if;
  update public.tournament_players set team = nullif(trim(left(p_team, 60)), '')
   where tournament_id = p_tournament and user_id = (select auth.uid());
  if not found then raise exception 'non iscritto'; end if;
end $$;
revoke all on function public.adlg_set_my_team(uuid, text) from public, anon;
grant execute on function public.adlg_set_my_team(uuid, text) to authenticated;

drop function if exists public.adlg_my_registrations();
create function public.adlg_my_registrations()
returns table(tournament_id uuid, dropped boolean, list_id integer, withdraw_req timestamptz, team text, paid boolean)
language sql stable security definer set search_path = public as $$
  select p.tournament_id, p.dropped, p.list_id, p.withdraw_req, p.team, p.paid from public.tournament_players p where p.user_id = (select auth.uid())
$$;
revoke all on function public.adlg_my_registrations() from public, anon;
grant execute on function public.adlg_my_registrations() to authenticated;

-- classifica pubblica: aggiunge la squadra di ogni giocatore
do $$ declare d text; begin
  select pg_get_functiondef('public.adlg_tournament_public(uuid)'::regprocedure) into d;
  if position('''team'', p.team' in d) = 0 then
    d := replace(d, '''club'', p.club,', '''club'', p.club, ''team'', p.team,'); execute d; end if;
end $$;
