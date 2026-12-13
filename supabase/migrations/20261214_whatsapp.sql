-- WhatsApp automatico (a pagamento, WhatsApp Business di Meta): numero e consenso dei giocatori,
-- richiesta dell'organizzatore e autorizzazione dell'admin per ogni torneo, registro dei messaggi.

-- numero di cellulare e consenso: visibili solo al giocatore stesso (la funzione di invio li legge lato server)
create table if not exists public.adlg_wa_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'),
  optin boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.adlg_wa_contacts enable row level security;
drop policy if exists "whatsapp: il proprio numero" on public.adlg_wa_contacts;
create policy "whatsapp: il proprio numero" on public.adlg_wa_contacts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.adlg_wa_contacts to authenticated;

-- chi autorizza i messaggi a pagamento: l'admin del sito info@fiw.it
create or replace function public.adlg_wa_approver() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join public.profiles p on p.id = u.id where u.id = auth.uid() and p.is_admin and lower(u.email) = 'info@fiw.it')
$$;
grant execute on function public.adlg_wa_approver() to authenticated;

-- stato per torneo: richiesto dall'organizzatore, autorizzato o rifiutato SOLO dall'admin
alter table public.tournaments add column if not exists wa_status text check (wa_status in ('requested', 'approved', 'denied'));
alter table public.tournaments add column if not exists wa_by uuid;
alter table public.tournaments add column if not exists wa_at timestamptz;
create or replace function public.adlg_wa_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.wa_status is distinct from old.wa_status and not coalesce(public.adlg_wa_approver(), false) then
    -- l'organizzatore può solo chiedere o ritirare la richiesta; un torneo autorizzato/rifiutato non cambia senza l'admin
    if not ((new.wa_status = 'requested' and old.wa_status is null) or (new.wa_status is null and old.wa_status = 'requested')) then
      raise exception 'Solo l''admin può autorizzare o revocare WhatsApp automatico';
    end if;
  end if;
  if new.wa_status is distinct from old.wa_status then new.wa_by := auth.uid(); new.wa_at := now(); end if;
  return new;
end $$;
drop trigger if exists tournaments_wa_guard on public.tournaments;
create trigger tournaments_wa_guard before update of wa_status on public.tournaments for each row execute function public.adlg_wa_guard();
create or replace function public.adlg_wa_guard_ins() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.wa_status is not null and new.wa_status <> 'requested' and not coalesce(public.adlg_wa_approver(), false) then new.wa_status := null; end if;
  return new;
end $$;
drop trigger if exists tournaments_wa_guard_ins on public.tournaments;
create trigger tournaments_wa_guard_ins before insert on public.tournaments for each row execute function public.adlg_wa_guard_ins();

-- registro dei messaggi (costi e niente doppioni)
create table if not exists public.adlg_wa_log (
  id bigint generated always as identity primary key,
  tournament_id uuid references public.tournaments(id) on delete cascade,
  kind text not null, round int not null default 0, sub text not null default '',
  player_id uuid, user_id uuid, status text not null, error text,
  created_at timestamptz not null default now()
);
create unique index if not exists adlg_wa_log_once on public.adlg_wa_log (tournament_id, kind, round, sub, player_id) where status = 'sent';
alter table public.adlg_wa_log enable row level security;
drop policy if exists "whatsapp log: admin" on public.adlg_wa_log;
create policy "whatsapp log: admin" on public.adlg_wa_log for select to authenticated using ((select public.adlg_is_admin()));
grant select on public.adlg_wa_log to authenticated;

-- riepilogo per l'admin: richieste e messaggi per mese
create or replace function public.adlg_wa_admin() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.adlg_is_admin() then raise exception 'solo admin'; end if;
  return jsonb_build_object(
    'tours', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'date', t.event_date, 'status', t.wa_status, 'at', t.wa_at,
        'organizer', coalesce(t.organizer_name, p.display_name), 'sent', (select count(*) from public.adlg_wa_log l where l.tournament_id = t.id and l.status = 'sent'))
        order by (t.wa_status = 'requested') desc, t.wa_at desc nulls last)
      from public.tournaments t left join public.profiles p on p.id = t.created_by where t.wa_status is not null), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(jsonb_build_object('month', m, 'sent', s, 'failed', f) order by m desc)
      from (select to_char(created_at, 'YYYY-MM') m, count(*) filter (where status = 'sent') s, count(*) filter (where status = 'failed') f
              from public.adlg_wa_log group by 1) x), '[]'::jsonb),
    'optin', (select count(*) from public.adlg_wa_contacts where optin and phone is not null),
    'approver', public.adlg_wa_approver());
end $$;
grant execute on function public.adlg_wa_admin() to authenticated;

-- l'organizzatore vede quanti iscritti riceveranno i messaggi (senza vedere i numeri)
create or replace function public.adlg_wa_reach(p_tournament uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.adlg_is_organizer(p_tournament) then raise exception 'solo l''organizzatore'; end if;
  return jsonb_build_object(
    'players', (select count(*) from public.tournament_players where tournament_id = p_tournament and not dropped),
    'reach', (select count(*) from public.tournament_players tp join public.adlg_wa_contacts c on c.user_id = tp.user_id
               where tp.tournament_id = p_tournament and not tp.dropped and c.optin and c.phone is not null),
    'sent', (select count(*) from public.adlg_wa_log where tournament_id = p_tournament and status = 'sent'));
end $$;
grant execute on function public.adlg_wa_reach(uuid) to authenticated;

-- l'organizzatore chiede (o ritira) l'attivazione; l'admin autorizza, rifiuta o revoca
create or replace function public.adlg_wa_request(p_tournament uuid, p_on boolean) returns text language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not public.adlg_is_organizer(p_tournament) then raise exception 'solo l''organizzatore'; end if;
  select wa_status into s from public.tournaments where id = p_tournament;
  if p_on and s is null then update public.tournaments set wa_status = 'requested' where id = p_tournament; return 'requested'; end if;
  if not p_on and s = 'requested' then update public.tournaments set wa_status = null where id = p_tournament; return null; end if;
  return s;
end $$;
grant execute on function public.adlg_wa_request(uuid, boolean) to authenticated;
create or replace function public.adlg_wa_decide(p_tournament uuid, p_status text) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.adlg_wa_approver() then raise exception 'solo l''admin info@fiw.it può autorizzare WhatsApp automatico'; end if;
  if p_status is not null and p_status not in ('approved', 'denied', 'requested') then raise exception 'stato non valido'; end if;
  update public.tournaments set wa_status = p_status where id = p_tournament;
  return p_status;
end $$;
grant execute on function public.adlg_wa_decide(uuid, text) to authenticated;
