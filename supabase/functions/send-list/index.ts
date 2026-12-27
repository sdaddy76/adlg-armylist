// Invia un'armylist al list checker del torneo via SMTP (porta 465 SSL), con il foglio Excel ADLG allegato.
// Segreti richiesti: SMTP_HOST, SMTP_PORT (465), SMTP_USER, SMTP_PASS, SMTP_FROM (es. "ADLG Armylist <tornei@fiw.it>")
// Chi può chiamarla:
//  - il giocatore, per il proprio invio ({ submission_id });
//  - un admin, per rimandare al list checker la lista di un iscritto ({ player_id, resend: true }).
//    L'admin non riceve il contenuto della lista: lo legge solo questa funzione per spedirlo al list checker.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";
import JSZip from "npm:jszip@3.10.1";
import { DOMParser, XMLSerializer } from "npm:@xmldom/xmldom@0.8.10";
import { Buffer } from "node:buffer";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const SITE = "https://adlg-armylist.vercel.app/";

// ---------- foglio Excel: stesso codice del sito (js/xlsxexport.js), eseguito qui con xmldom e JSZip ----------
let CODE: Promise<{ i18n: string; engine: string; xlsx: string; lists: string }> | null = null;
const loadCode = () => CODE ||= (async () => {
  const get = async (p: string) => { const r = await fetch(SITE + p); if (!r.ok) throw new Error(p + " " + r.status); return await r.text(); };
  const [i18n, engine, xlsx, lists] = await Promise.all([get("js/i18n.js"), get("js/engine.js"), get("js/xlsxexport.js"), get("data/lists.json")]);
  return { i18n, engine, xlsx, lists };
})().catch((e) => { CODE = null; throw e; });

