alter table public.tournament_players add column if not exists first_name text;
alter table public.tournament_players add column if not exists last_name text;

-- nome e cognome separati; "name" resta il nome mostrato ovunque ("Nome Cognome") e si aggiorna da solo
create or replace function public.adlg_tp_name() returns trigger language plpgsql set search_path = '' as $$
declare v text;
begin
  if tg_op = 'UPDATE' and (new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name)
     or tg_op = 'INSERT' and (coalesce(new.first_name, '') <> '' or coalesce(new.last_name, '') <> '') then
    new.first_name := nullif(btrim(new.first_name), ''); new.last_name := nullif(btrim(new.last_name), '');
    v := btrim(concat_ws(' ', new.first_name, new.last_name));
    if v <> '' then new.name := v; end if;
  elsif tg_op = 'INSERT' or new.name is distinct from old.name then
    v := btrim(regexp_replace(coalesce(new.name, ''), '\s+', ' ', 'g'));
    new.name := v;
    if position(' ' in v) > 0 then new.first_name := split_part(v, ' ', 1); new.last_name := substr(v, position(' ' in v) + 1);
    else new.first_name := null; new.last_name := nullif(v, ''); end if;
  end if;
  return new;
end $$;
drop trigger if exists tp_a_name on public.tournament_players;
create trigger tp_a_name before insert or update of name, first_name, last_name on public.tournament_players
  for each row execute function public.adlg_tp_name();
drop trigger if exists tp_elo on public.tournament_players;
create trigger tp_elo before insert or update of name, first_name, last_name, club, elo_no, elo_manual on public.tournament_players
  for each row execute function public.adlg_tp_elo();

-- giocatori esistenti: se abbinati al ranking, il nome di battesimo è quello del ranking
update public.tournament_players p set first_name = e.first_name, last_name = btrim(substr(p.name, length(e.first_name) + 2))
  from public.adlg_elo e
 where e.player_no = p.elo_no and p.first_name is null and lower(p.name) like lower(e.first_name) || ' %';
update public.tournament_players set
   first_name = case when position(' ' in btrim(name)) > 0 then split_part(btrim(name), ' ', 1) end,
   last_name  = case when position(' ' in btrim(name)) > 0 then substr(btrim(name), position(' ' in btrim(name)) + 1) else btrim(name) end
 where first_name is null and last_name is null;

-- se nome+cognome non si trovano nel ranking (es. nome di battesimo corretto a mano), prova col solo cognome
create or replace function public.adlg_tp_elo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.elo_manual and (tg_op = 'INSERT' or new.name is distinct from old.name or new.club is distinct from old.club or new.elo_no is null) then
    new.elo_no := coalesce(public.adlg_elo_guess(new.name, new.club),
                           case when new.first_name is not null then public.adlg_elo_guess(new.last_name, new.club) end);
  end if;
  return new;
end $$;
create or replace function public.adlg_elo_rematch() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.tournament_players set elo_no = coalesce(public.adlg_elo_guess(name, club), case when first_name is not null then public.adlg_elo_guess(last_name, club) end) where not elo_manual;
  get diagnostics n = row_count;
  update public.profiles set elo_no = public.adlg_elo_guess(first_name || ' ' || last_name, club)
   where not elo_manual and coalesce(first_name, '') <> '' and coalesce(last_name, '') <> '';
  return n;
end $$;
revoke all on function public.adlg_elo_rematch() from public, anon, authenticated;
create or replace function public.adlg_elo_rematch_tournament(p_tournament uuid) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.adlg_is_organizer(p_tournament) then raise exception 'solo l''organizzatore'; end if;
  update public.tournament_players set elo_manual = false,
    elo_no = coalesce(public.adlg_elo_guess(name, club), case when first_name is not null then public.adlg_elo_guess(last_name, club) end)
   where tournament_id = p_tournament;
  select count(*) into n from public.tournament_players where tournament_id = p_tournament and elo_no is not null;
  return n;
end $$;
