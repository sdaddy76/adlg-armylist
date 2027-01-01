// Campagne a più giocatori: avvia la campagna, risolve i turni e manda a ogni giocatore solo ciò che può vedere.
// Usa lo stesso codice del sito (js/campaign.js, caricato da js/campaign-boot.js), così le regole sono identiche.
// Azioni: open (risolve se è il momento e restituisce lo stato visibile), start (solo il creatore), fc (previsione su un esercito visto dagli scout).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const SITE = "https://adlg-armylist.vercel.app/";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// il codice si ricarica ogni 10 minuti, così segue gli aggiornamenti del sito
// deno-lint-ignore no-explicit-any
let API: Promise<any> | null = null, AT = 0;
const load = () => { if (API && Date.now() - AT < 600000) return API; AT = Date.now();
  return API = (async () => {
    const get = async (p: string) => { const r = await fetch(SITE + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return await r.text(); };
    new Function(await get("js/campaign-boot.js"))();
    // deno-lint-ignore no-explicit-any
    const boot = (globalThis as any).ADLG_CPBOOT; const files: string[] = boot.FILES;
    const [lists, ...txt] = await Promise.all([get("data/lists.json"), ...files.map((f) => get("js/" + f))]);
    return boot(Object.fromEntries(files.map((f, i) => [f, txt[i]])), JSON.parse(lists), admin);
  })().catch((e) => { API = null; throw e; }); };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "solo POST" }, 405);
  try {
    // autocontrollo chiamato dal database (x-adlg-hook): carica il codice e prepara una campagna finta, senza toccare i dati
    const hook = req.headers.get("x-adlg-hook"); if (hook) { const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle(); if (!hk?.secret || hook !== hk.secret) return json({ error: "non autorizzato" }, 401);
      const t0 = Date.now(), X = await load(), t1 = Date.now(); const P = [["a", 53, "roma"], ["b", 55, "carth"]].map(([x, l, cap]) => ({ user_id: x, name: x, list_id: l, cap, armies: [{ points: 200, army: X.build(l, 200) }] }));
      const st = JSON.parse(JSON.stringify(X.initial({ theme: "roman", rules: { plus: true } }, P))), v = X.redact(st, "a"); return json({ ok: true, load: t1 - t0, run: Date.now() - t1, hidden: v.armies.filter((q: { hid?: boolean }) => q.hid).length }); }
    const { data: u } = await admin.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /, "")); const me = u?.user?.id; if (!me) return json({ error: "non autorizzato" }, 401);
    const { data: ok } = await admin.rpc("adlg_sfida_user_ok", { p_uid: me }); const b = await req.json().catch(() => ({})); const id = String(b.id || "");
    const read = async () => (await admin.from("adlg_campaign").select("*").eq("id", id).maybeSingle()).data;
    let c = await read(); if (!c) return json({ error: "adlg_cp_notfound" }, 404);
    const { data: ps } = await admin.from("adlg_campaign_player").select("user_id,name,list_id,cap,armies,joined_at,team").eq("campaign_id", id).order("joined_at"); const member = (ps || []).some((p) => p.user_id === me);
    const { data: iv } = member ? { data: null } : await admin.from("adlg_campaign_invite").select("user_id").eq("campaign_id", id).eq("user_id", me).maybeSingle();
    if (!ok && !member && !iv) return json({ error: "password" }, 403); // senza la password si entra solo nelle campagne a cui si è invitati
    const { data: pf } = await admin.from("profiles").select("is_admin").eq("id", me).maybeSingle();
    if (!member && !iv && !c.open && c.created_by !== me && !pf?.is_admin) return json({ error: "non autorizzato" }, 403);
    const X = await load();
    if (b.action === "start") {
      if (c.created_by !== me) return json({ error: "non autorizzato" }, 403);
      if (c.status !== "signup") return json({ error: "adlg_cp_closed" }, 409);
      if ((ps || []).length < 2) return json({ error: "adlg_cp_few" }, 409);
      if (c.rules?.teams && (ps || []).every((p) => p.team != null && p.team === ps![0].team)) return json({ error: "adlg_cp_oneteam" }, 409);
      const st = JSON.parse(JSON.stringify(X.initial(c, ps))); delete st.me;
      const { error } = await admin.rpc("adlg_campaign_start", { p_id: id, p_state: st }); return error ? json({ error: error.message }, 400) : json({ ok: true });
    }
    if (!c.state) return json({ error: "adlg_cp_state" }, 409);
    if (b.action === "fc") { if (!member) return json({ error: "non autorizzato" }, 403); return json({ text: X.forecast(c.state, me, String(b.a || ""), String(b.b || "")) }); }
    // si risolve al massimo un passaggio per volta (ordini, poi battaglie): solo se tutti hanno finito o è scaduto il tempo
    if (c.status === "play" && await X.resolve(c)) c = await read();
    const { state, ...rest } = c; return json({ c: { ...rest, state: X.redact(state, me) } });
  } catch (e) { console.error(e); return json({ error: String((e as Error)?.message || e).slice(0, 200) }, 500); }
});
