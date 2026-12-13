// Storico ufficiale di un giocatore dal sito ADLG (artdelaguerre.fr → statistics/player/<n°>):
// legge le tabelle della pagina (tornei giocati nel mondo, eserciti, piazzamenti…) e le tiene in cache 7 giorni.
// Non conosce in anticipo le colonne: restituisce intestazioni e righe come testo.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (h: string) =>
  h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ").trim();

function parse(html: string) {
  const tables: { title: string; head: string[]; rows: string[][] }[] = [];
  let last = 0;
  for (const m of html.matchAll(/<table[^>]*>(.*?)<\/table>/gs)) {
    const before = html.slice(last, m.index); last = (m.index || 0) + m[0].length;
    const hs = [...before.matchAll(/<h[1-5][^>]*>(.*?)<\/h[1-5]>/gs)]; const title = hs.length ? text(hs[hs.length - 1][1]) : "";
    const head = [...m[1].matchAll(/<th[^>]*>(.*?)<\/th>/gs)].map((x) => text(x[1]));
    const rows: string[][] = [];
    for (const r of m[1].matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)) {
      const td = [...r[1].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((x) => text(x[1]));
      if (td.length && td.some(Boolean)) rows.push(td.slice(0, 20));
      if (rows.length >= 400) break;
    }
    if (rows.length) tables.push({ title: title.slice(0, 120), head: head.slice(0, 20), rows });
    if (tables.length >= 8) break;
  }
  return tables;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let no = 0;
  try { no = parseInt((await req.json()).player_no, 10); } catch (_) { /* */ }
  if (!no || no < 1 || no > 10000000) return json({ status: "error", error: "player_no" }, 400);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: c } = await admin.from("adlg_elo_player").select("data, fetched_at").eq("player_no", no).maybeSingle();
  const age = c ? Date.now() - new Date(c.fetched_at).getTime() : Infinity;
  const fresh = c && (c.data?.status === "ok" ? age < 7 * 86400e3 : age < 86400e3);
  if (fresh) return json({ ...c!.data, cached: true, fetched_at: c!.fetched_at });
  const url = `https://www.artdelaguerre.fr/adlg/v3/?/en/statistics/player/${no}`;
  let out: Record<string, unknown>;
  try {
    const r = await fetch(url, { headers: { "User-Agent": "adlg-armylist (player stats)" } });
    if (!r.ok) out = { status: "none", url, error: `HTTP ${r.status}` };
    else { const tables = parse(await r.text()); out = tables.length ? { status: "ok", url, tables } : { status: "none", url }; }
  } catch (e) { out = { status: "none", url, error: String(e).slice(0, 200) }; }
  const now = new Date().toISOString();
  await admin.from("adlg_elo_player").upsert({ player_no: no, data: out, fetched_at: now }, { onConflict: "player_no" });
  return json({ ...out, fetched_at: now });
});
