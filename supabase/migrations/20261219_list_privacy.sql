-- Riservatezza delle liste: una lista non pubblica la vedono solo il proprietario e,
-- se l'ha inviata a un torneo, il list checker di quel torneo.

-- 1) list checker: chi è indicato come list checker del torneo; solo se il torneo non ne ha, chi l'ha creato
create or replace function public.adlg_is_checker(p_tournament uuid) returns boolean
language sql stable security definer set search_path = public as $$
  with me as (select lower(coalesce((select auth.jwt()->>'email'), '')) em),
  t as (select id, created_by, lower(coalesce(checker_email, '')) ce from public.tournaments where id = p_tournament),
  named as (select lower(c.checker_email) em from public.tournament_checkers c where c.tournament_id = p_tournament
            union select ce from t where ce <> '')
  select (select em from me) <> '' and exists (select 1 from named where em = (select em from me))
      or (not exists (select 1 from named) and exists (select 1 from t where created_by = (select auth.uid())));
$$;
-- chi ha creato il torneo resta organizzatore anche quando il list checker è un altro
create or replace function public.adlg_is_organizer(p_tournament uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.adlg_is_admin() or public.adlg_is_owner(p_tournament) or public.adlg_is_checker(p_tournament) or public.adlg_is_referee(p_tournament);
$$;

-- 2) gli amministratori del sito non leggono più le liste inviate degli altri
drop policy if exists "invii: leggi i tuoi o admin" on public.submissions;
create policy "invii: leggi i tuoi" on public.submissions for select to authenticated using (user_id = (select auth.uid()));

-- 3) l'elenco iscritti per l'organizzatore: nome, club, esercito e unità; il contenuto della lista solo al list checker
alter table public.submissions add column if not exists units integer;
drop function if exists public.adlg_tournament_roster(uuid);
create or replace function public.adlg_tournament_roster(p_tournament uuid)
returns table(submission_id uuid, user_id uuid, player_name text, club text, list_id integer, data jsonb, review_status text, units integer)
language plpgsql stable security definer set search_path = public as $$
declare chk boolean := public.adlg_is_checker(p_tournament);
begin
  if not public.adlg_is_organizer(p_tournament) then raise exception 'non autorizzato'; end if;
  return query select x.id, x.user_id, x.player_name, coalesce(x.club, p.club), x.list_id, case when chk then x.data end, x.review_status, x.units from (
    select distinct on (s.user_id) s.* from public.submissions s where s.tournament_id = p_tournament order by s.user_id, s.created_at desc) x
    left join public.profiles p on p.id = x.user_id
  where x.review_status <> 'rejected' order by x.player_name;
end $$;
revoke all on function public.adlg_tournament_roster(uuid) from public, anon;
grant execute on function public.adlg_tournament_roster(uuid) to authenticated;

-- 4) i link di condivisione creati in automatico all'invio al torneo vengono revocati (resta solo la condivisione fatta dal proprietario)
update public.armylists a set share_token = null where share_token is not null and not is_public
  and exists (select 1 from public.submissions s where s.share_token = a.share_token);
update public.submissions set share_token = null where share_token is not null;

-- 5) statistiche: niente dettaglio della composizione per eserciti con meno di 3 liste (si riconoscerebbe la lista di qualcuno)
create or replace function public.adlg_stats_typical(p_list integer) returns table(unit_key text, avg_qty numeric, n_lists bigint)
language sql stable security definer set search_path = public as $$
  with l as (select * from public.armylists where list_id = p_list and coalesce(valid, false)),
       n as (select count(*)::numeric n, count(distinct owner) o from l)
  select x->>'key', round(sum((x->>'qty')::numeric) / nullif((select n from n), 0), 2), (select n from n)::bigint
  from l, jsonb_array_elements(coalesce(l.summary->'units','[]'::jsonb)) x
  where x->>'key' is not null and (select n from n) >= 3 and (select o from n) >= 2 group by 1;
$$;
do $$ declare d text; begin
  select pg_get_functiondef('public.adlg_stats_army(integer)'::regprocedure) into d;
  if position('adlg_k_ok' in d) = 0 then
    d := replace(d, 'n as (select count(*)::numeric n,', 'n as (select count(*)::numeric n, (count(*) >= 3 and count(distinct owner) >= 2) adlg_k_ok,');
    d := replace(d, 'from l, jsonb_array_elements(coalesce(l.summary->''units''', 'from l, jsonb_array_elements(case when (select adlg_k_ok from n) then coalesce(l.summary->''units''');
    d := replace(d, '''[]''::jsonb)) x group by 1),
  allies', '''[]''::jsonb) else ''[]''::jsonb end) x group by 1),
  allies');
    d := replace(d, 'from l, jsonb_array_elements(coalesce(l.summary->''allies'',''[]''::jsonb)) x group by 1', 'from l, jsonb_array_elements(case when (select adlg_k_ok from n) then coalesce(l.summary->''allies'',''[]''::jsonb) else ''[]''::jsonb end) x group by 1');
    d := replace(d, 'from l, jsonb_array_elements(coalesce(l.summary->''generals'',''[]''::jsonb)) x group by 1', 'from l, jsonb_array_elements(case when (select adlg_k_ok from n) then coalesce(l.summary->''generals'',''[]''::jsonb) else ''[]''::jsonb end) x group by 1');
    d := replace(d, 'from l, jsonb_array_elements(coalesce(l.summary->''options'',''[]''::jsonb)) x group by 1', 'from l, jsonb_array_elements(case when (select adlg_k_ok from n) then coalesce(l.summary->''options'',''[]''::jsonb) else ''[]''::jsonb end) x group by 1');
    execute d; end if;
end $$;
