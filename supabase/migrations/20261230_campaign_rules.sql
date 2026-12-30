-- Regole della campagna decise dal creatore: punti massimi per esercito, alleati (tutti / nessuno / solo da liste non giocate da altri), anno della campagna
alter table public.adlg_campaign add column if not exists rules jsonb not null default '{}';

drop function if exists public.adlg_campaign_create(text, text, boolean, text, int, int[], int, int);
create or replace function public.adlg_campaign_create(p_name text, p_theme text, p_open boolean, p_pass text, p_budget int, p_lists int[], p_max int, p_hours int, p_rules jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not adlg_sfida_ok() then raise exception 'password'; end if;
  if coalesce(array_length(p_lists, 1), 0) < 2 then raise exception 'adlg_cp_lists'; end if;
  if not p_open and coalesce(btrim(p_pass), '') = '' then raise exception 'adlg_cp_pass'; end if;
  if coalesce(p_rules ->> 'allies', 'any') not in ('any', 'none', 'free') then raise exception 'adlg_cp_rules'; end if;
  insert into adlg_campaign (created_by, name, theme, open, has_pass, budget, lists, max_players, turn_hours, rules)
  values (auth.uid(), btrim(p_name), p_theme, p_open, not p_open, p_budget, p_lists, p_max, p_hours,
    jsonb_build_object('armyMax', least(greatest(coalesce((p_rules ->> 'armyMax')::int, 200), 100), 1000), 'allies', coalesce(p_rules ->> 'allies', 'any'), 'year', (p_rules ->> 'year')::int))
  returning id into v;
  if not p_open then insert into adlg_campaign_secret values (v, extensions.crypt(btrim(p_pass), extensions.gen_salt('bf'))); end if;
  return v;
end $$;

-- anteprima per chi arriva dal link: anche liste ammesse, liste e capitali già prese (senza i nomi dei giocatori) e regole
create or replace function public.adlg_campaign_preview(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case when adlg_sfida_ok() then (select jsonb_build_object('id', id, 'name', name, 'theme', theme, 'open', open, 'has_pass', has_pass, 'status', status,
    'budget', budget, 'max', max_players, 'turn_hours', turn_hours, 'lists', lists, 'rules', rules,
    'players', (select count(*) from adlg_campaign_player where campaign_id = c.id),
    'taken', (select coalesce(jsonb_agg(list_id), '[]') from adlg_campaign_player where campaign_id = c.id),
    'caps', (select coalesce(jsonb_agg(cap), '[]') from adlg_campaign_player where campaign_id = c.id),
    'allyUsed', (select coalesce(jsonb_agg(distinct (k -> 'ally' ->> 'list')::int), '[]') from adlg_campaign_player p, jsonb_array_elements(p.armies) a, jsonb_array_elements(a -> 'army' -> 'corps') k where p.campaign_id = c.id and k -> 'ally' ->> 'list' is not null))
    from adlg_campaign c where c.id = p_id) end; $$;

create or replace function public.adlg_campaign_join(p_id uuid, p_list int, p_cap text, p_armies jsonb, p_pass text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare c adlg_campaign; h text; pf profiles; pts int; amax int; yr int; al text;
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
  -- regole del creatore
  amax := coalesce((c.rules ->> 'armyMax')::int, 1000); yr := (c.rules ->> 'year')::int; al := coalesce(c.rules ->> 'allies', 'any');
  if exists (select 1 from jsonb_array_elements(p_armies) a where (a ->> 'points')::int > amax) then raise exception 'adlg_cp_armymax'; end if;
  if yr is not null and exists (select 1 from jsonb_array_elements(p_armies) a where (a -> 'army' ->> 'year') is distinct from yr::text) then raise exception 'adlg_cp_year'; end if;
  if al = 'none' and exists (select 1 from jsonb_array_elements(p_armies) a, jsonb_array_elements(a -> 'army' -> 'corps') k where k -> 'ally' ->> 'list' is not null) then raise exception 'adlg_cp_noally'; end if;
  if al = 'free' then
    -- l'alleato non può essere la lista di un altro giocatore, e la mia lista non può essere l'alleato di un altro
    if exists (select 1 from jsonb_array_elements(p_armies) a, jsonb_array_elements(a -> 'army' -> 'corps') k
               where (k -> 'ally' ->> 'list')::int in (select list_id from adlg_campaign_player where campaign_id = p_id and user_id <> auth.uid())) then raise exception 'adlg_cp_allytaken'; end if;
    if exists (select 1 from adlg_campaign_player p, jsonb_array_elements(p.armies) a, jsonb_array_elements(a -> 'army' -> 'corps') k
               where p.campaign_id = p_id and p.user_id <> auth.uid() and (k -> 'ally' ->> 'list')::int = p_list) then raise exception 'adlg_cp_allyused'; end if;
  end if;
  select * into pf from profiles where id = auth.uid();
  insert into adlg_campaign_player (campaign_id, user_id, name, list_id, cap, armies)
  values (p_id, auth.uid(), coalesce(nullif(btrim(concat_ws(' ', pf.first_name, pf.last_name)), ''), nullif(btrim(pf.display_name), ''), '?'), p_list, left(p_cap, 20), p_armies)
  on conflict (campaign_id, user_id) do update set list_id = excluded.list_id, cap = excluded.cap, armies = excluded.armies;
  return true;
end $$;

revoke execute on function public.adlg_campaign_create(text, text, boolean, text, int, int[], int, int, jsonb) from public, anon;
grant execute on function public.adlg_campaign_create(text, text, boolean, text, int, int[], int, int, jsonb) to authenticated;
