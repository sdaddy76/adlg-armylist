// Avvisa il list checker o l'arbitro scelto dall'organizzatore (SMTP, porta 465 SSL, stessi segreti di send-list).
// - se l'email appartiene a un utente registrato: avviso di nomina con il link al torneo;
// - altrimenti: invito a registrarsi con quell'email (il ruolo si attiva da solo alla registrazione).
// Solo l'organizzatore del torneo o un admin può chiamarla: lo verifica adlg_staff_info con il token di chi chiama.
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
const ROLE: Record<Lang, { checker: string; referee: string }> = {
  it: { checker: "list checker", referee: "arbitro" },
  en: { checker: "list checker", referee: "umpire" },
  fr: { checker: "list checker", referee: "arbitre" },
  es: { checker: "list checker", referee: "árbitro" },
  de: { checker: "List Checker", referee: "Schiedsrichter" },
};
type Ctx = { org: string; role: string; tour: string; when: string; url: string; email: string };
const TXT: Record<Lang, { invSubj: (c: Ctx) => string; inv: (c: Ctx) => string; notSubj: (c: Ctx) => string; not: (c: Ctx) => string }> = {
  it: {
    invSubj: (c) => `Invito: ${c.role} del torneo «${c.tour}»`,
    inv: (c) => `Ciao,\n\n${c.org} ti ha indicato come ${c.role} del torneo «${c.tour}»${c.when} su ADLG Armylist.\n\nPer accettare registrati gratuitamente con questa email (${c.email}):\n${c.url}\n\nAppena confermi la registrazione avrai accesso alle funzioni di ${c.role} del torneo.\nSe non conosci questo torneo puoi ignorare questo messaggio.`,
    notSubj: (c) => `Sei ${c.role} del torneo «${c.tour}»`,
    not: (c) => `Ciao,\n\n${c.org} ti ha indicato come ${c.role} del torneo «${c.tour}»${c.when} su ADLG Armylist.\n\nAccedi con il tuo account per gestirlo:\n${c.url}`,
  },
  en: {
    invSubj: (c) => `Invitation: ${c.role} of the tournament “${c.tour}”`,
    inv: (c) => `Hello,\n\n${c.org} has named you ${c.role} of the tournament “${c.tour}”${c.when} on ADLG Armylist.\n\nTo accept, sign up for free with this email (${c.email}):\n${c.url}\n\nAs soon as you confirm your account you will have access to the ${c.role} tools for the tournament.\nIf you don't know this tournament you can ignore this message.`,
    notSubj: (c) => `You are ${c.role} of the tournament “${c.tour}”`,
    not: (c) => `Hello,\n\n${c.org} has named you ${c.role} of the tournament “${c.tour}”${c.when} on ADLG Armylist.\n\nLog in with your account to manage it:\n${c.url}`,
  },
  fr: {
    invSubj: (c) => `Invitation : ${c.role} du tournoi « ${c.tour} »`,
    inv: (c) => `Bonjour,\n\n${c.org} vous a désigné ${c.role} du tournoi « ${c.tour} »${c.when} sur ADLG Armylist.\n\nPour accepter, inscrivez-vous gratuitement avec cet e-mail (${c.email}) :\n${c.url}\n\nDès la confirmation de votre compte, vous aurez accès aux fonctions de ${c.role} du tournoi.\nSi vous ne connaissez pas ce tournoi, ignorez ce message.`,
    notSubj: (c) => `Vous êtes ${c.role} du tournoi « ${c.tour} »`,
    not: (c) => `Bonjour,\n\n${c.org} vous a désigné ${c.role} du tournoi « ${c.tour} »${c.when} sur ADLG Armylist.\n\nConnectez-vous avec votre compte pour le gérer :\n${c.url}`,
  },
  es: {
    invSubj: (c) => `Invitación: ${c.role} del torneo «${c.tour}»`,
    inv: (c) => `Hola,\n\n${c.org} te ha nombrado ${c.role} del torneo «${c.tour}»${c.when} en ADLG Armylist.\n\nPara aceptar, regístrate gratis con este correo (${c.email}):\n${c.url}\n\nEn cuanto confirmes la cuenta tendrás acceso a las funciones de ${c.role} del torneo.\nSi no conoces este torneo, ignora este mensaje.`,
    notSubj: (c) => `Eres ${c.role} del torneo «${c.tour}»`,
    not: (c) => `Hola,\n\n${c.org} te ha nombrado ${c.role} del torneo «${c.tour}»${c.when} en ADLG Armylist.\n\nEntra con tu cuenta para gestionarlo:\n${c.url}`,
  },
  de: {
    invSubj: (c) => `Einladung: ${c.role} des Turniers „${c.tour}“`,
    inv: (c) => `Hallo,\n\n${c.org} hat dich als ${c.role} des Turniers „${c.tour}“${c.when} auf ADLG Armylist benannt.\n\nUm anzunehmen, registriere dich kostenlos mit dieser E-Mail (${c.email}):\n${c.url}\n\nSobald du dein Konto bestätigst, hast du Zugriff auf die ${c.role}-Funktionen des Turniers.\nWenn du dieses Turnier nicht kennst, ignoriere diese Nachricht.`,
    notSubj: (c) => `Du bist ${c.role} des Turniers „${c.tour}“`,
    not: (c) => `Hallo,\n\n${c.org} hat dich als ${c.role} des Turniers „${c.tour}“${c.when} auf ADLG Armylist benannt.\n\nMelde dich mit deinem Konto an, um es zu verwalten:\n${c.url}`,
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") || "";
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: u, error: ue } = await admin.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
  if (ue || !u?.user) return json({ error: "unauthorized" }, 401);

  let body: { tournament_id?: string; role?: string; lang?: string; site?: string } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  const role = body.role === "referee" ? "referee" : body.role === "checker" ? "checker" : null;
  if (!body.tournament_id || !role) return json({ error: "parametri" }, 400);
  const lang: Lang = (["it", "en", "fr", "es", "de"] as const).includes(body.lang as Lang) ? (body.lang as Lang) : "it";

  // Autorizzazione e dati dello staff con i permessi di chi chiama (solo organizzatore o admin).
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data: staff, error: se } = await asUser.rpc("adlg_staff_info", { p_tournament: body.tournament_id });
  if (se) return json({ error: se.message }, 403);
  const info = (staff || []).find((s: { role: string }) => s.role === role) as { email: string; registered: boolean } | undefined;
  if (!info?.email) return json({ error: "nessuno da avvisare" }, 400);
  // adlg_staff_info nasconde l'email dei registrati: l'indirizzo vero si legge qui, lato server
  const tbl = role === "checker" ? "tournament_checkers" : "tournament_referees", col = role === "checker" ? "checker_email" : "referee_email";
  const { data: row } = await admin.from(tbl).select(col).eq("tournament_id", body.tournament_id).maybeSingle();
  const email = (row as Record<string, string> | null)?.[col];
  if (!email) return json({ error: "nessuno da avvisare" }, 400);
  const who = { email, registered: info.registered };

  const { data: t } = await admin.from("tournaments").select("id, name, location, event_date").eq("id", body.tournament_id).single();
  const { data: me } = await admin.from("profiles").select("display_name").eq("id", u.user.id).maybeSingle();
  const site = /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(body.site || "") ? body.site!.replace(/[#?].*$/, "") : "https://adlg-armylist.vercel.app/";
  const link = who.registered ? `${site}#tournaments-${t?.id}` : `${site}?invito=${encodeURIComponent(who.email)}#tournaments-${t?.id}`;
  const ctx: Ctx = {
    org: (me?.display_name || u.user.email || "").trim(), role: ROLE[lang][role], tour: t?.name || "", email: who.email, url: link,
    when: [t?.event_date, t?.location].filter(Boolean).length ? ` (${[t?.event_date, t?.location].filter(Boolean).join(", ")})` : "",
  };

  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  if (!host || !user_ || !pass) return json({ status: "not_configured", registered: who.registered });
  const m = TXT[lang];
  try {
    const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
    await tr.sendMail({ from, to: who.email, replyTo: u.user.email, subject: who.registered ? m.notSubj(ctx) : m.invSubj(ctx), text: who.registered ? m.not(ctx) : m.inv(ctx) });
    return json({ status: "sent", registered: who.registered });
  } catch (e) {
    return json({ status: "failed", error: String((e as Error)?.message || e).slice(0, 300) });
  }
});
