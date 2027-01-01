-- Tornei a campagna: i risultati dei tornei pubblicati muovono gli eserciti sulla mappa (calcolo nel sito, js/campaign-tour.js).
-- Qui si salvano solo nome, mappa, tornei collegati e schieramenti. Visibili solo a chi ha accesso alla sezione riservata.
create table if not exists public.adlg_campaign_tour (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 80), theme text not null, tours uuid[] not null, sides jsonb not null default '{}', created_by uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table public.adlg_campaign_tour enable row level security;
revoke all on public.adlg_campaign_tour from anon, authenticated; grant select on public.adlg_campaign_tour to authenticated;
drop policy if exists cpt_sel on public.adlg_campaign_tour; create policy cpt_sel on public.adlg_campaign_tour for select to authenticated using ((select adlg_sfida_ok()));
create or replace function public.adlg_campaign_tour_save(p_id uuid, p_name text, p_theme text, p_tours uuid[], p_sides jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; o adlg_campaign_tour; s jsonb;
begin
  if not adlg_sfida_ok() then raise exception 'password'; end if;
  if coalesce(btrim(p_name), '') = '' or coalesce(array_length(p_tours, 1), 0) not between 1 and 40 then raise exception 'dati mancanti'; end if;
  if p_theme !~ '^[a-z0-9]{2,20}$' then raise exception 'mappa non valida'; end if;
  if p_id is not null then select * into o from adlg_campaign_tour where id = p_id for update; if o.id is null or not (o.created_by = auth.uid() or adlg_is_admin()) then raise exception 'non autorizzato'; end if; end if;
  -- si collegano solo tornei pubblicati che si organizzano (quelli già collegati restano)
  if exists (select 1 from unnest(p_tours) x where not (p_id is not null and x = any (o.tours)) and not exists (select 1 from tournaments t where t.id = x and t.published and (t.created_by = auth.uid() or adlg_is_admin()))) then raise exception 'puoi collegare solo tornei pubblicati che organizzi tu'; end if;
  select coalesce(jsonb_object_agg(left(key, 120), value), '{}') into s from (select key, value from jsonb_each(case when jsonb_typeof(p_sides) = 'object' then p_sides else '{}' end) where value in ('0'::jsonb, '1'::jsonb) limit 500) q;
  if p_id is null then insert into adlg_campaign_tour (name, theme, tours, sides, created_by) values (left(btrim(p_name), 80), p_theme, (select array_agg(distinct x) from unnest(p_tours) x), s, auth.uid()) returning id into v; return v; end if;
  update adlg_campaign_tour set name = left(btrim(p_name), 80), tours = (select array_agg(distinct x) from unnest(p_tours) x), sides = s where id = p_id; return p_id;
end $$;
create or replace function public.adlg_campaign_tour_delete(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin if not adlg_sfida_ok() then raise exception 'password'; end if; delete from adlg_campaign_tour where id = p_id and (created_by = auth.uid() or adlg_is_admin()); if not found then raise exception 'non autorizzato'; end if; end $$;
revoke execute on function public.adlg_campaign_tour_save(uuid, text, text, uuid[], jsonb), public.adlg_campaign_tour_delete(uuid) from public, anon;
grant execute on function public.adlg_campaign_tour_save(uuid, text, text, uuid[], jsonb), public.adlg_campaign_tour_delete(uuid) to authenticated;
