// Backup dei tornei su Dropbox.
// - link:   l'admin collega il suo account Dropbox (OAuth con PKCE: nessuna chiave segreta, solo l'App key pubblica)
// - unlink: l'admin scollega l'account
// - backup:  un organizzatore/arbitro del torneo salva su Dropbox i dati del torneo (giocatori, partite, classifica, Excel ufficiale)
// - auto:    lo chiama il database quando un turno ha tutti i risultati (classifica, iscritti, risultati)
// - restore: l'admin rimette un torneo com'era in un backup (prima salva lo stato attuale)
// I file finiscono nella cartella dell'app su Dropbox: /Apps/<nome app>/<torneo>/<data ora> - turno N.*
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import "./tourney.js"; // stesse regole di punteggio e classifica del sito
const TY = (globalThis as any).ADLG_TOURNEY;

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const safe = (s: string) => String(s || "torneo").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

async function accessToken(appKey: string, refresh: string) {
  const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh, client_id: appKey }) });
  const j = await r.json(); if (!r.ok || !j.access_token) throw new Error("dropbox token: " + (j.error_description || j.error || r.status)); return j.access_token as string;
}
async function upload(tok: string, path: string, data: Uint8Array) {
  const r = await fetch("https://content.dropboxapi.com/2/files/upload", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/octet-stream",
    "Dropbox-API-Arg": JSON.stringify({ path, mode: "add", autorename: true, mute: true }).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")) }, body: data });
  if (!r.ok) throw new Error("dropbox upload: " + (await r.text()).slice(0, 200));
  return (await r.json()).path_display as string;
}
async function download(tok: string, path: string) {
  const r = await fetch("https://content.dropboxapi.com/2/files/download", { method: "POST", headers: { Authorization: "Bearer " + tok,
    "Dropbox-API-Arg": JSON.stringify({ path }).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")) } });
  if (!r.ok) throw new Error("dropbox download: " + (await r.text()).slice(0, 200));
  return await r.text();
}
const csvOf = (rows: unknown[][]) => rows.map((l) => l.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
const resTxt = (r: string) => r === "W" ? "1-0" : r === "L" ? "0-1" : r === "D" ? "½-½" : "";
// classifica, iscritti e risultati calcolati qui, con le regole del sito
function build(t: any, pl: any[], gm: any[]) {
  const p = t.pairing || {}; const opts = { mode: p.mode || "fixed", byePts: p.bye == null ? 60 : +p.bye };
  const rows = TY.standings(pl, gm, opts); const maxR = Math.max(0, ...gm.map((g) => g.round));
  const R = Array.from({ length: maxR }, (_, i) => i + 1);
  const standings = rows.map((r: any) => ({ rank: r.rank, id: r.p.id, name: r.p.name, total: r.total, opp: r.oppScore, W: r.W, D: r.D, L: r.L }));
  const standings_csv = csvOf([["#", "Giocatore", "ID ADLG", "Club", "Lista", "Punti", "Punti avversari", "V", "P", "S", ...R.map((k) => "T" + k)]]
    .concat(rows.map((r: any) => [r.rank, r.p.name, r.p.elo_no || "", r.p.club || "", r.p.list_id ? "#" + r.p.list_id : "", r.total, r.oppScore, r.W, r.D, r.L,
      ...R.map((k) => { const x = r.rounds[k]; return x && !x.pending ? x.pts : ""; })])));
  const players_csv = csvOf([["Giocatore", "Nome", "Cognome", "ID ADLG", "Club", "Squadra", "Lista", "Unità", "Ritirato"]]
    .concat(pl.map((x) => [x.name, x.first_name || "", x.last_name || "", x.elo_no || "", x.club || "", x.team || "", x.list_id ? "#" + x.list_id : "", x.units || "", x.dropped ? "sì" : ""])));
  const S: Record<string, any> = {}; rows.forEach((r: any) => (S[r.p.id] = r)); const N = (id: string) => (pl.find((x) => x.id === id) || {}).name || "";
  const E = (id: string) => (pl.find((x) => x.id === id) || {}).elo_no || "";
  const games_csv = csvOf([["Turno", "Tavolo", "Giocatore 1", "ID 1", "Giocatore 2", "ID 2", "Risultato", "Perdite 1", "Perdite 2", "Punti 1", "Punti 2"]]
    .concat([...gm].sort((a, b) => a.round - b.round || (a.table_no || 99) - (b.table_no || 99)).map((g) => {
      const a = S[g.p1]?.rounds[g.round], b = g.p2 ? S[g.p2]?.rounds[g.round] : null;
      return [g.round, g.table_no || "", N(g.p1), E(g.p1), g.p2 ? N(g.p2) : "BYE", g.p2 ? E(g.p2) : "", g.p2 ? resTxt(g.r1) : "BYE", g.loss1 ?? "", g.loss2 ?? "",
        a && !a.pending ? a.pts : "", b && !b.pending ? b.pts : ""]; })));
  return { standings, standings_csv, players_csv, games_csv };
}
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");

async function doBackup(admin: any, tid: string, b: Record<string, any>, who: string): Promise<Response> {
    if (!tid) return json({ error: "tournament_id" }, 400);
    const { data: dbx } = await admin.from("adlg_dropbox").select("*").eq("id", 1).maybeSingle();
    if (!dbx) return json({ status: "not_linked" });
    const [{ data: t }, { data: pl }, { data: gm }] = await Promise.all([
      admin.from("tournaments").select("id,name,location,event_date,end_date,points,pairing,rules,list_mode,allowed_lists,period_from,period_to,team_size").eq("id", tid).single(),
      admin.from("tournament_players").select("id,name,first_name,last_name,club,team,list_id,units,elo_no,adjust,tiebreak,dropped").eq("tournament_id", tid).order("name"),
      admin.from("tournament_games").select("id,round,table_no,p1,p2,r1,units1,units2,loss1,loss2,gen1,gen2,camp1,camp2,bye_pts,live,updated_at").eq("tournament_id", tid).order("round").order("table_no")]);
    if (!t) return json({ error: "torneo" }, 404);
    const round = Number(b.round) || Math.max(0, ...(gm || []).map((g) => g.round));
    const core = { tournament: t, players: pl || [], games: gm || [] };
    const hash = await sha(JSON.stringify({ t: core.tournament, p: core.players, g: core.games.map(({ updated_at, live, ...g }: any) => g) }));
    const out = build(t, core.players, core.games);
    if (!b.force) { const { data: last } = await admin.from("adlg_backup_log").select("hash").eq("tournament_id", tid).eq("ok", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (last && last.hash === hash) return json({ status: "unchanged" }); }
    const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 16).replace(":", ".");
    const base = b.final ? `/${safe(t.name)}/FINALE ${stamp} - classifica finale e tutti i turni` : `/${safe(t.name)}/${stamp} - turno ${round}${b.reason ? " - " + safe(b.reason) : ""}`;
    const enc = new TextEncoder();
    try {
      const tok = await accessToken(dbx.app_key, dbx.refresh_token);
      const full = { saved_at: new Date().toISOString(), saved_by: who, final: !!b.final, round, reason: b.reason || null, ...core, standings: out.standings };
      const p1 = await upload(tok, base + ".json", enc.encode(JSON.stringify(full, null, 1)));
      await upload(tok, base + " - classifica.csv", enc.encode("\ufeff" + String(b.standings_csv || out.standings_csv)));
      await upload(tok, base + " - iscritti.csv", enc.encode("\ufeff" + out.players_csv));
      await upload(tok, base + " - turni e punteggi.csv", enc.encode("\ufeff" + String(b.games_csv || out.games_csv)));
      if (b.xlsx_b64) await upload(tok, base + " - Excel ADLG.xlsx", Uint8Array.from(atob(String(b.xlsx_b64)), (c) => c.charCodeAt(0)));
      await admin.from("adlg_backup_log").insert({ tournament_id: tid, round, reason: b.reason || null, path: p1, hash, ok: true });
      return json({ status: "ok", path: p1 });
    } catch (e) {
      await admin.from("adlg_backup_log").insert({ tournament_id: tid, round, reason: b.reason || null, ok: false, error: String((e as Error).message || e).slice(0, 300) });
      return json({ status: "error", error: String((e as Error).message || e) }, 502);
    }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let b: Record<string, any> = {}; try { b = await req.clone().json(); } catch { /* vuoto */ }
  // chiamata del database: turno completo
  if (b.action === "auto") {
    const k = req.headers.get("x-adlg-hook") || ""; const { data: h } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
    if (!k || !h || k !== h.secret) return json({ error: "unauthorized" }, 401);
    return doBackup(admin, String(b.tournament_id || ""), { round: b.round, reason: `turno ${b.round} completo` }, "automatico");
  }
  const auth = req.headers.get("Authorization") || "";
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const isAdmin = async () => !!(await asUser.rpc("adlg_is_admin")).data;

  if (b.action === "link") {
    if (!(await isAdmin())) return json({ error: "forbidden" }, 403);
    if (!b.app_key || !b.code || !b.verifier || !b.redirect_uri) return json({ error: "missing" }, 400);
    const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code: b.code, client_id: b.app_key, code_verifier: b.verifier, redirect_uri: b.redirect_uri }) });
    const j = await r.json(); if (!r.ok || !j.refresh_token) return json({ error: j.error_description || j.error || "token" }, 400);
    let account = null; try { const a = await fetch("https://api.dropboxapi.com/2/users/get_current_account", { method: "POST", headers: { Authorization: "Bearer " + j.access_token } });
      const aj = await a.json(); account = [aj?.name?.display_name, aj?.email].filter(Boolean).join(" · "); } catch { /* facoltativo */ }
    const { error } = await admin.from("adlg_dropbox").upsert({ id: 1, app_key: b.app_key, refresh_token: j.refresh_token, account_name: account, linked_by: u.user.id, linked_at: new Date().toISOString() });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, account });
  }
  if (b.action === "unlink") {
    if (!(await isAdmin())) return json({ error: "forbidden" }, 403);
    await admin.from("adlg_dropbox").delete().eq("id", 1); return json({ ok: true });
  }
  if (b.action === "backup") {
    const tid = String(b.tournament_id || ""); if (!tid) return json({ error: "tournament_id" }, 400);
    if (!(await asUser.rpc("adlg_is_organizer", { p_tournament: tid })).data) return json({ error: "forbidden" }, 403);
    return doBackup(admin, tid, b, u.user.email || "");
  }
  if (b.action === "restore") {
    if (!(await isAdmin())) return json({ error: "forbidden" }, 403);
    const { data: lg } = await admin.from("adlg_backup_log").select("*").eq("id", Number(b.log_id) || 0).maybeSingle();
    if (!lg || !lg.ok || !/\.json$/.test(lg.path || "")) return json({ error: "backup" }, 404);
    const { data: dbx } = await admin.from("adlg_dropbox").select("*").eq("id", 1).maybeSingle();
    if (!dbx) return json({ status: "not_linked" });
    let snap: any;
    try { snap = JSON.parse(await download(await accessToken(dbx.app_key, dbx.refresh_token), lg.path)); }
    catch (e) { return json({ status: "error", error: String((e as Error).message || e) }, 502); }
    if (!snap || snap.tournament?.id !== lg.tournament_id || !Array.isArray(snap.players) || !Array.isArray(snap.games)) return json({ status: "error", error: "backup non valido" }, 400);
    // prima di toccare i dati salva lo stato attuale, così il ripristino si può annullare
    const pre = await doBackup(admin, lg.tournament_id, { reason: "prima del ripristino", force: true }, u.user.email || "");
    if ((await pre.clone().json()).status !== "ok") return json({ status: "error", error: "backup di sicurezza non riuscito: ripristino annullato" }, 502);
    const { data: n, error } = await admin.rpc("adlg_restore_backup", { p_tournament: lg.tournament_id, p_players: snap.players, p_games: snap.games });
    if (error) return json({ status: "error", error: error.message }, 500);
    await admin.from("adlg_backup_log").insert({ tournament_id: lg.tournament_id, round: lg.round, reason: "ripristinato il backup del " + new Date(lg.created_at).toLocaleString("it-IT", { timeZone: "Europe/Rome" }).slice(0, 17), ok: true, hash: "restore" });
    return json({ status: "ok", ...n });
  }
  return json({ error: "action" }, 400);
});
