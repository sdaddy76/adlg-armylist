// Invia un'armylist per email a uno o più destinatari scelti dal giocatore, con l'eventuale file Excel allegato.
// Usa gli stessi segreti SMTP della funzione send-list: SMTP_HOST, SMTP_PORT (465), SMTP_USER, SMTP_PASS, SMTP_FROM.
// Limiti contro gli abusi: solo utenti registrati, max 3 destinatari, max 10 invii l'ora e 30 al giorno, allegato max 2 MB.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  const user = u.user;

  let body: { to?: string[]; message?: string; subject?: string; text?: string; copy?: boolean; xlsx?: string; filename?: string } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  const to = [...new Set((body.to || []).map((x) => String(x).trim().toLowerCase()).filter(Boolean))];
  if (!to.length || to.length > 3 || !to.every((x) => EMAIL.test(x))) return json({ error: "recipients" }, 400);
  const text = String(body.text || "").slice(0, 20000);
  if (!text) return json({ error: "text" }, 400);
  const message = String(body.message || "").slice(0, 2000);
  const subject = String(body.subject || "Armylist ADLG").replace(/[\r\n]+/g, " ").slice(0, 150);
  const xlsx = body.xlsx ? String(body.xlsx) : "";
  if (xlsx.length > 2_800_000) return json({ error: "attachment" }, 413); // ~2 MB in base64

  // limiti per utente
  const hourAgo = new Date(Date.now() - 3600e3).toISOString(), dayAgo = new Date(Date.now() - 86400e3).toISOString();
  const [{ count: perHour }, { count: perDay }] = await Promise.all([
    admin.from("email_log").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", hourAgo),
    admin.from("email_log").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", dayAgo),
  ]);
  if ((perHour ?? 0) >= 10 || (perDay ?? 0) >= 30) return json({ error: "rate_limited" }, 429);

  const host = Deno.env.get("SMTP_HOST"), smtpUser = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || smtpUser || "";
  const port = Number(Deno.env.get("SMTP_PORT") || 465);
  if (!host || !smtpUser || !pass) return json({ status: "not_configured" });

  const { data: prof } = await admin.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const sender = prof?.display_name || user.email || "";
  const intro = `${sender} <${user.email}> ti ha inviato un'armylist da ADLG Armylist.`;
  const fullText = [intro, message ? "\n" + message : "", "\n" + "-".repeat(40), text].join("\n");
  const html = `<p>${esc(intro)}</p>${message ? `<p style="white-space:pre-wrap">${esc(message)}</p>` : ""}<hr><pre style="font:13px/1.45 Menlo,Consolas,monospace;white-space:pre-wrap">${esc(text)}</pre>`;
  const attachments = xlsx ? [{ filename: String(body.filename || "armylist.xlsx").replace(/[^\p{L}\p{N} ._-]+/gu, "").slice(0, 120) || "armylist.xlsx",
    content: xlsx, encoding: "base64", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }] : [];

  try {
    const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: smtpUser, pass } });
    await tr.sendMail({ from, to, cc: body.copy && user.email ? user.email : undefined, replyTo: user.email, subject, text: fullText, html, attachments });
    await admin.from("email_log").insert({ user_id: user.id, recipients: to.length, status: "sent" });
    return json({ status: "sent" });
  } catch (e) {
    await admin.from("email_log").insert({ user_id: user.id, recipients: to.length, status: "failed" });
    return json({ status: "failed", error: String((e as Error)?.message || e).slice(0, 300) });
  }
});
