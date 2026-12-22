// Avviso all'admin per ogni nuova segnalazione di assistenza (tabella adlg_support).
// La chiama solo il trigger del database (intestazione x-adlg-hook = adlg_hook.secret), mai il browser.
// WhatsApp: servizio gratuito CallMeBot verso il proprio numero (segreti CALLMEBOT_PHONE e CALLMEBOT_APIKEY).
// WhatsApp (alternativa gratuita): GREEN-API, piano Developer — segreti GREENAPI_URL (apiUrl dell'istanza), GREENAPI_INSTANCE, GREENAPI_TOKEN, GREENAPI_TO (numero che riceve).
// Telegram: segreti TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID (bot creato con @BotFather).
// Email: stessi segreti SMTP delle altre funzioni (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM), destinatario SUPPORT_EMAIL (di norma info@fiw.it).
// Con { test: true } (sempre con la chiave interna) manda un messaggio di prova.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const KIND: Record<string, string> = { bug: "🐞 Bug", help: "🙋 Richiesta di aiuto", idea: "💡 Suggerimento" };

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "solo POST" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
  if (!hk || !hk.secret || req.headers.get("x-adlg-hook") !== hk.secret) return json({ error: "non autorizzato" }, 401);
  const b = await req.json().catch(() => ({}));
  // diagnostica: solo i NOMI dei segreti presenti (mai i valori), per capire quale canale è configurato
  if (b.diag) return json({ names: Object.keys(Deno.env.toObject()).filter((k) => /^(GREEN|CALLMEBOT|TELEGRAM|SUPPORT|SMTP)/i.test(k)).sort() });

  let s: Record<string, string | null>;
  if (b.test) s = { id: "prova", kind: "help", name: "Prova", email: null, phone: null, message: "Messaggio di prova dell'assistenza ADLG Armylist.", section: "-", page: "-", device: "-", os: "-", browser: "-", lang: "it", screen: "-", app_version: "-", context: null, created_at: new Date().toISOString() };
  else {
    const { data } = await admin.from("adlg_support").select("*").eq("id", String(b.id || "")).maybeSingle();
    if (!data) return json({ error: "segnalazione non trovata" }, 404);
    s = data;
  }
  const site = "https://adlg-armylist.vercel.app";
  const when = new Date(String(s.created_at)).toLocaleString("it-IT", { timeZone: "Europe/Rome" });
  const lines = [
    `${KIND[String(s.kind)] || "Segnalazione"} – ADLG Armylist`,
    `Da: ${s.name || "utente non registrato"}${s.email ? " <" + s.email + ">" : ""}`,
    s.phone ? `Telefono: ${s.phone}  (WhatsApp: https://wa.me/${String(s.phone).replace(/\D/g, "")})` : "Telefono: non indicato",
    `Pagina: ${s.section || "-"} — ${s.page || "-"}`,
    `Dispositivo: ${s.device || "-"} · ${s.os || "-"} · ${s.browser || "-"} · schermo ${s.screen || "-"} · lingua ${s.lang || "-"} · versione ${s.app_version || "-"}`,
    s.context ? `Contesto: ${s.context}` : "",
    `Quando: ${when}`,
    "",
    String(s.message || ""),
    "",
    `Gestisci: ${site}/#admin`,
  ].filter((x) => x !== "");
  const text = lines.join("\n");
  const out: string[] = [];

  // WhatsApp (CallMeBot)
  const cmPhone = Deno.env.get("CALLMEBOT_PHONE"), cmKey = Deno.env.get("CALLMEBOT_APIKEY");
  if (cmPhone && cmKey) {
    try {
      const u = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cmPhone)}&apikey=${encodeURIComponent(cmKey)}&text=${encodeURIComponent(text.slice(0, 1500))}`;
      const r = await fetch(u); const t = await r.text();
      out.push(r.ok && !/error|invalid|not/i.test(t.slice(0, 300)) ? "whatsapp:ok" : `whatsapp:errore ${r.status} ${t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 120)}`);
    } catch (e) { out.push("whatsapp:errore " + String(e).slice(0, 120)); }
  }

  // WhatsApp (GREEN-API, piano gratuito Developer: un numero WhatsApp collegato manda il messaggio al numero GREENAPI_TO)
  const gUrl = (Deno.env.get("GREENAPI_URL") || "https://api.green-api.com").replace(/\/+$/, ""), gId = Deno.env.get("GREENAPI_INSTANCE"), gTok = Deno.env.get("GREENAPI_TOKEN"), gTo = Deno.env.get("GREENAPI_TO");
  if (gId && gTok && gTo) {
    try {
      const r = await fetch(`${gUrl}/waInstance${gId}/sendMessage/${gTok}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: gTo.replace(/\D/g, "") + "@c.us", message: text.slice(0, 4000) }) });
      const d = await r.json().catch(() => ({}));
      out.push(r.ok && d.idMessage ? "whatsapp(green):ok" : `whatsapp(green):errore ${r.status} ${JSON.stringify(d).slice(0, 120)}`);
    } catch (e) { out.push("whatsapp(green):errore " + String(e).slice(0, 120)); }
  }
  if (!(cmPhone && cmKey) && !(gId && gTok && gTo)) out.push("whatsapp:non configurato");

  // Telegram (bot ufficiale, gratuito): segreti TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID
  const tgTok = Deno.env.get("TELEGRAM_BOT_TOKEN"), tgChat = Deno.env.get("TELEGRAM_CHAT_ID");
  if (tgTok && tgChat) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${tgTok}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: tgChat, text: text.slice(0, 4000), disable_web_page_preview: true }) });
      const d = await r.json().catch(() => ({}));
      out.push(r.ok && d.ok ? "telegram:ok" : `telegram:errore ${r.status} ${String(d.description || "").slice(0, 120)}`);
    } catch (e) { out.push("telegram:errore " + String(e).slice(0, 120)); }
  }

  // Email
  const host = Deno.env.get("SMTP_HOST"), user_ = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  const from = Deno.env.get("SMTP_FROM") || user_ || "";
  const to = Deno.env.get("SUPPORT_EMAIL") || "info@fiw.it";
  if (host && user_ && pass) {
    try {
      const port = Number(Deno.env.get("SMTP_PORT") || 465);
      const tr = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: user_, pass } });
      await tr.sendMail({ from, to, subject: `[ADLG assistenza] ${KIND[String(s.kind)] || "Segnalazione"} – ${String(s.message || "").slice(0, 60)}`, text, replyTo: s.email || undefined });
      out.push("email:ok");
    } catch (e) { out.push("email:errore " + String(e).slice(0, 120)); }
  } else out.push("email:non configurata");

  if (!b.test) await admin.from("adlg_support").update({ notified: out.join(" | ").slice(0, 400) }).eq("id", s.id);
  return json({ status: "done", result: out });
});
