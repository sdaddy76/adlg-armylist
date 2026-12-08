-- Statistiche di visita del sito: una riga per pagina vista. Nessun IP: il visitatore è un id casuale
-- salvato nel suo browser; user_id solo se ha fatto l'accesso. Lettura solo per l'admin, in forma aggregata
-- (adlg_admin_views, applicata sul progetto con la migrazione page_views_stats_fix).
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  route text not null,
  ref text,
  visitor text not null,
  user_id uuid references auth.users(id) on delete set null,
  lang text,
  mobile boolean,
  referrer text
);
create index if not exists page_views_at on public.page_views (at);
create index if not exists page_views_visitor on public.page_views (visitor, at);
alter table public.page_views enable row level security;
revoke all on public.page_views from anon, authenticated;

create or replace function public.adlg_track(p_route text, p_ref text, p_visitor text, p_lang text, p_mobile boolean, p_referrer text)
returns void language plpgsql security definer set search_path = public as $$
declare v_ref text := nullif(left(coalesce(p_ref, ''), 40), '');
begin
  if p_route !~ '^[a-z]{1,20}$' or p_visitor !~ '^[a-f0-9-]{8,40}$' then return; end if;
  if v_ref is not null and v_ref !~ '^[A-Za-z0-9_-]+$' then v_ref := null; end if;
  if exists (select 1 from public.page_views where visitor = p_visitor and route = p_route and ref is not distinct from v_ref and at > now() - interval '10 seconds') then return; end if;
  insert into public.page_views(route, ref, visitor, user_id, lang, mobile, referrer)
  values (p_route, v_ref, p_visitor, auth.uid(), left(p_lang, 5), p_mobile,
          nullif(left(lower(regexp_replace(coalesce(p_referrer, ''), '^https?://(www\.)?([^/:?#]+).*$', '\2')), 80), ''));
  if random() < 0.002 then delete from public.page_views where at < now() - interval '13 months'; end if;
end $$;
revoke all on function public.adlg_track(text, text, text, text, boolean, text) from public;
grant execute on function public.adlg_track(text, text, text, text, boolean, text) to anon, authenticated;

-- Paese (dalla funzione geo-visit) e pagina di provenienza (sito + percorso, senza parametri):
-- applicato sul progetto con la migrazione page_views_country_referrer, che aggiunge anche
-- adlg_admin_views_extra (paesi, pagine di provenienza, ultimi 60 visitatori).
alter table public.page_views add column if not exists country text;
alter table public.page_views add column if not exists ref_url text;
