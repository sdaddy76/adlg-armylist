// Ricava la nazione dell'utente collegato dal suo indirizzo IP e la salva nel profilo.
// L'indirizzo IP non viene salvato: si conserva solo il codice del paese (es. "IT").
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return json({ error: "not authenticated" }, 401);

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  let cc = (req.headers.get("cf-ipcountry") || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === "XX") {
    cc = "";
    if (ip) {
      try {
        const r = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(4000) });
        if (r.ok) cc = String((await r.json()).country || "").toUpperCase();
      } catch (_) { /* servizio non raggiungibile: si riprova al prossimo accesso */ }
    }
  }
  if (!/^[A-Z]{2}$/.test(cc)) return json({ country: null });
  await admin.from("profiles").update({ country: cc, country_at: new Date().toISOString() }).eq("id", u.user.id);
  return json({ country: cc });
});
