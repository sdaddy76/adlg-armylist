-- nazione in cui si gioca il torneo e se vale per la sua classifica nazionale
alter table public.tournaments add column if not exists country text check (country is null or country ~ '^[a-z]{2}(-[a-z]{3})?$'),
  add column if not exists national_ranking boolean;
