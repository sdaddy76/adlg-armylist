-- La campagna si risolve sul server (funzione campaign-run): i giocatori non leggono più lo stato completo né gli eserciti altrui.

-- riassunto delle campagne per l'elenco e le statistiche: niente eserciti, solo numeri propri
create or replace function public.adlg_campaign_brief() returns jsonb language sql stable security definer set search_path = public as $$
  select case when adlg_sfida_ok() then coalesce(jsonb_object_agg(c.id, jsonb_build_object('turn', c.state -> 'turn', 'y0', c.state -> 'y0', 'phase', c.state -> 'phase', 'factions', c.state -> 'factions', 'owner', c.state -> 'owner',
    'stats', jsonb_build_object(auth.uid()::text, c.state -> 'stats' -> auth.uid()::text), 'treasury', jsonb_build_object(auth.uid()::text, c.state -> 'treasury' -> auth.uid()::text),
    'armies', (select count(*) from jsonb_array_elements(c.state -> 'armies') a where a ->> 'side' = auth.uid()::text))), '{}') end
  from adlg_campaign c where c.state is not null and c.status <> 'cancelled' and adlg_campaign_can_see(c.id); $$;

-- iscritti: i propri eserciti per intero, degli altri solo i punti e le liste alleate usate
create or replace function public.adlg_campaign_armies(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case when adlg_campaign_can_see(p_id) then coalesce(jsonb_object_agg(p.user_id, jsonb_build_object(
    'armies', case when p.user_id = auth.uid() then p.armies else (select coalesce(jsonb_agg(jsonb_build_object('points', a -> 'points')), '[]') from jsonb_array_elements(p.armies) a) end,
    'allies', (select coalesce(jsonb_agg(distinct (k -> 'ally' ->> 'list')::int), '[]') from jsonb_array_elements(p.armies) a, jsonb_array_elements(a -> 'army' -> 'corps') k where k -> 'ally' ->> 'list' is not null))), '{}') end
  from adlg_campaign_player p where p.campaign_id = p_id; $$;

-- le funzioni della risoluzione accettano il server
create or replace function public.adlg_campaign_orders_all(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c adlg_campaign; alive int; done int;
begin
  select * into c from adlg_campaign where id = p_id;
  if c.id is null or c.status <> 'play' or not (coalesce(auth.role(), '') = 'service_role' or adlg_campaign_member(p_id)) or c.state ->> 'phase' <> 'orders' then return null; end if;
  select count(*) into alive from jsonb_each(c.state -> 'factions') f where not (f.value ? 'out');
  select count(*) into done from adlg_campaign_orders o where o.campaign_id = p_id and o.turn = (c.state ->> 'turn')::int
    and not coalesce(c.state -> 'factions' -> o.user_id::text ? 'out', true);
  if done < alive and now() < c.deadline then return null; end if;
  return coalesce((select jsonb_object_agg(user_id::text, orders) from adlg_campaign_orders where campaign_id = p_id and turn = (c.state ->> 'turn')::int), '{}');
end $$;
create or replace function public.adlg_campaign_battles(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'status', m.status, 'result', m.result, 'deadline', m.deadline, 'a', m.player_a, 'b', m.player_b,
    'lateA', l.la and (not l.lb or coalesce(m.prep ->> 'actor', '*') <> 'B'),
    'lateB', l.lb and (not l.la or coalesce(m.prep ->> 'actor', '*') <> 'A')) order by m.created_at), '[]')
  from adlg_campaign c join adlg_vmatch m on m.campaign_id = c.id and m.campaign_turn = (c.state ->> 'turn')::int
  cross join lateral (select
    not (coalesce((m.prep -> 'planned' ->> 'A')::boolean, false) or coalesce((select confirmed from adlg_vmatch_plan where match_id = m.id and user_id = m.player_a), false)) la,
    not (coalesce((m.prep -> 'planned' ->> 'B')::boolean, false) or coalesce((select confirmed from adlg_vmatch_plan where match_id = m.id and user_id = m.player_b), false)) lb) l
  where c.id = p_id and (coalesce(auth.role(), '') = 'service_role' or adlg_campaign_can_see(p_id)); $$;
create or replace function public.adlg_campaign_start(p_id uuid, p_state jsonb) returns void language plpgsql security definer set search_path = public as $$
declare c adlg_campaign;
begin
  select * into c from adlg_campaign where id = p_id for update;
  if c.id is null or not (coalesce(auth.role(), '') = 'service_role' or c.created_by = auth.uid()) or c.status <> 'signup' then raise exception 'non autorizzato'; end if;
  if (select count(*) from adlg_campaign_player where campaign_id = p_id) < 2 then raise exception 'adlg_cp_few'; end if;
  if (select count(*) from jsonb_object_keys(p_state -> 'factions')) <> (select count(*) from adlg_campaign_player where campaign_id = p_id) then raise exception 'adlg_cp_state'; end if;
  update adlg_campaign set status = 'play', state = p_state, ver = 1, deadline = now() + make_interval(hours => c.turn_hours) where id = p_id;
end $$;
do $$ -- adlg_campaign_commit: accetta il server; le partite risultano create dal creatore della campagna
declare d text;
begin
  select pg_get_functiondef('public.adlg_campaign_commit(uuid,int,jsonb,uuid[])'::regprocedure) into d;
  d := replace(d, 'or not adlg_campaign_member(p_id)', 'or not (coalesce(auth.role(), '''') = ''service_role'' or adlg_campaign_member(p_id))');
  d := replace(d, 'values (auth.uid(), (b', 'values (coalesce(auth.uid(), c.created_by), (b');
  execute d;
end $$;
revoke execute on function public.adlg_campaign_brief(), public.adlg_campaign_armies(uuid) from public, anon;
grant execute on function public.adlg_campaign_brief(), public.adlg_campaign_armies(uuid) to authenticated;
