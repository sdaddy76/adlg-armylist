// Tornei ufficiali ADLG (artdelaguerre.fr → statistics/events) con la loro posizione sulla mappa.
//  { sync: true }        → riscarica l'elenco dei tornei (al più ogni 6 giorni, o sempre dal cron settimanale)
//  { batch: true }       → cerca la posizione dei prossimi tornei che ancora non ce l'hanno (cron ogni 10 minuti)
//  { ids: [1200, …] }    → restituisce quei tornei e, se manca, ne cerca la posizione
//                          con Open-Meteo dal nome del torneo e dal paese; se non trova la città usa il centro del paese)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SRC = "https://www.artdelaguerre.fr/adlg/v3/?/en/statistics/events";
const UA = "adlg-armylist/1.0 (https://adlg-armylist.vercel.app)";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (h: string) =>
  h.replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/\s+/g, " ").trim();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parse(html: string) {
  const rows: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<tr>(.*?)<\/tr>/gs)) {
    const td = [...m[1].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((x) => text(x[1]));
    // TRN_ID, Type, Tournament, Theme, Country, Date, TRN_DAT, Value, Players, Rounds, link
    if (td.length < 10) continue;
    const id = parseInt(td[0], 10); if (!id) continue;
    rows.push({ trn_id: id, kind: td[1] || null, name: td[2] || null, theme: td[3] || null, country: td[4] || null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(td[5]) ? td[5] : null, players: parseInt(td[8], 10) || null, rounds: parseInt(td[9], 10) || null });
  }
  return rows;
}

const STOP = new Set(["TOURNAMENT", "TOURNOI", "TORNEO", "TURNIER", "TORNEIO", "OPEN", "CLASSIC", "CLASSICAL", "CHAMPIONSHIP", "CHAMPIONNAT", "CAMPIONATO",
  "CAMPEONATO", "NATIONAL", "NATIONALS", "NATIONALE", "INTERNATIONAL", "WORLDS", "WORLD", "CUP", "COUPE", "COPPA", "COPA", "ADLG", "EDITION", "THE", "OF", "DE", "DU",
  "DES", "LA", "LE", "LES", "DI", "DEL", "AND", "ET", "MM", "PLAYERS", "PLAYER", "TEAM", "TEAMS", "DOUBLES", "SINGLES", "ANCIENT", "MEDIEVAL", "FEUDAL", "AGES", "AGE",
  "PERIOD", "THEME", "THEMED", "CHALLENGE", "TROPHY", "TROPHEE", "MASTERS", "GRAND", "PRIX", "GP", "DAY", "WEEKEND", "MINI", "CLUB", "LEAGUE", "LIGUE", "LEGA", "ROUND", "FINAL",
  "FINALE", "BATTLE", "BATTLES", "WAR", "WARS", "WARGAMES", "WARGAME", "SHOW", "CONVENTION", "FESTIVAL", "EVENT", "AMERICAS", "EUROPEAN", "EURO", "ONLINE", "VIRTUAL",
  "KING", "KINGS", "QUEEN", "NORTH", "SOUTH", "EAST", "WEST", "ELEPHANT", "BAYOU", "GERMAN", "FRENCH", "ITALIAN", "SPANISH", "BRITISH", "ENGLISH", "SCOTTISH", "IRISH",
  "AUSTRALIAN", "AMERICAN", "TROIS", "PAGODES", "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
  "SPRING", "SUMMER", "AUTUMN", "WINTER", "ATTACK", "HISTORICON", "CODGERS", "DEVONIAN", "NEW", "YEAR", "ROYAL", "OLD", "BIG", "LITTLE", "GREAT", "SMALL", "CLASSIQUE", "TORNEIO",
  "IMPERIAL", "EMPIRE", "LEGION", "LEGIONS", "KNIGHTS", "SAMURAI", "VIKING", "VIKINGS", "ROMAN", "ROMANS", "GREEK", "CELTIC", "ARMIES", "ARMY", "HOSTS", "QUALIFIER", "SERIES"]);
