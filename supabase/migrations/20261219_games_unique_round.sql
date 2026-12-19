-- due arbitri insieme: lo stesso turno non può essere creato due volte (tavolo o giocatore ripetuti nello stesso turno)
create unique index if not exists tournament_games_round_table on public.tournament_games (tournament_id, round, table_no) where table_no is not null;
create unique index if not exists tournament_games_round_p1 on public.tournament_games (tournament_id, round, p1);
