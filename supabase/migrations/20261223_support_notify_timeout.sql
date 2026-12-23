-- avviso assistenza: timeout 30 s (WhatsApp + Telegram + email richiedono più dei 5 s predefiniti di pg_net)
CREATE OR REPLACE FUNCTION public.adlg_support_notify()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare k text;
begin
  select secret into k from adlg_hook where id = 1;
  if k is null then return new; end if;
  perform net.http_post(
    url := 'https://zqhyoxayjeffffbxesww.supabase.co/functions/v1/support-notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-adlg-hook', k),
    body := jsonb_build_object('id', new.id),
    timeout_milliseconds := 30000);
  return new;
end $function$;
