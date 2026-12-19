-- nazioni degli utenti registrati (solo conteggi, nessun nome): visibile a tutti nelle statistiche
create or replace function public.adlg_stats_countries()
returns table(country text, n_users bigint)
language sql stable security definer set search_path = public as $$
  select upper(country), count(*) from public.profiles where coalesce(country, '') <> '' group by 1 order by 2 desc, 1;
$$;
revoke all on function public.adlg_stats_countries() from public;
grant execute on function public.adlg_stats_countries() to anon, authenticated;
