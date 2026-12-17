-- ogni giorno alle 9:17 (ora UTC) invia i promemoria per le liste non ancora inviate (funzione list-reminder)
select cron.unschedule(jobid) from cron.job where jobname = 'adlg-list-reminder';
select cron.schedule('adlg-list-reminder', '17 9 * * *', $$
  select net.http_post(url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/list-reminder', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb);
$$);
