-- Inviti alle campagne: l'amministratore può invitare qualsiasi iscritto al sito; gli altri creatori solo chi ha già accesso alla Sfida.
-- Chi è invitato (o gioca) vede solo quella campagna e le sue battaglie: né il resto della Sfida né le altre campagne.

create or replace function public.adlg_campaign_guest(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (exists (select 1 from adlg_campaign_invite where campaign_id = p and user_id = auth.uid())
    or exists (select 1 from adlg_campaign_player where campaign_id = p and user_id = auth.uid())); $$;
create or replace function public.adlg_campaign_guest_any() returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (exists (select 1 from adlg_campaign_invite i join adlg_campaign c on c.id = i.campaign_id where i.user_id = auth.uid() and c.status <> 'cancelled')
    or exists (select 1 from adlg_campaign_player p join adlg_campaign c on c.id = p.campaign_id where p.user_id = auth.uid() and c.status <> 'cancelled')); $$;
-- battaglia di una campagna di cui sono uno dei due giocatori
create or replace function public.adlg_vmatch_guest(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from adlg_vmatch where id = p_id and campaign_id is not null and auth.uid() in (player_a, player_b)); $$;

create or replace function public.adlg_campaign_can_see(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select adlg_campaign_guest(p) or (adlg_sfida_ok() and exists (select 1 from adlg_campaign c where c.id = p and (c.open or c.created_by = auth.uid()
    or exists (select 1 from profiles where id = auth.uid() and is_admin)))); $$;

-- nelle funzioni già esistenti cambia solo il controllo d'accesso
do $do$
declare r record; d text; n text;
begin
  for r in select * from (values
    ('adlg_campaign_preview(uuid)', 'case when adlg_sfida_ok() then', 'case when adlg_sfida_ok() or adlg_campaign_guest(p_id) then'),
    ('adlg_campaign_join(uuid,integer,text,jsonb,text)', 'if not adlg_sfida_ok() then', 'if not (adlg_sfida_ok() or adlg_campaign_guest(p_id)) then'),
    ('adlg_campaign_brief()', 'case when adlg_sfida_ok() then', 'case when adlg_sfida_ok() or adlg_campaign_guest_any() then'),
    ('adlg_vmatch_prep(uuid,jsonb)', 'if not adlg_sfida_ok() then', 'if not (adlg_sfida_ok() or adlg_vmatch_guest(p_id)) then'),
    ('adlg_vmatch_region(uuid,text,jsonb)', 'if not adlg_sfida_ok() then', 'if not (adlg_sfida_ok() or adlg_vmatch_guest(p_id)) then'),
    ('adlg_vmatch_setup(uuid,integer,jsonb,text,jsonb)', 'if not adlg_sfida_ok() then', 'if not (adlg_sfida_ok() or adlg_vmatch_guest(p_id)) then'),
    ('adlg_vmatch_deploys(uuid)', 'if not adlg_sfida_ok() then', 'if not (adlg_sfida_ok() or adlg_vmatch_guest(p_id)) then')) v(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure); if position(r.b in d) > 0 then continue; end if;
    n := replace(d, r.a, r.b); if n = d then raise exception 'controllo non trovato in %', r.f; end if; execute n;
  end loop;
end $do$;
alter policy vplan_own_ins on public.adlg_vmatch_plan with check (user_id = auth.uid() and (adlg_sfida_ok() or adlg_vmatch_guest(match_id))
  and exists (select 1 from adlg_vmatch m where m.id = adlg_vmatch_plan.match_id and m.status = 'setup' and (auth.uid() = m.player_a or auth.uid() = m.player_b)));
alter policy vplan_own_upd on public.adlg_vmatch_plan using (user_id = auth.uid() and (adlg_sfida_ok() or adlg_vmatch_guest(match_id))
  and exists (select 1 from adlg_vmatch m where m.id = adlg_vmatch_plan.match_id and m.status = 'setup'));

-- chi può essere invitato: per l'amministratore tutti gli iscritti, per gli altri creatori chi ha accesso alla Sfida
create or replace function public.adlg_campaign_invitable(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare adm boolean;
begin
  if not exists (select 1 from adlg_campaign where id = p_id and created_by = auth.uid()) then raise exception 'non autorizzato'; end if;
  select coalesce(is_admin, false) into adm from profiles where id = auth.uid();
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.nm, 'club', x.club, 'invited', x.inv, 'joined', x.pl) order by lower(x.nm)) from (
    select p.id, coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), nullif(btrim(p.display_name), ''), '?') nm, p.club,
      exists (select 1 from adlg_campaign_invite i where i.campaign_id = p_id and i.user_id = p.id) inv,
      exists (select 1 from adlg_campaign_player q where q.campaign_id = p_id and q.user_id = p.id) pl
    from profiles p where p.id <> auth.uid() and (adm or adlg_sfida_user_ok(p.id))) x), '[]');
end $$;

create or replace function public.adlg_campaign_invite_user(p_id uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from adlg_campaign where id = p_id and created_by = auth.uid() and status = 'signup') then raise exception 'non autorizzato'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'adlg_cp_noaccess'; end if;
  if not adlg_sfida_user_ok(p_user) and not exists (select 1 from profiles where id = auth.uid() and is_admin) then raise exception 'adlg_cp_noaccess'; end if;
  insert into adlg_campaign_invite (campaign_id, user_id) values (p_id, p_user) on conflict do nothing;
end $$;
-- il creatore ritira un invito, o l'invitato lo rifiuta: solo durante le iscrizioni e se non si è ancora iscritto
create or replace function public.adlg_campaign_uninvite(p_id uuid, p_user uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := coalesce(p_user, auth.uid());
begin
  if not exists (select 1 from adlg_campaign where id = p_id and status = 'signup' and (u = auth.uid() or created_by = auth.uid())) then raise exception 'non autorizzato'; end if;
  delete from adlg_campaign_invite i where i.campaign_id = p_id and i.user_id = u and not exists (select 1 from adlg_campaign_player q where q.campaign_id = p_id and q.user_id = u);
end $$;
-- inviti a cui non ho ancora risposto (avviso all'accesso nel sito)
create or replace function public.adlg_campaign_my_invites() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'by', coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.display_name, '?')) order by i.created_at desc), '[]')
  from adlg_campaign_invite i join adlg_campaign c on c.id = i.campaign_id left join profiles p on p.id = c.created_by
  where i.user_id = auth.uid() and c.status = 'signup' and not exists (select 1 from adlg_campaign_player q where q.campaign_id = c.id and q.user_id = i.user_id); $$;

revoke execute on function public.adlg_campaign_guest(uuid), public.adlg_campaign_guest_any(), public.adlg_vmatch_guest(uuid), public.adlg_campaign_invitable(uuid), public.adlg_campaign_uninvite(uuid, uuid), public.adlg_campaign_my_invites() from public, anon;
grant execute on function public.adlg_campaign_guest(uuid), public.adlg_campaign_guest_any(), public.adlg_vmatch_guest(uuid), public.adlg_campaign_invitable(uuid), public.adlg_campaign_uninvite(uuid, uuid), public.adlg_campaign_my_invites() to authenticated;
