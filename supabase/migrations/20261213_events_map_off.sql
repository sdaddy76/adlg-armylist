-- i tornei ufficiali non si mostrano più sulle mappe: tolto l'aggiornamento settimanale del loro elenco
select cron.unschedule('adlg-events-weekly') where exists (select 1 from cron.job where jobname = 'adlg-events-weekly');
