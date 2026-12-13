// Aggiorna la tabella adlg_elo dal ranking ufficiale ADLG (artdelaguerre.fr → statistics/players)
// e riabbina i giocatori dei tornei e gli utenti non scelti a mano.
// Chiunque può chiederlo, ma si scarica davvero solo se l'ultimo aggiornamento ha più di 20 ore
// (1 ora se si chiede l'ELO di un giocatore che si sta registrando: { player_no });
// un admin (token nell'header Authorization) può forzarlo con { force: true }.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SRC = "https://www.artdelaguerre.fr/adlg/v3/?/en/statistics/players";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (h: string) =>
  h.replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ").trim();

function parse(html: string) {
  const rows: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<tr>(.*?)<\/tr>/gs)) {
    const td = [...m[1].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((x) => text(x[1]));
    // Ranking, Elo, data, Nome, Cognome, Club, Paese, N° giocatore, -, -, -, Partite, Titolo
    if (td.length < 12) continue;
    const no = parseInt(td[7], 10), elo = parseInt(td[1], 10);
    if (!no || !elo) continue;
    rows.push({ player_no: no, elo, rank: parseInt(td[0], 10) || null, first_name: td[3] || null, last_name: td[4] || null,
      club: td[5] && td[5] !== "-" ? td[5] : null, country: td[6] || null, games: parseInt(td[11], 10) || null, title: td[12] || null });
  }
  return rows;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let force = false, playerNo = 0;
  try { const b = await req.json(); force = !!b.force; playerNo = parseInt(b.player_no, 10) || 0; } catch (_) { /* corpo vuoto */ }
  if (force) {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    const { data: p } = u?.user ? await admin.from("profiles").select("is_admin").eq("id", u.user.id).maybeSingle() : { data: null };
    if (!p?.is_admin) force = false;
  }
  const { data: last } = await admin.from("adlg_elo").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const age = last ? Date.now() - new Date(last.updated_at).getTime() : Infinity;
  // un giocatore che si registra e sceglie il suo numero: ELO riscaricato se più vecchio di un'ora
  const one = async (extra: Record<string, unknown>) => {
    if (!playerNo) return json(extra);
    const { data: p } = await admin.from("adlg_elo").select("player_no, elo, first_name, last_name, club, country, games, updated_at").eq("player_no", playerNo).maybeSingle();
    return json({ ...extra, player: p });
  };
  if (!force && age < (playerNo ? 3600e3 : 20 * 3600e3)) return one({ status: "fresh", updated_at: last?.updated_at });

  const r = await fetch(SRC, { headers: { "User-Agent": "adlg-armylist (ELO sync)" } });
  if (!r.ok) return json({ status: "error", error: `HTTP ${r.status}` }, 502);
  const rows = parse(await r.text());
  if (rows.length < 100) return json({ status: "error", error: `solo ${rows.length} righe lette` }, 502);
  const now = new Date().toISOString();
  rows.forEach((x) => (x.updated_at = now));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await admin.from("adlg_elo").upsert(rows.slice(i, i + 500), { onConflict: "player_no" });
    if (error) return json({ status: "error", error: error.message }, 500);
  }
  const { data: rematched, error: e2 } = await admin.rpc("adlg_elo_rematch");
  return one({ status: "ok", players: rows.length, rematched, error: e2?.message, updated_at: now });
});
