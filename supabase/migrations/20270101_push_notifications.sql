-- Notifiche sul telefono (Web Push): chiavi, dispositivi, preferenze e avvisi per tornei, liste, organizzatori e assistenza
create table if not exists public.adlg_push_key (id int primary key check (id = 1), pub text not null, priv text not null);
create table if not exists public.adlg_push_sub (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, endpoint text not null unique, p256dh text not null, auth text not null, lang text, created_at timestamptz not null default now());
create index if not exists adlg_push_sub_user on public.adlg_push_sub (user_id);
create table if not exists public.adlg_push_pref (user_id uuid primary key references auth.users(id) on delete cascade, off text[] not null default '{}');
alter table public.adlg_push_key enable row level security; alter table public.adlg_push_sub enable row level security; alter table public.adlg_push_pref enable row level security;
revoke all on public.adlg_push_key, public.adlg_push_sub, public.adlg_push_pref from anon, authenticated;
create or replace function public.adlg_push_pub() returns text language sql stable security definer set search_path = public as $$ select pub from adlg_push_key where id = 1 and auth.uid() is not null $$;
create or replace function public.adlg_push_save(p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'non autorizzato'; end if;
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|mozilla\.com|push\.apple\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'indirizzo non valido'; end if;
  insert into adlg_push_sub (user_id, endpoint, p256dh, auth, lang) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_lang, 2))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang;
  delete from adlg_push_sub where user_id = auth.uid() and id not in (select id from adlg_push_sub where user_id = auth.uid() order by (endpoint = p_endpoint) desc, created_at desc limit 10);
end $$;
create or replace function public.adlg_push_remove(p_endpoint text) returns void language sql security definer set search_path = public as $$ delete from adlg_push_sub where endpoint = p_endpoint and user_id = auth.uid() $$;
create or replace function public.adlg_push_prefs() returns text[] language sql stable security definer set search_path = public as $$ select coalesce((select off from adlg_push_pref where user_id = auth.uid()), '{}') $$;
create or replace function public.adlg_push_prefs_set(p_off text[]) returns void language plpgsql security definer set search_path = public as $$
begin if auth.uid() is null then raise exception 'non autorizzato'; end if;
  insert into adlg_push_pref values (auth.uid(), (select coalesce(array_agg(x), '{}') from unnest(p_off) x where x in ('tour', 'list', 'org', 'virt', 'camp', 'sup'))) on conflict (user_id) do update set off = excluded.off; end $$;
create or replace function public.adlg_push(p_users uuid[], p_cat text, p_ev text, p_data jsonb, p_url text, p_tag text) returns void language plpgsql security definer set search_path = public as $$
declare k text; u uuid[];
begin
  select array_agg(distinct s.user_id) into u from adlg_push_sub s where s.user_id = any (p_users);
  if u is null then return; end if;
  select secret into k from adlg_hook where id = 1; if k is null then return; end if;
  perform net.http_post(url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/push-send', headers := jsonb_build_object('Content-Type', 'application/json', 'x-adlg-hook', k),
    body := jsonb_build_object('users', u, 'cat', p_cat, 'ev', p_ev, 'data', p_data, 'url', p_url, 'tag', p_tag), timeout_milliseconds := 20000);
exception when others then raise warning 'notifica non inviata: %', sqlerrm;
end $$;
create or replace function public.adlg_push_test() returns void language plpgsql security definer set search_path = public as $$ begin if auth.uid() is not null then perform adlg_push(array[auth.uid()], 'test', 'test', '{}', '#home', 'test'); end if; end $$;
create or replace function public.adlg_push_staff(p_t uuid, p_check boolean) returns uuid[] language sql stable security definer set search_path = public as $$
  select array_agg(distinct x) from (select created_by x from tournaments where id = p_t and not p_check
    union select u.id from auth.users u join (select lower(checker_email) e from tournaments where id = p_t and p_check union select lower(checker_email) from tournament_checkers where tournament_id = p_t and p_check union select lower(referee_email) from tournament_referees where tournament_id = p_t and not p_check) m on lower(u.email) = m.e) q where x is not null and x is distinct from auth.uid() $$;
create or replace function public.adlg_trg_push_games() returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if (select count(*) from new_rows) > 400 then return null; end if;
  for r in select g.*, t.name tn, a.user_id ua, a.name na, b.user_id ub, b.name nb from new_rows g join tournaments t on t.id = g.tournament_id and not coalesce(t.virtual, false) and not coalesce(t.closed, false) left join tournament_players a on a.id = g.p1 left join tournament_players b on b.id = g.p2 where g.r1 is null or g.p2 is null loop
    if r.ua is not null then perform adlg_push(array[r.ua], 'tour', case when r.p2 is null then 'bye' else 'pair' end, jsonb_build_object('t', r.tn, 'n', r.round, 'k', coalesce(r.table_no::text, '?'), 'o', r.nb), '#tournaments-' || r.tournament_id, 'pair-' || r.tournament_id); end if;
    if r.ub is not null then perform adlg_push(array[r.ub], 'tour', 'pair', jsonb_build_object('t', r.tn, 'n', r.round, 'k', coalesce(r.table_no::text, '?'), 'o', r.na), '#tournaments-' || r.tournament_id, 'pair-' || r.tournament_id); end if;
  end loop; return null;
