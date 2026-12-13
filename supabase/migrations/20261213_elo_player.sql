-- cache dello storico ufficiale ADLG di ogni giocatore (funzione elo-player)
create table if not exists public.adlg_elo_player (
  player_no int primary key,
  data jsonb not null check (pg_column_size(data) < 500000),
  fetched_at timestamptz not null default now()
);
alter table public.adlg_elo_player enable row level security;
drop policy if exists "storico elo: lettura" on public.adlg_elo_player;
create policy "storico elo: lettura" on public.adlg_elo_player for select to anon, authenticated using (true);
grant select on public.adlg_elo_player to anon, authenticated;
