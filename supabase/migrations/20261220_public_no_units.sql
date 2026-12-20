-- Dati pubblici dei tornei: mai il numero di unità degli eserciti né gli alleati.
-- 1) adlg_tournament_public non restituisce più u1/u2 (i punti arrivano già calcolati)
-- 2) adlg_tournament_entrants: elenco iscritti con nome, ID ADLG, ELO ed esercito principale, pubblico quando le liste sono
--    chiuse e tutte approvate (o se il list checker ha reso pubblico l'elenco); chi gestisce il torneo lo vede sempre
create or replace function public.adlg_tournament_public(p_tournament uuid)
 returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare v_mode text; v_bye int;
begin
  if not public.adlg_pairings_visible(p_tournament) then raise exception 'non pubblicato'; end if;
  select coalesce(pairing->>'mode', 'fixed'), coalesce((pairing->>'bye')::int, 60) into v_mode, v_bye from public.tournaments where id = p_tournament;
  return jsonb_build_object(
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'club', p.club, 'team', p.team, 'list_id', p.list_id, 'adjust', p.adjust, 'tiebreak', p.tiebreak, 'dropped', p.dropped,
                                                             'elo_no', p.elo_no, 'elo', e.elo) order by p.name)
                         from public.tournament_players p left join public.adlg_elo e on e.player_no = p.elo_no where p.tournament_id = p_tournament), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'round', x.round, 'table_no', x.table_no, 'p1', x.p1, 'p2', x.p2, 'r1', x.r1,
                         'gen1', x.gen1, 'gen2', x.gen2, 'camp1', x.camp1, 'camp2', x.camp2, 'bye_pts', x.bye_pts, 'live', x.live,
                         'l1', case when x.r1 is null then null else x.l1 end, 'l2', case when x.r1 is null then null else x.l2 end,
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

create or replace function public.adlg_tournament_entrants(p_tournament uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with t as (select * from tournaments where id = p_tournament),
  pl as (
    select p.id, p.name, p.elo_no, e.elo,
      case when p.list_offline_at is not null then 'approved' else coalesce(s.review_status, 'missing') end st,
      coalesce(case when p.list_offline_at is not null then p.list_id end, s.list_id, p.list_id) list_id
    from tournament_players p
    left join adlg_elo e on e.player_no = p.elo_no
    left join lateral (select s.review_status, s.list_id from submissions s where s.tournament_id = p.tournament_id
        and (s.id = p.submission_id or (p.user_id is not null and s.user_id = p.user_id)) order by s.created_at desc limit 1) s on true
    where p.tournament_id = p_tournament and not p.dropped),
  vis as (select public.adlg_is_organizer(p_tournament) org,
    exists (select 1 from t where t.published and (t.entries_public or ((t.lists_closed or (t.lists_deadline is not null and t.lists_deadline < now()))
      and exists (select 1 from pl) and not exists (select 1 from pl where st <> 'approved')))) pub)
  select case when (select org or pub from vis) then jsonb_build_object('show', true, 'complete', not exists (select 1 from pl where st <> 'approved'),
      'players', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'elo_no', elo_no, 'elo', elo, 'list_id', case when st = 'approved' then list_id end) order by name) from pl), '[]'::jsonb))
    else jsonb_build_object('show', false) end;
$$;
revoke all on function public.adlg_tournament_entrants(uuid) from public;
grant execute on function public.adlg_tournament_entrants(uuid) to anon, authenticated;
