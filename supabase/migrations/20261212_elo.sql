-- ELO dei giocatori, dal ranking ufficiale ADLG (artdelaguerre.fr, statistics/players)
create table if not exists public.adlg_elo (
  player_no  int primary key,          -- "Player N°" sul sito ufficiale
  elo        int not null,
  rank       int,
  first_name text,
  last_name  text,
  club       text,
  country    text,
  games      int,
  title      text,
  updated_at timestamptz not null default now()
);
alter table public.adlg_elo enable row level security;
drop policy if exists "elo pubblico" on public.adlg_elo;
create policy "elo pubblico" on public.adlg_elo for select to anon, authenticated using (true);
grant select on public.adlg_elo to anon, authenticated;

-- abbinamento: giocatore del torneo / utente del sito -> numero giocatore ADLG
alter table public.tournament_players add column if not exists elo_no int;
alter table public.tournament_players add column if not exists elo_manual boolean not null default false;
alter table public.profiles add column if not exists elo_no int;
alter table public.profiles add column if not exists elo_manual boolean not null default false;

create or replace function public.adlg_norm(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(lower(translate(coalesce(t, ''),
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÇçÑñÝýÿ',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuCcNnYyy')), '[^a-z]', '', 'g')
$$;

-- indovina il giocatore ADLG dal nome (nome+cognome in qualsiasi ordine, oppure solo cognome) e dal club
create or replace function public.adlg_elo_guess(p_name text, p_club text default null)
returns int language plpgsql stable security definer set search_path = '' as $$
declare
  n text := public.adlg_norm(p_name);
  c text := public.adlg_norm(p_club);
  v_cnt int; v_no int;
begin
  if length(n) < 3 then return null; end if;
  -- nome e cognome completi
  select count(*), min(player_no) into v_cnt, v_no from public.adlg_elo e
   where public.adlg_norm(e.first_name || e.last_name) = n or public.adlg_norm(e.last_name || e.first_name) = n;
  if v_cnt = 1 then return v_no; end if;
  if v_cnt > 1 then
    select player_no into v_no from public.adlg_elo e
     where public.adlg_norm(e.first_name || e.last_name) = n or public.adlg_norm(e.last_name || e.first_name) = n
     order by (c <> '' and public.adlg_norm(e.club) <> '' and (position(c in public.adlg_norm(e.club)) > 0 or position(public.adlg_norm(e.club) in c) > 0)) desc, e.games desc nulls last
     limit 1;
    return v_no;
  end if;
  -- solo il cognome
  select count(*), min(player_no) into v_cnt, v_no from public.adlg_elo e where public.adlg_norm(e.last_name) = n;
  if v_cnt = 1 then return v_no; end if;
  if v_cnt > 1 then
    -- più giocatori con lo stesso cognome: decide il club, altrimenti l'unico italiano
    if c <> '' then
      select count(*), min(player_no) into v_cnt, v_no from public.adlg_elo e
       where public.adlg_norm(e.last_name) = n and public.adlg_norm(e.club) <> ''
         and (position(c in public.adlg_norm(e.club)) > 0 or position(public.adlg_norm(e.club) in c) > 0);
      if v_cnt = 1 then return v_no; end if;
    end if;
    select count(*), min(player_no) into v_cnt, v_no from public.adlg_elo e
     where public.adlg_norm(e.last_name) = n and e.country ilike 'ital%';
    if v_cnt = 1 then return v_no; end if;
    return null; -- cognome ambiguo: sceglie l'organizzatore
  end if;
  -- scritto solo il nome di battesimo (es. "Ciro"): vale se è unico nel ranking
  select count(*), min(player_no) into v_cnt, v_no from public.adlg_elo e where public.adlg_norm(e.first_name) = n;
  if v_cnt = 1 then return v_no; end if;
  return null;
end $$;

create or replace function public.adlg_tp_elo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.elo_manual and (tg_op = 'INSERT' or new.name is distinct from old.name or new.club is distinct from old.club or new.elo_no is null) then
    new.elo_no := public.adlg_elo_guess(new.name, new.club);
  end if;
  return new;
end $$;
drop trigger if exists tp_elo on public.tournament_players;
create trigger tp_elo before insert or update of name, club, elo_no, elo_manual on public.tournament_players
  for each row execute function public.adlg_tp_elo();

create or replace function public.adlg_profile_elo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.elo_manual and (tg_op = 'INSERT' or new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name or new.elo_no is null)
     and coalesce(new.first_name, '') <> '' and coalesce(new.last_name, '') <> '' then
    new.elo_no := public.adlg_elo_guess(new.first_name || ' ' || new.last_name, new.club);
  end if;
  return new;
end $$;
drop trigger if exists profile_elo on public.profiles;
create trigger profile_elo before insert or update of first_name, last_name, club, elo_no, elo_manual on public.profiles
  for each row execute function public.adlg_profile_elo();

-- dopo ogni aggiornamento del ranking: riabbina chi non è stato scelto a mano
create or replace function public.adlg_elo_rematch() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tournament_players set elo_no = public.adlg_elo_guess(name, club) where not elo_manual;
  get diagnostics n = row_count;
  update public.profiles set elo_no = public.adlg_elo_guess(first_name || ' ' || last_name, club)
   where not elo_manual and coalesce(first_name, '') <> '' and coalesce(last_name, '') <> '';
  return n;
end $$;
revoke all on function public.adlg_elo_rematch() from public, anon, authenticated;

-- l'organizzatore rifà l'abbinamento automatico di tutto il torneo
create or replace function public.adlg_elo_rematch_tournament(p_tournament uuid) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.adlg_is_organizer(p_tournament) then raise exception 'solo l''organizzatore'; end if;
  update public.tournament_players set elo_manual = false, elo_no = public.adlg_elo_guess(name, club) where tournament_id = p_tournament;
  select count(*) into n from public.tournament_players where tournament_id = p_tournament and elo_no is not null;
  return n;
end $$;
grant execute on function public.adlg_elo_rematch_tournament(uuid) to authenticated;
grant execute on function public.adlg_elo_guess(text, text) to anon, authenticated;

-- abbinamenti e classifiche pubbliche: anche ELO
CREATE OR REPLACE FUNCTION public.adlg_tournament_public(p_tournament uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_mode text; v_bye int;
begin
  if not public.adlg_pairings_visible(p_tournament) then raise exception 'non pubblicato'; end if;
  select coalesce(pairing->>'mode', 'fixed'), coalesce((pairing->>'bye')::int, 60) into v_mode, v_bye from public.tournaments where id = p_tournament;
  return jsonb_build_object(
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'club', p.club, 'list_id', p.list_id, 'adjust', p.adjust, 'tiebreak', p.tiebreak, 'dropped', p.dropped,
                                                             'elo_no', p.elo_no, 'elo', e.elo) order by p.name)
                         from public.tournament_players p left join public.adlg_elo e on e.player_no = p.elo_no where p.tournament_id = p_tournament), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'round', x.round, 'table_no', x.table_no, 'p1', x.p1, 'p2', x.p2, 'r1', x.r1,
                         'gen1', x.gen1, 'gen2', x.gen2, 'camp1', x.camp1, 'camp2', x.camp2, 'bye_pts', x.bye_pts,
                         'pts1', case when x.p2 is null then coalesce(x.bye_pts, v_bye) when x.r1 is null then null else public.adlg_game_points(x.r1, x.u1, x.l1, x.u2, x.l2) end,
                         'pts2', case when x.p2 is null or x.r1 is null then null else public.adlg_game_points(case x.r1 when 'W' then 'L' when 'L' then 'W' else 'D' end, x.u2, x.l2, x.u1, x.l1) end)
                         order by x.round, x.table_no)
      from (select g.*, u.u1, u.u2,
                   least(coalesce(g.loss1, case when g.r1 = 'L' then u.u1 else 0 end), u.u1) l1,
                   least(coalesce(g.loss2, case when g.r1 = 'W' then u.u2 else 0 end), u.u2) l2
            from public.tournament_games g
            left join public.tournament_players a on a.id = g.p1
            left join public.tournament_players b on b.id = g.p2
            cross join lateral (select case when v_mode = 'variable' then coalesce(g.units1, a.units) else a.units end u1,
                                       case when v_mode = 'variable' then coalesce(g.units2, b.units) else b.units end u2) u
            where g.tournament_id = p_tournament) x), '[]'::jsonb));
