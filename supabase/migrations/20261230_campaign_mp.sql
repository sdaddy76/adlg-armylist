-- Campagne a più giocatori (tutti contro tutti), riservate a chi ha accesso alla Sfida.
-- Aperte: visibili a chi ha accesso e ognuno si iscrive. Chiuse: con password (hash, mai leggibile) o su invito.
-- Ogni giocatore sceglie una lista tra quelle ammesse dal creatore e non già scelte da altri, e una città come capitale.

create table if not exists public.adlg_campaign (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  theme text not null check (theme in ('punic', 'hyw')),
  open boolean not null default true,
  has_pass boolean not null default false,
  budget int not null default 400 check (budget between 100 and 1000),
  lists int[] not null,
  max_players int not null default 4 check (max_players between 2 and 8),
  turn_hours int not null default 48 check (turn_hours between 1 and 336),
  status text not null default 'signup' check (status in ('signup', 'play', 'over', 'cancelled')),
  state jsonb, ver int not null default 0, deadline timestamptz,
  winner uuid, ended_at timestamptz);

create table if not exists public.adlg_campaign_secret (campaign_id uuid primary key references public.adlg_campaign(id) on delete cascade, pass_hash text not null);
create table if not exists public.adlg_campaign_tries (user_id uuid not null, campaign_id uuid not null, at timestamptz not null default now());
create table if not exists public.adlg_campaign_player (
  campaign_id uuid not null references public.adlg_campaign(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, list_id int not null, cap text not null, armies jsonb not null default '[]',
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id), unique (campaign_id, list_id), unique (campaign_id, cap));
create table if not exists public.adlg_campaign_invite (
  campaign_id uuid not null references public.adlg_campaign(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (campaign_id, user_id));
create table if not exists public.adlg_campaign_orders (
  campaign_id uuid not null references public.adlg_campaign(id) on delete cascade,
  user_id uuid not null, turn int not null, orders jsonb not null, updated_at timestamptz not null default now(),
  primary key (campaign_id, user_id, turn));

alter table public.adlg_vmatch add column if not exists campaign_id uuid references public.adlg_campaign(id) on delete set null;
alter table public.adlg_vmatch add column if not exists campaign_turn int;
grant select (campaign_id, campaign_turn) on public.adlg_vmatch to authenticated;

alter table public.adlg_campaign enable row level security;
alter table public.adlg_campaign_secret enable row level security;
alter table public.adlg_campaign_tries enable row level security;
alter table public.adlg_campaign_player enable row level security;
alter table public.adlg_campaign_invite enable row level security;
alter table public.adlg_campaign_orders enable row level security;
revoke all on public.adlg_campaign_secret, public.adlg_campaign_tries from anon, authenticated;
revoke insert, update, delete on public.adlg_campaign, public.adlg_campaign_player, public.adlg_campaign_invite, public.adlg_campaign_orders from anon, authenticated;
revoke all on public.adlg_campaign, public.adlg_campaign_player, public.adlg_campaign_invite, public.adlg_campaign_orders from anon;

create or replace function public.adlg_campaign_member(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from adlg_campaign_player where campaign_id = p and user_id = auth.uid()); $$;
create or replace function public.adlg_campaign_can_see(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select adlg_sfida_ok() and exists (select 1 from adlg_campaign c where c.id = p and (c.open or c.created_by = auth.uid()
    or exists (select 1 from adlg_campaign_player x where x.campaign_id = c.id and x.user_id = auth.uid())
    or exists (select 1 from adlg_campaign_invite i where i.campaign_id = c.id and i.user_id = auth.uid())
    or exists (select 1 from profiles where id = auth.uid() and is_admin))); $$;

drop policy if exists cp_sel on public.adlg_campaign;
create policy cp_sel on public.adlg_campaign for select to authenticated using (adlg_campaign_can_see(id));
drop policy if exists cpp_sel on public.adlg_campaign_player;
create policy cpp_sel on public.adlg_campaign_player for select to authenticated using (adlg_campaign_can_see(campaign_id));
drop policy if exists cpi_sel on public.adlg_campaign_invite;
create policy cpi_sel on public.adlg_campaign_invite for select to authenticated using (user_id = auth.uid() or exists (select 1 from adlg_campaign c where c.id = campaign_id and c.created_by = auth.uid()));
drop policy if exists cpo_sel on public.adlg_campaign_orders;
create policy cpo_sel on public.adlg_campaign_orders for select to authenticated using (user_id = auth.uid());

-- crea la campagna (il creatore poi si iscrive come gli altri)
create or replace function public.adlg_campaign_create(p_name text, p_theme text, p_open boolean, p_pass text, p_budget int, p_lists int[], p_max int, p_hours int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not adlg_sfida_ok() then raise exception 'password'; end if;
  if coalesce(array_length(p_lists, 1), 0) < 2 then raise exception 'adlg_cp_lists'; end if;
  if not p_open and coalesce(btrim(p_pass), '') = '' then raise exception 'adlg_cp_pass'; end if;
  insert into adlg_campaign (created_by, name, theme, open, has_pass, budget, lists, max_players, turn_hours)
  values (auth.uid(), btrim(p_name), p_theme, p_open, not p_open, p_budget, p_lists, p_max, p_hours) returning id into v;
  if not p_open then insert into adlg_campaign_secret values (v, extensions.crypt(btrim(p_pass), extensions.gen_salt('bf'))); end if;
  return v;
end $$;

-- anteprima per chi arriva dal link di una campagna chiusa (senza giocatori né stato)
create or replace function public.adlg_campaign_preview(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case when adlg_sfida_ok() then (select jsonb_build_object('id', id, 'name', name, 'theme', theme, 'open', open, 'has_pass', has_pass, 'status', status,
    'budget', budget, 'max', max_players, 'players', (select count(*) from adlg_campaign_player where campaign_id = c.id)) from adlg_campaign c where c.id = p_id) end; $$;

create or replace function public.adlg_campaign_invite_user(p_id uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from adlg_campaign where id = p_id and created_by = auth.uid() and status = 'signup') then raise exception 'non autorizzato'; end if;
  if not adlg_sfida_user_ok(p_user) then raise exception 'adlg_cp_noaccess'; end if;
  insert into adlg_campaign_invite (campaign_id, user_id) values (p_id, p_user) on conflict do nothing;
end $$;

-- iscrizione: lista ammessa e libera, capitale libera, eserciti entro il budget; password se chiusa (non serve agli invitati)
create or replace function public.adlg_campaign_join(p_id uuid, p_list int, p_cap text, p_armies jsonb, p_pass text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare c adlg_campaign; h text; pf profiles; pts int;
begin
  if not adlg_sfida_ok() then raise exception 'password'; end if;
  select * into c from adlg_campaign where id = p_id for update;
  if c.id is null or c.status <> 'signup' then raise exception 'adlg_cp_closed'; end if;
  if not (p_list = any (c.lists)) then raise exception 'adlg_cp_list'; end if;
  if exists (select 1 from adlg_campaign_player where campaign_id = p_id and list_id = p_list and user_id <> auth.uid()) then raise exception 'adlg_cp_taken'; end if;
  if exists (select 1 from adlg_campaign_player where campaign_id = p_id and cap = p_cap and user_id <> auth.uid()) then raise exception 'adlg_cp_captaken'; end if;
  if not adlg_campaign_member(p_id) then
    if (select count(*) from adlg_campaign_player where campaign_id = p_id) >= c.max_players then raise exception 'adlg_cp_full'; end if;
    if not c.open and c.created_by <> auth.uid() and not exists (select 1 from adlg_campaign_invite where campaign_id = p_id and user_id = auth.uid()) then
      if (select count(*) from adlg_campaign_tries where user_id = auth.uid() and campaign_id = p_id and at > now() - interval '1 hour') >= 10 then raise exception 'adlg_reg_tries'; end if;
      select pass_hash into h from adlg_campaign_secret where campaign_id = p_id;
      if h is null or extensions.crypt(coalesce(btrim(p_pass), ''), h) <> h then
        insert into adlg_campaign_tries (user_id, campaign_id) values (auth.uid(), p_id); return false; end if;
    end if;
  end if;
  if jsonb_typeof(p_armies) <> 'array' or jsonb_array_length(p_armies) < 1 or jsonb_array_length(p_armies) > 10 then raise exception 'adlg_cp_armies'; end if;
  select coalesce(sum((a ->> 'points')::int), 0) into pts from jsonb_array_elements(p_armies) a;
  if pts > c.budget or exists (select 1 from jsonb_array_elements(p_armies) a where (a -> 'army' ->> 'list')::int is distinct from p_list) then raise exception 'adlg_cp_armies'; end if;
  select * into pf from profiles where id = auth.uid();
  insert into adlg_campaign_player (campaign_id, user_id, name, list_id, cap, armies)
  values (p_id, auth.uid(), coalesce(nullif(btrim(concat_ws(' ', pf.first_name, pf.last_name)), ''), nullif(btrim(pf.display_name), ''), '?'), p_list, left(p_cap, 20), p_armies)
  on conflict (campaign_id, user_id) do update set list_id = excluded.list_id, cap = excluded.cap, armies = excluded.armies;
  return true;
end $$;

create or replace function public.adlg_campaign_leave(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from adlg_campaign_player p using adlg_campaign c where c.id = p.campaign_id and c.id = p_id and c.status = 'signup' and p.user_id = auth.uid(); $$;
create or replace function public.adlg_campaign_cancel(p_id uuid) returns void language sql security definer set search_path = public as $$
  update adlg_campaign set status = 'cancelled', ended_at = now() where id = p_id and status in ('signup', 'play')
    and (created_by = auth.uid() or exists (select 1 from profiles where id = auth.uid() and is_admin)); $$;

-- avvio: solo il creatore, almeno due iscritti; lo stato iniziale lo prepara il sito con gli eserciti degli iscritti
create or replace function public.adlg_campaign_start(p_id uuid, p_state jsonb) returns void language plpgsql security definer set search_path = public as $$
declare c adlg_campaign;
begin
  select * into c from adlg_campaign where id = p_id for update;
  if c.id is null or c.created_by <> auth.uid() or c.status <> 'signup' then raise exception 'non autorizzato'; end if;
  if (select count(*) from adlg_campaign_player where campaign_id = p_id) < 2 then raise exception 'adlg_cp_few'; end if;
  if (select count(*) from jsonb_object_keys(p_state -> 'factions')) <> (select count(*) from adlg_campaign_player where campaign_id = p_id) then raise exception 'adlg_cp_state'; end if;
  update adlg_campaign set status = 'play', state = p_state, ver = 1, deadline = now() + make_interval(hours => c.turn_hours) where id = p_id;
end $$;

-- ordini segreti del turno
create or replace function public.adlg_campaign_orders_set(p_id uuid, p_turn int, p_orders jsonb) returns void language plpgsql security definer set search_path = public as $$
declare c adlg_campaign;
begin
  select * into c from adlg_campaign where id = p_id;
  if c.id is null or c.status <> 'play' or not adlg_campaign_member(p_id) then raise exception 'non autorizzato'; end if;
  if (c.state ->> 'turn')::int <> p_turn or c.state ->> 'phase' <> 'orders' then raise exception 'adlg_cp_turn'; end if;
  if c.state -> 'factions' -> auth.uid()::text ? 'out' then raise exception 'adlg_cp_out'; end if;
  insert into adlg_campaign_orders (campaign_id, user_id, turn, orders) values (p_id, auth.uid(), p_turn, p_orders)
  on conflict (campaign_id, user_id, turn) do update set orders = excluded.orders, updated_at = now();
end $$;

-- chi ha già dato gli ordini (senza il contenuto); e tutti gli ordini, solo quando hanno finito tutti o è scaduto il tempo
create or replace function public.adlg_campaign_orders_who(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(o.user_id), '[]') from adlg_campaign c join adlg_campaign_orders o on o.campaign_id = c.id and o.turn = (c.state ->> 'turn')::int
  where c.id = p_id and adlg_campaign_can_see(p_id); $$;
create or replace function public.adlg_campaign_orders_all(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c adlg_campaign; alive int; done int;
begin
  select * into c from adlg_campaign where id = p_id;
  if c.id is null or c.status <> 'play' or not adlg_campaign_member(p_id) or c.state ->> 'phase' <> 'orders' then return null; end if;
  select count(*) into alive from jsonb_each(c.state -> 'factions') f where not (f.value ? 'out');
  select count(*) into done from adlg_campaign_orders o where o.campaign_id = p_id and o.turn = (c.state ->> 'turn')::int
    and not coalesce(c.state -> 'factions' -> o.user_id::text ? 'out', true);
  if done < alive and now() < c.deadline then return null; end if;
  return coalesce((select jsonb_object_agg(user_id::text, orders) from adlg_campaign_orders where campaign_id = p_id and turn = (c.state ->> 'turn')::int), '{}');
end $$;

-- battaglie del turno giocate come partite della Sfida: stato, risultato e chi è in ritardo (non ha completato la sua preparazione)
create or replace function public.adlg_campaign_battles(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'status', m.status, 'result', m.result, 'deadline', m.deadline, 'a', m.player_a, 'b', m.player_b,
    'lateA', l.la and (not l.lb or coalesce(m.prep ->> 'actor', '*') <> 'B'),
    'lateB', l.lb and (not l.la or coalesce(m.prep ->> 'actor', '*') <> 'A')) order by m.created_at), '[]')
  from adlg_campaign c join adlg_vmatch m on m.campaign_id = c.id and m.campaign_turn = (c.state ->> 'turn')::int
  cross join lateral (select
    not (coalesce((m.prep -> 'planned' ->> 'A')::boolean, false) or coalesce((select confirmed from adlg_vmatch_plan where match_id = m.id and user_id = m.player_a), false)) la,
    not (coalesce((m.prep -> 'planned' ->> 'B')::boolean, false) or coalesce((select confirmed from adlg_vmatch_plan where match_id = m.id and user_id = m.player_b), false)) lb) l
  where c.id = p_id and adlg_campaign_can_see(p_id); $$;

-- nuovo stato dopo la risoluzione (fatta dal sito di uno dei giocatori, con controllo di versione).
-- Le battaglie nuove (pending senza partita) diventano partite della Sfida con 2 giorni di tempo; quelle risolte d'ufficio si chiudono.
create or replace function public.adlg_campaign_commit(p_id uuid, p_ver int, p_state jsonb, p_close uuid[] default '{}') returns int language plpgsql security definer set search_path = public as $$
declare c adlg_campaign; st jsonb := p_state; arr jsonb := '[]'; b jsonb; mid uuid; na text; nb text; ph text := p_state ->> 'phase';
begin
  select * into c from adlg_campaign where id = p_id for update;
  if c.id is null or c.status <> 'play' or not adlg_campaign_member(p_id) then raise exception 'non autorizzato'; end if;
  if c.ver <> p_ver then raise exception 'adlg_cp_conflict'; end if;
  update adlg_vmatch set status = 'expired' where campaign_id = p_id and id = any (p_close) and result is null and status in ('setup', 'invited');
  for b in select * from jsonb_array_elements(coalesce(st -> 'pending', '[]')) loop
    if coalesce(b ->> 'match', '') = '' then
      select name into na from adlg_campaign_player where campaign_id = p_id and user_id = (b -> 'a' ->> 'f')::uuid;
      select name into nb from adlg_campaign_player where campaign_id = p_id and user_id = (b -> 'b' ->> 'f')::uuid;
      insert into adlg_vmatch (created_by, player_a, player_b, name_a, name_b, army_a, army_b, points, status, days, deadline, campaign_id, campaign_turn)
      values (auth.uid(), (b -> 'a' ->> 'f')::uuid, (b -> 'b' ->> 'f')::uuid, na, nb, b -> 'a' -> 'army', b -> 'b' -> 'army',
        greatest(coalesce((b -> 'a' -> 'army' ->> 'points')::int, 0), coalesce((b -> 'b' -> 'army' ->> 'points')::int, 0), 100), 'setup', 2, now() + interval '2 days', p_id, (st ->> 'turn')::int)
      returning id into mid;
      b := (b - 'a' - 'b') || jsonb_build_object('a', (b -> 'a') - 'army', 'b', (b -> 'b') - 'army', 'match', mid);
    end if;
    arr := arr || jsonb_build_array(b);
  end loop;
  st := jsonb_set(st, '{pending}', arr);
  update adlg_campaign set state = st, ver = ver + 1,
    deadline = case when ph = 'orders' then now() + make_interval(hours => c.turn_hours) when ph = 'battles' then now() + interval '2 days' else null end,
    status = case when ph = 'over' then 'over' else status end,
    winner = case when ph = 'over' then nullif(st ->> 'win', '')::uuid else winner end,
    ended_at = case when ph = 'over' then now() else ended_at end
  where id = p_id;
  return c.ver + 1;
end $$;

revoke execute on function public.adlg_campaign_create, public.adlg_campaign_preview, public.adlg_campaign_invite_user, public.adlg_campaign_join, public.adlg_campaign_leave,
  public.adlg_campaign_cancel, public.adlg_campaign_start, public.adlg_campaign_orders_set, public.adlg_campaign_orders_who, public.adlg_campaign_orders_all,
  public.adlg_campaign_battles, public.adlg_campaign_commit, public.adlg_campaign_member, public.adlg_campaign_can_see from public, anon;
grant execute on function public.adlg_campaign_create, public.adlg_campaign_preview, public.adlg_campaign_invite_user, public.adlg_campaign_join, public.adlg_campaign_leave,
  public.adlg_campaign_cancel, public.adlg_campaign_start, public.adlg_campaign_orders_set, public.adlg_campaign_orders_who, public.adlg_campaign_orders_all,
  public.adlg_campaign_battles, public.adlg_campaign_commit, public.adlg_campaign_member, public.adlg_campaign_can_see to authenticated;
grant select on public.adlg_campaign, public.adlg_campaign_player, public.adlg_campaign_invite, public.adlg_campaign_orders to authenticated;
