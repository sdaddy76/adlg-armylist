// Invia un'armylist al list checker del torneo via SMTP (porta 465 SSL).
// Segreti richiesti: SMTP_HOST, SMTP_PORT (465), SMTP_USER, SMTP_PASS, SMTP_FROM (es. "ADLG Armylist <tornei@fiw.it>")
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // utente che invia (dal suo token)
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u?.user) return json({ error: "unauthorized" }, 401);
  const user = u.user;

  let body: { submission_id?: string; share_url?: string } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  if (!body.submission_id) return json({ error: "submission_id" }, 400);

  const { data: sub } = await admin.from("submissions").select("*").eq("id", body.submission_id).eq("user_id", user.id).maybeSingle();
  if (!sub) return json({ error: "not found" }, 404);
  const { data: t } = await admin.from("tournaments").select("name, location, event_date, points, dual_lists").eq("id", sub.tournament_id).single();
  const { data: chk } = await admin.from("tournament_checkers").select("checker_email").eq("tournament_id", sub.tournament_id).maybeSingle();

  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  const setStatus = (email_status: string, email_error: string | null = null) =>
    admin.from("submissions").update({ email_status, email_error }).eq("id", sub.id);

  if (!host || !user_ || !pass || !chk?.checker_email) {
    await setStatus("not_configured", !chk?.checker_email ? "manca l'email del list checker" : "SMTP non configurato");
    return json({ status: "not_configured" });
  }

  const player = sub.player_name || user.email;
  const subject = `[${t?.name ?? "Torneo"}] Armylist di ${player} – #${sub.list_id}${t?.dual_lists ? ` – lista ${sub.list_no === 2 ? "B" : "A"}` : ""}`; // doppia lista: A o B
  const text = [
    `Torneo: ${t?.name ?? ""}${t?.event_date ? " – " + t.event_date : ""}${t?.location ? " – " + t.location : ""}`,
    `Giocatore: ${player} <${user.email}>`,
    `Lista valida secondo il controllo automatico: ${sub.valid ? "sì" : "NO"} · Totale: ${sub.total}/${t?.points ?? ""}`,
    body.share_url ? `Vedi online: ${body.share_url}` : "",
    "",
    sub.text_export,
  ].filter((x) => x !== "").join("\n");

  try {
    const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
    await tr.sendMail({ from, to: chk.checker_email, cc: user.email, replyTo: user.email, subject, text });
    await setStatus("sent");
    return json({ status: "sent" });
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 300);
    await setStatus("failed", msg);
    return json({ status: "failed", error: msg });
  }
});
