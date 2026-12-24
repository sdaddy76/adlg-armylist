// Avvisi email delle partite virtuali (sfide tra giocatori e tornei virtuali).
// La chiamano solo i trigger del database (intestazione x-adlg-hook = adlg_hook.secret), mai il browser.
// Eventi: invite (invito a un indirizzo email), ready (partita creata: schierare entro la scadenza),
//         confirmed (l'avversario ha confermato), played (battaglia giocata).
// Email: stessi segreti SMTP delle altre funzioni (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const SITE = "https://adlg-armylist.vercel.app";
type L = "it" | "en" | "fr" | "es" | "de";
const TX: Record<string, Record<L, [string, string]>> = {
  invite: {
    it: ["{a} ti sfida a L'Art de la Guerre", "{a} ti sfida a una partita virtuale di L'Art de la Guerre ({p} punti).\nApri il link, accedi al sito e accetta con la tua lista:\n{l}"],
    en: ["{a} challenges you to L'Art de la Guerre", "{a} challenges you to a virtual L'Art de la Guerre game ({p} points).\nOpen the link, log in and accept with your list:\n{l}"],
    fr: ["{a} vous défie à L'Art de la Guerre", "{a} vous défie à une partie virtuelle de L'Art de la Guerre ({p} points).\nOuvrez le lien, connectez-vous et acceptez avec votre liste :\n{l}"],
    es: ["{a} te desafía a L'Art de la Guerre", "{a} te desafía a una partida virtual de L'Art de la Guerre ({p} puntos).\nAbre el enlace, inicia sesión y acepta con tu lista:\n{l}"],
    de: ["{a} fordert dich zu L'Art de la Guerre heraus", "{a} fordert dich zu einer virtuellen L'Art-de-la-Guerre-Partie heraus ({p} Punkte).\nLink öffnen, anmelden und mit deiner Liste annehmen:\n{l}"],
  },
  ready: {
    it: ["Partita pronta: schiera il tuo esercito", "La partita {a} contro {b} è stata creata: iniziativa, regione e terreno sono pronti.\nSchiera le tue unità e dai gli ordini entro {d}:\n{l}"],
    en: ["Game ready: deploy your army", "The game {a} vs {b} has been created: initiative, region and terrain are ready.\nDeploy your units and give your orders by {d}:\n{l}"],
    fr: ["Partie prête : déployez votre armée", "La partie {a} contre {b} a été créée : initiative, région et terrain sont prêts.\nDéployez vos unités et donnez vos ordres avant le {d} :\n{l}"],
    es: ["Partida lista: despliega tu ejército", "La partida {a} contra {b} ha sido creada: iniciativa, región y terreno están listos.\nDespliega tus unidades y da tus órdenes antes del {d}:\n{l}"],
    de: ["Partie bereit: stelle deine Armee auf", "Die Partie {a} gegen {b} wurde erstellt: Initiative, Region und Gelände sind bereit.\nStelle deine Einheiten auf und gib Befehle bis {d}:\n{l}"],
  },
  confirmed: {
    it: ["{o} ha confermato il suo piano", "{o} ha confermato schieramento e ordini. Se non l'hai ancora fatto, conferma il tuo entro {d}: poi il sistema gioca la battaglia.\n{l}"],
    en: ["{o} has confirmed their plan", "{o} has confirmed deployment and orders. If you haven't yet, confirm yours by {d}: then the system plays the battle.\n{l}"],
    fr: ["{o} a confirmé son plan", "{o} a confirmé déploiement et ordres. Si ce n'est pas déjà fait, confirmez le vôtre avant le {d} : ensuite le système joue la bataille.\n{l}"],
    es: ["{o} ha confirmado su plan", "{o} ha confirmado despliegue y órdenes. Si aún no lo has hecho, confirma el tuyo antes del {d}: después el sistema juega la batalla.\n{l}"],
    de: ["{o} hat den Plan bestätigt", "{o} hat Aufstellung und Befehle bestätigt. Bestätige deine bis {d}, falls noch nicht geschehen: dann spielt das System die Schlacht.\n{l}"],
  },
  played: {
    it: ["La battaglia è stata giocata", "La battaglia {a} contro {b} è stata giocata. Guarda il risultato, il replay e il resoconto:\n{l}"],
    en: ["The battle has been played", "The battle {a} vs {b} has been played. See the result, the replay and the report:\n{l}"],
    fr: ["La bataille a été jouée", "La bataille {a} contre {b} a été jouée. Voyez le résultat, le replay et le compte rendu :\n{l}"],
    es: ["La batalla se ha jugado", "La batalla {a} contra {b} se ha jugado. Mira el resultado, la repetición y la crónica:\n{l}"],
    de: ["Die Schlacht wurde gespielt", "Die Schlacht {a} gegen {b} wurde gespielt. Ergebnis, Wiederholung und Bericht:\n{l}"],
  },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? "");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "solo POST" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
  if (!hk || !hk.secret || req.headers.get("x-adlg-hook") !== hk.secret) return json({ error: "non autorizzato" }, 401);
  const b = await req.json().catch(() => ({}));
  const ev = String(b.ev || ""); if (!TX[ev]) return json({ error: "evento sconosciuto" }, 400);
  const { data: m } = await admin.from("adlg_vmatch").select("*").eq("id", String(b.id || "")).maybeSingle();
  if (!m) return json({ error: "partita non trovata" }, 404);
  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!host || !user_ || !pass) return json({ error: "email non configurata" }, 500);
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
  const from = Deno.env.get("SMTP_FROM") || user_;
  const who = async (uid: string | null) => { if (!uid) return null; const { data } = await admin.auth.admin.getUserById(uid); const { data: p } = await admin.from("profiles").select("lang").eq("id", uid).maybeSingle();
    const lang = (["it", "en", "fr", "es", "de"].includes(p?.lang) ? p.lang : "it") as L; return data?.user?.email ? { email: data.user.email, lang } : null; };
  const link = `${SITE}/#sfida-m-${m.id}`;
  const dl = (lang: L) => (m.deadline ? new Date(m.deadline).toLocaleString(lang, { timeZone: "Europe/Rome", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "");
  const send = async (to: { email: string; lang: L } | null, v: Record<string, string>) => {
    if (!to) return "nessuno"; const [s, t] = TX[ev][to.lang]; await tr.sendMail({ from, to: to.email, subject: `[ADLG] ${fill(s, v)}`, text: fill(t, { ...v, d: dl(to.lang) }) }); return "ok"; };
  const out: string[] = [];
  try {
    if (ev === "invite") {
      if (!m.invite_email || m.status !== "invited") return json({ status: "niente da fare" });
      const { data: a } = await admin.from("profiles").select("lang").eq("id", m.player_a).maybeSingle();
      const lang = (["it", "en", "fr", "es", "de"].includes(a?.lang) ? a.lang : "it") as L;
      out.push("invite:" + await send({ email: m.invite_email, lang }, { a: m.name_a || "?", p: String(m.points), l: `${SITE}/#sfida-i-${m.invite_token}` }));
    } else if (ev === "confirmed") {
      const other = b.by === m.player_a ? m.player_b : m.player_a; const oname = b.by === m.player_a ? m.name_a : m.name_b;
      // se anche l'altro ha già confermato la battaglia parte subito: basta l'avviso "giocata"
      const { data: op } = await admin.from("adlg_vmatch_plan").select("confirmed").eq("match_id", m.id).eq("user_id", other).maybeSingle();
      if (op?.confirmed) return json({ status: "niente da fare" });
      out.push("confirmed:" + await send(await who(other), { o: oname || "?", l: link }));
    } else {
      for (const uid of [m.player_a, m.player_b]) out.push(ev + ":" + await send(await who(uid), { a: m.name_a || "?", b: m.name_b || "?", l: link }));
    }
  } catch (e) { out.push("errore " + String(e).slice(0, 120)); }
  await admin.from("adlg_vmatch").update({ notified: (out.join(" | ") + " @" + new Date().toISOString()).slice(0, 300) }).eq("id", m.id);
  return json({ status: "done", result: out });
});