// deno-lint-ignore no-explicit-any
async function buildXlsx(army: any, player: string): Promise<{ bytes: Uint8Array; warn: string[] } | null> {
  const c = await loadCode();
  // le NodeList di xmldom si possono scorrere come nel browser ([...lista])
  const probe = new DOMParser().parseFromString("<a><b/></a>", "application/xml");
  // deno-lint-ignore no-explicit-any
  for (const l of [probe.getElementsByTagName("b"), probe.getElementsByTagNameNS("*", "b"), (probe as any).documentElement.childNodes]) {
    const pr = Object.getPrototypeOf(l); if (!pr[Symbol.iterator]) pr[Symbol.iterator] = function* () { for (let i = 0; i < this.length; i++) yield this.item(i); };
  }
  // deno-lint-ignore no-explicit-any
  const win: any = {}; const mod = { exports: {} as any };
  new Function("window", c.i18n)(win);
  new Function("module", "window", c.engine)(mod, win);
  const A = mod.exports; const I = win.I18N; A.setI18n(I.M.it);
  const LISTS = A.registerAllyTables(JSON.parse(c.lists));
  if (!army || !LISTS[army.list]) return null;
  // deno-lint-ignore no-explicit-any
  const w2: any = { JSZip };
  const fetchRel = (u: string) => fetch(/^https?:/.test(u) ? u : SITE + u);
  new Function("window", "fetch", "DOMParser", "XMLSerializer", c.xlsx)(w2, fetchRel, DOMParser, XMLSerializer);
  const T = (k: string, p?: Record<string, unknown>) => I.fmt(I.M.it[k] || k, p);
  // deno-lint-ignore no-explicit-any
  const ctx = { army, LISTS, A, listOf: (cc: any) => LISTS[cc.ally ? cc.ally.list : army.list], troopName: (it: any) => it.troop, upName: (n: string) => n,
    // deno-lint-ignore no-explicit-any
    listName: (L: any) => L.name, T, armyName: "", player };
  const { blob, warn } = await w2.ADLG_XLSX.exportArmy(ctx);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), warn };
}
// deno-lint-ignore no-explicit-any
const fileName = (army: any, t: any, player: string, listNo?: number) =>
  `ADLG ${army.list} ${player} ${army.points || t?.points || 200}pt${t?.dual_lists ? " " + (listNo === 2 ? "B" : "A") : ""}.xlsx`.replace(/[^\p{L}\p{N} _.()-]+/gu, "").replace(/\s+/g, " ");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // utente che invia (dal suo token)
  const auth = req.headers.get("Authorization") || "";
  const { data: u, error: ue } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (ue || !u?.user) return json({ error: "unauthorized" }, 401);
  const user = u.user;

  let body: { submission_id?: string; share_url?: string; player_id?: string; resend?: boolean } = {};
  try { body = await req.json(); } catch { /* vuoto */ }

  // quali invii spedire
  // deno-lint-ignore no-explicit-any
  let subs: any[] = []; let byAdmin = false;
  if (body.resend && body.player_id) {
    const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: isAdm } = await asCaller.rpc("adlg_is_admin");
    if (!isAdm) return json({ error: "forbidden" }, 403);
    byAdmin = true;
    const { data: p } = await admin.from("tournament_players").select("id,tournament_id,user_id,submission_id,name").eq("id", body.player_id).maybeSingle();
    if (!p) return json({ error: "not found" }, 404);
    let q = admin.from("submissions").select("*").eq("tournament_id", p.tournament_id).order("created_at", { ascending: false });
    q = p.user_id ? q.or(`user_id.eq.${p.user_id}${p.submission_id ? `,id.eq.${p.submission_id}` : ""}`) : q.eq("id", p.submission_id || "00000000-0000-0000-0000-000000000000");
    const { data: all } = await q;
    const seen = new Set<number>(); // l'ultimo invio per ogni lista (A e B nei tornei a doppia lista)
    (all || []).forEach((s) => { const k = s.list_no || 1; if (!seen.has(k)) { seen.add(k); subs.push(s); } });
    if (!subs.length) return json({ status: "no_list" });
  } else {
    if (!body.submission_id) return json({ error: "submission_id" }, 400);
    const { data: sub } = await admin.from("submissions").select("*").eq("id", body.submission_id).eq("user_id", user.id).maybeSingle();
    if (!sub) return json({ error: "not found" }, 404);
    subs = [sub];
  }

  const tid = subs[0].tournament_id;
  const { data: t } = await admin.from("tournaments").select("name, location, event_date, points, dual_lists").eq("id", tid).single();
  const { data: chk } = await admin.from("tournament_checkers").select("checker_email").eq("tournament_id", tid).maybeSingle();

  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  const setStatus = (id: string, email_status: string, email_error: string | null = null) =>
    admin.from("submissions").update({ email_status, email_error }).eq("id", id);

  if (!host || !user_ || !pass || !chk?.checker_email) {
    for (const s of subs) await setStatus(s.id, "not_configured", !chk?.checker_email ? "manca l'email del list checker" : "SMTP non configurato");
    return json({ status: "not_configured" });
  }

  const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
  const site = (body.share_url && /^https:\/\//.test(body.share_url) ? body.share_url.replace(/#.*$/, "") : SITE) + "#checker";
  let sent = 0; let lastErr = "";
  for (const sub of subs) {
    // email del giocatore: dal suo account (anche quando rimanda l'admin)
    let pEmail = sub.user_id === user.id ? user.email : null;
    if (!pEmail && sub.user_id) { const { data: pu } = await admin.auth.admin.getUserById(sub.user_id); pEmail = pu?.user?.email || null; }
    const player = sub.player_name || pEmail || "";
    const subject = `${byAdmin ? "(reinvio) " : ""}[${t?.name ?? "Torneo"}] Armylist di ${player} – #${sub.list_id}${t?.dual_lists ? ` – lista ${sub.list_no === 2 ? "B" : "A"}` : ""}`;
    // foglio Excel ADLG con punti e totali già calcolati
    // deno-lint-ignore no-explicit-any
    let attach: any[] = []; let xNote = "";
    try {
      const army = sub.data && (sub.data.army || sub.data);
      const x = army ? await buildXlsx(army, player) : null;
      if (x) { attach = [{ filename: fileName(army, t, player, sub.list_no), content: Buffer.from(x.bytes) }]; if (x.warn.length) xNote = "Note sul foglio Excel: " + x.warn.join(" · "); }
    } catch (e) { xNote = "Foglio Excel non allegato: " + String((e as Error)?.message || e).slice(0, 120); }
    const text = [
      byAdmin ? "Lista rimandata dall'amministratore del sito." : "",
      `Torneo: ${t?.name ?? ""}${t?.event_date ? " – " + t.event_date : ""}${t?.location ? " – " + t.location : ""}`,
      `Giocatore: ${player}${pEmail ? ` <${pEmail}>` : ""}`,
      `Lista valida secondo il controllo automatico: ${sub.valid ? "sì" : "NO"} · Totale: ${sub.total}/${t?.points ?? ""}`,
      `Vedi online: ${site}`,
      xNote,
      "",
      sub.text_export,
    ].filter((x) => x !== "").join("\n");
    try {
      await tr.sendMail({ from, to: chk.checker_email, ...(byAdmin ? {} : { cc: pEmail || undefined }), replyTo: pEmail || undefined, subject, text, attachments: attach });
      await setStatus(sub.id, "sent"); sent++;
    } catch (e) {
      lastErr = String((e as Error)?.message || e).slice(0, 300);
      await setStatus(sub.id, "failed", lastErr);
    }
  }
  return json(sent ? { status: "sent", n: sent } : { status: "failed", error: lastErr });
});
