-- tema «Espansione di Roma nel Mediterraneo» (mappa con le città)
alter table public.adlg_campaign drop constraint if exists adlg_campaign_theme_check;
alter table public.adlg_campaign add constraint adlg_campaign_theme_check check (theme in ('punic', 'hyw', 'roman'));
