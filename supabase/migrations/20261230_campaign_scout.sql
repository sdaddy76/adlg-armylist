-- scout: 10 punti per esercito, contati nel budget dell'iscrizione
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
  select coalesce(sum((a ->> 'points')::int + case when coalesce((a ->> 'scout')::boolean, false) then 10 else 0 end), 0) into pts from jsonb_array_elements(p_armies) a; -- gli scout costano 10 punti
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

