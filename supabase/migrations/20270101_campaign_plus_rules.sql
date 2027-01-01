-- opzioni del creatore: regole avanzate, eventi, campagna dal vivo, squadre, diplomazia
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
    jsonb_build_object('armyMax', least(greatest(coalesce((p_rules ->> 'armyMax')::int, 200), 100), 1000), 'allies', coalesce(p_rules ->> 'allies', 'any'), 'year', (p_rules ->> 'year')::int, 'years', case when nullif(p_rules ->> 'years', '') is null then null else least(greatest((p_rules ->> 'years')::int, 1), 50) end,
      'plus', coalesce((p_rules ->> 'plus')::boolean, false), 'events', coalesce((p_rules ->> 'events')::boolean, true), 'live', coalesce((p_rules ->> 'live')::boolean, false), 'teams', coalesce((p_rules ->> 'teams')::boolean, false), 'diplo', coalesce((p_rules ->> 'diplo')::boolean, false)))
  returning id into v;
  if not p_open then insert into adlg_campaign_secret values (v, extensions.crypt(btrim(p_pass), extensions.gen_salt('bf'))); end if;
  return v;
end $$;
