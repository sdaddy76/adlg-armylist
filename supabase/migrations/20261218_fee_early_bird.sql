-- quota early bird (prezzo diverso fino a una data) e importo ricevuto da ogni giocatore
alter table public.tournaments add column if not exists fee_early numeric(8,2), add column if not exists fee_early_until date,
  add column if not exists fee_link_early text;
alter table public.tournament_players add column if not exists paid_amount numeric(8,2);
