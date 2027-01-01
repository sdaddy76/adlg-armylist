// Avvisi email delle campagne a più giocatori. La chiamano solo i trigger del database (x-adlg-hook = adlg_hook.secret), mai il browser.
// Eventi: turn (nuovo turno, dare gli ordini), live (battaglie da giocare al tavolo), over (campagna finita), invite (invito), msg (messaggio privato).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const SITE = "https://adlg-armylist.vercel.app";
type L = "it" | "en" | "fr" | "es" | "de";
const LANGS = ["it", "en", "fr", "es", "de"];
const TX: Record<string, Record<L, [string, string]>> = {
  turn: {
    it: ["{c}: nuovo turno", "È iniziato un nuovo turno nella campagna «{c}». Dai i tuoi ordini entro {d}:\n{l}"],
    en: ["{c}: new turn", "A new turn has started in the campaign “{c}”. Give your orders by {d}:\n{l}"],
    fr: ["{c} : nouveau tour", "Un nouveau tour a commencé dans la campagne « {c} ». Donnez vos ordres avant le {d} :\n{l}"],
    es: ["{c}: nuevo turno", "Ha empezado un nuevo turno en la campaña «{c}». Da tus órdenes antes del {d}:\n{l}"],
    de: ["{c}: neue Runde", "In der Kampagne „{c}“ hat eine neue Runde begonnen. Gib deine Befehle bis {d}:\n{l}"],
  },
  live: {
    it: ["{c}: battaglie da giocare al tavolo", "Nella campagna «{c}» ci sono battaglie da giocare dal vivo. Se una è tua, giocala e scrivi il risultato entro {d}:\n{l}"],
    en: ["{c}: battles to play at the table", "The campaign “{c}” has battles to play in person. If one is yours, play it and enter the result by {d}:\n{l}"],
    fr: ["{c} : batailles à jouer sur table", "La campagne « {c} » a des batailles à jouer sur table. Si l'une est la vôtre, jouez-la et saisissez le résultat avant le {d} :\n{l}"],
    es: ["{c}: batallas para jugar en mesa", "La campaña «{c}» tiene batallas para jugar en persona. Si una es tuya, juégala y escribe el resultado antes del {d}:\n{l}"],
    de: ["{c}: Schlachten am Tisch", "In der Kampagne „{c}“ gibt es Schlachten, die am Tisch gespielt werden. Falls eine deine ist, spiele sie und trage das Ergebnis bis {d} ein:\n{l}"],
  },
  over: {
    it: ["{c}: campagna conclusa", "La campagna «{c}» è finita. Vincitore: {w}.\n{l}"], en: ["{c}: campaign over", "The campaign “{c}” is over. Winner: {w}.\n{l}"],
    fr: ["{c} : campagne terminée", "La campagne « {c} » est terminée. Vainqueur : {w}.\n{l}"], es: ["{c}: campaña terminada", "La campaña «{c}» ha terminado. Ganador: {w}.\n{l}"], de: ["{c}: Kampagne beendet", "Die Kampagne „{c}“ ist zu Ende. Sieger: {w}.\n{l}"],
  },
  invite: {
    it: ["Invito alla campagna {c}", "Ti hanno invitato alla campagna «{c}». Scegli la tua lista e la tua capitale:\n{l}"], en: ["Invitation to the campaign {c}", "You have been invited to the campaign “{c}”. Choose your list and your capital:\n{l}"],
    fr: ["Invitation à la campagne {c}", "Vous êtes invité à la campagne « {c} ». Choisissez votre liste et votre capitale :\n{l}"], es: ["Invitación a la campaña {c}", "Te han invitado a la campaña «{c}». Elige tu lista y tu capital:\n{l}"], de: ["Einladung zur Kampagne {c}", "Du wurdest zur Kampagne „{c}“ eingeladen. Wähle deine Liste und deine Hauptstadt:\n{l}"],
  },
  msg: {
    it: ["{c}: messaggio di {w}", "{w} ti ha scritto un messaggio privato nella campagna «{c}». Leggilo qui:\n{l}"], en: ["{c}: message from {w}", "{w} sent you a private message in the campaign “{c}”. Read it here:\n{l}"],
    fr: ["{c} : message de {w}", "{w} vous a envoyé un message privé dans la campagne « {c} ». Lisez-le ici :\n{l}"], es: ["{c}: mensaje de {w}", "{w} te ha enviado un mensaje privado en la campaña «{c}». Léelo aquí:\n{l}"], de: ["{c}: Nachricht von {w}", "{w} hat dir in der Kampagne „{c}“ eine private Nachricht geschickt. Lies sie hier:\n{l}"],
  },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? "");

// la stessa notizia anche sul telefono di chi ha attivato le notifiche
const push = async (hook: string, uid: string | null, cat: string, title: string, body: string, url: string, tag: string) => { if (!uid) return; try { const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/push-send`, { method: "POST", headers: { "Content-Type": "application/json", "x-adlg-hook": hook }, body: JSON.stringify({ users: [uid], cat, title, body: body.replace(/\s*:?\s*\n?\s*https?:\S+\s*$/, "."), url, tag }) }); await r.body?.cancel(); } catch (_) { /* la notifica è in più: l'email parte comunque */ } };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "solo POST" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
  if (!hk || !hk.secret || req.headers.get("x-adlg-hook") !== hk.secret) return json({ error: "non autorizzato" }, 401);
  const b = await req.json().catch(() => ({}));
  const ev = String(b.ev || ""); if (!TX[ev]) return json({ error: "evento sconosciuto" }, 400);
  const { data: c } = await admin.from("adlg_campaign").select("id,name,deadline,status,state,winner").eq("id", String(b.id || "")).maybeSingle();
  if (!c) return json({ error: "campagna non trovata" }, 404);
  const { data: ps } = await admin.from("adlg_campaign_player").select("user_id,name").eq("campaign_id", c.id);
  const nameOf = (u: string | null) => (ps || []).find((p) => p.user_id === u)?.name || "?";
  const F = (c.state && c.state.factions) || {};
  const to: string[] = ev === "invite" || ev === "msg" ? [String(b.user || "")] : (ps || []).map((p) => p.user_id).filter((u) => ev === "over" || !(F[u] && F[u].out));
  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const mail = !!(host && user_ && pass);
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  const tr = mail ? nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } }) : null;
  const from = Deno.env.get("SMTP_FROM") || user_; const out: string[] = [];
  for (const uid of to) { if (!uid) continue;
    try {
      const { data } = await admin.auth.admin.getUserById(uid); const email = data?.user?.email; if (!email) continue;
      const { data: p } = await admin.from("profiles").select("lang").eq("id", uid).maybeSingle(); const lang = (LANGS.includes(p?.lang) ? p!.lang : "it") as L;
      const v = { c: c.name, l: `${SITE}/#sfida-camp-${c.id}`, w: ev === "msg" ? nameOf(String(b.from || "")) : nameOf(c.winner), d: c.deadline ? new Date(c.deadline).toLocaleString(lang, { timeZone: "Europe/Rome", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "" };
      const [s, t] = TX[ev][lang]; await push(hk.secret, uid, "camp", fill(s, v), fill(t, v), `#sfida-camp-${c.id}`, `camp-${c.id}-${ev}`); if (tr) await tr.sendMail({ from, to: email, subject: `[ADLG] ${fill(s, v)}`, text: fill(t, v) }); out.push("ok");
    } catch (e) { out.push("errore " + String(e).slice(0, 80)); } }
  return json({ status: "done", result: out });
});
