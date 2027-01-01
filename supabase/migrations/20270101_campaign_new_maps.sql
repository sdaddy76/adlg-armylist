-- nuove mappe: Diadochi, Crociate, Giappone (guerra Ōnin), conquiste mongole
alter table public.adlg_campaign drop constraint if exists adlg_campaign_theme_check;
alter table public.adlg_campaign add constraint adlg_campaign_theme_check check (theme in ('punic', 'hyw', 'roman', 'europe1066', 'comuni', 'diadochi', 'crociate', 'onin', 'mongoli'));
