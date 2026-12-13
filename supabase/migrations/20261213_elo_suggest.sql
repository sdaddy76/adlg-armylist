-- ID ELO dei giocatori registrati: mai assegnato in automatico.
-- Se c'è un giocatore del ranking che corrisponde a nome e cognome, viene solo SUGGERITO (elo_suggest);
-- il giocatore conferma o rifiuta (un ID rifiutato non viene più proposto).
alter table public.profiles add column if not exists elo_suggest int;
alter table public.profiles add column if not exists elo_dismissed int[] not null default '{}';

create or replace function public.adlg_profile_elo() returns trigger language plpgsql security definer set search_path = '' as $$
declare g int;
begin
  if new.elo_no is not null then new.elo_suggest := null; return new; end if;
  if coalesce(new.first_name, '') <> '' and coalesce(new.last_name, '') <> '' then
    g := public.adlg_elo_guess(new.first_name || ' ' || new.last_name, new.club);
    new.elo_suggest := case when g is not null and not (g = any (coalesce(new.elo_dismissed, '{}'))) then g end;
  else new.elo_suggest := null; end if;
  return new;
end $$;
drop trigger if exists profile_elo on public.profiles;
create trigger profile_elo before insert or update of first_name, last_name, club, elo_no, elo_manual, elo_dismissed on public.profiles
  for each row execute function public.adlg_profile_elo();

create or replace function public.adlg_elo_rematch() returns integer
language plpgsql security definer set search_path = '' as $function$
declare n int;
begin
  update public.tournament_players set elo_no = coalesce(public.adlg_elo_guess(name, club), case when first_name is not null then public.adlg_elo_guess(last_name, club) end) where not elo_manual;
  get diagnostics n = row_count;
  -- registrati senza ID: dopo ogni aggiornamento del ranking si cerca di nuovo un suggerimento
  update public.profiles p set elo_suggest = case when s.g is not null and not (s.g = any (p.elo_dismissed)) then s.g end
    from (select id, public.adlg_elo_guess(first_name || ' ' || last_name, club) g from public.profiles
           where elo_no is null and coalesce(first_name, '') <> '' and coalesce(last_name, '') <> '') s
   where p.id = s.id;
  update public.profiles set elo_suggest = null where elo_suggest = any (elo_dismissed);
  return n;
end $function$;

-- il giocatore risponde al suggerimento
create or replace function public.adlg_elo_answer(p_accept boolean) returns int
language plpgsql security definer set search_path = '' as $$
declare s int;
begin
  select elo_suggest into s from public.profiles where id = auth.uid();
  if s is null then return null; end if;
  if p_accept then update public.profiles set elo_no = s, elo_manual = true, elo_suggest = null where id = auth.uid();
  else update public.profiles set elo_dismissed = array_append(elo_dismissed, s), elo_suggest = null where id = auth.uid(); end if;
  return s;
end $$;
revoke execute on function public.adlg_elo_answer(boolean) from anon;
grant execute on function public.adlg_elo_answer(boolean) to authenticated;

-- i profili senza ID ricevono subito il loro suggerimento
update public.profiles set first_name = first_name where elo_no is null;
