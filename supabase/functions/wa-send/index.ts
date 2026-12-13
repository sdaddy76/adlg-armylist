// Invio automatico su WhatsApp (WhatsApp Business Cloud API di Meta, a pagamento).
// Lo chiede l'organizzatore del torneo; parte solo se l'admin info@fiw.it ha autorizzato il torneo (tournaments.wa_status = 'approved')
// e se nei segreti di Supabase ci sono WA_TOKEN e WA_PHONE_ID. Riceve dai giocatori il numero solo se hanno dato il consenso.
// Corpo: { tournament_id, kind: "pairings" | "standings" | "timer", round, sub?, messages: [{ player_id, params: [testi] }] }
// oppure { check: true } per sapere se il servizio è configurato.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
// modelli da creare e far approvare in Meta (categoria Utilità, lingua italiano) con questi nomi e numero di variabili
const TEMPLATES: Record<string, { name: string; n: number }> = {
  pairings: { name: "adlg_abbinamento", n: 6 },
  standings: { name: "adlg_classifica", n: 5 },
  timer: { name: "adlg_fine_turno", n: 3 },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = Deno.env.get("WA_TOKEN"), phoneId = Deno.env.get("WA_PHONE_ID");
  const lang = Deno.env.get("WA_LANG") || "it";
  const b = await req.json().catch(() => ({}));
  if (b.check) return json({ status: token && phoneId ? "configured" : "not_configured", templates: TEMPLATES });
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const user = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const tid = String(b.tournament_id || ""), kind = String(b.kind || ""), round = parseInt(b.round, 10) || 0, sub = String(b.sub || "").slice(0, 20);
  const T = TEMPLATES[kind];
  if (!tid || !T) return json({ status: "error", error: "richiesta non valida" }, 400);
  const { data: isOrg } = await user.rpc("adlg_is_organizer", { p_tournament: tid });
  if (!isOrg) return json({ status: "error", error: "solo l'organizzatore" }, 403);
  const { data: t } = await admin.from("tournaments").select("id, name, wa_status").eq("id", tid).maybeSingle();
  if (!t || t.wa_status !== "approved") return json({ status: "not_approved" });
  if (!token || !phoneId) return json({ status: "not_configured" });

  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(0, 300);
  const pids = msgs.map((m: { player_id: string }) => String(m.player_id || "")).filter(Boolean);
  const { data: tps } = await admin.from("tournament_players").select("id, user_id").eq("tournament_id", tid).in("id", pids.length ? pids : ["00000000-0000-0000-0000-000000000000"]);
  const uid: Record<string, string> = {}; (tps || []).forEach((p) => { if (p.user_id) uid[p.id] = p.user_id; });
  const uids = Object.values(uid);
  const { data: cs } = uids.length ? await admin.from("adlg_wa_contacts").select("user_id, phone, optin").in("user_id", uids) : { data: [] };
  const phone: Record<string, string> = {}; (cs || []).forEach((c) => { if (c.optin && c.phone) phone[c.user_id] = c.phone; });
  const { data: done } = await admin.from("adlg_wa_log").select("player_id").eq("tournament_id", tid).eq("kind", kind).eq("round", round).eq("sub", sub).eq("status", "sent");
  const already = new Set((done || []).map((x) => x.player_id));

  let sent = 0, skipped = 0, dup = 0; const failed: string[] = [];
  for (const m of msgs) {
    const pid = String(m.player_id || ""); const u = uid[pid]; const to = u && phone[u];
    if (!to) { skipped++; continue; }
    if (already.has(pid) && !b.force) { dup++; continue; }
    const params = (Array.isArray(m.params) ? m.params : []).slice(0, T.n).map((x: unknown) => String(x ?? "").replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").slice(0, 300) || "-");
    while (params.length < T.n) params.push("-");
    const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace(/^\+/, ""), type: "template",
        template: { name: T.name, language: { code: lang }, components: [{ type: "body", parameters: params.map((text: string) => ({ type: "text", text })) }] } }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { sent++; await admin.from("adlg_wa_log").insert({ tournament_id: tid, kind, round, sub, player_id: pid, user_id: u, status: "sent" }); }
    else { const e = (d.error && (d.error.error_user_msg || d.error.message)) || `HTTP ${r.status}`; failed.push(e); await admin.from("adlg_wa_log").insert({ tournament_id: tid, kind, round, sub, player_id: pid, user_id: u, status: "failed", error: String(e).slice(0, 300) }); }
  }
  return json({ status: "done", sent, skipped, dup, failed: [...new Set(failed)].slice(0, 5) });
});
