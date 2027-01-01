-- Campagne: il creatore può scegliere la modalità con le risorse (legno, ferro, cibo); vale solo insieme alle regole avanzate
do $m$
declare d text; n text;
begin
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace = 'public'::regnamespace and proname = 'adlg_campaign_create';
  if d like '%''eco''%' then return; end if;
  n := replace(d, '''events'', coalesce(', '''eco'', coalesce((p_rules ->> ''eco'')::boolean, false) and coalesce((p_rules ->> ''plus'')::boolean, false), ''events'', coalesce(');
  if n = d then raise exception 'funzione inattesa'; end if;
  execute n;
end $m$;
