-- le regole di lettura (RLS) dei tornei usano adlg_is_admin(): senza questo permesso
-- chi non è registrato riceveva "permission denied" e non vedeva nessun torneo.
-- Per un visitatore anonimo la funzione restituisce semplicemente false.
grant execute on function public.adlg_is_admin() to anon;
