// Paese del visitatore (codice a 2 lettere) per le statistiche di visita.
// Pubblica e senza accesso, come la registrazione delle visite: legge solo l'intestazione del paese
// aggiunta dalla rete (cf-ipcountry). L'indirizzo IP non viene letto né salvato.
// Pubblicata con verify_jwt = false.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
Deno.serve((req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const cc = (req.headers.get("cf-ipcountry") || "").toUpperCase();
  const country = /^[A-Z]{2}$/.test(cc) && cc !== "XX" && cc !== "T1" ? cc : null;
  return new Response(JSON.stringify({ country }), { headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
});