function words(name: string) {
  return String(name || "").toUpperCase().replace(/\d+MM\b/g, " ").replace(/[^A-ZÀ-ÖØ-Ý' -]/g, " ").split(/[\s-]+/)
    .map((w) => w.replace(/^'+|'+$/g, "")).filter((w) => w.length > 2 && !STOP.has(w) && !/^P\d$/.test(w));
}
// geocodifica con Open-Meteo (senza chiave): la città più popolosa con quel nome nel paese del torneo
const ALIAS: Record<string, string> = { "great britain": "united kingdom", england: "united kingdom", scotland: "united kingdom", wales: "united kingdom",
  "northern ireland": "united kingdom", uk: "united kingdom", usa: "united states", "united states of america": "united states", holland: "netherlands",
  "czech republic": "czechia", russia: "russia", italia: "italy", espana: "spain", "españa": "spain", deutschland: "germany", belgique: "belgium", belgie: "belgium",
  suisse: "switzerland", schweiz: "switzerland", svizzera: "switzerland", nederland: "netherlands", "österreich": "austria", polska: "poland", "hellas": "greece" };
const cn = (c: string) => { const x = String(c || "").toLowerCase().trim(); return ALIAS[x] || x; };
async function city(name: string, country: string) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`, { headers: { "User-Agent": UA } });
  if (!r.ok) return null; const d = await r.json().catch(() => ({}));
  const res = (d.results || []).filter((x: Record<string, unknown>) => (!country || cn(String(x.country || "")) === cn(country)) && /^PPL/.test(String(x.feature_code || "")));
  res.sort((a: Record<string, number>, b: Record<string, number>) => (b.population || 0) - (a.population || 0));
  return res[0] ? { lat: +res[0].latitude, lng: +res[0].longitude, type: "city", pop: +res[0].population || 0 } : null;
}
// centro approssimato dei paesi dove si gioca di più (se la città non si trova)
const CENTER: Record<string, [number, number]> = { scotland: [56.6, -4.2], england: [52.6, -1.5], wales: [52.3, -3.7], "northern ireland": [54.6, -6.7], france: [46.6, 2.4], "united kingdom": [53.5, -1.8], italy: [42.8, 12.6], spain: [40.2, -3.6], germany: [51.1, 10.4],
  belgium: [50.6, 4.6], netherlands: [52.2, 5.5], switzerland: [46.8, 8.2], austria: [47.6, 14.1], portugal: [39.6, -8.0], "united states": [39.8, -98.6], canada: [56, -96],
  australia: [-25.3, 133.8], "new zealand": [-41.5, 172.8], ireland: [53.2, -8.1], poland: [52.1, 19.4], czechia: [49.8, 15.5], sweden: [62.2, 15.6], denmark: [56.0, 9.6],
  norway: [61.4, 9.0], finland: [63.2, 26.2], greece: [39.1, 22.0], hungary: [47.2, 19.4], romania: [45.9, 24.9], russia: [56, 38], argentina: [-34.6, -64.0], brazil: [-14.2, -51.9],
  mexico: [23.6, -102.5], chile: [-33.4, -70.6], luxembourg: [49.8, 6.1], slovenia: [46.1, 14.8], croatia: [45.1, 15.2], serbia: [44.0, 20.9], ukraine: [49.0, 31.3],
  "south africa": [-30.6, 22.9], japan: [36.2, 138.3], israel: [31.0, 34.9], turkey: [39.0, 35.2], andorra: [42.5, 1.6], monaco: [43.74, 7.42], malta: [35.9, 14.4] };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const b = await req.json().catch(() => ({}));
  const out: Record<string, unknown> = {};
  // elenco dei tornei
  const { data: last } = await admin.from("adlg_events").select("synced_at").order("synced_at", { ascending: false }).limit(1).maybeSingle();
  const age = last ? Date.now() - new Date(last.synced_at).getTime() : Infinity;
  if ((b.sync && age > 3600e3) || age > 6 * 86400e3) {
    const r = await fetch(SRC, { headers: { "User-Agent": UA } });
    if (r.ok) {
      const rows = parse(await r.text()); const now = new Date().toISOString(); rows.forEach((x) => (x.synced_at = now));
      for (let i = 0; i < rows.length; i += 500) await admin.from("adlg_events").upsert(rows.slice(i, i + 500), { onConflict: "trn_id", ignoreDuplicates: false });
      out.synced = rows.length;
    } else out.sync_error = `HTTP ${r.status}`;
  }
  // posizioni dei tornei chiesti (o, con { batch: true }, dei prossimi tornei ancora senza posizione)
  let ids = (Array.isArray(b.ids) ? b.ids : []).map((x: unknown) => parseInt(String(x), 10)).filter(Boolean).slice(0, 400);
  if (b.batch && !ids.length) {
    const { data: todo } = await admin.from("adlg_events").select("trn_id").is("lat", null).is("geo_at", null).order("date", { ascending: false }).limit(35);
    ids = (todo || []).map((x) => x.trn_id);
    if (!ids.length) return json({ status: "ok", ...out, pending: 0 });
  }
  if (ids.length) {
    const { data: ev } = await admin.from("adlg_events").select("*").in("trn_id", ids);
    let budget = 150; const t0 = Date.now();
    for (const e of (ev || []).filter((x) => x.lat == null && !x.geo_at)) {
      if (budget <= 0 || Date.now() - t0 > 45000) break;
      let hit: { lat: number; lng: number; type: string } | null = null, q = "", exact = false;
      const w = words(e.name);
      const tries = [...w.slice(0, 4), w.slice(0, 2).join(" ")].filter((x, i, a) => x && a.indexOf(x) === i);
      // si provano le parole del nome e si tiene la città più popolosa trovata (scarta i nomi che non sono luoghi)
      let best: { lat: number; lng: number; type: string; pop: number } | null = null;
      for (const t of tries) {
        if (budget-- <= 0) break; const h = await city(t, e.country || ""); await sleep(150);
        if (h && h.pop >= 800 && (!best || h.pop > best.pop)) { best = h; q = t; }
      }
      if (best) { hit = best; exact = true; }
      const cc = e.country ? CENTER[String(e.country).toLowerCase().trim()] || CENTER[cn(e.country)] : null;
      if (!hit && cc) { const c = cc; hit = { lat: c[0], lng: c[1], type: "country" }; q = e.country; }
      const upd = { lat: hit ? hit.lat : null, lng: hit ? hit.lng : null, geo_q: q || null, geo_exact: exact, geo_at: new Date().toISOString() };
      await admin.from("adlg_events").update(upd).eq("trn_id", e.trn_id); Object.assign(e, upd);
    }
    if (!b.batch) out.events = ev || [];
    out.pending = (ev || []).filter((x) => x.lat == null && !x.geo_at).length;
  }
  return json({ status: "ok", ...out });
});
