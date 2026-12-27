// Avvisa via email i giocatori di un torneo (quelli con un account) degli abbinamenti di un turno:
// tavolo, avversario ed esercito, con il link alla pagina del tavolo per inviare il risultato.
// Solo l'organizzatore, il list checker, l'arbitro o un admin (adlg_is_organizer con il token di chi chiama).
// Usa gli stessi segreti SMTP di send-list e send-invite.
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
const TX: Record<Lang, { subj: (t: string, r: number) => string; body: (c: Record<string, string>) => string; bye: string }> = {
  it: { subj: (t, r) => `${t}: abbinamenti del turno ${r}`, bye: "In questo turno riposi.", body: (c) => `Ciao ${c.name},\n\nturno ${c.round} del torneo «${c.tour}»:\n${c.line}\n\n${c.link ? `Pagina del tuo tavolo (per inviare il risultato):\n${c.link}\n\n` : ""}Buona partita!` },
  en: { subj: (t, r) => `${t}: round ${r} pairings`, bye: "You have a bye this round.", body: (c) => `Hello ${c.name},\n\nround ${c.round} of the tournament “${c.tour}”:\n${c.line}\n\n${c.link ? `Your table page (to submit the result):\n${c.link}\n\n` : ""}Have a good game!` },
  fr: { subj: (t, r) => `${t} : appariements du tour ${r}`, bye: "Vous êtes exempt ce tour-ci.", body: (c) => `Bonjour ${c.name},\n\ntour ${c.round} du tournoi « ${c.tour} » :\n${c.line}\n\n${c.link ? `Page de votre table (pour envoyer le résultat) :\n${c.link}\n\n` : ""}Bonne partie !` },
  es: { subj: (t, r) => `${t}: emparejamientos de la ronda ${r}`, bye: "En esta ronda descansas.", body: (c) => `Hola ${c.name},\n\nronda ${c.round} del torneo «${c.tour}»:\n${c.line}\n\n${c.link ? `Página de tu mesa (para enviar el resultado):\n${c.link}\n\n` : ""}¡Buena partida!` },
  de: { subj: (t, r) => `${t}: Paarungen Runde ${r}`, bye: "In dieser Runde hast du ein Freilos.", body: (c) => `Hallo ${c.name},\n\nRunde ${c.round} des Turniers „${c.tour}“:\n${c.line}\n\n${c.link ? `Seite deines Tisches (um das Ergebnis zu senden):\n${c.link}\n\n` : ""}Gutes Spiel!` },
};
const TABLE: Record<Lang, (n: number, op: string, army: string) => string> = {
  it: (n, op, a) => `tavolo ${n} contro ${op}${a ? ` (${a})` : ""}`,
  en: (n, op, a) => `table ${n} against ${op}${a ? ` (${a})` : ""}`,
  fr: (n, op, a) => `table ${n} contre ${op}${a ? ` (${a})` : ""}`,
  es: (n, op, a) => `mesa ${n} contra ${op}${a ? ` (${a})` : ""}`,
  de: (n, op, a) => `Tisch ${n} gegen ${op}${a ? ` (${a})` : ""}`,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") || "";
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: u, error: ue } = await admin.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
  if (ue || !u?.user) return json({ error: "unauthorized" }, 401);
  let body: { tournament_id?: string; round?: number; site?: string; armies?: Record<string, string> } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  const round = Number(body.round);
  if (!body.tournament_id || !(round >= 1)) return json({ error: "parametri" }, 400);
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data: ok } = await asUser.rpc("adlg_is_organizer", { p_tournament: body.tournament_id });
  if (!ok) return json({ error: "non autorizzato" }, 403);

  const { data: t } = await admin.from("tournaments").select("id, name, entries_public").eq("id", body.tournament_id).single();
  const { data: games } = await admin.from("tournament_games").select("id, table_no, p1, p2").eq("tournament_id", body.tournament_id).eq("round", round);
  const { data: players } = await admin.from("tournament_players").select("id, name, user_id, list_id").eq("tournament_id", body.tournament_id);
  const { data: tables } = await admin.from("tournament_tables").select("table_no, token").eq("tournament_id", body.tournament_id);
  if (!games?.length) return json({ error: "nessun abbinamento" }, 400);
  const P = new Map((players || []).map((p) => [p.id, p]));
  const tok = new Map((tables || []).map((x) => [x.table_no, x.token]));
  const site = /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(body.site || "") ? body.site!.replace(/[#?].*$/, "") : "https://adlg-armylist.vercel.app/";
  const armies = body.armies || {};

  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  if (!host || !user_ || !pass) return json({ status: "not_configured" });
  const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });

  let sent = 0, skipped = 0; const failed: string[] = [];
  for (const g of games) {
    for (const side of [g.p1, g.p2]) {
      if (!side) continue;
      const me = P.get(side); if (!me?.user_id) { skipped++; continue; }
      const { data: au } = await admin.auth.admin.getUserById(me.user_id);
      const email = au?.user?.email; if (!email) { skipped++; continue; }
      const { data: prof } = await admin.from("profiles").select("lang").eq("id", me.user_id).maybeSingle();
      const lang: Lang = (["it", "en", "fr", "es", "de"] as const).includes(prof?.lang as Lang) ? (prof!.lang as Lang) : "it";
      const opId = side === g.p1 ? g.p2 : g.p1; const op = opId ? P.get(opId) : null;
      // l'esercito dell'avversario solo quando il list checker ha pubblicato le liste
      const line = op ? TABLE[lang](g.table_no, op.name, t?.entries_public && op.list_id ? String(armies[op.list_id] || "#" + op.list_id) : "") : TX[lang].bye;
      const token = op ? tok.get(g.table_no) : null;
      try {
        await tr.sendMail({ from, to: email, replyTo: u.user.email, subject: TX[lang].subj(t?.name || "", round),
          text: TX[lang].body({ name: me.name, round: String(round), tour: t?.name || "", line, link: token ? `${site}#table-${token}` : "" }) });
        sent++;
      } catch (e) { failed.push(`${me.name}: ${String((e as Error)?.message || e).slice(0, 80)}`); }
    }
  }
  return json({ status: "done", sent, skipped, failed });
});
