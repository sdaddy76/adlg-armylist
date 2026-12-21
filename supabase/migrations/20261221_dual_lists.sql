-- Tornei a doppia lista: l'organizzatore attiva dual_lists e ogni iscritto invia due liste (A e B) dello stesso esercito.
alter table public.tournaments add column if not exists dual_lists boolean not null default false;
alter table public.submissions add column if not exists list_no smallint not null default 1;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'submissions_list_no_chk') then
    alter table public.submissions add constraint submissions_list_no_chk check (list_no in (1, 2));
  end if;
end $$;

-- controllo all'invio: nei tornei a doppia lista le due liste devono essere dello stesso esercito
create or replace function public.adlg_sub_dual() returns trigger
language plpgsql security definer set search_path = public as $$
declare dual boolean; other int;
begin
  select coalesce(t.dual_lists, false) into dual from tournaments t where t.id = new.tournament_id;
  if not coalesce(dual, false) then new.list_no := 1; return new; end if;
  select s.list_id into other from submissions s
    where s.tournament_id = new.tournament_id and s.user_id = new.user_id and s.list_no <> new.list_no and s.review_status <> 'rejected'
    order by s.created_at desc limit 1;
  if other is not null and other <> new.list_id then
    raise exception 'adlg_dual_army: le due liste devono essere dello stesso esercito (#%)', other;
  end if;
  return new;
end $$;
drop trigger if exists trg_sub_dual on public.submissions;
create trigger trg_sub_dual before insert on public.submissions for each row execute function public.adlg_sub_dual();

-- semaforo: nei tornei a doppia lista servono entrambe le liste (A e B); con una sola lo stato è "partial"
create or replace function public.adlg_list_status(p_tournament uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with t as (select coalesce(dual_lists, false) dual from tournaments where id = p_tournament),
  lat as (
    select distinct on (p.id, s.list_no) p.id pid, s.list_no, s.review_status
    from tournament_players p join submissions s on s.tournament_id = p.tournament_id
      and (s.id = p.submission_id or (p.user_id is not null and s.user_id = p.user_id))
    where p.tournament_id = p_tournament order by p.id, s.list_no, s.created_at desc),
  agg as (select pid, count(*) n, bool_or(review_status = 'pending') pend, bool_or(review_status = 'rejected') rej, bool_and(review_status = 'approved') ok from lat group by pid)
  select coalesce(jsonb_object_agg(p.id,
    case when p.list_offline_at is not null then 'offline'
         when a.pid is null then 'missing'
         when (select dual from t) and a.n < 2 then 'partial'
         when a.rej then 'rejected' when a.pend then 'pending' when a.ok then 'approved' else 'pending' end), '{}'::jsonb)
  from tournament_players p left join agg a on a.pid = p.id
  where p.tournament_id = p_tournament and public.adlg_is_organizer(p_tournament);
$$;

-- elenco iscritti pubblico: con la doppia lista, approvato solo se lo sono entrambe
create or replace function public.adlg_tournament_entrants(p_tournament uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with t as (select * from tournaments where id = p_tournament),
  lat as (
    select distinct on (p.id, s.list_no) p.id pid, s.list_no, s.review_status, s.list_id
    from tournament_players p join submissions s on s.tournament_id = p.tournament_id
      and (s.id = p.submission_id or (p.user_id is not null and s.user_id = p.user_id))
    where p.tournament_id = p_tournament order by p.id, s.list_no, s.created_at desc),
  agg as (select pid, count(*) n, bool_and(review_status = 'approved') ok, min(list_id) list_id from lat group by pid),
  pl as (
    select p.id, p.name, p.elo_no, e.elo,
      case when p.list_offline_at is not null then 'approved'
           when a.pid is null or ((select coalesce(dual_lists, false) from t) and a.n < 2) then 'missing'
           when a.ok then 'approved' else 'pending' end st,
      coalesce(case when p.list_offline_at is not null then p.list_id end, a.list_id, p.list_id) list_id
    from tournament_players p
    left join adlg_elo e on e.player_no = p.elo_no
    left join agg a on a.pid = p.id
    where p.tournament_id = p_tournament and not p.dropped),
  vis as (select public.adlg_is_organizer(p_tournament) org,
    exists (select 1 from t where t.published and (t.entries_public or ((t.lists_closed or (t.lists_deadline is not null and t.lists_deadline < now()))
      and exists (select 1 from pl) and not exists (select 1 from pl where st <> 'approved')))) pub)
  select case when (select org or pub from vis) then jsonb_build_object('show', true, 'complete', not exists (select 1 from pl where st <> 'approved'),
      'players', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'elo_no', elo_no, 'elo', elo, 'list_id', case when st = 'approved' then list_id end) order by name) from pl), '[]'::jsonb))
    else jsonb_build_object('show', false) end;
$$;
