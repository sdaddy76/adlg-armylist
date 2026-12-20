-- Liste ricevute fuori dal sito (email, carta…): il list checker le registra sul giocatore con numero dell'esercito e unità totali.
-- Chi ha una lista così non riceve più il promemoria automatico (funzione list-reminder).
alter table public.tournament_players add column if not exists list_offline_at timestamptz;
alter table public.tournament_players add column if not exists list_offline_by text;
