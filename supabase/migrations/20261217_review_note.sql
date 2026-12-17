-- Nota del list checker sulla lista inviata: visibile al giocatore, che può correggere e reinviare
-- anche a invio liste chiuso (sblocco automatico sulla stessa lista d'esercito).
alter table public.submissions add column if not exists review_note text;
alter table public.submissions add column if not exists note_email text;

drop function if exists public.adlg_review_submission(uuid, text);
create or replace function public.adlg_review_submission(p_id uuid, p_status text, p_note text default null)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare s public.submissions; t public.tournaments;
begin
  if p_status not in ('received','approved','rejected') then raise exception 'stato non valido'; end if;
  select * into s from public.submissions where id = p_id;
  if s.id is null then raise exception 'invio non trovato'; end if;
  if not (public.adlg_is_admin() or public.adlg_is_checker(s.tournament_id)) then raise exception 'non autorizzato'; end if;
  update public.submissions set review_status = p_status, reviewed_at = now(),
    review_note = case when p_status = 'rejected' then nullif(btrim(coalesce(p_note, '')), '') else null end,
    note_email = case when p_status = 'rejected' then null else note_email end
  where id = p_id;
  -- da correggere: il giocatore può reinviare anche se l'invio liste è chiuso (non se il torneo è chiuso)
  if p_status = 'rejected' then
    select * into t from public.tournaments where id = s.tournament_id;
    if (t.lists_closed or (t.lists_deadline is not null and now() > t.lists_deadline))
       and not exists (select 1 from public.tournament_unlocks where tournament_id = s.tournament_id and user_id = s.user_id and used_at is null) then
      insert into public.tournament_unlocks(tournament_id, user_id, list_id, granted_by)
        values (s.tournament_id, s.user_id, s.list_id, coalesce((select auth.jwt()->>'email'), '') || ' (correzione)');
    end if;
  end if;
end $function$;
grant execute on function public.adlg_review_submission(uuid, text, text) to authenticated;

-- (applicata come resubmit_after_correction) reinvio sempre ammesso se l'ultima lista è "da correggere"
-- vedi adlg_check_deadline nel database
