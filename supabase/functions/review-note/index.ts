// Manda al giocatore (in copia al list checker) la nota di correzione sulla lista inviata a un torneo.
// SMTP con gli stessi segreti di send-list. Può chiamarla solo il list checker del torneo, l'organizzatore o un admin.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Lang = "it" | "en" | "fr" | "es" | "de";
type C = { tour: string; list: string; note: string; url: string; open: boolean };
const TXT: Record<Lang, { subj: (c: C) => string; body: (c: C) => string }> = {
  it: { subj: (c) => `[${c.tour}] La tua lista va corretta`,
    body: (c) => `Ciao,\n\nil list checker del torneo «${c.tour}» ha controllato la tua lista (${c.list}) e chiede una correzione:\n\n${c.note}\n\nApri la lista sul sito, correggila e inviala di nuovo${c.open ? "" : " (puoi farlo anche se l'invio delle liste è chiuso)"}:\n${c.url}\n\nPer domande rispondi a questa email.` },
  en: { subj: (c) => `[${c.tour}] Your list needs a correction`,
    body: (c) => `Hello,\n\nthe list checker of the tournament “${c.tour}” has reviewed your list (${c.list}) and asks for a correction:\n\n${c.note}\n\nOpen the list on the site, fix it and send it again${c.open ? "" : " (you can do this even though list submission is closed)"}:\n${c.url}\n\nReply to this email if you have questions.` },
  fr: { subj: (c) => `[${c.tour}] Ta liste doit être corrigée`,
    body: (c) => `Bonjour,\n\nle vérificateur des listes du tournoi « ${c.tour} » a contrôlé ta liste (${c.list}) et demande une correction :\n\n${c.note}\n\nOuvre la liste sur le site, corrige-la et renvoie-la${c.open ? "" : " (tu peux le faire même si l'envoi des listes est clos)"} :\n${c.url}\n\nPour toute question, réponds à cet e-mail.` },
  es: { subj: (c) => `[${c.tour}] Tu lista necesita una corrección`,
    body: (c) => `Hola,\n\nel revisor de listas del torneo «${c.tour}» ha revisado tu lista (${c.list}) y pide una corrección:\n\n${c.note}\n\nAbre la lista en el sitio, corrígela y envíala de nuevo${c.open ? "" : " (puedes hacerlo aunque el envío de listas esté cerrado)"}:\n${c.url}\n\nSi tienes dudas, responde a este correo.` },
  de: { subj: (c) => `[${c.tour}] Deine Liste muss korrigiert werden`,
    body: (c) => `Hallo,\n\nder List-Checker des Turniers „${c.tour}“ hat deine Liste (${c.list}) geprüft und bittet um eine Korrektur:\n\n${c.note}\n\nÖffne die Liste auf der Seite, korrigiere sie und schicke sie erneut${c.open ? "" : " (auch wenn die Einsendung geschlossen ist)"}:\n${c.url}\n\nBei Fragen antworte auf diese E-Mail.` },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const auth = req.headers.get("Authorization") || "";
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  let body: { submission_id?: string; site?: string } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  if (!body.submission_id) return json({ error: "submission_id" }, 400);

  const { data: sub } = await admin.from("submissions").select("id,tournament_id,user_id,list_id,review_status,review_note").eq("id", body.submission_id).maybeSingle();
  if (!sub || sub.review_status !== "rejected" || !sub.review_note) return json({ error: "nessuna nota da inviare" }, 400);
  // chi chiama deve essere list checker / organizzatore / admin del torneo (verificato con il suo token)
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const [{ data: isChk }, { data: isAdm }] = await Promise.all([asCaller.rpc("adlg_is_checker", { p_tournament: sub.tournament_id }), asCaller.rpc("adlg_is_admin")]);
  if (!isChk && !isAdm) return json({ error: "forbidden" }, 403);

  const { data: t } = await admin.from("tournaments").select("name,lists_closed,lists_deadline").eq("id", sub.tournament_id).single();
  const { data: pu } = await admin.auth.admin.getUserById(sub.user_id);
  const { data: pf } = await admin.from("profiles").select("lang").eq("id", sub.user_id).maybeSingle();
  const to = pu?.user?.email;
  const setStatus = (s: string) => admin.from("submissions").update({ note_email: s }).eq("id", sub.id);
  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  if (!host || !user_ || !pass || !to) { await setStatus("not_configured"); return json({ status: "not_configured" }); }

  const lang = (["it", "en", "fr", "es", "de"].includes(pf?.lang || "") ? pf!.lang : "it") as Lang;
  const open = !t?.lists_closed && !(t?.lists_deadline && Date.now() > new Date(t.lists_deadline).getTime());
  const site = (body.site && /^https:\/\//.test(body.site) ? body.site : "https://adlg-armylist.vercel.app/").replace(/#.*$/, "");
  const c: C = { tour: t?.name || "", list: "#" + sub.list_id, note: sub.review_note, url: site + "#mine", open };
  const checker = u.user.email || undefined;
  try {
    const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
    await tr.sendMail({ from, to, cc: checker, replyTo: checker, subject: TXT[lang].subj(c), text: TXT[lang].body(c) });
    await setStatus("sent");
    return json({ status: "sent" });
  } catch (e) {
    await setStatus("failed");
    return json({ status: "failed", error: String((e as Error)?.message || e).slice(0, 300) });
  }
});
