-- Liste ricevute in Excel fuori dal sito: il list checker carica il file, il sito lo converte e ne conserva i dati.
-- Le liste restano private: le legge e le scrive solo il list checker del torneo (non organizzatori, arbitri o admin).
create table if not exists public.adlg_offline_lists (
  player_id uuid primary key references public.tournament_players(id) on delete cascade,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  file_name text,
  army jsonb not null,
  text_export text,
  total integer,
  valid boolean,
  created_at timestamptz not null default now());
alter table public.adlg_offline_lists enable row level security;
drop policy if exists "offline lists: list checker" on public.adlg_offline_lists;
create policy "offline lists: list checker" on public.adlg_offline_lists for all to authenticated
  using ((select public.adlg_is_checker(tournament_id))) with check ((select public.adlg_is_checker(tournament_id)));
create index if not exists adlg_offline_lists_t on public.adlg_offline_lists (tournament_id);
