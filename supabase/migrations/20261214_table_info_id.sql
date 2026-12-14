-- pagina del tavolo: accanto al nome del giocatore il suo ID del ranking ufficiale ADLG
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
    'referee', v_uid is not null and (public.adlg_is_admin() or public.adlg_is_referee(t.id) or t.created_by = v_uid),
    'game', jsonb_build_object('id', g.id, 'round', g.round, 'validated', g.r1 is not null,
      'p1', jsonb_build_object('name', a.name, 'club', a.club, 'list_id', a.list_id, 'account', a.user_id is not null, 'me', a.user_id is not null and a.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = a.elo_no), 'elo_no', a.elo_no, 'units', a.units),
      'p2', jsonb_build_object('name', b.name, 'club', b.club, 'list_id', b.list_id, 'account', b.user_id is not null, 'me', b.user_id is not null and b.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = b.elo_no), 'elo_no', b.elo_no, 'units', b.units),
      'r1', g.r1, 'gen1', g.gen1, 'gen2', g.gen2, 'camp1', g.camp1, 'camp2', g.camp2, 'live', g.live),
    'reports', (select count(*) from public.tournament_reports r where r.game_id = g.id and r.status = 'pending'));
end $function$;
