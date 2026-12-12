-- Le partite dei tornei con risultato alimentano le statistiche (match_results), una riga per partita.
-- Esclusi i tornei di prova (nome che inizia con "TEST") e le partite senza esercito per entrambi.
alter table public.match_results add column if not exists game_id uuid unique references public.tournament_games(id) on delete cascade;

create or replace function public.adlg_sync_game_result(p_game uuid)
returns void language plpgsql security definer set search_path = public as $$
declare g record; la int; lb int; t record;
begin
  select * into g from public.tournament_games where id = p_game;
  if not found then return; end if;
  select id, name, points, created_by into t from public.tournaments where id = g.tournament_id;
  select list_id into la from public.tournament_players where id = g.p1;
  select list_id into lb from public.tournament_players where id = g.p2;
  if g.p2 is null or g.r1 is null or g.r1 not in ('W', 'D', 'L') or la is null or lb is null
     or t.name ~* '^\s*test' or coalesce(t.points, 200) not in (100, 200, 300) then
    delete from public.match_results where game_id = p_game; return;
  end if;
  insert into public.match_results(created_by, played_on, list_a, list_b, result, points, tournament_id, note, game_id)
  values (t.created_by, (g.updated_at at time zone 'Europe/Rome')::date, la, lb, g.r1, coalesce(t.points, 200), t.id, left('torneo: ' || t.name, 300), p_game)
  on conflict (game_id) do update set list_a = excluded.list_a, list_b = excluded.list_b, result = excluded.result, points = excluded.points;
end $$;
revoke all on function public.adlg_sync_game_result(uuid) from public, anon, authenticated;

create or replace function public.adlg_trg_game_result() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.adlg_sync_game_result(new.id); return new; end $$;
drop trigger if exists trg_game_result on public.tournament_games;
create trigger trg_game_result after insert or update of r1, p1, p2 on public.tournament_games
  for each row execute function public.adlg_trg_game_result();

create or replace function public.adlg_trg_player_list() returns trigger language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if new.list_id is distinct from old.list_id then
    for gid in select id from public.tournament_games where p1 = new.id or p2 = new.id loop perform public.adlg_sync_game_result(gid); end loop;
  end if;
  return new;
end $$;
drop trigger if exists trg_player_list on public.tournament_players;
create trigger trg_player_list after update of list_id on public.tournament_players
  for each row execute function public.adlg_trg_player_list();

select public.adlg_sync_game_result(id) from public.tournament_games where r1 is not null;
