-- Staff dei tornei (2026-12-08): list checker e arbitro scelti tra gli utenti registrati o invitati via email.
-- L'accesso resta legato all'email (tournament_checkers / tournament_referees): chi viene invitato
-- ottiene il ruolo appena si registra con quell'email.

-- Ricerca utenti registrati per l'organizzatore: nome, cognome, club o email esatta. L'email non viene
-- restituita per intero (solo un indizio), così la ricerca non espone gli indirizzi degli utenti.
create or replace function public.adlg_search_users(p_q text)
returns table(id uuid, display_name text, club text, country text, email_hint text)
language plpgsql stable security definer set search_path = public, auth as $$
declare
  q text := lower(trim(coalesce(p_q, '')));
  pat text;
begin
  if auth.uid() is null then raise exception 'login richiesto'; end if;
  if char_length(q) < 2 then return; end if;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
  select p.id,
         coalesce(nullif(trim(p.display_name), ''), split_part(u.email::text, '@', 1))::text,
         p.club, p.country,
         (left(split_part(u.email::text, '@', 1), 2) || '•••@' || split_part(u.email::text, '@', 2))::text
  from public.profiles p join auth.users u on u.id = p.id
  where u.email_confirmed_at is not null
    and (lower(coalesce(p.display_name, '')) like pat
      or lower(trim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, ''))) like pat
      or lower(trim(coalesce(p.last_name, '') || ' ' || coalesce(p.first_name, ''))) like pat
      or lower(coalesce(p.club, '')) like pat
      or lower(u.email::text) = q)
  order by p.display_name
  limit 12;
end $$;

-- Staff attuale di un torneo (solo organizzatore o admin): email (nascosta se registrato), se è registrato e con che nome.
create or replace function public.adlg_staff_info(p_tournament uuid)
returns table(role text, email text, registered boolean, user_id uuid, display_name text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not (public.adlg_is_admin() or public.adlg_is_owner(p_tournament)) then raise exception 'non autorizzato'; end if;
  return query
  with s as (
    select 'checker'::text as role, c.checker_email::text as email from public.tournament_checkers c where c.tournament_id = p_tournament
    union all
    select 'referee', r.referee_email::text from public.tournament_referees r where r.tournament_id = p_tournament
  )
  -- per gli utenti registrati l'email resta nascosta anche all'organizzatore (solo un indizio)
  select s.role,
         case when u.id is null then s.email
              else (left(split_part(s.email, '@', 1), 2) || '•••@' || split_part(s.email, '@', 2)) end,
         (u.id is not null), u.id,
         coalesce(nullif(trim(p.display_name), ''), split_part(s.email, '@', 1))::text
  from s
  left join auth.users u on lower(u.email) = lower(s.email) and u.email_confirmed_at is not null
  left join public.profiles p on p.id = u.id;
end $$;

-- Imposta list checker o arbitro: un utente registrato (p_user) oppure un'email da invitare (p_email).
-- Entrambi nulli = nessuno.
create or replace function public.adlg_set_staff(p_tournament uuid, p_role text, p_user uuid default null, p_email text default null)
returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare
  v_email text;
  v_user uuid;
  v_name text;
begin
  if not (public.adlg_is_admin() or public.adlg_is_owner(p_tournament)) then raise exception 'non autorizzato'; end if;
  if p_role not in ('checker', 'referee') then raise exception 'ruolo non valido'; end if;
  if p_user is not null then
    select u.email::text into v_email from auth.users u where u.id = p_user and u.email_confirmed_at is not null;
    if v_email is null then raise exception 'utente non trovato'; end if;
  elsif nullif(trim(coalesce(p_email, '')), '') is not null then
    v_email := lower(trim(p_email));
    if char_length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'email non valida'; end if;
  end if;

  if p_role = 'checker' then
    if v_email is null then delete from public.tournament_checkers where tournament_id = p_tournament;
    else insert into public.tournament_checkers(tournament_id, checker_email) values (p_tournament, v_email)
         on conflict (tournament_id) do update set checker_email = excluded.checker_email; end if;
  else
    if v_email is null then delete from public.tournament_referees where tournament_id = p_tournament;
    else insert into public.tournament_referees(tournament_id, referee_email) values (p_tournament, v_email)
         on conflict (tournament_id) do update set referee_email = excluded.referee_email; end if;
  end if;

  if v_email is null then return jsonb_build_object('role', p_role, 'email', null); end if;
  select u.id, coalesce(nullif(trim(p.display_name), ''), split_part(v_email, '@', 1))
    into v_user, v_name
    from auth.users u left join public.profiles p on p.id = u.id
    where lower(u.email) = v_email and u.email_confirmed_at is not null;
  -- l'email di un utente registrato non torna al client (solo un indizio)
  return jsonb_build_object('role', p_role,
    'email', case when v_user is null then v_email else left(split_part(v_email, '@', 1), 2) || '•••@' || split_part(v_email, '@', 2) end,
    'registered', v_user is not null, 'user_id', v_user, 'display_name', v_name);
end $$;

revoke all on function public.adlg_search_users(text) from public, anon;
revoke all on function public.adlg_staff_info(uuid) from public, anon;
revoke all on function public.adlg_set_staff(uuid, text, uuid, text) from public, anon;
grant execute on function public.adlg_search_users(text) to authenticated;
grant execute on function public.adlg_staff_info(uuid) to authenticated;
grant execute on function public.adlg_set_staff(uuid, text, uuid, text) to authenticated;
