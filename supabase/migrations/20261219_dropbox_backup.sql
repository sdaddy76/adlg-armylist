-- Backup dei tornei su Dropbox: collegamento dell'account (solo admin) e registro dei backup fatti
create table if not exists public.adlg_dropbox (
  id integer primary key default 1 check (id = 1),
  app_key text not null, refresh_token text not null, account_name text, linked_by uuid, linked_at timestamptz not null default now());
alter table public.adlg_dropbox enable row level security; -- nessuna policy: lo legge solo la funzione del server

create table if not exists public.adlg_backup_log (
  id bigserial primary key, tournament_id uuid not null references public.tournaments(id) on delete cascade, round integer,
  reason text, path text, hash text, ok boolean not null default true, error text, created_at timestamptz not null default now());
create index if not exists adlg_backup_log_t on public.adlg_backup_log (tournament_id, created_at desc);
alter table public.adlg_backup_log enable row level security;
create policy "backup: organizzatore legge" on public.adlg_backup_log for select to authenticated using ((select public.adlg_is_organizer(tournament_id)));

-- stato del collegamento (mai il token): admin per gestirlo, organizzatori per sapere se il backup è attivo
create or replace function public.adlg_dropbox_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.adlg_is_admin() then (select jsonb_build_object('linked', true, 'account', account_name, 'app_key', app_key, 'linked_at', linked_at) from public.adlg_dropbox)
              else (select jsonb_build_object('linked', true) from public.adlg_dropbox) end;
$$;
revoke all on function public.adlg_dropbox_status() from public, anon;
grant execute on function public.adlg_dropbox_status() to authenticated;
