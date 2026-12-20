-- Risultati dal tavolo (QR code): solo i due giocatori della partita (con il loro account),
-- l'organizzatore, il list checker, gli arbitri del torneo e l'admin. Nessun invio anonimo.
create or replace function public.adlg_table_staff(p_tournament uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (coalesce(public.adlg_is_admin(), false) or coalesce(public.adlg_is_owner(p_tournament), false)
    or coalesce(public.adlg_is_checker(p_tournament), false) or coalesce(public.adlg_is_referee(p_tournament), false));
$$;
revoke all on function public.adlg_table_staff(uuid) from public, anon;
grant execute on function public.adlg_table_staff(uuid) to authenticated;

create or replace function public.adlg_table_report(p_token text, p_report jsonb) returns void
language plpgsql security definer set search_path = '' as $function$
declare g public.tournament_games; a public.tournament_players; b public.tournament_players; v_uid uuid := (select auth.uid()); v_name text; v_staff boolean;
begin
  if v_uid is null then raise exception 'accedi per inviare il risultato'; end if;
  g := public.adlg_table_game(p_token);
  if g.id is null then raise exception 'nessuna partita su questo tavolo'; end if;
  if g.p2 is null then raise exception 'turno di riposo'; end if;
  if g.r1 is not null then raise exception 'risultato già convalidato dall''arbitro'; end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  v_staff := public.adlg_table_staff(g.tournament_id);
  if not (v_staff or coalesce(a.user_id = v_uid, false) or coalesce(b.user_id = v_uid, false)) then
    raise exception 'il risultato lo possono inviare solo i due giocatori di questo tavolo, l''organizzatore o il list checker';
  end if;
  if (select count(*) from public.tournament_reports r where r.game_id = g.id) >= 10 then raise exception 'troppi invii per questa partita: chiedi all''arbitro'; end if;
  v_name := case when v_uid = a.user_id then a.name when v_uid = b.user_id then b.name
    else coalesce((select nullif(trim(concat_ws(' ', p.first_name, p.last_name)), '') from public.profiles p where p.id = v_uid), (select auth.jwt()->>'email')) end;
  insert into public.tournament_reports (tournament_id, game_id, reported_by, reporter_name, r1, units1, units2, loss1, loss2, gen1, gen2, camp1, camp2, note)
  values (g.tournament_id, g.id, v_uid, v_name, p_report->>'r1',
    nullif(p_report->>'units1', '')::int, nullif(p_report->>'units2', '')::int,
    nullif(p_report->>'loss1', '')::int, nullif(p_report->>'loss2', '')::int,
    coalesce(nullif(p_report->>'gen1', '')::int, 0), coalesce(nullif(p_report->>'gen2', '')::int, 0),
    coalesce((p_report->>'camp1')::boolean, false), coalesce((p_report->>'camp2')::boolean, false), left(p_report->>'note', 300));
end $function$;

-- contatore delle perdite durante la partita: stesse persone
create or replace function public.adlg_game_live(p_game uuid, p_side integer, p_turn integer, p_loss integer) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare g public.tournament_games; a public.tournament_players; b public.tournament_players; v_uid uuid := (select auth.uid()); v jsonb; h jsonb; l1 int; l2 int; ok boolean;
begin
  if v_uid is null then raise exception 'accedi per segnare le perdite'; end if;
  select * into g from public.tournament_games where id = p_game;
  if g.id is null then raise exception 'partita non trovata'; end if;
  if g.p2 is null then raise exception 'turno di riposo'; end if;
  if g.r1 is not null then raise exception 'risultato già convalidato dall''arbitro'; end if;
  if p_side is null or p_side not in (1, 2) then raise exception 'lato non valido'; end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  ok := public.adlg_table_staff(g.tournament_id)
        or (p_side = 1 and coalesce(a.user_id = v_uid, false)) or (p_side = 2 and coalesce(b.user_id = v_uid, false));
  if not ok then raise exception 'solo il titolare della lista, l''organizzatore o il list checker possono segnare le perdite di questo esercito'; end if;
  p_turn := greatest(1, least(coalesce(p_turn, 1), 40)); p_loss := greatest(0, least(coalesce(p_loss, 0), 99));
  l1 := case when p_side = 1 then p_loss else coalesce((g.live->>'loss1')::int, 0) end;
  l2 := case when p_side = 2 then p_loss else coalesce((g.live->>'loss2')::int, 0) end;
  h := coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(g.live->'hist', '[]'::jsonb)) x where (x->>'turn')::int <> p_turn), '[]'::jsonb)
       || jsonb_build_array(jsonb_build_object('turn', p_turn, 'l1', l1, 'l2', l2));
  v := jsonb_build_object('turn', greatest(p_turn, coalesce((g.live->>'turn')::int, 1)), 'loss1', l1, 'loss2', l2, 'at', now(), 'hist',
       (select jsonb_agg(x order by (x->>'turn')::int) from jsonb_array_elements(h) x));
  update public.tournament_games set live = v where id = g.id;
  return v;
