-- tornei ufficiali ADLG nel mondo (funzione adlg-events) con posizione per la mappa del giocatore
create table if not exists public.adlg_events (
  trn_id int primary key,
  kind text, name text, theme text, country text, date date, players int, rounds int,
  lat double precision, lng double precision, geo_q text, geo_exact boolean, geo_at timestamptz,
  synced_at timestamptz not null default now()
);
alter table public.adlg_events enable row level security;
drop policy if exists "tornei ufficiali: lettura" on public.adlg_events;
create policy "tornei ufficiali: lettura" on public.adlg_events for select to anon, authenticated using (true);
grant select on public.adlg_events to anon, authenticated;

-- elenco aggiornato ogni mercoledì, dopo il ranking ELO
select cron.unschedule('adlg-events-weekly') where exists (select 1 from cron.job where jobname = 'adlg-events-weekly');
select cron.schedule('adlg-events-weekly', '10 5 * * 3',
  $$select net.http_post(url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/adlg-events', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"sync":true}'::jsonb, timeout_milliseconds := 60000)$$);

-- le composizioni delle liste degli altri giocatori non si mostrano: tolta la funzione che ne dava i totali
drop function if exists public.adlg_player_lists(int);