end $function$;

-- pagina del tavolo: ELO dei due giocatori
CREATE OR REPLACE FUNCTION public.adlg_table_info(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.tournament_games; t public.tournaments; tt public.tournament_tables; a public.tournament_players; b public.tournament_players; v_uid uuid := (select auth.uid());
begin
  select * into tt from public.tournament_tables where token = p_token;
  if tt.tournament_id is null then raise exception 'codice tavolo non valido'; end if;
  select * into t from public.tournaments where id = tt.tournament_id;
  g := public.adlg_table_game(p_token);
  if g.id is null then return jsonb_build_object('tournament', t.name, 'table_no', tt.table_no, 'game', null, 'timer', t.pairing->'timer'); end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  return jsonb_build_object('tournament', t.name, 'table_no', tt.table_no, 'mode', coalesce(t.pairing->>'mode', 'fixed'), 'timer', t.pairing->'timer',
    'game', jsonb_build_object('id', g.id, 'round', g.round, 'validated', g.r1 is not null,
      'p1', jsonb_build_object('name', a.name, 'club', a.club, 'list_id', a.list_id, 'account', a.user_id is not null, 'me', a.user_id is not null and a.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = a.elo_no)),
      'p2', jsonb_build_object('name', b.name, 'club', b.club, 'list_id', b.list_id, 'account', b.user_id is not null, 'me', b.user_id is not null and b.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = b.elo_no)),
      'r1', g.r1, 'gen1', g.gen1, 'gen2', g.gen2, 'camp1', g.camp1, 'camp2', g.camp2),
    'reports', (select count(*) from public.tournament_reports r where r.game_id = g.id and r.status = 'pending'));
end $function$;