end $function$;

-- pagina del tavolo: "referee" = può inviare il risultato e segnare le perdite di entrambi (organizzatore, list checker, arbitri, admin)
create or replace function public.adlg_table_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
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
    'referee', public.adlg_table_staff(t.id),
    'game', jsonb_build_object('id', g.id, 'round', g.round, 'validated', g.r1 is not null,
      'p1', jsonb_build_object('name', a.name, 'club', a.club, 'list_id', a.list_id, 'account', a.user_id is not null, 'me', a.user_id is not null and a.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = a.elo_no), 'elo_no', a.elo_no, 'units', a.units),
      'p2', jsonb_build_object('name', b.name, 'club', b.club, 'list_id', b.list_id, 'account', b.user_id is not null, 'me', b.user_id is not null and b.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = b.elo_no), 'elo_no', b.elo_no, 'units', b.units),
      'r1', g.r1, 'gen1', g.gen1, 'gen2', g.gen2, 'camp1', g.camp1, 'camp2', g.camp2, 'live', g.live),
    'reports', (select count(*) from public.tournament_reports r where r.game_id = g.id and r.status = 'pending'));
end $function$;

-- (20/12, dopo) uno dei due giocatori del tavolo può segnare le perdite di entrambi gli eserciti
create or replace function public.adlg_game_live(p_game uuid, p_side integer, p_turn integer, p_loss integer) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare g public.tournament_games; a public.tournament_players; b public.tournament_players; v_uid uuid := (select auth.uid()); v jsonb; h jsonb; l1 int; l2 int; ok boolean;
begin
  if v_uid is null then raise exception 'accedi per segnare le perdite'; end if;
  select * into g from public.tournament_games where id = p_game;
  if g.id is null then raise exception 'partita non trovata'; end if;
  if g.p2 is null then raise exception 'turno di riposo'; end if;
  if g.r1 is not null then raise exception 'risultato già convalidato dall''arbitro'; end if;
  if p_side is null or p_side not in (1, 2) then raise exception 'lato non valido'; end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  ok := public.adlg_table_staff(g.tournament_id) or coalesce(a.user_id = v_uid, false) or coalesce(b.user_id = v_uid, false);
  if not ok then raise exception 'le perdite le segnano solo i giocatori di questo tavolo, gli arbitri, l''organizzatore o il list checker'; end if;
  p_turn := greatest(1, least(coalesce(p_turn, 1), 40)); p_loss := greatest(0, least(coalesce(p_loss, 0), 99));
  l1 := case when p_side = 1 then p_loss else coalesce((g.live->>'loss1')::int, 0) end;
  l2 := case when p_side = 2 then p_loss else coalesce((g.live->>'loss2')::int, 0) end;
  h := coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(g.live->'hist', '[]'::jsonb)) x where (x->>'turn')::int <> p_turn), '[]'::jsonb)
       || jsonb_build_array(jsonb_build_object('turn', p_turn, 'l1', l1, 'l2', l2));
  v := jsonb_build_object('turn', greatest(p_turn, coalesce((g.live->>'turn')::int, 1)), 'loss1', l1, 'loss2', l2, 'at', now(), 'hist',
       (select jsonb_agg(x order by (x->>'turn')::int) from jsonb_array_elements(h) x));
  update public.tournament_games set live = v where id = g.id;
  return v;
end $function$;
