-- Campagne a più giocatori: la battaglia si gioca nella regione della città in cui gli eserciti si incontrano.
-- camp = { reg: regione del campo di battaglia, place: nome della città }; la fissa il server quando risolve il turno.
alter table public.adlg_vmatch add column if not exists camp jsonb;
grant select (camp) on public.adlg_vmatch to authenticated;
create or replace function public.adlg_trg_vmatch_camp() returns trigger language plpgsql set search_path = public as $$
begin
  if new.camp ->> 'reg' is not null and new.region is not null and new.region is distinct from new.camp ->> 'reg' then raise exception 'la regione è quella della città della campagna'; end if;
  return new;
end $$;
drop trigger if exists adlg_vmatch_camp on public.adlg_vmatch;
create trigger adlg_vmatch_camp before insert or update of region, camp on public.adlg_vmatch for each row execute function public.adlg_trg_vmatch_camp();
revoke execute on function public.adlg_trg_vmatch_camp() from public, anon, authenticated;
-- adlg_campaign_commit: stessa funzione, con la regione scritta nella partita
do $m$
declare d text := pg_get_functiondef('public.adlg_campaign_commit(uuid,integer,jsonb,uuid[])'::regprocedure); n text;
begin
  if d like '%campaign_turn, camp)%' then return; end if;
  n := replace(d, 'deadline, campaign_id, campaign_turn)', 'deadline, campaign_id, campaign_turn, camp)');
  n := replace(n, E'p_id, (st ->> ''turn'')::int)\n      returning', E'p_id, (st ->> ''turn'')::int,\n        case when b ->> ''reg'' in (''Pianura'', ''Foresta'', ''Montagna'', ''Deserto'', ''Steppa'') then jsonb_build_object(''reg'', b ->> ''reg'', ''place'', left(b ->> ''place'', 60)) end)\n      returning');
  if n = d or n not like '%campaign_turn, camp)%' or n not like '%''place''%' then raise exception 'funzione inattesa'; end if;
  execute n;
end $m$;
