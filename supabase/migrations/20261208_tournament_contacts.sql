-- Contatti dei partecipanti di un torneo (email, nome, cognome, club o città): solo organizzatore del torneo o admin.
create or replace function public.adlg_tournament_contacts(p_tournament uuid)
returns table(user_id uuid, email text, first_name text, last_name text, club text, display_name text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not (public.adlg_is_admin() or public.adlg_is_owner(p_tournament)) then raise exception 'non autorizzato'; end if;
  return query
  with ids as (
    select s.user_id from public.submissions s where s.tournament_id = p_tournament and s.user_id is not null
    union
    select tp.user_id from public.tournament_players tp where tp.tournament_id = p_tournament and tp.user_id is not null
  )
  select ids.user_id, u.email::text, p.first_name, p.last_name,
         coalesce(nullif(trim(p.club), ''), (select s.club from public.submissions s where s.tournament_id = p_tournament and s.user_id = ids.user_id and s.club is not null order by s.created_at desc limit 1)),
         p.display_name
  from ids join auth.users u on u.id = ids.user_id left join public.profiles p on p.id = ids.user_id;
end $$;
revoke all on function public.adlg_tournament_contacts(uuid) from public, anon;
grant execute on function public.adlg_tournament_contacts(uuid) to authenticated;
