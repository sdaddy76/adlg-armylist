-- Assistente di partita: registro delle richieste all'assistente AI (limite giornaliero e costi).
create table if not exists public.coach_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  mode text,
  tokens_in int,
  tokens_out int,
  ok boolean not null default true
);
create index if not exists coach_usage_user_at on public.coach_usage (user_id, at);
alter table public.coach_usage enable row level security;
revoke all on public.coach_usage from anon, authenticated;
create or replace function public.adlg_coach_usage(p_days int default 30)
returns table(day date, requests bigint, users bigint, tokens_in bigint, tokens_out bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.adlg_is_admin() then raise exception 'non autorizzato'; end if;
  return query select (at at time zone 'Europe/Rome')::date, count(*), count(distinct user_id), coalesce(sum(coach_usage.tokens_in), 0)::bigint, coalesce(sum(coach_usage.tokens_out), 0)::bigint
    from public.coach_usage where at > now() - make_interval(days => least(greatest(p_days, 1), 400)) group by 1 order by 1 desc;
end $$;
revoke all on function public.adlg_coach_usage(int) from public, anon;
grant execute on function public.adlg_coach_usage(int) to authenticated;
