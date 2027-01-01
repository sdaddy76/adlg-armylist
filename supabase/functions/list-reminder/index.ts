// Promemoria via email: pochi giorni prima della scadenza delle liste, scrive agli iscritti che non hanno ancora inviato la lista.
// Non scrive a chi ha mandato la lista fuori dal sito (il list checker l'ha registrata: list_offline_at).
// La chiama ogni giorno un'attività pianificata del database. Ogni giocatore riceve al massimo un promemoria per torneo (adlg_reminder_log).
// SMTP con gli stessi segreti di send-list.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
type Lang = "it" | "en" | "fr" | "es" | "de";
type C = { tour: string; when: string; url: string };
const TXT: Record<Lang, { subj: (c: C) => string; body: (c: C) => string }> = {
  it: { subj: (c) => `[${c.tour}] Ricordati di inviare la lista`, body: (c) => `Ciao,\n\nsei iscritto al torneo «${c.tour}» ma non hai ancora inviato la tua armylist.\nL'invio delle liste si chiude il ${c.when}.\n\nPrepara la lista e inviala al list checker da qui:\n${c.url}\n\nSe non partecipi più, puoi chiedere il ritiro dalla pagina del torneo.` },
  en: { subj: (c) => `[${c.tour}] Remember to send your list`, body: (c) => `Hello,\n\nyou are registered for the tournament “${c.tour}” but have not sent your army list yet.\nList submission closes on ${c.when}.\n\nBuild your list and send it to the list checker here:\n${c.url}\n\nIf you are no longer playing, you can ask to withdraw from the tournament page.` },
  fr: { subj: (c) => `[${c.tour}] Pense à envoyer ta liste`, body: (c) => `Bonjour,\n\ntu es inscrit au tournoi « ${c.tour} » mais tu n'as pas encore envoyé ta liste.\nL'envoi des listes se clôt le ${c.when}.\n\nPrépare ta liste et envoie-la au vérificateur ici :\n${c.url}\n\nSi tu ne participes plus, tu peux demander ton retrait depuis la page du tournoi.` },
  es: { subj: (c) => `[${c.tour}] Recuerda enviar tu lista`, body: (c) => `Hola,\n\nestás inscrito en el torneo «${c.tour}» pero aún no has enviado tu lista.\nEl envío de listas se cierra el ${c.when}.\n\nPrepara la lista y envíala al revisor desde aquí:\n${c.url}\n\nSi ya no participas, puedes pedir la retirada desde la página del torneo.` },
  de: { subj: (c) => `[${c.tour}] Denk an deine Armeeliste`, body: (c) => `Hallo,\n\ndu bist für das Turnier „${c.tour}“ angemeldet, hast deine Armeeliste aber noch nicht eingereicht.\nDie Einsendung schließt am ${c.when}.\n\nErstelle die Liste und schicke sie hier an den List-Checker:\n${c.url}\n\nWenn du nicht mehr teilnimmst, kannst du auf der Turnierseite den Rückzug beantragen.` },
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!host || !user_ || !pass) return json({ status: "not_configured" });
  const from = Deno.env.get("SMTP_FROM") || user_;
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  const now = Date.now();
  const { data: tours } = await admin.from("tournaments").select("id,name,lists_deadline,reminder_days,published,closed,lists_closed,dual_lists")
    .eq("published", true).gt("lists_deadline", new Date(now).toISOString()).gt("reminder_days", 0);
  const due = (tours || []).filter((t) => !t.closed && !t.lists_closed && !/^test/i.test(t.name) && new Date(t.lists_deadline).getTime() - t.reminder_days * 864e5 <= now);
  if (!due.length) return json({ sent: 0 });
  const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
  let sent = 0;
  const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
  // lo stesso promemoria sul telefono di chi ha attivato le notifiche
  const push = async (uid: string, t: { id: string; name: string }, d: string) => { if (!hk?.secret) return; try { const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/push-send`, { method: "POST", headers: { "Content-Type": "application/json", "x-adlg-hook": hk.secret }, body: JSON.stringify({ users: [uid], cat: "list", ev: "remind", data: { t: t.name, d }, url: `#tournaments-${t.id}`, tag: `rem-${t.id}` }) }); await r.body?.cancel(); } catch (_) { /* l'email è già partita */ } };
  for (const t of due) {
    const [{ data: pl }, { data: subs }, { data: log }] = await Promise.all([
      admin.from("tournament_players").select("user_id,submission_id,dropped,withdraw_req,list_offline_at").eq("tournament_id", t.id).not("user_id", "is", null),
      admin.from("submissions").select("user_id,list_no,review_status").eq("tournament_id", t.id),
      admin.from("adlg_reminder_log").select("user_id").eq("tournament_id", t.id)]);
    // con la doppia lista serve averle inviate entrambe (A e B)
    const nSent: Record<string, Set<number>> = {}; (subs || []).filter((s) => s.review_status !== "rejected" || !t.dual_lists).forEach((s) => (nSent[s.user_id] ||= new Set()).add(s.list_no || 1));
    const need = t.dual_lists ? 2 : 1, done = new Set((log || []).map((l) => l.user_id));
    const todo = (pl || []).filter((p) => !p.dropped && !p.withdraw_req && !p.list_offline_at && (t.dual_lists || !p.submission_id) && (nSent[p.user_id]?.size || 0) < need && !done.has(p.user_id));
    for (const p of todo) {
      const { data: u } = await admin.auth.admin.getUserById(p.user_id); const to = u?.user?.email; if (!to) continue;
      const { data: pf } = await admin.from("profiles").select("lang").eq("id", p.user_id).maybeSingle();
      const lang = (["it", "en", "fr", "es", "de"].includes(pf?.lang || "") ? pf!.lang : "it") as Lang;
      const loc = { it: "it-IT", en: "en-GB", fr: "fr-FR", es: "es-ES", de: "de-DE" }[lang];
      const c = { tour: t.name, when: new Date(t.lists_deadline).toLocaleString(loc, { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }),
        url: `https://adlg-armylist.vercel.app/#tournaments-${t.id}` };
      try {
        await tr.sendMail({ from, to, subject: TXT[lang].subj(c), text: TXT[lang].body(c) });
        await admin.from("adlg_reminder_log").insert({ tournament_id: t.id, user_id: p.user_id }); sent++; await push(p.user_id, t, c.when);
      } catch (_) { /* riprova domani */ }
    }
  }
  return json({ sent });
});
