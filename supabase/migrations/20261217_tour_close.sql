-- Chiusura manuale dell'invio liste e chiusura del torneo (risultati sempre visibili)
alter table public.tournaments add column if not exists lists_closed boolean not null default false;
alter table public.tournaments add column if not exists closed boolean not null default false;
alter table public.tournaments add column if not exists closed_at timestamptz;

-- invio liste: torneo chiuso = mai; invio chiuso a mano o scadenza passata = solo con sblocco del list checker
create or replace function public.adlg_check_deadline()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare t record; u record;
begin
  select lists_deadline, lists_closed, closed into t from public.tournaments where id = new.tournament_id;
  if new.tournament_id is null or not found then return new; end if;
  if t.closed then raise exception 'adlg_tour_closed' using errcode = 'P0001'; end if;
  if not t.lists_closed and (t.lists_deadline is null or now() <= t.lists_deadline) then return new; end if;
  select * into u from public.tournament_unlocks
    where tournament_id = new.tournament_id and user_id = new.user_id and used_at is null
    order by granted_at desc limit 1;
  if u.id is null then raise exception 'adlg_locked' using errcode = 'P0001'; end if;
  if u.list_id is not null and new.list_id <> u.list_id then raise exception 'adlg_army_locked' using errcode = 'P0001'; end if;
  update public.tournament_unlocks set used_at = now() where id = u.id;
  return new;
end $function$;

-- iscrizione: non più possibile a torneo chiuso
create or replace function public.adlg_register_self(p_tournament uuid, p_club text default null::text)
 returns uuid language plpgsql security definer set search_path to ''
as $function$
declare v_uid uuid := (select auth.uid()); v_id uuid; pf public.profiles; t public.tournaments;
begin
  if v_uid is null then raise exception 'accesso richiesto'; end if;
  select * into t from public.tournaments where id = p_tournament;
  if t.id is null or not t.published then raise exception 'torneo non disponibile'; end if;
  if t.closed then raise exception 'adlg_tour_closed'; end if;
  if coalesce(t.end_date, t.event_date) < current_date then raise exception 'torneo concluso'; end if;
  select id into v_id from public.tournament_players where tournament_id = p_tournament and user_id = v_uid limit 1;
  if v_id is not null then
    update public.tournament_players set dropped = false, club = coalesce(nullif(btrim(p_club), ''), club) where id = v_id;
    return v_id;
  end if;
  select * into pf from public.profiles where id = v_uid;
  if coalesce(pf.last_name, '') = '' then raise exception 'completa nome e cognome nel profilo'; end if;
  insert into public.tournament_players (tournament_id, user_id, name, first_name, last_name, club)
  values (p_tournament, v_uid, btrim(concat_ws(' ', pf.first_name, pf.last_name)), nullif(pf.first_name, ''), pf.last_name, coalesce(nullif(btrim(p_club), ''), pf.club))
  returning id into v_id;
  return v_id;
end $function$;
