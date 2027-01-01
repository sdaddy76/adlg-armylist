-- Campagne a più giocatori: messaggi tra i giocatori, battaglie dal vivo con doppia conferma, albo d'oro, avvisi email.

-- messaggi: a tutti (to_user nullo) o a un solo giocatore
create table if not exists public.adlg_campaign_msg (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.adlg_campaign(id) on delete cascade,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now());
create index if not exists adlg_campaign_msg_c on public.adlg_campaign_msg (campaign_id, created_at desc);
alter table public.adlg_campaign_msg enable row level security;
revoke all on public.adlg_campaign_msg from anon, authenticated;
grant select on public.adlg_campaign_msg to authenticated;
drop policy if exists cpm_sel on public.adlg_campaign_msg;
create policy cpm_sel on public.adlg_campaign_msg for select to authenticated using (adlg_campaign_member(campaign_id) and (to_user is null or to_user = (select auth.uid()) or from_user = (select auth.uid())));
create or replace function public.adlg_campaign_msg_send(p_id uuid, p_to uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not adlg_campaign_member(p_id) then raise exception 'non autorizzato'; end if;
  if p_to is not null and not exists (select 1 from adlg_campaign_player where campaign_id = p_id and user_id = p_to) then raise exception 'non autorizzato'; end if;
  if (select count(*) from adlg_campaign_msg where from_user = auth.uid() and created_at > now() - interval '1 hour') >= 60 then raise exception 'adlg_cp_msgmany'; end if;
  insert into adlg_campaign_msg (campaign_id, from_user, to_user, body) values (p_id, auth.uid(), p_to, left(btrim(p_body), 500));
end $$;

-- battaglie dal vivo (al tavolo): uno dei due scrive il risultato, l'altro lo conferma; il creatore può metterlo d'autorità
create table if not exists public.adlg_campaign_live (
  campaign_id uuid not null references public.adlg_campaign(id) on delete cascade,
  turn int not null, region text not null, a uuid not null, b uuid not null,
  sa int not null check (sa between 0 and 10), sb int not null check (sb between 0 and 10),
  ok_a boolean not null default false, ok_b boolean not null default false,
  by_user uuid not null, updated_at timestamptz not null default now(),
  primary key (campaign_id, turn, region));
alter table public.adlg_campaign_live enable row level security;
revoke all on public.adlg_campaign_live from anon, authenticated;
grant select on public.adlg_campaign_live to authenticated;
drop policy if exists cpl_sel on public.adlg_campaign_live;
create policy cpl_sel on public.adlg_campaign_live for select to authenticated using (adlg_campaign_can_see(campaign_id));
create or replace function public.adlg_campaign_live_set(p_id uuid, p_region text, p_sa int, p_sb int) returns void language plpgsql security definer set search_path = public as $$
declare c adlg_campaign; p jsonb; ua uuid; ub uuid; me uuid := auth.uid(); t int; old adlg_campaign_live;
begin
  select * into c from adlg_campaign where id = p_id;
  if c.id is null or c.status <> 'play' or c.state ->> 'phase' <> 'battles' or coalesce((c.rules ->> 'live')::boolean, false) is not true then raise exception 'adlg_cp_turn'; end if;
  select x into p from jsonb_array_elements(c.state -> 'pending') x where x ->> 'r' = p_region limit 1;
  if p is null then raise exception 'adlg_cp_turn'; end if;
  ua := (p -> 'a' ->> 'f')::uuid; ub := (p -> 'b' ->> 'f')::uuid; t := (c.state ->> 'turn')::int;
  if me not in (ua, ub, c.created_by) then raise exception 'non autorizzato'; end if;
  select * into old from adlg_campaign_live where campaign_id = p_id and turn = t and region = p_region;
  insert into adlg_campaign_live (campaign_id, turn, region, a, b, sa, sb, ok_a, ok_b, by_user)
  values (p_id, t, p_region, ua, ub, p_sa, p_sb, me = ua or me not in (ua, ub), me = ub or me not in (ua, ub), me)
  on conflict (campaign_id, turn, region) do update set sa = excluded.sa, sb = excluded.sb, by_user = me, updated_at = now(),
    ok_a = excluded.ok_a or (old.sa = excluded.sa and old.sb = excluded.sb and old.ok_a),
    ok_b = excluded.ok_b or (old.sa = excluded.sa and old.sb = excluded.sb and old.ok_b);
end $$;

-- nuovo stato: nelle campagne dal vivo le battaglie non diventano partite della Sfida e hanno 14 giorni
create or replace function public.adlg_campaign_commit(p_id uuid, p_ver int, p_state jsonb, p_close uuid[] default '{}') returns int language plpgsql security definer set search_path = public as $$
declare c adlg_campaign; st jsonb := p_state; arr jsonb := '[]'; b jsonb; mid uuid; na text; nb text; ph text := p_state ->> 'phase'; live boolean;
begin
  select * into c from adlg_campaign where id = p_id for update;
  if c.id is null or c.status <> 'play' or not adlg_campaign_member(p_id) then raise exception 'non autorizzato'; end if;
  if c.ver <> p_ver then raise exception 'adlg_cp_conflict'; end if;
  live := coalesce((c.rules ->> 'live')::boolean, false);
  update adlg_vmatch set status = 'expired' where campaign_id = p_id and id = any (p_close) and result is null and status in ('setup', 'invited');
  for b in select * from jsonb_array_elements(coalesce(st -> 'pending', '[]')) loop
    if live then b := (b - 'a' - 'b') || jsonb_build_object('a', (b -> 'a') - 'army', 'b', (b -> 'b') - 'army');
    elsif coalesce(b ->> 'match', '') = '' then
      select name into na from adlg_campaign_player where campaign_id = p_id and user_id = (b -> 'a' ->> 'f')::uuid;
      select name into nb from adlg_campaign_player where campaign_id = p_id and user_id = (b -> 'b' ->> 'f')::uuid;
      insert into adlg_vmatch (created_by, player_a, player_b, name_a, name_b, army_a, army_b, points, status, days, deadline, campaign_id, campaign_turn)
      values (auth.uid(), (b -> 'a' ->> 'f')::uuid, (b -> 'b' ->> 'f')::uuid, na, nb, b -> 'a' -> 'army', b -> 'b' -> 'army',
        greatest(coalesce((b -> 'a' -> 'army' ->> 'points')::int, 0), coalesce((b -> 'b' -> 'army' ->> 'points')::int, 0), 100), 'setup', 2, now() + interval '2 days', p_id, (st ->> 'turn')::int)
      returning id into mid;
      b := (b - 'a' - 'b') || jsonb_build_object('a', (b -> 'a') - 'army', 'b', (b -> 'b') - 'army', 'match', mid);
    end if;
    arr := arr || jsonb_build_array(b);
  end loop;
  st := jsonb_set(st, '{pending}', arr);
  update adlg_campaign set state = st, ver = ver + 1,
    deadline = case when ph = 'orders' then now() + make_interval(hours => c.turn_hours) when ph = 'battles' then now() + case when live then interval '14 days' else interval '2 days' end else null end,
    status = case when ph = 'over' then 'over' else status end,
    winner = case when ph = 'over' then nullif(st ->> 'win', '')::uuid else winner end,
    ended_at = case when ph = 'over' then now() else ended_at end
  where id = p_id;
  return c.ver + 1;
end $$;

-- albo d'oro: campagne concluse, per giocatore (solo per chi ha accesso alla Sfida)
create or replace function public.adlg_campaign_hall() returns jsonb language sql stable security definer set search_path = public as $$
  select case when adlg_sfida_ok() then jsonb_build_object(
    'players', (select coalesce(jsonb_agg(to_jsonb(q) order by q.won desc, q.conq desc, q.played), '[]') from (
      select max(p.name) as name, count(*)::int as played, (count(*) filter (where c.winner = p.user_id or (c.state -> 'winTeam') is not null and c.state -> 'winTeam' <> 'null' and c.state -> 'factions' -> p.user_id::text -> 'team' = c.state -> 'winTeam'))::int as won,
        coalesce(sum((c.state -> 'stats' -> p.user_id::text ->> 'conq')::int), 0)::int as conq, coalesce(sum((c.state -> 'stats' -> p.user_id::text ->> 'w')::int), 0)::int as bw, coalesce(sum((c.state -> 'stats' -> p.user_id::text ->> 'l')::int), 0)::int as bl
      from adlg_campaign_player p join adlg_campaign c on c.id = p.campaign_id where c.status = 'over' and c.state is not null group by p.user_id limit 100) q),
    'last', (select coalesce(jsonb_agg(to_jsonb(l) order by l.ended_at desc), '[]') from (
      select c.name, c.theme, c.ended_at, (select name from adlg_campaign_player where campaign_id = c.id and user_id = c.winner) as winner from adlg_campaign c where c.status = 'over' order by c.ended_at desc limit 10) l)) end; $$;

-- avvisi email: nuovo turno, battaglie al tavolo, fine, invito, messaggio privato
create or replace function public.adlg_campaign_hook(p_ev text, p_id uuid, p_user uuid default null, p_from uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select secret into k from adlg_hook where id = 1;
  if k is null then return; end if;
  perform net.http_post(url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/campaign-notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-adlg-hook', k),
    body := jsonb_build_object('ev', p_ev, 'id', p_id, 'user', p_user, 'from', p_from), timeout_milliseconds := 30000);
end $$;
create or replace function public.adlg_trg_campaign_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare ph text;
begin
  if tg_table_name = 'adlg_campaign_invite' then perform adlg_campaign_hook('invite', new.campaign_id, new.user_id); return new; end if;
  if tg_table_name = 'adlg_campaign_msg' then if new.to_user is not null then perform adlg_campaign_hook('msg', new.campaign_id, new.to_user, new.from_user); end if; return new; end if;
  if new.ver is not distinct from old.ver or new.status not in ('play', 'over') then return new; end if;
  ph := new.state ->> 'phase';
  if new.status = 'over' then perform adlg_campaign_hook('over', new.id);
  elsif ph = 'orders' then perform adlg_campaign_hook('turn', new.id);
  elsif ph = 'battles' and coalesce((new.rules ->> 'live')::boolean, false) then perform adlg_campaign_hook('live', new.id); end if; -- le partite della Sfida hanno già i loro avvisi
  return new;
end $$;
drop trigger if exists adlg_campaign_notify on public.adlg_campaign;
create trigger adlg_campaign_notify after update of ver on public.adlg_campaign for each row execute function public.adlg_trg_campaign_notify();
drop trigger if exists adlg_campaign_invite_notify on public.adlg_campaign_invite;
create trigger adlg_campaign_invite_notify after insert on public.adlg_campaign_invite for each row execute function public.adlg_trg_campaign_notify();
drop trigger if exists adlg_campaign_msg_notify on public.adlg_campaign_msg;
create trigger adlg_campaign_msg_notify after insert on public.adlg_campaign_msg for each row execute function public.adlg_trg_campaign_notify();

revoke execute on function public.adlg_campaign_hook(text, uuid, uuid, uuid), public.adlg_trg_campaign_notify() from public, anon, authenticated;
revoke execute on function public.adlg_campaign_msg_send(uuid, uuid, text), public.adlg_campaign_live_set(uuid, text, int, int), public.adlg_campaign_hall() from public, anon;
grant execute on function public.adlg_campaign_msg_send(uuid, uuid, text), public.adlg_campaign_live_set(uuid, text, int, int), public.adlg_campaign_hall() to authenticated;
