-- Perdite segnate dai giocatori turno per turno durante la partita (pagina del tavolo, QR code)
alter table public.tournament_games add column if not exists live jsonb;

create or replace function public.adlg_table_live(p_token text, p_turn int, p_loss1 int, p_loss2 int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.tournament_games; a public.tournament_players; b public.tournament_players; v_uid uuid := (select auth.uid()); v jsonb; h jsonb;
begin
  g := public.adlg_table_game(p_token);
  if g.id is null then raise exception 'nessuna partita su questo tavolo'; end if;
  if g.p2 is null then raise exception 'turno di riposo'; end if;
  if g.r1 is not null then raise exception 'risultato già convalidato dall''arbitro'; end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  if (a.user_id is not null or b.user_id is not null) and (v_uid is null or v_uid not in (coalesce(a.user_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(b.user_id, '00000000-0000-0000-0000-000000000000'::uuid))) then
    raise exception 'accedi con l''account di uno dei due giocatori di questo tavolo';
  end if;
  p_turn := greatest(1, least(coalesce(p_turn, 1), 40)); p_loss1 := greatest(0, least(coalesce(p_loss1, 0), 99)); p_loss2 := greatest(0, least(coalesce(p_loss2, 0), 99));
  h := coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(g.live->'hist', '[]'::jsonb)) x where (x->>'turn')::int <> p_turn), '[]'::jsonb)
       || jsonb_build_array(jsonb_build_object('turn', p_turn, 'l1', p_loss1, 'l2', p_loss2));
  v := jsonb_build_object('turn', p_turn, 'loss1', p_loss1, 'loss2', p_loss2, 'at', now(), 'hist',
       (select jsonb_agg(x order by (x->>'turn')::int) from jsonb_array_elements(h) x));
  update public.tournament_games set live = v where id = g.id;
  return v;
end $$;
grant execute on function public.adlg_table_live(text, int, int, int) to anon, authenticated;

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
                         'gen1', x.gen1, 'gen2', x.gen2, 'camp1', x.camp1, 'camp2', x.camp2, 'bye_pts', x.bye_pts, 'live', x.live,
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
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = a.elo_no), 'units', a.units),
      'p2', jsonb_build_object('name', b.name, 'club', b.club, 'list_id', b.list_id, 'account', b.user_id is not null, 'me', b.user_id is not null and b.user_id = v_uid,
                               'elo', (select e.elo from public.adlg_elo e where e.player_no = b.elo_no), 'units', b.units),
      'r1', g.r1, 'gen1', g.gen1, 'gen2', g.gen2, 'camp1', g.camp1, 'camp2', g.camp2, 'live', g.live),
    'reports', (select count(*) from public.tournament_reports r where r.game_id = g.id and r.status = 'pending'));
end $function$;

-- Versione definitiva: solo il titolare della lista (il giocatore collegato al suo account) o l'arbitro/organizzatore
-- segnano le perdite di quell'esercito
drop function if exists public.adlg_table_live(text, int, int, int);
create or replace function public.adlg_game_live(p_game uuid, p_side int, p_turn int, p_loss int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.tournament_games; a public.tournament_players; b public.tournament_players; t public.tournaments; v_uid uuid := (select auth.uid()); v jsonb; h jsonb; l1 int; l2 int; ok boolean;
begin
  if v_uid is null then raise exception 'accedi per segnare le perdite'; end if;
  select * into g from public.tournament_games where id = p_game;
  if g.id is null then raise exception 'partita non trovata'; end if;
  if g.p2 is null then raise exception 'turno di riposo'; end if;
  if g.r1 is not null then raise exception 'risultato già convalidato dall''arbitro'; end if;
  if p_side is null or p_side not in (1, 2) then raise exception 'lato non valido'; end if;
  select * into a from public.tournament_players where id = g.p1;
  select * into b from public.tournament_players where id = g.p2;
  select * into t from public.tournaments where id = g.tournament_id;
  -- coalesce: un confronto con un valore nullo non deve mai concedere il permesso
  ok := coalesce(public.adlg_is_admin(), false) or coalesce(public.adlg_is_referee(g.tournament_id), false) or coalesce(t.created_by = v_uid, false)
        or (p_side = 1 and coalesce(a.user_id = v_uid, false)) or (p_side = 2 and coalesce(b.user_id = v_uid, false));
  if not ok then raise exception 'solo il titolare della lista o l''arbitro possono segnare le perdite di questo esercito'; end if;
  p_turn := greatest(1, least(coalesce(p_turn, 1), 40)); p_loss := greatest(0, least(coalesce(p_loss, 0), 99));
  l1 := case when p_side = 1 then p_loss else coalesce((g.live->>'loss1')::int, 0) end;
  l2 := case when p_side = 2 then p_loss else coalesce((g.live->>'loss2')::int, 0) end;
  h := coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(g.live->'hist', '[]'::jsonb)) x where (x->>'turn')::int <> p_turn), '[]'::jsonb)
       || jsonb_build_array(jsonb_build_object('turn', p_turn, 'l1', l1, 'l2', l2));
  v := jsonb_build_object('turn', greatest(p_turn, coalesce((g.live->>'turn')::int, 1)), 'loss1', l1, 'loss2', l2, 'at', now(), 'hist',
       (select jsonb_agg(x order by (x->>'turn')::int) from jsonb_array_elements(h) x));
  update public.tournament_games set live = v where id = g.id;
  return v;
end $$;
revoke all on function public.adlg_game_live(uuid, int, int, int) from public, anon;
grant execute on function public.adlg_game_live(uuid, int, int, int) to authenticated;
-- adlg_table_info aggiunge anche 'referee' (chi guarda è arbitro/organizzatore): vedi la versione applicata nel database
