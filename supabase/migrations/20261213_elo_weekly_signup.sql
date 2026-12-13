-- ELO: aggiornamento automatico ogni mercoledì alle 6 (ora di Roma, 05:00 UTC)
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.unschedule('adlg-elo-weekly') where exists (select 1 from cron.job where jobname = 'adlg-elo-weekly');
select cron.schedule('adlg-elo-weekly', '0 5 * * 3',
  $$select net.http_post(url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/elo-sync', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 60000)$$);

-- registrazione: il numero ELO scelto nel modulo va nel profilo (se esiste nel ranking)
create or replace function public.adlg_handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $function$
declare fn text := nullif(trim(new.raw_user_meta_data->>'first_name'), '');
        ln text := nullif(trim(new.raw_user_meta_data->>'last_name'), '');
        en int := case when (new.raw_user_meta_data->>'elo_no') ~ '^\d{1,9}$' then (new.raw_user_meta_data->>'elo_no')::int end;
begin
  if en is not null and not exists (select 1 from public.adlg_elo where player_no = en) then en := null; end if;
  insert into public.profiles (id, first_name, last_name, display_name, elo_no, elo_manual)
  values (new.id, fn, ln,
          coalesce(nullif(trim(concat_ws(' ', fn, ln)), ''), nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)),
          en, en is not null);
  return new;
end $function$;

-- tipologie di truppa delle liste salvate da un giocatore (solo totali, senza mostrare le liste)
create or replace function public.adlg_player_lists(p_elo int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (select a.list_id, a.summary from public.armylists a join public.profiles p on p.id = a.owner where p.elo_no = p_elo and p_elo is not null)
  select jsonb_build_object(
    'n', (select count(*) from l),
    'types', coalesce((select jsonb_object_agg(t, q) from (select u->>'type' t, sum((u->>'qty')::int) q from l, jsonb_array_elements(coalesce(l.summary->'units', '[]'::jsonb)) u where u->>'type' is not null group by 1) x), '{}'::jsonb),
    'lists', coalesce((select jsonb_object_agg(list_id, c) from (select list_id, count(*) c from l group by 1) y), '{}'::jsonb))
$$;
grant execute on function public.adlg_player_lists(int) to anon, authenticated;
