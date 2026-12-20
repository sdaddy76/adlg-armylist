-- Semaforo delle liste per ogni iscritto (solo per chi gestisce il torneo; non mostra il contenuto delle liste):
-- missing = nessuna lista, pending/rejected = ricevuta da approvare o da correggere, approved = ok, offline = ricevuta fuori dal sito
create or replace function public.adlg_list_status(p_tournament uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(p.id, case when p.list_offline_at is not null then 'offline' else coalesce(
    (select s.review_status from submissions s where s.tournament_id = p.tournament_id
       and (s.id = p.submission_id or (p.user_id is not null and s.user_id = p.user_id)) order by s.created_at desc limit 1), 'missing') end), '{}'::jsonb)
  from tournament_players p where p.tournament_id = p_tournament and public.adlg_is_organizer(p_tournament);
$$;
revoke all on function public.adlg_list_status(uuid) from public, anon;
grant execute on function public.adlg_list_status(uuid) to authenticated;
