-- ID ADLG dei giocatori di un torneo: un ID inserito non viene mai sostituito;
-- senza ID, il sito lo propone solo se nome e cognome corrispondono a una sola persona del ranking.
create or replace function public.adlg_elo_guess_strict(p_name text) returns integer
language sql stable set search_path = public as $$
  select case when count(*) = 1 then min(player_no) end from public.adlg_elo e
  where length(public.adlg_norm(p_name)) >= 5
    and (public.adlg_norm(e.first_name || e.last_name) = public.adlg_norm(p_name) or public.adlg_norm(e.last_name || e.first_name) = public.adlg_norm(p_name));
$$;
create or replace function public.adlg_tp_elo() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.elo_no is not null then new.elo_manual := true; return new; end if;  -- ID dato da chi inserisce: resta quello
  if tg_op = 'UPDATE' and new.elo_no is distinct from old.elo_no and new.elo_no is not null then new.elo_manual := true; return new; end if;
  if not new.elo_manual and (new.elo_no is null or (tg_op = 'UPDATE' and new.name is distinct from old.name)) then
    new.elo_no := public.adlg_elo_guess_strict(new.name); end if;
  return new;
end $$;
