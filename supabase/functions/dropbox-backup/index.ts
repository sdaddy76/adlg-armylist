// Backup dei tornei su Dropbox.
// - link:   l'admin collega il suo account Dropbox (OAuth con PKCE: nessuna chiave segreta, solo l'App key pubblica)
// - unlink: l'admin scollega l'account
// - backup: un organizzatore/arbitro del torneo salva su Dropbox i dati del torneo (giocatori, partite, classifica, Excel ufficiale)
// I file finiscono nella cartella dell'app su Dropbox: /Apps/<nome app>/<torneo>/<data ora> - turno N.*
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const auth = req.headers.get("Authorization") || "";
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  let b: Record<string, any> = {}; try { b = await req.json(); } catch { /* vuoto */ }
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
    const { data: dbx } = await admin.from("adlg_dropbox").select("*").eq("id", 1).maybeSingle();
    if (!dbx) return json({ status: "not_linked" });
    const [{ data: t }, { data: pl }, { data: gm }] = await Promise.all([
      admin.from("tournaments").select("id,name,location,event_date,end_date,points,pairing,rules,list_mode,allowed_lists,period_from,period_to,team_size").eq("id", tid).single(),
      admin.from("tournament_players").select("id,name,first_name,last_name,club,team,list_id,units,elo_no,adjust,tiebreak,dropped").eq("tournament_id", tid).order("name"),
      admin.from("tournament_games").select("id,round,table_no,p1,p2,r1,units1,units2,loss1,loss2,gen1,gen2,camp1,camp2,bye_pts,updated_at").eq("tournament_id", tid).order("round").order("table_no")]);
    if (!t) return json({ error: "torneo" }, 404);
    const round = Number(b.round) || Math.max(0, ...(gm || []).map((g) => g.round));
    const core = { tournament: t, players: pl || [], games: gm || [] };
    const hash = await sha(JSON.stringify(core) + JSON.stringify(b.standings || null));
    if (!b.force) { const { data: last } = await admin.from("adlg_backup_log").select("hash").eq("tournament_id", tid).eq("ok", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (last && last.hash === hash) return json({ status: "unchanged" }); }
    const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 16).replace(":", ".");
    const base = b.final ? `/${safe(t.name)}/FINALE ${stamp} - classifica finale e tutti i turni` : `/${safe(t.name)}/${stamp} - turno ${round}${b.reason ? " - " + safe(b.reason) : ""}`;
    const enc = new TextEncoder();
    try {
      const tok = await accessToken(dbx.app_key, dbx.refresh_token);
      const full = { saved_at: new Date().toISOString(), saved_by: u.user.email, final: !!b.final, round, reason: b.reason || null, ...core, standings: b.standings || null };
      const p1 = await upload(tok, base + ".json", enc.encode(JSON.stringify(full, null, 1)));
      if (b.standings_csv) await upload(tok, base + " - classifica.csv", enc.encode("\ufeff" + String(b.standings_csv)));
      if (b.games_csv) await upload(tok, base + " - turni e punteggi.csv", enc.encode("\ufeff" + String(b.games_csv)));
      if (b.xlsx_b64) await upload(tok, base + " - Excel ADLG.xlsx", Uint8Array.from(atob(String(b.xlsx_b64)), (c) => c.charCodeAt(0)));
      await admin.from("adlg_backup_log").insert({ tournament_id: tid, round, reason: b.reason || null, path: p1, hash, ok: true });
      return json({ status: "ok", path: p1 });
    } catch (e) {
      await admin.from("adlg_backup_log").insert({ tournament_id: tid, round, reason: b.reason || null, ok: false, error: String((e as Error).message || e).slice(0, 300) });
      return json({ status: "error", error: String((e as Error).message || e) }, 502);
    }
  }
  return json({ error: "action" }, 400);
});
