-- squadra scelta all'iscrizione (dal giocatore o dal creatore) e mappa di Alessandro
alter table public.adlg_campaign drop constraint if exists adlg_campaign_theme_check;
alter table public.adlg_campaign add constraint adlg_campaign_theme_check check (theme in ('punic', 'hyw', 'roman', 'europe1066', 'comuni', 'diadochi', 'crociate', 'onin', 'mongoli', 'alessandro'));
alter table public.adlg_campaign_player add column if not exists team smallint check (team in (0, 1));
grant select (team) on public.adlg_campaign_player to authenticated;
create or replace function public.adlg_campaign_team_set(p_id uuid, p_user uuid, p_team int) returns void language plpgsql security definer set search_path = public as $$
declare c adlg_campaign;
begin
  select * into c from adlg_campaign where id = p_id;
  if c.id is null or c.status <> 'signup' or coalesce((c.rules ->> 'teams')::boolean, false) is not true or p_team not in (0, 1) then raise exception 'adlg_cp_closed'; end if;
  if auth.uid() is null or (auth.uid() <> p_user and auth.uid() <> c.created_by) then raise exception 'non autorizzato'; end if;
  update adlg_campaign_player set team = p_team where campaign_id = p_id and user_id = p_user;
  if not found then raise exception 'non autorizzato'; end if;
end $$;
revoke execute on function public.adlg_campaign_team_set(uuid, uuid, int) from public, anon;
grant execute on function public.adlg_campaign_team_set(uuid, uuid, int) to authenticated;
