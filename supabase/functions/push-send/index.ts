// Notifiche sul telefono (Web Push) per l'app installata e per i browser. La chiamano solo il database e le altre funzioni (x-adlg-hook), mai il browser.
// Corpo: { users, cat, ev, data, url, tag } con testo scelto qui nella lingua di ogni dispositivo, oppure { users, cat, title, body, url, tag } con testo già pronto.
// Le chiavi VAPID si creano da sole alla prima chiamata e restano nella tabella adlg_push_key, leggibile solo dal server.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
type L = "it" | "en" | "fr" | "es" | "de";
const LANGS = ["it", "en", "fr", "es", "de"];
const TX: Record<string, Record<L, [string, string]>> = {
  pair: { it: ["{t}: turno {n}", "Giochi al tavolo {k} contro {o}."], en: ["{t}: round {n}", "You play at table {k} against {o}."], fr: ["{t} : ronde {n}", "Vous jouez à la table {k} contre {o}."], es: ["{t}: ronda {n}", "Juegas en la mesa {k} contra {o}."], de: ["{t}: Runde {n}", "Du spielst an Tisch {k} gegen {o}."] },
  bye: { it: ["{t}: turno {n}", "In questo turno riposi."], en: ["{t}: round {n}", "You have a bye this round."], fr: ["{t} : ronde {n}", "Vous êtes exempt pour cette ronde."], es: ["{t}: ronda {n}", "Descansas en esta ronda."], de: ["{t}: Runde {n}", "Du hast in dieser Runde spielfrei."] },
  result: { it: ["{t}: risultato registrato", "Turno {n}, partita contro {o}."], en: ["{t}: result recorded", "Round {n}, game against {o}."], fr: ["{t} : résultat enregistré", "Ronde {n}, partie contre {o}."], es: ["{t}: resultado registrado", "Ronda {n}, partida contra {o}."], de: ["{t}: Ergebnis eingetragen", "Runde {n}, Partie gegen {o}."] },
  report: { it: ["{t}: risultato da convalidare", "Tavolo {k}: {a} – {o}."], en: ["{t}: result to confirm", "Table {k}: {a} – {o}."], fr: ["{t} : résultat à valider", "Table {k} : {a} – {o}."], es: ["{t}: resultado por validar", "Mesa {k}: {a} – {o}."], de: ["{t}: Ergebnis zu bestätigen", "Tisch {k}: {a} – {o}."] },
  newlist: { it: ["{t}: lista da controllare", "{p} ha inviato la sua lista."], en: ["{t}: list to check", "{p} has sent a list."], fr: ["{t} : liste à vérifier", "{p} a envoyé sa liste."], es: ["{t}: lista por revisar", "{p} ha enviado su lista."], de: ["{t}: Liste zu prüfen", "{p} hat die Liste geschickt."] },
  newplayer: { it: ["{t}: nuovo iscritto", "{p} si è iscritto al torneo."], en: ["{t}: new entry", "{p} has entered the tournament."], fr: ["{t} : nouvel inscrit", "{p} s'est inscrit au tournoi."], es: ["{t}: nuevo inscrito", "{p} se ha inscrito en el torneo."], de: ["{t}: neue Anmeldung", "{p} hat sich zum Turnier angemeldet."] },
  withdraw: { it: ["{t}: richiesta di ritiro", "{p} chiede di ritirarsi."], en: ["{t}: withdrawal request", "{p} asks to withdraw."], fr: ["{t} : demande de retrait", "{p} demande à se retirer."], es: ["{t}: solicitud de retirada", "{p} pide retirarse."], de: ["{t}: Abmeldung angefragt", "{p} möchte sich abmelden."] },
  approved: { it: ["{t}: lista confermata", "Il correttore ha confermato la tua lista."], en: ["{t}: list approved", "The checker has approved your list."], fr: ["{t} : liste validée", "Le correcteur a validé votre liste."], es: ["{t}: lista confirmada", "El revisor ha confirmado tu lista."], de: ["{t}: Liste bestätigt", "Der Prüfer hat deine Liste bestätigt."] },
  rejected: { it: ["{t}: lista da correggere", "Il correttore ha respinto la tua lista: leggi la nota e inviala di nuovo."], en: ["{t}: list to correct", "The checker has rejected your list: read the note and send it again."], fr: ["{t} : liste à corriger", "Le correcteur a refusé votre liste : lisez la note et renvoyez-la."], es: ["{t}: lista por corregir", "El revisor ha rechazado tu lista: lee la nota y vuelve a enviarla."], de: ["{t}: Liste korrigieren", "Der Prüfer hat deine Liste abgelehnt: Lies die Notiz und schicke sie erneut."] },
  remind: { it: ["{t}: manca la tua lista", "Invio delle liste entro il {d}."], en: ["{t}: your list is missing", "Lists are due by {d}."], fr: ["{t} : il manque votre liste", "Envoi des listes avant le {d}."], es: ["{t}: falta tu lista", "Envío de listas hasta el {d}."], de: ["{t}: Deine Liste fehlt", "Einsendung der Listen bis {d}."] },
  support: { it: ["Nuova segnalazione", "{p}: {m}"], en: ["New report", "{p}: {m}"], fr: ["Nouveau signalement", "{p} : {m}"], es: ["Nuevo aviso", "{p}: {m}"], de: ["Neue Meldung", "{p}: {m}"] },
  supdone: { it: ["Segnalazione risolta", "La tua segnalazione è stata chiusa. Grazie!"], en: ["Report solved", "Your report has been closed. Thank you!"], fr: ["Signalement résolu", "Votre signalement est clos. Merci !"], es: ["Aviso resuelto", "Tu aviso se ha cerrado. ¡Gracias!"], de: ["Meldung erledigt", "Deine Meldung wurde geschlossen. Danke!"] },
  test: { it: ["Notifiche attive", "Da ora gli avvisi di ADLG Armylist arrivano qui."], en: ["Notifications on", "ADLG Armylist alerts will now arrive here."], fr: ["Notifications activées", "Les alertes d'ADLG Armylist arriveront ici."], es: ["Notificaciones activas", "Los avisos de ADLG Armylist llegarán aquí."], de: ["Benachrichtigungen aktiv", "Meldungen von ADLG Armylist kommen ab jetzt hier an."] },
};
const fill = (s: string, v: Record<string, unknown>) => s.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? "")).slice(0, 300);

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "solo POST" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: hk } = await admin.from("adlg_hook").select("secret").eq("id", 1).maybeSingle();
  if (!hk || !hk.secret || req.headers.get("x-adlg-hook") !== hk.secret) return json({ error: "non autorizzato" }, 401);
  let { data: key } = await admin.from("adlg_push_key").select("pub,priv").eq("id", 1).maybeSingle();
  if (!key) { const k = webpush.generateVAPIDKeys(); await admin.from("adlg_push_key").upsert({ id: 1, pub: k.publicKey, priv: k.privateKey }, { onConflict: "id", ignoreDuplicates: true }); key = (await admin.from("adlg_push_key").select("pub,priv").eq("id", 1).maybeSingle()).data; }
  const b = await req.json().catch(() => ({})); const users: string[] = (Array.isArray(b.users) ? b.users : []).filter(Boolean).slice(0, 500); const cat = String(b.cat || "");
  if (!users.length) return json({ ready: !!key });
  if (!b.title && !TX[b.ev]) return json({ error: "evento sconosciuto" }, 400);
  const { data: off } = await admin.from("adlg_push_pref").select("user_id,off").in("user_id", users); const no = new Set((off || []).filter((o) => (o.off || []).includes(cat)).map((o) => o.user_id));
  const { data: subs } = await admin.from("adlg_push_sub").select("id,user_id,endpoint,p256dh,auth,lang").in("user_id", users.filter((u) => !no.has(u)));
  const out = { sent: 0, gone: 0, failed: 0 };
  await Promise.all((subs || []).map(async (s) => {
    const lang = (LANGS.includes(s.lang) ? s.lang : "it") as L; const [t, body] = b.title ? [String(b.title), String(b.body || "")] : TX[b.ev][lang];
    const payload = JSON.stringify({ title: b.title ? t.slice(0, 120) : fill(t, b.data || {}), body: b.title ? body.slice(0, 300) : fill(body, b.data || {}), url: /^#/.test(String(b.url || "")) ? b.url : "#home", tag: String(b.tag || b.ev || "adlg").slice(0, 60) });
    try { const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high", vapidDetails: { subject: "mailto:info@fiw.it", publicKey: key!.pub, privateKey: key!.priv } });
      const x = await fetch(r.endpoint, { method: "POST", headers: r.headers as Record<string, string>, body: r.body as unknown as BodyInit }); await x.body?.cancel();
      if (x.status === 404 || x.status === 410) { out.gone++; await admin.from("adlg_push_sub").delete().eq("id", s.id); } else if (x.ok) out.sent++; else { out.failed++; console.error("push", x.status, new URL(s.endpoint).host); }
    } catch (e) { out.failed++; console.error("push", String(e).slice(0, 200)); } }));
  return json(out);
});
