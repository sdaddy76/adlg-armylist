-- Backup automatico dei tornei e ripristino dall'area admin.
-- 1) Quando l'ultimo risultato di un turno viene inserito (da arbitro, organizzatore o dal tavolo con il QR)
--    il database chiama la funzione dropbox-backup, che salva classifica, iscritti e risultati su Dropbox.
-- 2) adlg_restore_backup rimette giocatori e partite di un torneo come erano in un backup (solo la funzione del server).

-- chiave interna con cui il database si fa riconoscere dalla funzione (nessuna policy: nessun utente la legge)
create table if not exists public.adlg_hook (
  id integer primary key default 1 check (id = 1),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
alter table public.adlg_hook enable row level security;
insert into public.adlg_hook (id) values (1) on conflict do nothing;

create or replace function public.adlg_trg_auto_backup() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if current_setting('adlg.restoring', true) = '1' then return new; end if;
  if new.p2 is not null and new.r1 is null then return new; end if;            -- questa partita non è ancora finita
  if exists (select 1 from tournament_games g where g.tournament_id = new.tournament_id and g.round = new.round
             and g.p2 is not null and g.r1 is null) then return new; end if;  -- il turno non è ancora completo
  if not exists (select 1 from adlg_dropbox) then return new; end if;           -- Dropbox non collegato
  select secret into k from adlg_hook where id = 1;
  perform net.http_post(
    url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/dropbox-backup',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-adlg-hook', k),
    body := jsonb_build_object('action', 'auto', 'tournament_id', new.tournament_id, 'round', new.round));
  return new;
end $$;
revoke all on function public.adlg_trg_auto_backup() from public, anon, authenticated;

drop trigger if exists trg_auto_backup on public.tournament_games;
create trigger trg_auto_backup after insert or update of r1, p1, p2, units1, units2, loss1, loss2, gen1, gen2, camp1, camp2, bye_pts
  on public.tournament_games for each row execute function public.adlg_trg_auto_backup();

-- indici unici dei turni come vincoli rinviabili: durante il ripristino si controllano solo alla fine
-- (nella vita normale restano immediati: l'errore 23505 sul turno doppio arriva come prima)
drop index if exists public.tournament_games_round_table;
drop index if exists public.tournament_games_round_p1;
alter table public.tournament_games add constraint tournament_games_round_table unique (tournament_id, round, table_no) deferrable initially immediate;
alter table public.tournament_games add constraint tournament_games_round_p1 unique (tournament_id, round, p1) deferrable initially immediate;

-- ripristino: giocatori e partite del torneo tornano come nel backup (gli id restano gli stessi)
create or replace function public.adlg_restore_backup(p_tournament uuid, p_players jsonb, p_games jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e jsonb; rp tournament_players; rg tournament_games; np int := 0; ng int := 0;
begin
  perform set_config('adlg.restoring', '1', true);
  -- via le partite e i giocatori che nel backup non c'erano
  delete from tournament_games where tournament_id = p_tournament
    and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_games) x);
  delete from tournament_players where tournament_id = p_tournament
    and id not in (select (x->>'id')::uuid from jsonb_array_elements(p_players) x);
  for e in select * from jsonb_array_elements(p_players) loop
    select * into rp from tournament_players where id = (e->>'id')::uuid and tournament_id = p_tournament;
    if found then
      rp := jsonb_populate_record(rp, e - 'tournament_id');
      update tournament_players set name = rp.name, first_name = rp.first_name, last_name = rp.last_name, club = rp.club, team = rp.team,
        list_id = rp.list_id, units = rp.units, elo_no = rp.elo_no, elo_manual = rp.elo_no is not null or rp.elo_manual,
        adjust = coalesce(rp.adjust, 0), tiebreak = rp.tiebreak, dropped = coalesce(rp.dropped, false) where id = rp.id;
    else
      rp := jsonb_populate_record(null::tournament_players, e);
      insert into tournament_players (id, tournament_id, name, first_name, last_name, club, team, list_id, units, elo_no, elo_manual, adjust, tiebreak, dropped)
      values (rp.id, p_tournament, rp.name, rp.first_name, rp.last_name, rp.club, rp.team, rp.list_id, rp.units, rp.elo_no, rp.elo_no is not null,
        coalesce(rp.adjust, 0), rp.tiebreak, coalesce(rp.dropped, false));
    end if;
    np := np + 1;
  end loop;
  set constraints public.tournament_games_round_table, public.tournament_games_round_p1 deferred; -- scambi di tavolo senza urti
  for e in select * from jsonb_array_elements(p_games) loop
    rg := jsonb_populate_record(null::tournament_games, e);
    insert into tournament_games (id, tournament_id, round, table_no, p1, p2, r1, units1, units2, loss1, loss2, gen1, gen2, camp1, camp2, bye_pts, live)
    values (rg.id, p_tournament, rg.round, rg.table_no, rg.p1, rg.p2, rg.r1, rg.units1, rg.units2, rg.loss1, rg.loss2, rg.gen1, rg.gen2, rg.camp1, rg.camp2, rg.bye_pts,
      case when e ? 'live' then rg.live end)
    on conflict (id) do update set round = excluded.round, table_no = excluded.table_no, p1 = excluded.p1, p2 = excluded.p2, r1 = excluded.r1,
      units1 = excluded.units1, units2 = excluded.units2, loss1 = excluded.loss1, loss2 = excluded.loss2, gen1 = excluded.gen1, gen2 = excluded.gen2,
      camp1 = excluded.camp1, camp2 = excluded.camp2, bye_pts = excluded.bye_pts,
      live = case when e ? 'live' then excluded.live else tournament_games.live end, updated_at = now();
    ng := ng + 1;
  end loop;
  set constraints public.tournament_games_round_table, public.tournament_games_round_p1 immediate;
  return jsonb_build_object('players', np, 'games', ng);
end $$;
revoke all on function public.adlg_restore_backup(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.adlg_restore_backup(uuid, jsonb, jsonb) to service_role;
