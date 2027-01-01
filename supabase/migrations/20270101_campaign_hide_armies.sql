-- I giocatori non leggono più lo stato completo né gli eserciti altrui; solo il server avvia la campagna, legge tutti gli ordini e salva i turni.
revoke select on public.adlg_campaign from authenticated;
grant select (id, created_at, created_by, name, theme, open, has_pass, budget, lists, max_players, turn_hours, status, rules, ver, deadline, winner, ended_at) on public.adlg_campaign to authenticated;
revoke select on public.adlg_campaign_player from authenticated;
grant select (campaign_id, user_id, name, list_id, cap, joined_at) on public.adlg_campaign_player to authenticated;
revoke execute on function public.adlg_campaign_orders_all(uuid), public.adlg_campaign_commit(uuid, int, jsonb, uuid[]), public.adlg_campaign_start(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.adlg_campaign_orders_all(uuid), public.adlg_campaign_commit(uuid, int, jsonb, uuid[]), public.adlg_campaign_start(uuid, jsonb) to service_role;