end $$;
drop trigger if exists adlg_push_games on public.tournament_games;
create trigger adlg_push_games after insert on public.tournament_games referencing new table as new_rows for each statement execute function public.adlg_trg_push_games();
create or replace function public.adlg_trg_push_row() returns trigger language plpgsql security definer set search_path = public as $$
declare t tournaments; a tournament_players; b tournament_players; g tournament_games; me uuid := auth.uid();
begin
  if tg_table_name = 'tournament_games' then
    if old.r1 is null and new.r1 is not null and new.p2 is not null then
      select * into t from tournaments where id = new.tournament_id; if coalesce(t.virtual, false) or coalesce(t.closed, false) then return null; end if;
      select * into a from tournament_players where id = new.p1; select * into b from tournament_players where id = new.p2;
      if a.user_id is distinct from me then perform adlg_push(array[a.user_id], 'tour', 'result', jsonb_build_object('t', t.name, 'n', new.round, 'o', b.name), '#tournaments-' || t.id, 'res-' || new.id); end if;
      if b.user_id is distinct from me then perform adlg_push(array[b.user_id], 'tour', 'result', jsonb_build_object('t', t.name, 'n', new.round, 'o', a.name), '#tournaments-' || t.id, 'res-' || new.id); end if;
    end if; return null;
  elsif tg_table_name = 'tournament_reports' then
    select * into t from tournaments where id = new.tournament_id; select * into g from tournament_games where id = new.game_id; select * into a from tournament_players where id = g.p1; select * into b from tournament_players where id = g.p2;
    perform adlg_push(adlg_push_staff(t.id, false), 'org', 'report', jsonb_build_object('t', t.name, 'k', coalesce(g.table_no::text, '?'), 'a', a.name, 'o', b.name), '#tournaments-' || t.id, 'rep-' || g.id); return null;
  elsif tg_table_name = 'tournament_players' then
    select * into t from tournaments where id = new.tournament_id;
    if tg_op = 'INSERT' then if new.user_id is not null and new.user_id is not distinct from me then perform adlg_push(array[t.created_by], 'org', 'newplayer', jsonb_build_object('t', t.name, 'p', new.name), '#tournaments-' || t.id, 'new-' || new.id); end if;
    elsif old.withdraw_req is null and new.withdraw_req is not null then perform adlg_push(array[t.created_by], 'org', 'withdraw', jsonb_build_object('t', t.name, 'p', new.name), '#tournaments-' || t.id, 'wd-' || new.id); end if; return null;
  elsif tg_table_name = 'submissions' then
    if new.tournament_id is null then return null; end if; select * into t from tournaments where id = new.tournament_id;
    if tg_op = 'INSERT' then perform adlg_push(adlg_push_staff(t.id, true), 'org', 'newlist', jsonb_build_object('t', t.name, 'p', coalesce(nullif(new.player_name, ''), '?')), '#checker', 'list-' || new.id);
    elsif new.review_status is distinct from old.review_status and new.review_status in ('approved', 'rejected') and new.user_id is distinct from me then perform adlg_push(array[new.user_id], 'list', new.review_status, jsonb_build_object('t', t.name), '#mine', 'rev-' || new.id); end if; return null;
  elsif tg_table_name = 'adlg_support' then
    if tg_op = 'INSERT' then perform adlg_push((select array_agg(id) from profiles where is_admin and id is distinct from new.user_id), 'sup', 'support', jsonb_build_object('p', coalesce(nullif(new.name, ''), '?'), 'm', left(new.message, 120)), '#home', 'sup-' || new.id);
    elsif new.status = 'done' and old.status is distinct from 'done' and new.user_id is not null then perform adlg_push(array[new.user_id], 'sup', 'supdone', '{}', '#home', 'sup-' || new.id); end if; return null;
  end if; return null;
exception when others then raise warning 'notifica non preparata: %', sqlerrm; return null;
end $$;
drop trigger if exists adlg_push_result on public.tournament_games; create trigger adlg_push_result after update of r1 on public.tournament_games for each row execute function public.adlg_trg_push_row();
drop trigger if exists adlg_push_report on public.tournament_reports; create trigger adlg_push_report after insert on public.tournament_reports for each row execute function public.adlg_trg_push_row();
drop trigger if exists adlg_push_player on public.tournament_players; create trigger adlg_push_player after insert or update of withdraw_req on public.tournament_players for each row execute function public.adlg_trg_push_row();
drop trigger if exists adlg_push_submission on public.submissions; create trigger adlg_push_submission after insert or update of review_status on public.submissions for each row execute function public.adlg_trg_push_row();
drop trigger if exists adlg_push_support on public.adlg_support; create trigger adlg_push_support after insert or update of status on public.adlg_support for each row execute function public.adlg_trg_push_row();
revoke execute on function public.adlg_push(uuid[], text, text, jsonb, text, text), public.adlg_push_staff(uuid, boolean), public.adlg_trg_push_games(), public.adlg_trg_push_row() from public, anon, authenticated;
revoke execute on function public.adlg_push_pub(), public.adlg_push_save(text, text, text, text), public.adlg_push_remove(text), public.adlg_push_prefs(), public.adlg_push_prefs_set(text[]), public.adlg_push_test() from public, anon;
grant execute on function public.adlg_push_pub(), public.adlg_push_save(text, text, text, text), public.adlg_push_remove(text), public.adlg_push_prefs(), public.adlg_push_prefs_set(text[]), public.adlg_push_test() to authenticated;
