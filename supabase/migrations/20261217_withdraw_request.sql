-- Ritiro da un torneo: il giocatore lo chiede, l'organizzazione lo approva (o lo rifiuta)
alter table public.tournament_players add column if not exists withdraw_req timestamptz;

drop function if exists public.adlg_my_registrations();
create function public.adlg_my_registrations()
 returns table(tournament_id uuid, dropped boolean, list_id integer, withdraw_req timestamptz)
 language sql stable security definer set search_path to ''
as $function$
  select p.tournament_id, p.dropped, p.list_id, p.withdraw_req from public.tournament_players p where p.user_id = (select auth.uid())
$function$;
grant execute on function public.adlg_my_registrations() to authenticated;

-- il giocatore non si cancella più da solo: registra una richiesta di ritiro
create or replace function public.adlg_unregister_self(p_tournament uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'accesso richiesto'; end if;
  update public.tournament_players set withdraw_req = now()
    where tournament_id = p_tournament and user_id = v_uid and not dropped and withdraw_req is null;
end $function$;

-- il giocatore annulla la propria richiesta
create or replace function public.adlg_cancel_withdraw(p_tournament uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
begin
  update public.tournament_players set withdraw_req = null where tournament_id = p_tournament and user_id = (select auth.uid());
end $function$;
revoke execute on function public.adlg_cancel_withdraw(uuid) from public, anon;
grant execute on function public.adlg_cancel_withdraw(uuid) to authenticated;

-- l'organizzazione decide: approvato = esce dal torneo (ritirato se ha già giocato), rifiutato = resta iscritto
create or replace function public.adlg_withdraw_decide(p_player uuid, p_ok boolean)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare v public.tournament_players;
begin
  select * into v from public.tournament_players where id = p_player;
  if v.id is null then raise exception 'giocatore non trovato'; end if;
  if not public.adlg_is_organizer(v.tournament_id) then raise exception 'non autorizzato'; end if;
  if not p_ok then update public.tournament_players set withdraw_req = null where id = p_player; return; end if;
  if exists (select 1 from public.tournament_games g where g.p1 = p_player or g.p2 = p_player) then
    update public.tournament_players set dropped = true, withdraw_req = null where id = p_player;
  else
    delete from public.tournament_players where id = p_player;
  end if;
end $function$;
revoke execute on function public.adlg_withdraw_decide(uuid, boolean) from public, anon;
grant execute on function public.adlg_withdraw_decide(uuid, boolean) to authenticated;
