// ADLG V4 Armylist – applicazione (costruttore, account, area personale, statistiche, admin)
(async function () {
"use strict";
const A = window.ADLG, I = window.I18N, CFG = window.ADLG_CONFIG;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// esito del link ricevuto via email (letto prima che il client pulisca l'indirizzo)
const AUTH_HASH = new URLSearchParams(location.hash.slice(1));
const AUTH_LINK = AUTH_HASH.get("error_code") ? "error" : AUTH_HASH.get("type") === "signup" && AUTH_HASH.get("access_token") ? "confirmed" : null;
if (AUTH_HASH.get("error_code") || AUTH_HASH.get("access_token")) history.replaceState(null, "", location.pathname + location.search);
// "Ricordami": la sessione resta salvata nel browser (accesso automatico alle visite successive);
// senza la spunta vale solo finché la scheda/il browser resta aperto.
const REMEMBER_KEY = "adlg-remember";
const rememberOn = () => { try { return localStorage.getItem(REMEMBER_KEY) !== "0"; } catch (e) { return true; } };
const authStore = {
  getItem: (k) => { try { return (rememberOn() ? localStorage : sessionStorage).getItem(k) ?? (rememberOn() ? null : localStorage.getItem(k)); } catch (e) { return null; } },
  setItem: (k, v) => { try { if (rememberOn()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch (e) {} },
  removeItem: (k) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} },
};
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { storage: authStore, persistSession: true, autoRefreshToken: true, debug: /[?&]sbdebug=1/.test(location.search) } }); // sbdebug=1: log dell'accesso (solo per le prove)

// ---------- stato ----------
let LANG = (() => { try { return localStorage.getItem("adlg-lang") || (navigator.language || "it").slice(0, 2); } catch (e) { return "it"; } })();
if (!I.LANGS[LANG]) LANG = "it";
// date sempre nel formato gg/mm/aaaa (anche in inglese); i nomi dei mesi restano nella lingua scelta
const DNUM = { day: "2-digit", month: "2-digit", year: "numeric" }, DTNUM = { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" };
const DLANG = () => (LANG === "en" ? "en-GB" : LANG);
let LISTS = {}, CATALOG = [], NAMES = {}, ids = [];
let army, armyName = "", currentId = null, session = null, profile = null;
let TOURS = []; // tornei visibili
const tourOf = () => (army && army.tournament ? TOURS.find((t) => t.id === army.tournament) || null : null);
const yearTxt = (y) => y == null ? "?" : y < 0 ? `${-y} ${T("bc")}` : `${y} ${T("ad")}`;
async function loadTours() {
  try { const { data } = await sb.from("tournaments").select("*").order("event_date", { ascending: true }); TOURS = data || []; } catch (e) { TOURS = []; }
}
const T = (k, p) => I.fmt((I.S[LANG] && I.S[LANG][k] != null) ? I.S[LANG][k] : (I.S.it[k] != null ? I.S.it[k] : k), p);

function toast(m) { let t = $("toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); } t.textContent = m; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), 4500); }

// ---------- nomi tradotti ----------
function troopName(it) {
  if (LANG === "it" || !it) return it ? it.troop : "";
  const extra = (it.troop.match(/\([^)]*\)/g) || []).join(" ");
  const n = it.type && NAMES[it.type.trim()];
  if (n && n[LANG]) {
    const q = it.quality === "E" ? " " + T("elite") : it.quality === "M" ? " " + T("mediocre") : "";
    return n[LANG] + q + (extra ? " " + extra : "");
  }
  for (const [re, tr] of I.W.special) if (re.test(it.troop)) return tr[LANG] + (extra ? " " + extra : "");
  return it.troop;
}
// etichetta della voce nella lingua dell'utente: in inglese quella dell'Army List inglese (label_en), altrimenti tradotta se c'è
function LBL(it) { if (!it || !it.label) return ""; return LANG === "en" && it.label_en ? it.label_en : TD(it.label); }
function labelName(it) { return LBL(it) || troopName(it); }
function upName(n) {
  if (LANG === "it") return n;
  let s = n, done = false;
  for (const [re, tr] of I.W.verbs) if (re.test(s)) { s = s.replace(re, tr[LANG]); done = true; break; }
  for (const [re, tr] of I.W.words) if (re.test(s)) { s = s.replace(re, tr[LANG]); done = true; }
  return done ? s : n;
}
// nome dell'esercito nella lingua dell'utente: fr/es/de nel dizionario con chiave «#numero» (il francese è quello ufficiale)
function listName(L) { if (LANG === "it") return L.name; const d = LANG !== "en" && LTX["#" + L.id]; return (d && d[LANG]) || L.name_en || L.name; }
// testi delle liste (note, opzioni, alleati, strateghi, regole): dizionario data/lists_i18n.json, poi anni e frasi di data in automatico
let LTX = {};
const ERA_TXT = { en: ["BC", "AD"], fr: ["av. J.-C.", "apr. J.-C."], es: ["a.C.", "d.C."], de: ["v. Chr.", "n. Chr."] };
const ERA_PH = [[/^a partire dal(l['’])?\s*/i, { en: "From ", fr: "À partir de ", es: "A partir del ", de: "Ab " }], [/^(dall['’]|dal)\s*/i, { en: "From ", fr: "À partir de ", es: "Desde ", de: "Ab " }],
  [/^(solo )?prima del(l')?\s*/i, { en: "Before ", fr: "Avant ", es: "Antes del ", de: "Vor " }], [/^(solo )?dopo il\s+/i, { en: "After ", fr: "Après ", es: "Después del ", de: "Nach " }],
  [/^(fino al(l['’])?|fino)\s*/i, { en: "Until ", fr: "Jusqu'en ", es: "Hasta el ", de: "Bis " }], [/^verso il\s+/i, { en: "Around ", fr: "Vers ", es: "Hacia el ", de: "Um " }],
  [/^(solo )?(dopo l['’]|dopo|dop il|post)\s*/i, { en: "After ", fr: "Après ", es: "Después del ", de: "Nach " }], [/^pre\s+/i, { en: "Before ", fr: "Avant ", es: "Antes del ", de: "Vor " }],
  [/^(solo )?(nell['’]|nel)\s*/i, { en: "In ", fr: "En ", es: "En ", de: "" }], [/^from\s+/i, { en: "From ", fr: "À partir de ", es: "Desde ", de: "Ab " }]];
const eraFix = (s) => { const e = ERA_TXT[LANG]; return e ? s.replace(/(\d+)\s*a\.\s?C\./g, `$1 ${e[0]}`).replace(/(\d+)\s*d\.\s?C\./g, `$1 ${e[1]}`) : s; };
function TD(s) {
  if (!s || LANG === "it" || typeof s !== "string") return s;
  const d = LTX[s]; if (d && d[LANG]) return d[LANG];
  if (/^[\d\s.,–\-ac.dC/]+$/i.test(s.replace(/[ad]\.\s?C\./g, ""))) return eraFix(s); // solo date: «307 - 425 d.C.»
  for (const [re, tr] of ERA_PH) if (re.test(s)) { const rest = s.replace(re, ""); if (/^[\d\s–\-]+([ad]\.\s?C\.)?\s*$/.test(rest)) return tr[LANG] + eraFix(rest); }
  // intervalli: «dal 1213 al 1236», «dall'80 al 72 a.C.», «tra il 1420 ed il 1457», «da 1256 al 1276»
  const Y = "(\\d+)(\\s*[ad]\\.\\s?C\\.)?";
  const rg = s.match(new RegExp(`^(?:solo )?(?:dal|dall['’]|da|tra il|tra l['’])\\s*${Y}\\s+(?:al|all['’]|ed il|e il|ed l['’]|e l['’]|a)\\s*${Y}\\s*$`, "i"));
  if (rg) { const w = { en: ["From ", " to "], fr: ["De ", " à "], es: ["Del ", " al "], de: ["", " bis "] }[LANG]; if (w) return eraFix(w[0] + rg[1] + (rg[2] || "") + w[1] + rg[3] + (rg[4] || "")); }
  const m = s.match(/^(.+?)\s*\(([^()]*\d[^()]*)\)$/); // strateghi: «Nome (dal–al d.C.)»: si traducono solo gli anni
  if (m && /[ad]\.\s?C\./.test(m[2])) return `${m[1]} (${eraFix(m[2].replace(/^Occidente\s/, { en: "West ", fr: "Occident ", es: "Occidente ", de: "West " }[LANG] || "").replace(/^Oriente\s/, { en: "East ", fr: "Orient ", es: "Oriente ", de: "Ost " }[LANG] || ""))})`;
  return s;
}
function applyI18n() {
  A.setI18n(I.M[LANG], { troop: troopName, label: labelName, up: upName, list: listName, td: TD });
  // per il modulo di assistenza (fuori da questo blocco)
  window.ADLG_T = T;
  window.ADLG_ME = () => (session ? { name: profile ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") || profile.display_name || "" : "", email: session.user.email || "",
    loadPhone: async () => { try { const { data } = await sb.from("adlg_wa_contacts").select("phone").eq("user_id", session.user.id).maybeSingle(); return data && data.phone; } catch (e) { return null; } } } : null);
  window.ADLG_SUPPORT_SEND = async (row) => { if (!navigator.onLine) return { error: { message: T("offlineNow") } }; try { const k = await caches.keys(); row.app_version = (k.find((x) => /^adlg-v/.test(x)) || "").slice(0, 40); } catch (e) {}
    return sb.from("adlg_support").insert(row); };
  document.documentElement.lang = LANG;
  // rimando al sito ufficiale e al regolamento (L'Art de la Guerre è un'opera di Hervé Caille)
  { const f = document.getElementById("siteFoot"); if (f) f.innerHTML = `<p>${esc(T("footNeed"))} <a href="https://artdelaguerre.fr/" target="_blank" rel="noopener">artdelaguerre.fr ↗</a></p><p class="mut">${esc(T("footFree"))}</p>`; }
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = T(el.dataset.t); });
  document.querySelectorAll("[data-tp]").forEach((el) => { el.placeholder = T(el.dataset.tp); });
  $("appTitle").textContent = T("title"); document.title = T("title");
  $("q").placeholder = T("searchPh"); $("armyName").placeholder = T("optional");
  $("lang").value = LANG;
}

// ---------- dati ----------
async function loadData() {
  const [l, c, n] = await Promise.all(["data/lists.json", "data/catalog.json", "data/unit_names.json"].map((u) => fetch(u, { cache: "no-cache" }).then((r) => r.json())));
  fetch("data/lists_i18n.json").then((r) => r.ok ? r.json() : {}).then((d) => { LTX = d || {}; if (LANG !== "it" && Object.keys(LTX).length) { try { setupBuilder(); render(); } catch (e) {} } }).catch(() => {});
  LISTS = A.registerAllyTables(l); if (window.BANNERS && BANNERS.registerLists) BANNERS.registerLists(LISTS); CATALOG = c; ids = Object.keys(LISTS).map(Number).sort((a, b) => a - b);
  n.forEach((r) => (NAMES[r.type_key.trim()] = r));
}
async function loadDbNames() { // nomi caricati dall'admin (sovrascrivono i predefiniti)
  try {
    const { data } = await sb.from("unit_names").select("*");
    (data || []).forEach((r) => { const k = r.type_key.trim(); NAMES[k] = NAMES[k] || { type_key: k }; ["en", "it", "fr", "es", "de"].forEach((L) => { if (r[L]) NAMES[k][L] = r[L]; }); });
    if (data && data.length && LANG !== "it" && !$("view-builder").hidden) render();
  } catch (e) { /* offline: restano i nomi predefiniti */ }
}

// ---------- persistenza locale della bozza ----------
// esercito non ancora scelto: il costruttore parte vuoto
const emptyArmy = (points, tournament) => ({ list: null, points: points || 200, corps: [], options: [], tournament: tournament || null });
function saveLocal() { try { localStorage.setItem("adlg-army", JSON.stringify({ army, armyName, currentId, savedSig })); } catch (e) {} }
// ---------- stato del salvataggio: «Salva» spento se la lista salvata non ha modifiche; salvataggio automatico delle liste già salvate ----------
let savedSig = null, autoTimer = null, autoBusy = false;
const armySig = () => { try { return JSON.stringify([army, armyName]); } catch (e) { return ""; } };
const markSaved = () => { savedSig = armySig(); };
const isLocked = () => { try { return LOCKED; } catch (e) { return false; } };
function updateSaveBtn() {
  const b = $("bSave"); if (!b || !army) return; const LOCKED = isLocked();
  const empty = !army.list || !LISTS[army.list], dirty = !currentId || armySig() !== savedSig;
  b.disabled = empty || LOCKED || !dirty; b.textContent = !empty && currentId && !dirty ? T("savedState") : T("save");
  b.title = currentId ? T("autosaveHint") : "";
  clearTimeout(autoTimer);
  if (!empty && !LOCKED && dirty && session && currentId && navigator.onLine)
    autoTimer = setTimeout(async () => { if (autoBusy || !currentId || armySig() === savedSig || isLocked()) return; autoBusy = true; try { await saveArmy(false, true); } finally { autoBusy = false; updateSaveBtn(); } }, 2500);
}
function loadLocal() { try { const s = JSON.parse(localStorage.getItem("adlg-army"));
  // si riapre solo un esercito con unità già inserite (lavoro in corso), altrimenti si parte vuoti
  if (s && s.army && LISTS[s.army.list] && (s.army.corps || []).some((c) => (c.units || []).length)) { army = s.army; armyName = s.armyName || ""; currentId = s.currentId || null; savedSig = s.savedSig || null; return true; } } catch (e) {} return false; }

// =====================================================================
// COSTRUTTORE
// =====================================================================
function poolOf(c) { return c.ally ? (c.units || []) : army.corps.filter((x) => !x.ally).flatMap((x) => x.units || []); }
function checkAdd(c, slot, item, upN) {
  const r = A.canAdd(listOf(c), poolOf(c), optsOf(c), c.ally ? "ally" : "main", army.points, slot, item, upN); if (r || upN) return r;
  const x = A.slotById(listOf(c), slot); return A.tournamentCanAdd(army, LISTS, tourOf(), x && x.slot.items[item], typeName);
}
function listOf(c) { return LISTS[c.ally ? c.ally.list : army.list]; }
function optsOf(c) { return c.ally ? c.ally.options : army.options; }

function allowedIds() { const t = tourOf(); return t ? ids.filter((i) => A.tournamentAllows(LISTS[i], t)) : ids; }
function setupBuilder() {
  const ok = allowedIds();
  $("selList").innerHTML = `<option value="">— ${T("chooseArmy")} —</option>` + ok.map((i) => `<option value="${i}">${i} – ${esc(listName(LISTS[i]))} (${esc(TD(LISTS[i].dates))})</option>`).join("");
  $("selTour").innerHTML = `<option value="">${T("noTournament")}</option>` + TOURS.filter((t) => t.published || (profile && profile.is_admin) || (army && army.tournament === t.id)).map((t) => `<option value="${t.id}">${esc(t.name)}${t.published ? "" : " (" + T("draft") + ")"}${t.event_date ? " – " + tourDates(t) : ""}${t.location ? " – " + esc(t.location) : ""}</option>`).join("");
  $("selTour").value = (army && army.tournament) || "";
}
// ---- scadenza invio liste e sblocchi del list checker ----
let UNLOCKS = [];
async function loadUnlocks() { UNLOCKS = []; if (!session) return; const { data } = await sb.from("tournament_unlocks").select("*").eq("user_id", session.user.id).is("used_at", null); UNLOCKS = data || []; }
const dtFmt = (x) => new Date(x).toLocaleString(DLANG(), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
// invio liste chiuso: torneo chiuso, chiusura a mano degli organizzatori o scadenza passata
const deadlineReached = (t) => !!(t && t.lists_deadline && Date.now() > new Date(t.lists_deadline).getTime());
const deadlinePassed = (t) => !!(t && (t.closed || t.lists_closed || deadlineReached(t)));
const closeWhy = (t) => (t.closed ? "tour" : t.lists_closed ? "manual" : "deadline");
const closedMsg = (t) => (t.closed ? T("lockedTour", { t: t.name }) : t.lists_closed ? T("lockedManual", { t: t.name }) : T("lockedClosed", { t: t.name, d: dtFmt(t.lists_deadline) }));
function lockState(t) {
  if (!deadlinePassed(t)) return { s: "open" };
  if (t.closed) return { s: "closed" }; // torneo chiuso: nemmeno gli sblocchi valgono
  if (REV_NOTES[t.id]) return { s: "unlocked", list: REV_NOTES[t.id].list_id }; // lista da correggere: si può reinviare
  const u = UNLOCKS.find((x) => x.tournament_id === t.id);
  return u ? { s: "unlocked", list: u.list_id } : { s: "closed" };
}
function setTournament(id) {
  const t = TOURS.find((x) => x.id === id) || null;
  const prev = army;
  let list = prev.list;
  if (!list) { army = emptyArmy(t ? t.points : prev.points, t ? t.id : null); currentId = null; setupBuilder(); render(); return; }
  if (t && !A.tournamentAllows(LISTS[list], t)) { const ok = ids.filter((i) => A.tournamentAllows(LISTS[i], t)); list = ok[0] || list; }
  if (t && (t.points !== prev.points || list !== prev.list)) { army = A.newArmy(list, t.points, LISTS); currentId = null; }
  army.tournament = t ? t.id : null;
  setupBuilder(); render();
}
function tourInfoHtml(t) {
  const n = ids.filter((i) => A.tournamentAllows(LISTS[i], t)).length;
  const rules = tourRuleTexts(t); // tutte le regole (cavalleria, alleati, anno…), come nella pagina del torneo
  return `${T("tActive", { t: esc(t.name), d: tourDates(t), l: esc(t.location || "?"), n })}` + (t.dual_lists ? `<br>📋 <b>${T("tDual")}:</b> ${T("dualBuilderHelp")} <span id="dualStat" class="dualstat"></span>` : "") +
    (deadlinePassed(t) && closeWhy(t) !== "deadline" ? `<br>${esc(closedMsg(t))}` : t.lists_deadline ? `<br>${T(deadlinePassed(t) ? "deadlineClosed" : "deadlineInfo", { d: dtFmt(t.lists_deadline) })}` : "") +
    (t.fee != null ? `<br>${feeInfoTxt(t)}` : "") + `<br>${T("tPointsL")}: <b>${t.points}</b> · ${T("tAllies")}: <b>${alliesTxt(t)}</b>` + (rules.length ? ` · ${T("tRules")}: ${rules.map(esc).join("; ")}` : "");
}
function openList(id) { const tl = tourOf(); if (tl && lockState(tl).s !== "open") { toast(T(lockState(tl).s === "closed" ? "errLocked" : "errArmyLocked", { n: lockState(tl).list })); return; }
  openList0(id); }
function openList0(id) { const t = tourOf(); army = A.newArmy(id, t ? t.points : army ? army.points : 200, LISTS); if (t) army.tournament = t.id; armyName = ""; currentId = null; $("selList").value = id; $("armyName").value = ""; render(); }

// illustrazione e colori dell'esercito scelto nel costruttore
let LOOK_ID = null;
function armyLook(L) {
  const box = $("armyCover"), V = $("view-builder"); if (!box || !V) return;
  if (!L || !window.ARMYART) { box.hidden = true; box.innerHTML = ""; LOOK_ID = null; ["--acc", "--acc2", "--accsoft"].forEach((k) => V.style.removeProperty(k)); V.classList.remove("themed"); return; }
  if (LOOK_ID === L.id) return; LOOK_ID = L.id;
  box.innerHTML = ARMYART.cover(L, { title: listName(L) }); box.hidden = false;
  const th = ARMYART.theme(L); V.style.setProperty("--acc", th.acc); V.style.setProperty("--acc2", th.acc2); V.style.setProperty("--accsoft", th.soft); V.classList.add("themed");
}
function render() { renderMain(); updateSaveBtn(); }
function renderMain() {
  if (!army && !loadLocal()) army = emptyArmy(200); // il costruttore può aprirsi prima che l'avvio abbia preparato l'esercito
  const L = LISTS[army.list];
  $("selList").value = army.list; $("selPts").value = army.points; $("armyName").value = armyName;
  { const L0 = LISTS[army.list]; const y = army.year; $("armyYear").value = y == null ? "" : Math.abs(y);
    $("armyYearE").options[0].text = T("bc"); $("armyYearE").options[1].text = T("ad");
    $("armyYearE").value = y != null ? (y < 0 ? "bc" : "ad") : (L0 && L0.years && L0.years[1] < 0 ? "bc" : "ad");
    const yr = tourOf() && (tourOf().rules || []).some((r) => r.kind === "yearRequired"); $("armyYear").required = !!yr;
    $("armyYear").placeholder = L0 && L0.years ? `${Math.abs(L0.years[0])}–${Math.abs(L0.years[1])}` : ""; }
  const tt = tourOf(); $("selTour").value = tt ? tt.id : ""; $("selPts").disabled = !!tt;
  $("tourInfo").hidden = !tt; if (tt) $("tourInfo").innerHTML = tourInfoHtml(tt);
  $("bSend").hidden = !tt; dualPaint(tt); $("bSendAs").hidden = !(tt && profile && profile.is_admin);
  const ls = tt ? lockState(tt) : { s: "open" };
  LOCKED = ls.s === "closed";
  if (ls.s === "unlocked" && army.list !== ls.list && LISTS[ls.list]) { const keep = army.tournament; army = A.newArmy(ls.list, tt.points, LISTS); army.tournament = keep; currentId = null; }
  $("view-builder").classList.toggle("locked", LOCKED);
  $("selList").disabled = $("q").disabled = ls.s !== "open";
  if (ls.s !== "open") $("selPts").disabled = true;
  $("bSend").disabled = LOCKED; $("bSave").disabled = LOCKED;
  $("lockBox").hidden = ls.s === "open";
  if (ls.s === "closed") $("lockBox").textContent = closedMsg(tt);
  if (ls.s === "unlocked") $("lockBox").textContent = T("lockedUnlocked", { t: tt.name, n: ls.list });
  $("lockBox").className = "lockbox " + ls.s;
  $("totMax").textContent = army.points;
  const empty = !army.list || !LISTS[army.list];
  $("armyArea").hidden = $("field").hidden = empty; $("emptyHint").hidden = !empty;
  $("bReset").disabled = empty || LOCKED || !army.corps.some((c) => (c.units || []).length);
  $("bXlsx").disabled = $("bMail").disabled = $("bOdds").disabled = empty;
  ["bSave", "bSaveAs", "bExport", "bSend"].forEach((id) => { if (empty) $(id).disabled = true; else if (id !== "bSend" && id !== "bSave") $(id).disabled = false; });
  if (empty) {
    $("selList").value = ""; $("listInfo").innerHTML = ""; armyLook(null); $("optBox").innerHTML = ""; $("allyBox").innerHTML = ""; $("tot").textContent = "0";
    $("emptyHint").innerHTML = `<b>${T("emptyTitle")}</b><br>${T("emptyHelp")}`;
    $("msgs").innerHTML = `<div class="msg info">${T("emptyTitle")}</div>`; $("summary").innerHTML = "";
    saveLocal(); return;
  }
  armyLook(L);
  $("listInfo").innerHTML = `<b>#${L.id} ${esc(listName(L))}</b>${L.name_en && L.name_en !== listName(L) ? ` <i>(${esc(L.name_en)})</i>` : ""} · ${esc(TD(L.dates))}${subPeriod(L.id) ? ` · ${T(subPeriod(L.id)[0])}` : ""} · ${T("colTerr")}: ${esc(listTerr(L))} · ${T("command")} +${L.command}${L.commandAlt ? ` (+${L.commandAlt.value} ${esc(L.commandAlt.cond)})` : ""}` +
    (army.points !== 200 ? " " + T("cmdAt", { p: army.points, c: A.commandFor(L.command, army.points) }) : "") +
    (L.strategists.length ? ` · ${T("strategist")}: ${esc(L.strategists.map(TD).join(", "))}` : "");
  $("optBox").innerHTML = optionBoxes(L, army.options, "main");
  renderAllyBox(L); renderCorps(); renderRef(); validate(); renderField(); saveLocal();
}

// ---------- l'armata sul tavolo ----------
const G = window.GLYPHS;
const corpsColor = (c, ci) => (c.ally ? G.ALLY : G.CORPS[ci % G.CORPS.length]);
function renderField() {
  const L = LISTS[army.list]; const cost = A.armyCost(army, LISTS); const pts = army.points;
  const tt = tourOf();
  const seg = army.corps.map((c, ci) => `<span style="width:${Math.min(100, 100 * cost.perCorps[ci] / pts)}%;background:${corpsColor(c, ci)}" title="${esc(T("corps", { n: ci + 1 }))}: ${cost.perCorps[ci]} pt"></span>`).join("");
  const over = cost.total > pts;
  renderDeploy(cost);
  $("field").innerHTML = `<div class="fhead">
      <div class="ftitle">${bannerOf(L.id, 92, "fbanner")}<div><h2>${esc(armyName || listName(L))}</h2>
        <p>#${L.id} ${esc(listName(L))} · ${esc(TD(L.dates))} · ${esc(listTerr(L))}${tt ? ` · <span class="ftour">${esc(tt.name)}</span>` : ""}</p></div></div>
      <div class="fpts ${over ? "over" : ""}"><b>${cost.total}</b><small>/ ${pts} pt</small><div class="pbar">${seg}</div>
        <div class="fcoh">${(() => { const k = A.cohesion(army, LISTS), m = A.commandInfo(army, LISTS); return `${k.units} ${T("unitsWord")} · ${T("armyBreak")}: <b>${k.breakPoint}</b> · ${T("cmdValue")}: <b>+${m.used}/+${m.max}</b> · ${T("initiative")}: <b>${A.initiative(army, LISTS).total}</b>`; })()}</div></div>
    </div>`;
}

// Schieramento plausibile: corpi affiancati su una linea, eventuale seconda linea di sostegno
const MOUNTED = new Set(["lh", "cav", "knight", "camel", "lcamel", "chariot", "lchariot"]);
// ordine dei corpi sul tavolo (da sinistra a destra): il corpo con più fanteria al centro,
// quelli con più cavalleria verso le ali. Lo usano sia lo schieramento sia i riquadri dei corpi.
// il tavolo si ridisegna quando cambia la larghezza della finestra
let _rsz = null; window.addEventListener("resize", () => { clearTimeout(_rsz); _rsz = setTimeout(() => { if (army && army.list && !$("view-builder").hidden) renderDeploy(A.armyCost(army, LISTS)); }, 150); });
function deployOrder(ar = army) {
  const N = ar.corps.length;
  // ordine scelto col pulsante "Ordina i comandi" (stesso numero di comandi), altrimenti fisso: 2 a sinistra, 1 al centro, 3 a destra
  const L0 = ar.layout; if (Array.isArray(L0) && L0.length === N && [...L0].sort((a, b) => a - b).every((v, i) => v === i)) return { order: [...L0], mid: Math.floor((N - 1) / 2) };
  if (N) { const order = N === 1 ? [0] : [1, 0, ...[...Array(N).keys()].slice(2)]; return { order, mid: order.indexOf(0) }; }
  const footShare = (c) => { const CL = LISTS[c.ally ? c.ally.list : ar.list]; let f = 0, n = 0;
    (c.units || []).forEach((u, ui) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
      const k = G.family(it); if (k === "camp" || k === "fort" || k === "obst") return; n += u.qty; if (!MOUNTED.has(k) && k !== "lh" && k !== "lcamel") f += u.qty; });
    return n ? f / n + n / 1000 : -1; };
  const ranked = [...Array(N).keys()].sort((a, b) => footShare(ar.corps[b]) - footShare(ar.corps[a]) || a - b);
  const order = N ? [ranked[0]] : []; ranked.slice(1).forEach((ci, i) => (i % 2 ? order.push(ci) : order.unshift(ci)));
  return { order, mid: N ? order.indexOf(ranked[0]) : 0 };
}
function renderDeploy(cost, shrink = 1, pass = 0, ar = army, host = $("deploy")) {
  if (!host || !ar) return;
  if (ar.free) return renderFreeDeploy(cost, ar, host);
  // larghezza utile del tavolo (se la sezione è nascosta si usa quella della colonna principale)
  const hostW = host.clientWidth || ($("armyArea") && $("armyArea").clientWidth) || (document.querySelector("#view-builder main section") || {}).clientWidth || 990;
  const avail = Math.max(300, hostW - 56) * shrink;
  const N = ar.corps.length;
  const { order, mid } = deployOrder(ar);
  const C = order.map((ci, pos) => {
    const c = ar.corps[ci]; const CL = LISTS[c.ally ? c.ally.list : ar.list]; const col = corpsColor(c, ci);
    const side = pos < mid ? -1 : pos > mid ? 1 : 0;
    const g = { lh: [], cav: [], li: [], foot: [], terr: [], camp: [] };
    (c.units || []).forEach((u, ui) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
      const f = G.family(it); const name = troopName(it) + (u.upgrades.length ? " + " + u.upgrades.map(upName).join(", ") : "");
      const si = CL.sections.flatMap((S) => S.slots).findIndex((sl) => sl.id === u.slot);
      const k = f === "camp" ? "camp" : f === "fort" || f === "obst" ? "terr" : f === "lh" || f === "lcamel" ? "lh" : MOUNTED.has(f) ? "cav" : f === "li" ? "li" : "foot";
      const pr = unitProf(it, u);
      for (let i = 0; i < u.qty; i++) g[k].push({ it, name, d: G.depthOf(f, it), si: si * 100 + u.item, ui, u, pr }); });
    g.foot.sort((p, q) => p.si - q.si);
    // le truppe leggere stanno nella fascia avanzata (fino a 7 UD), il resto nella linea principale (entro 5 UD)
    return { ci, c, CL, col, side, g, n: g.cav.length + g.foot.length, l2: [] };
  });
  const total = C.reduce((s, x) => s + x.n, 0);
  let bw = 72; const gapC = 16;
  const cap = (w) => Math.floor((avail - gapC * (N - 1)) / (w + 2));
  if (total > cap(bw)) { // seconda linea: il sostegno (ultimi reparti della lista) va dietro il proprio corpo
    const C1 = cap(bw);
    C.forEach((x) => { let front = Math.max(Math.ceil(x.n / 2), Math.round(x.n * C1 / total)); let move = x.n - front;
      const FIXED = new Set(["art", "eleph", "wagon"]);
      for (let i = x.g.foot.length - 1; i >= 0 && move > 0; i--) { const b = x.g.foot[i];
        if (FIXED.has(G.family(b.it)) || x.g.foot.length - 1 <= 0) continue;
        x.l2.unshift(...x.g.foot.splice(i, 1)); move--; } });
  }
  const lightOf = (x) => x.side < 0 ? [...x.g.lh, ...x.g.li] : x.side > 0 ? [...x.g.li, ...x.g.lh] : (() => { const a = x.g.lh, h = Math.ceil(a.length / 2); return [...a.slice(0, h), ...x.g.li, ...a.slice(h)]; })();
  // ogni corpo occupa la larghezza della sua fila più lunga (linea principale, seconda linea o fascia delle leggere)
  const need = C.reduce((s, x) => s + Math.max(x.n - x.l2.length, x.l2.length, lightOf(x).length, x.g.terr.length, 1), 0);
  bw = Math.max(24, Math.min(72, Math.floor((avail - gapC * (N - 1)) / need) - 3));
  const half = (a) => [a.slice(0, Math.ceil(a.length / 2)), a.slice(Math.ceil(a.length / 2))];
  const line = (x) => { const { cav, foot } = x.g;
    if (x.side < 0) return [...cav, ...foot];
    if (x.side > 0) return [...foot, ...cav];
    const [b1, b2] = half(cav);
    return [...b1, ...foot, ...b2]; };
  const px = (b) => Math.round(bw * b.d / 40);
  const hOf = (arr) => arr.reduce((m, b) => Math.max(m, px(b)), 0);
  const LF = C.map(lightOf), HF = Math.max(0, ...LF.map(hOf));
  const GAP = HF ? Math.round(bw * 1.2) : 0; // distanza tra la fascia delle leggere (7 UD) e la linea principale (5 UD), in scala
  const L1 = C.map(line), H1 = Math.max(0, ...L1.map(hOf)), H2 = Math.max(0, ...C.map((x) => hOf(x.l2))), HT = Math.max(0, ...C.map((x) => hOf(x.g.terr)));
  const drag = host.id === "deploy" && ar === army && !LOCKED; // nel costruttore le basette si spostano da un corpo all'altro
  const tips = []; host._tips = tips; // dati di ogni basetta per la finestra informativa
  const genSeen = new Set(); // generale incluso: stendardo dell'esercito sulla prima basetta dell'unità
  const genFlag = (ci, ui, CL) => { const c = ci != null && ar.corps[ci]; if (!c || !c.general || !c.general.included || c.general.includedIn !== ui || genSeen.has(ci)) return ""; genSeen.add(ci);
    return `<span class="genflag" title="${esc(T("genIncludedHere"))}">${bannerOf(CL && CL.id || ar.list, 26)}</span>`; };
  const base = (b, col, CL, ci) => { const k = tips.push({ b, CL, ci, ar }) - 1; const q = b.pr ? { q: b.pr.q, arm: b.pr.armour } : null; const gf = genFlag(ci, b.ui, CL);
    const al = `${b.name}${b.pr ? " – " + T("tipQ_" + b.pr.q) + (b.pr.armour ? ", " + T("tipArm" + b.pr.armour) : "") : ""}`;
    return `<span class="dbase${drag && ci != null ? " drag" : ""}" data-tip="${k}" tabindex="0" role="button" aria-label="${esc(al)}${drag && ci != null ? esc(" – " + T("a11yMove")) : ""}" ${drag && ci != null ? `data-ci="${ci}" data-ui="${b.ui}"` : ""}>${G.glyph(b.it, col, bw, 0, "", CL, q)}${gf}</span>`; };
  const cols = C.map((x, i) => `<div class="dcorps" data-ci="${x.ci}" style="--cc:${x.col}">
      ${HF ? `<div class="dl dfront" style="height:${HF}px;margin-bottom:${GAP}px">${LF[i].map((b) => base(b, x.col, x.CL, x.ci)).join("")}</div>` : ""}
      ${HT ? `<div class="dl dterr" style="height:${HT}px">${x.g.terr.map((b) => base(b, x.col, x.CL, x.ci)).join("")}</div>` : ""}
      <div class="dl d1" style="height:${Math.max(H1, 20)}px">${L1[i].map((b) => base(b, x.col, x.CL, x.ci)).join("") || `<span class="fempty">${T(drag ? "dragHere" : "noUnits")}</span>`}</div>
      ${H2 ? `<div class="dl d2" style="height:${H2}px">${x.l2.map((b) => base(b, x.col, x.CL, x.ci)).join("")}</div>` : ""}
      <div class="dlabel">${x.c.general && !x.c.general.included ? `<span class="dbase dgen" data-tip="${tips.push({ gen: true, ci: x.ci, ar }) - 1}" tabindex="0" role="button" aria-label="${esc((x.ci === 0 ? T("genCiC") : T("genOf", { n: x.ci + 1 })) + " – " + T(x.c.general.quality))}" style="--cc:${x.col};width:${Math.round(bw * .45)}px;height:${Math.round(bw * .45)}px">★</span>` : ""}<span class="flag" style="background:${x.col}"></span><b>${x.ci === 0 ? T("corpsCiC") : T("corps", { n: x.ci + 1 })}</b>
      <span>${T(x.c.general.quality)}${x.c.ally ? " · " + esc(listName(x.CL)) : ""} · ${cost.perCorps[x.ci]} pt</span></div></div>`).join("");
  const camps = C.flatMap((x) => x.g.camp.map((b) => base(b, "#8a7d5c", x.CL, x.ci))).join(""); // il campo non ha il colore di un comando
  // linea tratteggiata che separa le due zone di schieramento (reg. pag. 78)
  const zones = HF ? `<div class="dzone" style="top:${26 + HF + Math.round(GAP / 2)}px" title="${esc(T("zoneLight") + " · " + T("zoneHeavy"))}"></div>` : "";
  host.innerHTML = `<div class="dtable">${bannerOf(ar.list, 58, "dbanner")}${zones}<div class="dline">${cols}</div>${camps ? `<div class="dcamp">${camps}</div>` : ""}</div>${drag ? deployModeBar(ar) : ""}${drag && N > 1 ? `<p class="mut small dhint">✋ ${T("dragHint")}</p><div class="row noprint darr"><button id="autoArr">⇆ ${T("autoArr")}</button>${ARR_UNDO && ARR_UNDO.list === army.list ? `<button id="autoArrUndo" class="sec">↶ ${T("autoArrUndo")}</button>` : ""}<span class="mut small">${T("autoArrHelp")}</span></div>` : ""}`;
  if (drag) wireDeployDrag(host);
  wireUnitTips(host); wireDeployMode(host);
  const ab = host.querySelector("#autoArr"); if (ab) ab.onclick = () => { const r = autoArrange(); if (r) { render(); toast(T("autoArrDone")); } else toast(T("autoArrNone")); };
  const ub = host.querySelector("#autoArrUndo"); if (ub) ub.onclick = () => { if (!ARR_UNDO) return; if (ARR_UNDO.layout) army.layout = ARR_UNDO.layout; else delete army.layout; ARR_UNDO = null; render(); };
  // controllo finale: se qualcosa esce dal tavolo, si rimpiccioliscono le basette
  const tb = host.querySelector(".dtable"), dl = host.querySelector(".dline");
  if (tb && dl && tb.clientWidth && pass < 4) { const over = dl.scrollWidth - (tb.clientWidth - 36);
    if (over > 2) renderDeploy(cost, shrink * Math.max(0.6, (tb.clientWidth - 36) / dl.scrollWidth) * 0.98, pass + 1, ar, host); }
}

// ===== schieramento libero sul tavolo, con terreno (misure in UD: basetta larga 4 UD) =====
const TERR = { hill: "#b39b62", wood: "#3d6b34", field: "#c8b45c", marsh: "#5f8a80", rough: "#8c7b5e", village: "#9a6848", river: "#4a7fb2", road: "#a2957a" };
const TERR_SIZE = { hill: [16, 10], wood: [14, 10], field: [16, 12], marsh: [14, 9], rough: [14, 9], village: [8, 8], river: [40, 4], road: [40, 3] };
// ponte verso le pagine in file separati (js/sfida.js): solo lettura dei dati e delle funzioni del costruttore
window.ADLG_APP = { LBL,
  get LISTS() { return LISTS; }, get army() { return army; }, get session() { return session; }, get profile() { return profile; }, get TOURS() { return TOURS; }, sb, A, G, T, esc,
  listName, troopName, corpsColor, freeKey: (...a) => freeKey(...a), freeBases: (ar) => freeBases(ar), freeDefaults: (...a) => freeDefaults(...a), toast: (m) => toast(m),
  unitTip: (el, x) => showTipAt(el, x), troopName: (it) => troopName(it), hideTip: () => hideUnitTip(), unitProf: (it, u) => unitProf(it, u),
};
let FREE_SEL = null;
// selezione di più basette (vista in linea e tavolo libero): Ctrl/⌘ o Maiusc + clic, oppure la modalità «Selezione multipla» per il tocco
let MSEL_MODE = false; const LSEL = new Set(), FSEL = new Set();
const selSet = () => (army && army.free ? FSEL : LSEL);
function deployModeBar(ar) {
  return `<div class="row noprint dmode" role="group" aria-label="${esc(T("fdMode"))}"><span class="mut small">${T("fdMode")}</span>
    <button type="button" data-dmode="line" class="${ar.free ? "" : "on"}" aria-pressed="${!ar.free}">${T("fdLine")}</button>
    <button type="button" data-dmode="free" class="${ar.free ? "on" : ""}" aria-pressed="${!!ar.free}">${T("fdFree")}</button>
    <span class="msel-sep"></span><button type="button" id="dmMulti" class="${MSEL_MODE ? "on" : ""}" aria-pressed="${MSEL_MODE}" title="${esc(T("mselHelp"))}">☑ ${T("mselMode")}</button>
    <span id="dmSelInfo" class="mut small" aria-live="polite"></span><button type="button" id="dmSelClr" class="lnk" hidden>${T("mselClear")}</button></div>`;
}
function selInfo(host) {
  const n = selSet().size, i = host.querySelector("#dmSelInfo"), c = host.querySelector("#dmSelClr"); if (!i) return;
  i.textContent = n ? T("mselCount", { n }) : ""; c.hidden = !n;
}
function wireDeployMode(host) {
  host.querySelectorAll("[data-dmode]").forEach((b) => (b.onclick = () => { army.free = b.dataset.dmode === "free"; if (!army.free) FREE_SEL = null; LSEL.clear(); FSEL.clear(); saveLocal(); renderDeploy(A.armyCost(army, LISTS)); }));
  const mb = host.querySelector("#dmMulti"); if (mb) mb.onclick = () => { MSEL_MODE = !MSEL_MODE; mb.classList.toggle("on", MSEL_MODE); mb.setAttribute("aria-pressed", MSEL_MODE); };
  const cb = host.querySelector("#dmSelClr"); if (cb) cb.onclick = () => { LSEL.clear(); FSEL.clear(); host.querySelectorAll(".msel").forEach((x) => x.classList.remove("msel")); selInfo(host); };
  selInfo(host);
}
// basette e posizioni di partenza: in js/freedeploy.js, usato anche dal server per le battaglie delle campagne
const { freeKey, freeBases, freeDefaults } = window.ADLG_FREEDEP({ lists: () => LISTS, unitProf: (...a) => unitProf(...a), troopName: (it) => troopName(it), order: (ar) => deployOrder(ar) });
const FREE_MATS = ["desert", "grass"]; // il primo è il predefinito; // img/mats/<nome>.jpg, -loss.jpg, -turn.jpg
function renderFreeDeploy(cost, ar, host) {
  const edit = host.id === "deploy" && ar === army && !LOCKED;
  const W = ar.tableW || (ar.points >= 300 ? 180 : 120), H = 80;
  // tappeti FIW 135 × 80 cm: area di gioco 120 × 80 al centro, spazio per le perdite a sinistra (10 cm) e segnaturni a destra (5 cm)
  const mat = W === 120 && FREE_MATS.includes(ar.mat || FREE_MATS[0]) ? (ar.mat || FREE_MATS[0]) : "";
  const hostW = host.clientWidth || ($("armyArea") && $("armyArea").clientWidth) || 900;
  const ppu = Math.max(3, Math.min(12, (hostW - 24) / (W + (mat ? 15 : 0))));
  const bases = freeBases(ar); const def = freeDefaults(ar, bases, W, H);
  ar.place = ar.place || {}; ar.terrain = ar.terrain || [];
  const P = (b) => ar.place[b.key] || def[b.key];
  const tips = []; host._tips = tips;
  const terr = ar.terrain.map((t, i) => { const sh = t.t === "river" || t.t === "road" ? `border-radius:${t.h * ppu / 2}px` : t.t === "village" ? "border-radius:3px" : "border-radius:45%";
    return `<div class="fterr t-${t.t}${FREE_SEL === "t" + i ? " sel" : ""}" data-terr="${i}" tabindex="${edit ? 0 : -1}" role="img" aria-label="${esc(T("ter_" + t.t))}" style="left:${t.x * ppu}px;top:${t.y * ppu}px;width:${t.w * ppu}px;height:${t.h * ppu}px;background:${TERR[t.t]};${sh}"><span>${T("ter_" + t.t)}</span></div>`; }).join("");
  // generali non inclusi in un'unità: basetta rotonda di 1 UD (4 cm) dietro al proprio comando
  const gens = ar.corps.map((c, ci) => ({ c, ci })).filter((x) => x.c.general && !x.c.general.included).map((x) => {
    const mine = bases.filter((b) => b.ci === x.ci).map(P); const cx = mine.length ? mine.reduce((a, p) => a + p.x, 0) / mine.length : W / 2;
    const maxY = mine.length ? Math.max(...mine.map((p) => p.y)) : H - 10;
    return { ...x, key: `${x.ci}|gen`, def: { x: Math.max(0, Math.min(W - 4, Math.round(cx))), y: Math.max(0, Math.min(H - 4, Math.round(maxY + 4.5))) } }; });
  const GP = (g) => ar.place[g.key] || g.def;
  const gs = gens.map((g) => { const p = GP(g); const k = tips.push({ gen: true, ci: g.ci, ar }) - 1;
    return `<span class="fbase fgen dbase" data-tip="${k}" data-fgen="${esc(g.key)}" tabindex="${edit ? 0 : -1}" aria-label="${esc((g.ci === 0 ? T("genCiC") : T("genOf", { n: g.ci + 1 })) + " – " + T(g.c.general.quality))}" style="left:${p.x * ppu}px;top:${p.y * ppu}px;width:${4 * ppu}px;height:${4 * ppu}px;--cc:${corpsColor(g.c, g.ci)}">★</span>`; }).join("");
  const bs = bases.map((b) => { const p = P(b); const k = tips.push({ b: { it: b.it, name: b.name, u: b.u, pr: b.pr, ui: b.ui }, CL: b.CL, ci: b.ci, ar }) - 1;
    return `<span class="fbase dbase" data-tip="${k}" data-fkey="${esc(b.key)}" tabindex="${edit ? 0 : -1}" aria-label="${esc(b.name)}" style="left:${p.x * ppu}px;top:${p.y * ppu}px;width:${4 * ppu}px">${G.glyph(b.it, corpsColor(ar.corps[b.ci], b.ci), Math.round(4 * ppu), Math.max(2, Math.round(b.d * ppu)), "", b.CL, b.pr ? { q: b.pr.q, arm: b.pr.armour } : null)}${(() => { const g = ar.corps[b.ci].general; // generale incluso: stendardo sulla prima basetta dell'unità
      return g && g.included && g.includedIn === b.ui && /#0$/.test(b.key) ? `<span class="genflag" title="${esc(T("genIncludedHere"))}">${bannerOf(b.CL && b.CL.id || ar.list, Math.max(22, Math.round(4 * ppu * .8)))}</span>` : ""; })()}</span>`; }).join("");
  // griglia in UD (1 UD = 4 cm, la larghezza di una basetta): linee sottili ogni UD, più marcate ogni 5 UD
  const UDc = 4; const grid = Array.from({ length: Math.round(W / UDc) - 1 }, (_, i) => `<i class="gv${(i + 1) % 5 ? "" : " g5"}" style="left:${(i + 1) * UDc * ppu}px"></i>`).join("")
    + Array.from({ length: Math.round(H / UDc) - 1 }, (_, i) => `<i class="gh${(i + 1) * UDc === H / 2 ? " mid" : (i + 1) % 5 ? "" : " g5"}" style="top:${(i + 1) * UDc * ppu}px"></i>`).join("")
    + `<span class="fscale" style="width:${5 * UDc * ppu}px">5 UD = 20 cm</span>`;
  const pal = edit ? `<div class="row noprint fpal"><span class="mut small">${T("fdAddTerr")}</span>${Object.keys(TERR).map((t) => `<button type="button" data-addterr="${t}"><i style="background:${TERR[t]}"></i>${T("ter_" + t)}</button>`).join("")}
      ${W === 120 ? `<label class="small">${T("fdMat")} <select id="fdMat">${[...FREE_MATS, "none"].map((m) => `<option value="${m}"${(mat || "none") === m ? " selected" : ""}>${T("mat_" + m)}</option>`).join("")}</select></label>` : ""}
      <label class="small">${T("fdWidth")} <select id="fdW"><option value="120"${W === 120 ? " selected" : ""}>120 × 80 cm (30 × 20 UD)</option><option value="180"${W === 180 ? " selected" : ""}>180 × 80 cm (45 × 20 UD)</option></select></label>
      ${FREE_SEL && FREE_SEL[0] === "t" ? `<button type="button" id="fdBig">⤢ ${T("fdBigger")}</button><button type="button" id="fdSmall">⤡ ${T("fdSmaller")}</button><button type="button" id="fdTurn">↻ ${T("fdTurn")}</button><button type="button" id="fdDel" class="danger">🗑 ${T("fdDelTerr")}</button>` : ""}
      <button type="button" id="fdReset">↺ ${T("fdReset")}</button></div>` : "";
  host.innerHTML = `${edit ? deployModeBar(ar) : ""}<div class="fboardwrap${mat ? " withmat" : ""}">${mat ? `<div class="fmatside" style="width:${10 * ppu}px;height:${H * ppu}px;background-image:url(img/mats/${mat}-loss.jpg)" title="${esc(T("matLoss"))}"></div>` : ""}<div class="fboard${mat ? " hasmat" : ""}" style="width:${W * ppu}px;height:${H * ppu}px${mat ? `;background-image:url(img/mats/${mat}.jpg)` : ""}" aria-label="${esc(T("fdBoard", { w: W, h: H, uw: W / 4, uh: H / 4 }))}">${grid}<span class="fenemy">${T("fdEnemy")}</span><span class="fown">${T("fdOwn")}</span>${terr}${bs}${gs}</div>${mat ? `<div class="fmatside" style="width:${5 * ppu}px;height:${H * ppu}px;background-image:url(img/mats/${mat}-turn.jpg)" title="${esc(T("matTurn"))}"></div>` : ""}</div>
    ${edit ? `<p class="mut small dhint">✋ ${T("fdHint")}</p>${pal}` : ""}`;
  wireUnitTips(host); if (!edit) return;
  wireDeployMode(host);
  const board = host.querySelector(".fboard");
  const snap = (v) => Math.round(v); // al centimetro
  // basette e generali selezionabili: key → { el, get, set, maxX, maxY }
  const REG = {};
  [...FSEL].forEach((k) => { if (!board.querySelector(`[data-fkey="${CSS.escape(k)}"],[data-fgen="${CSS.escape(k)}"]`)) FSEL.delete(k); });
  const toggleSel = (k, on) => { if (on === undefined ? !FSEL.has(k) : on) FSEL.add(k); else FSEL.delete(k); if (REG[k]) REG[k].el.classList.toggle("msel", FSEL.has(k)); selInfo(host); };
  // sposta il gruppo selezionato di (dx, dy) cm, fermandosi ai bordi del tavolo per tutte le basette
  const groupBounds = (mem) => { let lo = -1e9, hi = 1e9, lo2 = -1e9, hi2 = 1e9;
    mem.forEach((m) => { lo = Math.max(lo, -m.xy0.x); hi = Math.min(hi, m.maxX() - m.xy0.x); lo2 = Math.max(lo2, -m.xy0.y); hi2 = Math.min(hi2, m.maxY() - m.xy0.y); }); return [lo, hi, lo2, hi2]; };
  const groupMembers = () => [...FSEL].filter((k) => REG[k]).map((k) => ({ ...REG[k], k, xy0: { ...REG[k].get() } }));
  const placeGroup = (mem, dx, dy, commit) => { const [lo, hi, lo2, hi2] = groupBounds(mem); dx = Math.max(lo, Math.min(hi, dx)); dy = Math.max(lo2, Math.min(hi2, dy));
    mem.forEach((m) => { const xy = { x: m.xy0.x + dx, y: m.xy0.y + dy }; m.el.style.left = xy.x * ppu + "px"; m.el.style.top = xy.y * ppu + "px"; if (commit) m.set(xy); }); };
  const dragEl = (el, getXY, setXY, maxX, maxY, key) => {
    if (key) { REG[key] = { el, get: getXY, set: setXY, maxX, maxY }; el.classList.toggle("msel", FSEL.has(key)); }
    el.ondragstart = (e) => e.preventDefault();
    el.onpointerdown = (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (_) {}
      const toggle = key && (MSEL_MODE || e.ctrlKey || e.metaKey || e.shiftKey), mem = key && FSEL.size > 1 && FSEL.has(key) ? groupMembers() : null;
      const r = board.getBoundingClientRect(); const st = getXY(); const ox = (e.clientX - r.left) / ppu - st.x, oy = (e.clientY - r.top) / ppu - st.y; let moved = false;
      const mv = (ev) => { const x = Math.max(0, Math.min(maxX(), snap((ev.clientX - r.left) / ppu - ox))), y = Math.max(0, Math.min(maxY(), snap((ev.clientY - r.top) / ppu - oy)));
        if (!moved && Math.hypot(x - st.x, y - st.y) < 0.5) return; moved = true; hideUnitTip();
        if (mem) { el._d = { dx: snap((ev.clientX - r.left) / ppu - ox) - st.x, dy: snap((ev.clientY - r.top) / ppu - oy) - st.y }; placeGroup(mem, el._d.dx, el._d.dy, false); return; }
        el.style.left = x * ppu + "px"; el.style.top = y * ppu + "px"; el._xy = { x, y }; };
      const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("lostpointercapture", up);
        if (moved && mem && el._d) { placeGroup(mem, el._d.dx, el._d.dy, true); saveLocal(); }
        else if (moved && el._xy) { setXY(el._xy); saveLocal(); }
        else if (toggle) toggleSel(key);
        else if (e.pointerType !== "mouse" && el.dataset.tip) showUnitTip(el, host);
        el._xy = null; el._d = null; };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("lostpointercapture", up); };
    // da tastiera: frecce per spostare di 1 UD (Maiusc: 5 UD); se la basetta è selezionata con altre, si sposta tutto il gruppo
    el.onkeydown = (e) => { if (e.key === "Escape" && FSEL.size) { FSEL.clear(); Object.values(REG).forEach((m) => m.el.classList.remove("msel")); selInfo(host); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault();
      const m = e.shiftKey ? 20 : 4; /* 1 UD = 4 cm, con Maiusc 5 UD */
      if (key && FSEL.size > 1 && FSEL.has(key)) { placeGroup(groupMembers(), d[0] * m, d[1] * m, true); saveLocal(); return; }
      const st = getXY(); const x = Math.max(0, Math.min(maxX(), st.x + d[0] * m)), y = Math.max(0, Math.min(maxY(), st.y + d[1] * m));
      el.style.left = x * ppu + "px"; el.style.top = y * ppu + "px"; setXY({ x, y }); saveLocal(); };
  };
  board.querySelectorAll(".fgen").forEach((el) => { const g = gens.find((x) => x.key === el.dataset.fgen);
    dragEl(el, () => GP(g), (xy) => { ar.place[g.key] = xy; }, () => W - 4, () => H - 4, g.key); });
  board.querySelectorAll(".fbase:not(.fgen)").forEach((el) => { const b = bases.find((x) => x.key === el.dataset.fkey);
    dragEl(el, () => P(b), (xy) => { ar.place[b.key] = xy; }, () => W - 4, () => H - b.d, b.key); });
  // riquadro di selezione: trascinando su una zona vuota del tavolo (col mouse, o col dito in «Selezione multipla»); un clic sul vuoto deseleziona
  board.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(".fbase,.fterr,.fgen")) return; if (e.pointerType !== "mouse" && !MSEL_MODE) return;
    e.preventDefault(); const r = board.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top; let box = null;
    const mv = (ev) => { const x1 = ev.clientX - r.left, y1 = ev.clientY - r.top; if (!box && Math.hypot(x1 - x0, y1 - y0) < 5) return;
      if (!box) { box = document.createElement("div"); box.className = "fselbox"; board.appendChild(box); }
      Object.assign(box.style, { left: Math.min(x0, x1) + "px", top: Math.min(y0, y1) + "px", width: Math.abs(x1 - x0) + "px", height: Math.abs(y1 - y0) + "px" }); };
    const up = (ev) => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
      if (!box) { if (!e.shiftKey && !e.ctrlKey && !e.metaKey && FSEL.size) { FSEL.clear(); Object.values(REG).forEach((m) => m.el.classList.remove("msel")); selInfo(host); } return; }
      const b0 = box.getBoundingClientRect(); box.remove(); if (!e.shiftKey && !e.ctrlKey && !e.metaKey) FSEL.clear();
      Object.entries(REG).forEach(([k, m]) => { const q = m.el.getBoundingClientRect(); if (q.left < b0.right && q.right > b0.left && q.top < b0.bottom && q.bottom > b0.top) FSEL.add(k); m.el.classList.toggle("msel", FSEL.has(k)); });
      selInfo(host); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); });
  board.querySelectorAll(".fterr").forEach((el) => { const i = +el.dataset.terr; const t = ar.terrain[i];
    el.addEventListener("click", () => { if (FREE_SEL !== "t" + i) { FREE_SEL = "t" + i; renderFreeDeploy(cost, ar, host); const n = host.querySelector(`[data-terr="${i}"]`); if (n) n.focus(); } });
    dragEl(el, () => t, (xy) => { t.x = xy.x; t.y = xy.y; FREE_SEL = "t" + i; }, () => W - t.w, () => H - t.h);
    el.addEventListener("keydown", (e) => { if (e.key === "Delete" || e.key === "Backspace") { ar.terrain.splice(i, 1); FREE_SEL = null; saveLocal(); renderFreeDeploy(cost, ar, host); } }); });
  const again = () => { saveLocal(); renderFreeDeploy(cost, ar, host); };
  host.querySelectorAll("[data-addterr]").forEach((b) => (b.onclick = () => { const t = b.dataset.addterr; const [w, h] = TERR_SIZE[t];
    const n = ar.terrain.length, lin = t === "river" || t === "road"; // i nuovi pezzi non si sovrappongono a quelli già messi
    ar.terrain.push({ t, x: Math.max(0, Math.min(W - w, Math.round((W - w) / 2 + (lin ? 0 : ((n % 5) - 2) * W / 5)))), y: Math.max(0, Math.round(lin ? H / 2 - h / 2 : 14 + (n % 2) * 30 - h / 2)), w, h }); FREE_SEL = "t" + (ar.terrain.length - 1); again(); }));
  const selT = () => FREE_SEL && FREE_SEL[0] === "t" ? ar.terrain[+FREE_SEL.slice(1)] : null;
  const rs = (k) => { const t = selT(); if (!t) return; t.w = Math.max(3, Math.min(W, Math.round(t.w * k))); t.h = Math.max(2, Math.min(H, Math.round(t.h * k))); t.x = Math.min(t.x, W - t.w); t.y = Math.min(t.y, H - t.h); again(); };
  if ($("fdBig")) $("fdBig").onclick = () => rs(1.25);
  if ($("fdSmall")) $("fdSmall").onclick = () => rs(0.8);
  if ($("fdTurn")) $("fdTurn").onclick = () => { const t = selT(); if (!t) return; [t.w, t.h] = [t.h, t.w]; t.x = Math.min(t.x, W - t.w); t.y = Math.min(t.y, H - t.h); again(); };
  if ($("fdDel")) $("fdDel").onclick = () => { ar.terrain.splice(+FREE_SEL.slice(1), 1); FREE_SEL = null; again(); };
  $("fdReset").onclick = () => { ar.place = {}; again(); toast(T("fdResetDone")); };
  $("fdW").onchange = (e) => { ar.tableW = +e.target.value; ar.place = {}; again(); };
  if ($("fdMat")) $("fdMat").onchange = (e) => { ar.mat = e.target.value; saveLocal(); again(); };
  board.addEventListener("click", (e) => { if (e.target === board && FREE_SEL) { FREE_SEL = null; again(); } });
}
// profilo di gioco di un'unità (qualità, armatura, coesione, tiro, abilità) dal simulatore
function unitProf(it, u) {
  const S = window.ADLG_SIM; if (!S || !it || !it.type) return null;
  let q = it.quality || "O"; const mods = [];
  (u && u.upgrades || []).forEach((n) => { const e = S.upgradeEffect(n); if (e.quality) q = e.quality; if (e.mod) mods.push(e.mod); });
  return S.profile(it.type, q, mods);
}
// finestra con dati e informazioni dell'unità: si apre passando sopra la basetta (o toccandola)
let TIP_EL = null;
function hideUnitTip() { if (TIP_EL) TIP_EL.hidden = true; }
// generale: basetta rotonda Ø 1 UD; valore, costo e tipo come nella scheda dell'unità
function genTipHtml(x) {
  const { ci, ar } = x; const c = ar.corps[ci]; const g = c.general || {}; const CL = LISTS[c.ally ? c.ally.list : ar.list];
  const row = (k, v) => v === "" || v == null ? "" : `<tr><th>${k}</th><td>${v}</td></tr>`;
  const val = A.GEN_VALUE[g.quality] || 0, cost = A.generalCost(g, ar.points, !!c.ally);
  const kind = [c.ally ? T("genAllied") : "", g.unreliable ? T("unreliable") : "", g.included ? T("genIncluded") : ""].filter(Boolean).join(" · ") || T("genNormal");
  return `<div class="uthead"><span class="genpin" style="--cc:${corpsColor(c, ci)}">★</span><div><b>${ci === 0 ? T("genCiC") : T("genOf", { n: ci + 1 })}</b><br><small class="mut">${esc(listName(CL))}</small></div></div>
    <div class="utbadges"><span class="ub">${T(g.quality || "Ordinario")}</span>${g.unreliable ? `<span class="ub warn">${T("unreliable")}</span>` : ""}${c.ally ? `<span class="ub">${T("genAllied")}</span>` : ""}</div>
    <table class="uttab">${row(T("genValue"), "+" + val)}${row(T("tipCost"), cost + " pt")}${row(T("genKind"), kind)}${row(T("genBase"), T("genBaseTxt"))}
    ${row(T("tipCorps"), ci === 0 ? T("corpsCiC") : T("corps", { n: ci + 1 }))}</table>`;
}
function unitTipHtml(x) {
  if (x.gen) return genTipHtml(x);
  const { b, CL, ci, ar } = x; const p = b.pr; const S = window.ADLG_SIM;
  const c = ar.corps[ci]; const gen = c && c.general && c.general.included && c.general.includedIn === b.ui;
  const cost = b.u ? A.unitCost(CL, b.u, ar.points) : null;
  const row = (k, v) => v === "" || v == null ? "" : `<tr><th>${k}</th><td>${v}</td></tr>`;
  const skills = p ? ["impact", "imp", "a2m", "polearm", "support", "pavise", "stakes", "expendable"].filter((k) => p[k]).map((k) => T("sk_" + k)).join(", ") : "";
  const cfF = p && S ? S.cf(p, S.profile("Medium swordsmen", "O", []), true) : null, cfM = p && S ? S.cf(p, S.profile("Medium cavalry", "O", []), true) : null;
  const label = b.it.label && b.it.label !== b.it.troop ? LBL(b.it) : "";
  return `<div class="uthead">${G.glyph(b.it, corpsColor(c, ci), 54, 0, "", CL, p ? { q: p.q, arm: p.armour } : null)}<div><b>${esc(troopName(b.it))}</b>${label ? `<div class="mut">${esc(label)}</div>` : ""}
    <div class="utbadges">${p ? `<span class="ub q${p.q}">${T("tipQ_" + p.q)}</span>` : ""}${p && p.armour ? `<span class="ub arm">${T("tipArm" + p.armour)}</span>` : p ? `<span class="ub">${T("tipArm0")}</span>` : ""}${gen ? `<span class="ub gen">★ ${T("tipGen")}</span>` : ""}</div></div></div>
    <table class="uttab">${row(T("tipCat"), p ? T("cat_" + p.cat) : "")}${row(T("tipCost"), cost != null ? cost + " pt" : "")}${row(T("tipUpg"), b.u && b.u.upgrades.length ? esc(b.u.upgrades.map(upName).join(", ")) : "")}
    ${row(T("tipCoh"), p ? p.coh : "")}${row(T("tipShoot"), p && p.shoot ? T("sh_" + p.shoot) : "")}${row(T("tipSkills"), skills)}
    ${row(T("tipCf"), p ? `+${cfF} ${T("tipVsFoot")} · +${cfM} ${T("tipVsMnt")}` : "")}
    ${row(T("tipCorps"), ci === 0 ? T("corpsCiC") : T("corps", { n: ci + 1 }))}</table>`;
}
function showUnitTip(el, host) {
  const x = host._tips && host._tips[+el.dataset.tip]; if (!x) return; showTipAt(el, x);
}
// scheda di un'unità (o di un generale) accanto a un elemento qualsiasi: x = { b: { it, u, pr, ui }, CL, ci, ar } oppure { gen: true, ci, ar }
function showTipAt(el, x) {
  if (!TIP_EL) { TIP_EL = document.createElement("div"); TIP_EL.className = "unittip"; TIP_EL.setAttribute("role", "tooltip"); document.body.appendChild(TIP_EL);
    document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".dbase,.unittip,.sftip")) hideUnitTip(); }); window.addEventListener("scroll", hideUnitTip, { passive: true }); }
  TIP_EL.innerHTML = x.html || unitTipHtml(x); TIP_EL.hidden = false;
  const r = el.getBoundingClientRect(), tw = TIP_EL.offsetWidth, th = TIP_EL.offsetHeight;
  let left = Math.min(window.innerWidth - tw - 8, Math.max(8, r.left + r.width / 2 - tw / 2));
  let top = r.top - th - 8; if (top < 8) top = r.bottom + 8; if (top + th > window.innerHeight - 8) top = Math.max(8, window.innerHeight - th - 8);
  TIP_EL.style.left = left + "px"; TIP_EL.style.top = top + "px";
}
function wireUnitTips(host) {
  host.querySelectorAll(".dbase").forEach((el) => {
    el.addEventListener("focus", () => setTimeout(() => { if (document.activeElement === el) showUnitTip(el, host); }, 150)); // dopo lo scorrimento della pagina el.addEventListener("blur", hideUnitTip);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { hideUnitTip(); return; }
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showUnitTip(el, host); return; }
      // nel costruttore: i tasti 1-4 spostano la basetta nel comando con quel numero
      if (el.classList.contains("drag") && /^[1-9]$/.test(e.key)) { const to = +e.key - 1, from = +el.dataset.ci;
        if (to !== from && army.corps[to] && moveUnitTo(from, +el.dataset.ui, to)) { render(); toast(T("dragDone", { c: to === 0 ? T("corpsCiC") : T("corps", { n: to + 1 }) }));
          const f = document.querySelector(`#deploy .dcorps[data-ci="${to}"] .dbase`); if (f) f.focus(); } } });
    el.addEventListener("mouseenter", () => showUnitTip(el, host));
    el.addEventListener("mouseleave", hideUnitTip);
    if (!el.classList.contains("drag")) el.addEventListener("click", () => showUnitTip(el, host));
  });
}
// trascina una basetta da un corpo all'altro (mouse e dito): si sposta 1 unità e si ricalcolano punti e coesione
// ordina i comandi sul tavolo senza toccarne la composizione: quello con più truppe pesanti al centro, gli altri sui fianchi
let ARR_UNDO = null;
function heavyScore(c, ar = army) {
  const CL = LISTS[c.ally ? c.ally.list : ar.list]; let h = 0, n = 0;
  (c.units || []).forEach((u) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
    const f = G.family(it); if (f === "camp" || f === "fort" || f === "obst") return; n += u.qty;
    if (!(f === "li" || f === "lh" || f === "lcamel" || MOUNTED.has(f))) h += u.qty; });
  return h * 1000 + (n ? Math.round(h / n * 999) : 0);
}
function autoArrange() {
  const N = army.corps.length; if (N < 2) return false;
  const ranked = [...Array(N).keys()].sort((a, b) => heavyScore(army.corps[b]) - heavyScore(army.corps[a]) || a - b);
  const order = [ranked[0]]; ranked.slice(1).forEach((ci, i) => (i % 2 ? order.push(ci) : order.unshift(ci)));
  const prev = deployOrder().order;
  if (JSON.stringify(prev) === JSON.stringify(order)) return false;
  ARR_UNDO = { list: army.list, layout: army.layout || null }; army.layout = order; return true;
}
function moveUnitTo(from, ui, to) {
  const A1 = army.corps[from], B1 = army.corps[to]; if (!A1 || !B1 || from === to) return false;
  const la = A1.ally ? String(A1.ally.list) : "main", lb = B1.ally ? String(B1.ally.list) : "main";
  if (la !== lb) { toast(T("dragAllyNo")); return false; }
  const u = A1.units[ui]; if (!u) return false;
  const same = (x) => x.slot === u.slot && x.item === u.item && JSON.stringify([...(x.upgrades || [])].sort()) === JSON.stringify([...(u.upgrades || [])].sort());
  const dst = B1.units.find(same); if (dst) dst.qty += 1; else B1.units.push({ ...u, upgrades: [...(u.upgrades || [])], qty: 1 });
  u.qty -= 1;
  if (u.qty <= 0) { A1.units.splice(ui, 1); if (A1.general.includedIn === ui) A1.general.includedIn = null; else if (A1.general.includedIn > ui) A1.general.includedIn--; }
  return true;
}
// il comandante in capo prende le truppe del comando k (e il comando k quelle del C-in-C): i generali restano dove sono,
// le truppe restano dove sono sul tavolo (si scambiano anche ordine dei comandi e posizioni libere)
function swapCinC(k, ar = army) {
  const a = ar.corps[0], b = ar.corps[k]; if (!a || !b || !k || a.ally || b.ally) return false;
  [a.units, b.units] = [b.units, a.units];
  [a.general.included, b.general.included] = [!!b.general.included, !!a.general.included];
  [a.general.includedIn, b.general.includedIn] = [b.general.includedIn, a.general.includedIn];
  const ord = deployOrder(ar).order.map((x) => (x === 0 ? k : x === k ? 0 : x)); ar.layout = ord;
  if (ar.place) { const np = {}; Object.keys(ar.place).forEach((key) => { const m = key.match(/^(\d+)\|(.*)$/); const ci = m ? +m[1] : -1;
    np[ci === 0 ? `${k}|${m[2]}` : ci === k ? `0|${m[2]}` : key] = ar.place[key]; }); ar.place = np; }
  return true;
}
// sposta più basette insieme nel comando «to»: dall'ultima unità alla prima, così gli indici non cambiano durante gli spostamenti
function moveManyTo(keys, to) {
  const list = [...keys].map((k) => k.split("|").map(Number)).filter(([ci]) => ci !== to).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let n = 0; list.forEach(([ci, ui]) => { if (moveUnitTo(ci, ui, to)) n++; }); return n;
}
function wireDeployDrag(host) {
  const cnt = {}, all = new Set();
  host.querySelectorAll(".dbase.drag").forEach((el) => { const k0 = el.dataset.ci + "|" + el.dataset.ui; cnt[k0] = (cnt[k0] || 0) + 1; el.dataset.sk = k0 + "|" + (cnt[k0] - 1); all.add(el.dataset.sk); });
  [...LSEL].forEach((k) => { if (!all.has(k)) LSEL.delete(k); });
  const corpsName = (to) => (to === 0 ? T("corpsCiC") : T("corps", { n: to + 1 }));
  const dropMany = (to) => { const n = moveManyTo(LSEL, to); LSEL.clear(); if (n) { render(); toast(T("mselMoved", { n, c: corpsName(to) })); } };
  host.querySelectorAll(".dbase.drag").forEach((el) => {
    el.classList.toggle("msel", LSEL.has(el.dataset.sk));
    el.addEventListener("keydown", (e) => { if (LSEL.size > 1 && LSEL.has(el.dataset.sk) && /^[1-9]$/.test(e.key) && army.corps[+e.key - 1]) { e.stopImmediatePropagation(); e.preventDefault(); dropMany(+e.key - 1); } }, true);
    el.ondragstart = (e) => e.preventDefault(); // niente trascinamento nativo del browser
    el.onpointerdown = (e) => {
      if (e.button > 0 || e.isPrimary === false) return; e.preventDefault();
      const toggle = MSEL_MODE || e.ctrlKey || e.metaKey || e.shiftKey, group = LSEL.size > 1 && LSEL.has(el.dataset.sk);
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      const from = +el.dataset.ci, ui = +el.dataset.ui; const r0 = el.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY;
      let ghost = null, over = null, done = false;
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        hideUnitTip();
        if (!ghost) { ghost = el.cloneNode(true); ghost.className = "dghost"; ghost.style.width = r0.width + "px"; if (group) ghost.insertAdjacentHTML("beforeend", `<b class="dgcount">${LSEL.size}</b>`); document.body.appendChild(ghost); el.classList.add("dragging"); }
        ghost.style.left = ev.clientX - r0.width / 2 + "px"; ghost.style.top = ev.clientY - r0.height / 2 + "px";
        ghost.hidden = true; const t = document.elementFromPoint(ev.clientX, ev.clientY); ghost.hidden = false;
        const c = t && t.closest(".dcorps"); if (over && over !== c) over.classList.remove("dover"); over = c && host.contains(c) ? c : null; if (over) over.classList.add("dover");
      };
      const up = () => {
        window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("lostpointercapture", up);
        if (done) return; done = true;
        if (!ghost && toggle) { const k = el.dataset.sk; if (LSEL.has(k)) LSEL.delete(k); else LSEL.add(k); el.classList.toggle("msel", LSEL.has(k)); selInfo(host.closest("#deploy") || host); return; }
        if (!ghost && e.pointerType !== "mouse") showUnitTip(el, host); // tocco senza trascinare: apre la scheda dell'unità
        if (ghost) ghost.remove(); el.classList.remove("dragging"); if (over) over.classList.remove("dover");
        if (ghost && over && group) { dropMany(+over.dataset.ci); return; }
        if (ghost && over && +over.dataset.ci !== from && moveUnitTo(from, ui, +over.dataset.ci)) { render(); toast(T("dragDone", { c: +over.dataset.ci === 0 ? T("corpsCiC") : T("corps", { n: +over.dataset.ci + 1 }) })); }
      };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
      el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("lostpointercapture", up);
    };
  });
}
function renderAllyBox(L) {
  const allowed = (L.allies || []).filter((a) => a.list && LISTS[a.list] && A.tournamentAllyOk(a.list, tourOf()));
  const maxA = army.points === 300 ? 2 : 1;
  const current = army.corps.map((c, ci) => ({ c, ci })).filter((x) => x.c.ally);
  let h = `<b>${T("allies")}</b> <span class="mut">${T("alliesHelp", { n: maxA, p: army.points })}</span>`;
  if (!allowed.length) { $("allyBox").innerHTML = h + `<div class="mut">${T("noAllies")}</div>`; return; }
  current.forEach(({ c, ci }) => { const a = allowed.find((x) => x.list === c.ally.list);
    h += `<div class="row"><span class="badge">${T("corps", { n: ci + 1 })}</span> ${LISTS[c.ally.list] && LISTS[c.ally.list].virtual ? "" : `#${c.ally.list} `}${esc(listName(LISTS[c.ally.list]))}${a && a.condition ? ` <span class="mut">– ${esc(TD(a.condition))}</span>` : ""} <button data-allyrm="${ci}">${T("removeAlly")}</button></div>`; });
  const free = army.corps.map((c, ci) => ({ c, ci })).filter((x) => x.ci > 0 && !x.c.ally);
  if (current.length < maxA && free.length) {
    h += `<div class="row"><label>${T("addAlly")} <select id="allySel">${allowed.map((a) => `<option value="${a.list}">${a.internal ? "" : `#${a.list} `}${esc(listName(LISTS[a.list]))}${a.condition ? " – " + esc(TD(a.condition)) : ""}</option>`).join("")}</select></label>
      <label>${T("as")} <select id="allyCorps">${free.map((x) => `<option value="${x.ci}">${T("corps", { n: x.ci + 1 })}${x.c.units.length ? " " + T("willEmpty") : ""}</option>`).join("")}</select></label>
      <button class="pri" id="allyAdd">${T("add")}</button></div>`;
  }
  $("allyBox").innerHTML = h;
}
function optionBoxes(L, opts, key) {
  return (L.sections || []).map((s, si) => s.optional && !s.allyTable ? `<label><input type="checkbox" data-opt="${key}" data-si="${si}" ${opts.includes(si) ? "checked" : ""}> ${esc(TD(s.title))}</label>` : "").join(" ");
}

function renderCorps() {
  const cost = A.armyCost(army, LISTS); const coh = A.cohesion(army, LISTS);
  { const k = A.commandInfo(army, LISTS); $("cmdBar").innerHTML = `${T("cmdValue")}: <b>+${k.max}</b> · ${T("cmdUsed")}: <b class="${k.used > k.max ? "bad" : ""}">+${k.used}</b> · ${T("cmdLeft")}: <b>+${Math.max(0, k.left)}</b> <span class="mut">(${T("cmdScale")})</span>`; }
  $("corps").style.setProperty("--n", army.corps.length);
  $("corps").innerHTML = deployOrder().order.map((ci) => { const c = army.corps[ci];
    const CL = listOf(c); const g = c.general;
    const genUnits = (c.units || []).map((u, ui) => { const x = A.slotById(CL, u.slot); return x && x.slot.items[u.item].general ? `<option value="${ui}" ${g.includedIn === ui ? "selected" : ""}>${esc(A.unitLabel(CL, u))}</option>` : ""; }).join("");
    const gc = A.generalCost(g, army.points, !!c.ally);
    return `<div class="corp ${c.ally ? "ally" : ""}" style="--cc:${corpsColor(c, ci)}">
      <h3><span>${ci === 0 ? T("corpsCiC") : T("corps", { n: ci + 1 })}${c.ally ? ` <span class="badge">${T("allyBadge")}: ${esc(listName(CL))}</span>` : ""}</span><span>${cost.perCorps[ci]} pt</span></h3>
      ${ci > 0 && !c.ally && !LOCKED ? `<button type="button" class="mkcinc" data-mkcinc="${ci}" title="${esc(T("mkCinCTip"))}">👑 ${T("mkCinC")}</button>` : ""}
      <div class="cohrow"><span><b>${coh.perCorps[ci].units}</b> ${T("unitsWord")}</span><span title="${esc(T("cohCorpsTip"))}">${T("cohCorps")}: <b>${coh.perCorps[ci].cohesion}</b>${coh.perCorps[ci].camp ? ` <span class="mut">(${T("cohCamp")})</span>` : ""}${coh.perCorps[ci].sacrificable ? ` <span class="mut">(${T("cohSacr", { n: coh.perCorps[ci].sacrificable })})</span>` : ""}</span></div>
      <div class="row">
        <label>${T("general")} <select data-c="${ci}" data-f="quality">${A.generalChoices(army, LISTS, ci).filter((o) => o.why !== "strat" || g.quality === o.q).map((o) => `<option value="${o.q}" ${g.quality === o.q ? "selected" : ""} ${o.ok || g.quality === o.q ? "" : "disabled"}>${T(o.q)} (+${A.GEN_VALUE[o.q]})${o.why === "cmd" ? " – " + T("cmdNoRoom") : ""}</option>`).join("")}</select></label>
        ${ci > 0 && !c.ally ? `<label><input type="checkbox" data-c="${ci}" data-f="unreliable" ${g.unreliable ? "checked" : ""}> ${T("unreliable")}</label>` : ""}
        <label><input type="checkbox" data-c="${ci}" data-f="included" ${g.included ? "checked" : ""}> ${T("included")}</label>
        ${g.included ? `<select data-c="${ci}" data-f="includedIn"><option value="">${T("starUnit")}</option>${genUnits}</select>` : ""}
        <span class="mut">${gc >= 0 ? "+" : ""}${gc} pt</span>
      </div>
      ${(c.units || []).map((u, ui) => A.isCampUnit(CL, u) ? "" : unitRow(CL, ci, u, ui)).join("") || `<div class="mut">${T("noUnits")}</div>`}
    </div>`;
  }).join("") + campBox();
}
// il campo fortificato o sacro non appartiene a nessun comando: riquadro a parte sotto i corpi
function campBox() {
  const rows = []; army.corps.forEach((c, ci) => { const CL = listOf(c); (c.units || []).forEach((u, ui) => { if (A.isCampUnit(CL, u)) rows.push(unitRow(CL, ci, u, ui, true)); }); });
  return rows.length ? `<div class="corp campbox"><h3><span>⛺ ${T("campBox")}</span><span>${A.armyCost(army, LISTS).camp} pt</span></h3><p class="mut small">${T("campBoxTip")}</p>${rows.join("")}</div>` : "";
}
function unitRow(CL, ci, u, ui, neutral) {
  const x = A.slotById(CL, u.slot); if (!x) return "";
  const it = x.slot.items[u.item]; const ups = A.upgradesFor(x.slot, u.item);
  return `<div class="unit">
    <div class="trp">${G.glyph(it, neutral ? "#8a7d5c" : corpsColor(army.corps[ci], ci), 30, 15, "", listOf(army.corps[ci]))}<div>${esc(troopName(it))}${it.general ? " *" : ""} ${it.label ? `<span class="lbl">${esc(LBL(it))}</span>` : ""}</div></div>
    <div class="qty"><button data-c="${ci}" data-u="${ui}" data-q="-1">−</button><b>${u.qty}</b><button data-c="${ci}" data-u="${ui}" data-q="1">+</button><span class="pts">${A.unitCost(CL, u, army.points) * u.qty}</span></div>
    ${ups.length ? `<div class="ups">${ups.map((p) => `<label><input type="checkbox" data-c="${ci}" data-u="${ui}" data-up="${esc(p.name)}" ${u.upgrades.includes(p.name) ? "checked" : ""}> ${esc(upName(p.name))} (${p.cost > 0 ? "+" : ""}${p.cost})</label>`).join("")}</div>` : ""}
  </div>`;
}

const CATK = () => Object.fromEntries(CATALOG.map((c) => [c.key.trim(), c]));
let CAT = null;
// ✓/⚠ costo rispetto al catalogo: servivano durante la revisione delle liste, ora solo per gli admin
function costCheck(it) {
  if (!(profile && profile.is_admin)) return "";
  if (!it.type) return "";
  CAT = CAT || CATK();
  const c = CAT[it.type.trim()]; if (!c) return "";
  const exp = c[it.quality]; const q = T({ M: "mediocre", O: "ordinary", E: "elite" }[it.quality]);
  const nm = (NAMES[c.key.trim()] || {})[LANG] || c.key;
  return exp === it.cost ? ` <span title="${esc(nm)} ${q}: ${exp} pt" style="color:var(--ok)">✓</span>` : ` <span title="${T("catalog")}: ${esc(nm)} ${q} = ${exp} pt" style="color:var(--warn)">⚠ ${exp}</span>`;
}
function upRef(p) {
  if (!(profile && profile.is_admin)) return "";
  if (!p.ref || !p.ref.length) return "";
  return p.ref.every((r) => r === p.cost) ? `<span style="color:var(--ok)">✓</span>` : `<span style="color:var(--warn)" title="${T("catalog")}: ${p.ref.join(", ")}">⚠ ${[...new Set(p.ref)].join("/")}</span>`;
}

function renderRef() {
  const targets = army.corps.map((c, ci) => `<option value="${ci}">${ci === 0 ? T("corps1") : T("corps", { n: ci + 1 })}${c.ally ? " – " + esc(listName(LISTS[c.ally.list])) : ""}</option>`).join("");
  const prev = $("addTo") ? $("addTo").value : "0";
  const pc = A.armyCost(army, LISTS).perCorps || [];
  const chips = army.corps.map((c, ci) => { const nU = (c.units || []).reduce((a, u) => a + u.qty, 0);
    return `<button type="button" class="cchip" data-addto="${ci}" style="--cc:${corpsColor(c, ci)}"><span class="ccsw"></span><span><b>${ci === 0 ? `<span class="cclong">${T("corps1")}</span><span class="ccshort" title="${esc(T("corps1"))}">${T("corps", { n: 1 })} ★</span>` : T("corps", { n: ci + 1 })}</b>${c.ally ? `<small>${esc(listName(LISTS[c.ally.list]))}</small>` : ""}<small>${T("chipInfo", { u: nU, p: pc[ci] || 0 })}</small></span></button>`; }).join("");
  const tot = A.armyCost(army, LISTS).total; // punti spesi e iniziativa: sempre visibili nella barra fissa mentre si scorre l'elenco
  const stat = `<span class="cpstat${tot > army.points ? " over" : ""}"><span><b>${tot}/${army.points}</b> pt</span><span><b>${A.cohesion(army, LISTS).units}</b> ${T("unitsWord")}</span><span>${T("initiative")} <b>${A.initiative(army, LISTS).total}</b></span></span>`;
  let html = `<div class="cpick noprint"><span class="cplab">➕ ${T("addTo")}</span><div class="cchips">${chips}</div>${stat}<select id="addTo" hidden>${targets}</select></div>`;
  const shown = [{ L: LISTS[army.list], opts: army.options, ally: false }];
  army.corps.forEach((c) => { if (c.ally && !shown.some((s) => s.ally && s.L.id === c.ally.list)) shown.push({ L: LISTS[c.ally.list], opts: c.ally.options, ally: true }); });
  shown.forEach(({ L: L0, opts, ally }) => {
    const L = A.withOptLimits(L0, opts); // limiti cambiati dalle opzioni scelte
    if (ally) { const k = army.corps.findIndex((c) => c.ally && c.ally.list === L.id);
      html += L.virtual ? `<h3 id="allyTable" style="margin-top:18px">${esc(listName(L))} – ${T("corps", { n: k + 1 })} <span class="mut">${T("allyBookHelp", { p: esc(L.parentName || "") })}</span></h3>`
        : `<h3 id="allyTable" style="margin-top:18px">${T("allyHeader", { id: L.id, l: esc(listName(L)), k: k + 1 })} <span class="mut">${T("allyHeaderHelp")}</span></h3>`;
      const oc = optionBoxes(L, army.corps[k].ally.options, k); if (oc.trim()) html += `<div class="row mut">${T("allyOptions")} ${oc}</div>`; }
    const optKey = ally ? army.corps.findIndex((c) => c.ally && c.ally.list === L.id) : "main";
    const pool = ally ? army.corps.filter((c) => c.ally && c.ally.list === L.id).flatMap((c) => c.units || []) : army.corps.filter((c) => !c.ally).flatMap((c) => c.units || []);
    const cnt = (f) => pool.filter(f).reduce((a, u) => a + (u.qty || 1), 0);
    html += `<table class="ref"><thead><tr><th>${T("colTroop")}</th><th>${T("colPts")}</th><th>${T("colUnits")}</th><th class="noprint">${T("colTaken")}</th><th class="noprint"></th></tr></thead><tbody>`;
    L.sections.forEach((s, si) => {
      if (s.allyTable) return; // tabella alleata del libro: si sceglie come alleato, sotto "Alleati"
      const on = A.sectionEnabled(s, si, opts);
      if (s.title) html += `<tr class="sec ${on ? "" : "off"}"${s.optional ? ` data-togsec="${optKey}|${si}" style="cursor:pointer" title="${esc(T("toggleOpt"))}"` : ""}><td colspan="5">${s.optional ? (on ? "☑ " : "☐ ") : ""}${esc(TD(s.title))}${s.optional ? (on ? "" : " " + T("optOff")) : ""}</td></tr>`;
      s.slots.forEach((sl) => {
        const mm = sl.min === "all" ? T("all") : ally && L.allyRaw ? `${sl.min}-${sl.max}` : ally ? (() => { const a = A.scaleAlly(sl.min, sl.max); return a.optionalOne ? `(1)-${a.max}` : `${a.min}-${a.max}`; })() : `${A.scaleMain(sl.min, army.points, sl.items[0].troop)}-${A.scaleMain(sl.max, army.points, sl.items[0].troop)}`;
        // ordine delle righe come nel libro: ogni miglioria sotto l'ultima truppa a cui si applica, quelle di tutto il blocco in fondo
        const ups = (sl.upgrades || []).map((p, pi) => ({ p, pi, after: p.appliesTo && p.appliesTo.length ? Math.max(...p.appliesTo) : sl.items.length - 1 }));
        const rows = [];
        sl.items.forEach((it, ii) => { rows.push({ it, ii }); ups.filter((u) => u.after === ii).forEach((u) => rows.push(u)); });
        const tot = cnt((u) => u.slot === sl.id);
        const unitsCell = `<td rowspan="${rows.length}" class="ucell"${/^\(1\)/.test(mm) ? ` title="${esc(T("allyOneOpt"))}"` : ""}>${mm}${/^\(1\)/.test(mm) ? `<div class="mut">${T("allyOneShort")}</div>` : ""}${sl.replaces ? `<div class="mut">${T("replaces")}</div>` : ""}${sl.items.length > 1 && tot ? `<div class="mut">${T("block", { n: tot })}</div>` : ""}</td>`;
        rows.forEach((r, ri) => {
          const first = ri === 0, last = ri === rows.length - 1;
          const cls = `${on ? "" : "off"}${last ? " blk" : ""}`;
          if (r.it) {
            const { it, ii } = r;
            const can = on && !(ally && A.isFort(it.troop));
            const n = cnt((u) => u.slot === sl.id && u.item === ii);
            const newBox = it.label && (ii === 0 || sl.items[ii - 1].label !== it.label);
            // riga "completa": ne hai prese e non se ne possono aggiungere altre
            const tgt = ally ? army.corps.find((c) => c.ally && c.ally.list === L.id) : army.corps.find((c) => !c.ally);
            const why = can && tgt ? checkAdd(tgt, sl.id, ii) : null;
            const full = n > 0 && !!why;
            html += `<tr class="${cls}${full ? " full" : ""}"${full ? ` title="${esc(why)}"` : ""}><td class="trpc"><div class="trp">${G.glyph(it, ally ? G.ALLY : "#b9b2a0", 30, 15, "", L)}<div>${newBox ? `<div class="lbl">${esc(LBL(it))}${it.general ? " *" : ""}</div>` : ""}${esc(troopName(it))}${it.max != null ? ` <b>(max ${esc(it.max)})</b>` : ""}</div></div></td>
              <td>${A.baseCost(it, army.points)}${costCheck(it)}</td>${first ? unitsCell : ""}
              <td class="noprint tk">${n ? `<b>${n}</b>` : `<span class="mut">0</span>`}</td>
              <td class="noprint pm"><button class="add" data-rem="${L.id}|${esc(sl.id)}|${ii}|${ally ? 1 : 0}" title="${T("removeOne")}" aria-label="${esc(T("removeOne") + ": " + troopName(it))}" ${n ? "" : "disabled"}>−</button><button class="add" data-add="${L.id}|${esc(sl.id)}|${ii}|${ally ? 1 : 0}" title="${full ? esc(why) : T("addOne")}" ${can && !full ? "" : "disabled"}>+</button></td></tr>`;
          } else {
            const { p } = r;
            const n = cnt((u) => u.slot === sl.id && (!p.appliesTo || p.appliesTo.includes(u.item)) && (u.upgrades || []).includes(p.name));
            const forW = (() => { const ids = sl.items.map((_, i) => i).filter((i) => !p.appliesTo || p.appliesTo.includes(i)); if (sl.items.length < 2) return "";
              return ids.length === sl.items.length ? ` <span class="upfor">${T("upForAll")}</span>` : ` <span class="upfor">${T("upForSome", { t: ids.map((i) => troopName(sl.items[i])).join(", ") })}</span>`; })();
            html += `<tr class="${cls}"><td class="mut">&nbsp;&nbsp;${esc(upName(p.name))}${forW}${p.max != null ? ` (max ${esc(p.max)}${p.shared ? " " + T("inTotal") : ""})` : ""}${p.mode === "all_half_none" ? " " + T("allHalfNone") : p.mode === "all_or_none" ? " " + T("allOrNone") : ""}</td><td>${p.cost > 0 ? "+" : ""}${p.cost} ${upRef(p)}</td>${first ? unitsCell : ""}<td class="noprint tk">${n ? `<b>${n}</b>` : ""}</td>
              <td class="noprint pm">${(() => { const elig = cnt((u) => u.slot === sl.id && (!p.appliesTo || p.appliesTo.includes(u.item))); const spec = `${L.id}|${esc(sl.id)}|${r.pi}|${ally ? 1 : 0}`;
                return `<button class="add" data-uprem="${spec}" title="${T("removeOne")}" ${n ? "" : "disabled"}>−</button><button class="add" data-upadd="${spec}" title="${T("addOne")}" ${on ? "" : "disabled"}>+</button>`; })()}</td></tr>`;
          }
        });
      });
    });
    html += `</tbody></table>`;
  });
  $("refTable").innerHTML = html;
  if ([...$("addTo").options].some((o) => o.value === prev)) $("addTo").value = prev;
  paintAddTo();
  const ML = LISTS[army.list];
  // in inglese le note dell'Army List inglese (stesse note, una per una), altrimenti quelle del libro italiano tradotte se possibile
  $("refNotes").innerHTML = (LANG === "en" && ML.notes_en ? ML.notes_en : (ML.notes || []).map(TD)).map((n) => `<li>${esc(n)}</li>`).join("") +
    ((ML.allies || []).length ? `<li><b>${T("allies")}:</b> ${ML.allies.map((a) => LISTS[a.list] ? `<a href="#" data-gotoally="${a.list}" title="${esc(T("addAlly"))}">#${a.list} ${esc(listName(LISTS[a.list]))}</a>` : `${a.list ? "#" + a.list : ""} ${esc(TD(a.name))}`).join(" · ")}</li>` : "");
}

// corpo scelto per le nuove unità: pulsanti colorati al posto del menu a tendina
function paintAddTo() { const v = $("addTo") ? $("addTo").value : "0";
  document.querySelectorAll(".cchip").forEach((b) => { const on = b.dataset.addto === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".cchip"); if (!b || !$("addTo")) return;
  $("addTo").value = b.dataset.addto; paintAddTo(); });
// suggerimenti per spendere i punti rimasti: truppe e migliorie ammesse che costano al massimo quanto avanza
function leftoverTips(rem) {
  if (!army.list || rem <= 0 || LOCKED) return "";
  const sel = $("addTo") ? +$("addTo").value : 0; const out = [], seen = new Set();
  const corpsFor = (ally, lid) => { const cs = army.corps.map((c, ci) => ({ c, ci })).filter(({ c }) => ally ? c.ally && String(c.ally.list) === String(lid) : !c.ally);
    return (cs.find((x) => x.ci === sel) || cs[0] || {}).c; };
  const lists = [{ L: LISTS[army.list], ally: false }];
  army.corps.forEach((c) => { if (c.ally && !lists.some((x) => x.ally && x.L.id === c.ally.list)) lists.push({ L: LISTS[c.ally.list], ally: true }); });
  lists.forEach(({ L, ally }) => { const c = corpsFor(ally, L.id); if (!c) return;
    L.sections.forEach((S) => S.slots.forEach((sl) => {
      sl.items.forEach((it, ii) => { const k = A.baseCost(it, army.points); if (k > rem || seen.has(sl.id + ii)) return;
        if (checkAdd(c, sl.id, ii)) return; seen.add(sl.id + ii);
        out.push({ k, h: `<button class="tipadd" data-add="${L.id}|${esc(sl.id)}|${ii}|${ally ? 1 : 0}">+ ${esc(troopName(it))}${it.label ? ` <span class="mut">(${esc(LBL(it))})</span>` : ""} · ${k} pt</button>` }); });
      (sl.upgrades || []).forEach((p, pi) => { if (p.cost <= 0 || p.cost > rem) return;
        const u = army.corps.filter((x) => ally ? x.ally && x.ally.list === L.id : !x.ally).flatMap((x) => x.units.map((u) => ({ x, u })))
          .find(({ x, u }) => u.slot === sl.id && (!p.appliesTo || p.appliesTo.includes(u.item)) && !(u.upgrades || []).includes(p.name) && !checkAdd(x, u.slot, u.item, p.name));
        if (!u) return;
        out.push({ k: p.cost, h: `<button class="tipadd" data-upadd="${L.id}|${esc(sl.id)}|${pi}|${ally ? 1 : 0}">+ ${esc(upName(p.name))} <span class="mut">(${esc(troopName(sl.items[u.u.item]))})</span> · +${p.cost} pt</button>` }); });
    })); });
  if (!out.length) return `<div class="msg tips"><b>${T("tipsTitle", { n: rem })}</b><div class="mut">${T("tipsNone")}</div></div>`;
  out.sort((a, b) => b.k - a.k);
  return `<div class="msg tips"><b>${T("tipsTitle", { n: rem })}</b><div class="tiplist">${out.slice(0, 8).map((x) => x.h).join("")}</div></div>`;
}
function validate() {
  const cost = A.armyCost(army, LISTS); $("tot").textContent = cost.total;
  const msgs = A.tournamentCheck(army, LISTS, tourOf(), typeName).concat(A.yearCheck(army, LISTS), A.validate(army, LISTS));
  const errs = msgs.filter((m) => m.level === "err").length;
  $("msgs").innerHTML = (errs === 0 ? `<div class="msg ok">${T("valid")}</div>` : `<div class="msg err"><b>${T("problems", { n: errs })}</b></div>`) + msgs.map((m) => `<div class="msg ${m.level}">${esc(m.text)}</div>`).join("");
  $("msgs").insertAdjacentHTML("beforeend", leftoverTips(army.points - cost.total));
  const coh = A.cohesion(army, LISTS);
  const ini = A.initiative(army, LISTS);
  $("summary").innerHTML = `<div class="cohbox"><div><b>${coh.units}</b><span>${T("armyUnits")}</span></div><div><b>${coh.breakPoint}</b><span>${T("armyBreak")}</span></div><div><b>${ini.total}</b><span>${T("initiative")}</span></div></div>
    <p class="mut cohhint">${T("iniDetail", { g: ini.gen, h: ini.half, s: ini.strat, lh: ini.lh, li: ini.li, e: ini.lhEq, x: ini.scouts })}</p>
    <p class="mut cohhint">${T("breakHint", { b: coh.breakPoint, r: Math.ceil(coh.breakPoint / 2) })}</p>` +
    army.corps.map((c, i) => T("corpsSummary2", { i: i + 1, p: cost.perCorps[i], n: coh.perCorps[i].units, c: coh.perCorps[i].cohesion })).join("<br>") +
    `<p class="mut cohhint">${T("cohNote")}</p>`;
  return { total: cost.total, valid: errs === 0 };
}

function exportText() {
  if (!army.list) return T("emptyTitle");
  const L = LISTS[army.list]; const cost = A.armyCost(army, LISTS);
  let s = `${armyName ? armyName + "\n" : ""}ADLG V4 – #${L.id} ${listName(L)} (${army.points} pt)\n`;
  if (army.year != null) s += `${T("exportYear")}: ${Math.abs(army.year)} ${army.year < 0 ? T("bc") : T("ad")}\n`;
  const opts = army.options.map((si) => L.sections[si].title); if (opts.length) s += `${T("exportOpts")}: ${opts.join(", ")}\n`;
  army.corps.forEach((c, ci) => {
    const CL = listOf(c); const g = c.general;
    s += `\n${ci === 0 ? T("exportTitle") : T("corps", { n: ci + 1 })}${c.ally ? " – " + T("exportAlly") + " " + listName(CL) : ""}: ${T("exportGen")} ${T(g.quality)}${(g.unreliable || c.ally) && ci > 0 ? " " + T("unreliable") : ""}${g.included ? " " + T("exportIncl") : ""} (${A.generalCost(g, army.points, !!c.ally)}) – ${cost.perCorps[ci]} pt\n`;
    c.units.forEach((u, ui) => { s += `  ${u.qty} x ${A.unitLabel(CL, u)}${g.included && g.includedIn === ui ? " [" + T("exportGen") + "]" : ""} – ${A.unitCost(CL, u, army.points) * u.qty}\n`; });
  });
  s += `\n${T("exportTotal")}: ${cost.total}/${army.points}\n`;
  const errs = A.tournamentCheck(army, LISTS, tourOf(), typeName).concat(A.validate(army, LISTS)).filter((m) => m.level === "err");
  { const k = A.cohesion(army, LISTS); s += `${T("armyUnits")}: ${k.units} · ${T("armyBreak")}: ${k.breakPoint} · ${T("initiative")}: ${A.initiative(army, LISTS).total}\n`; }
  if (tourOf()) s = `${T("tournament")}: ${tourOf().name}\n` + s;
  s += errs.length ? T("exportWarn", { n: errs.length }) + "\n" + errs.map((m) => " - " + m.text).join("\n") : T("exportOk");
  return s;
}

// riepilogo per le statistiche
function summaryOf() {
  const L = LISTS[army.list]; const units = {};
  army.corps.filter((c) => !c.ally).forEach((c) => c.units.forEach((u) => {
    const x = A.slotById(L, u.slot); if (!x) return; const it = x.slot.items[u.item]; const k = u.slot + "|" + u.item;
    units[k] = units[k] || { key: k, type: it.type || null, troop: it.troop, qty: 0 }; units[k].qty += u.qty;
  }));
  return {
    units: Object.values(units),
    nUnits: army.corps.reduce((a, c) => a + c.units.reduce((b, u) => b + u.qty, 0), 0),
    allies: army.corps.filter((c) => c.ally).map((c) => c.ally.list),
    generals: army.corps.map((c) => c.general.quality),
    options: army.options.map((si) => L.sections[si] && L.sections[si].title).filter(Boolean),
  };
}

// applica/toglie una miglioria a UNA unità del gruppo u (separando il gruppo se serve)
function setUpgrade(c, ui, name, on) {
  const u = c.units[ui];
  const newUps = on ? [...u.upgrades, name] : u.upgrades.filter((n) => n !== name);
  const twin = c.units.find((v) => v !== u && v.slot === u.slot && v.item === u.item && v.upgrades.slice().sort().join() === newUps.slice().sort().join());
  if (u.qty > 1 || twin) { u.qty--; if (twin) twin.qty++; else c.units.push({ slot: u.slot, item: u.item, qty: 1, upgrades: newUps }); if (u.qty === 0) c.units.splice(ui, 1); }
  else u.upgrades = newUps;
}
// miglioria «tutte o nessuna» (es. Promuovi ad élite): si mette o si toglie su tutte le unità della voce, in tutti i comandi della stessa lista
function upMode(c, slot, name) { const x = A.slotById(listOf(c), slot); const p = x && (x.slot.upgrades || []).find((q) => q.name === name); return p ? p.mode : null; }
function setUpgradeAll(c0, slot, name, on) {
  const lid = String(listOf(c0).id); const x = A.slotById(listOf(c0), slot); const p = x.slot.upgrades.find((q) => q.name === name);
  army.corps.filter((c) => String(listOf(c).id) === lid).forEach((c) => {
    c.units.forEach((u) => { if (u.slot !== slot || (p.appliesTo && !p.appliesTo.includes(u.item))) return;
      const has = u.upgrades.includes(name); if (on && !has) u.upgrades = [...u.upgrades, name]; if (!on && has) u.upgrades = u.upgrades.filter((n) => n !== name); });
    const out = []; c.units.forEach((u) => { const tw = out.find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.slice().sort().join() === u.upgrades.slice().sort().join());
      if (tw) tw.qty += u.qty; else out.push(u); }); c.units = out; });
}
// «Sostituisci tutti i …» (es. #130 fanteria regolare al posto dei guerrieri fanatici): scegliendo la voce
// tutte le unità della truppa sostituita, in tutti i corpi della stessa lista, diventano la voce scelta.
// Le migliorie che esistono anche nella nuova voce («Promuovi ad élite», tutti o nessuno) restano.
function replaceAllOnAdd(c0, slot, item) {
  const L = listOf(c0), x = A.slotById(L, slot); if (!x || !A.isReplAll(x.slot)) return false;
  const opts = c0.ally ? c0.ally.options || [] : army.options || []; if (x.section && x.section.optional && !opts.includes(x.si)) return false; // opzione non scelta: ci pensa il controllo normale
  const it0 = x.slot.items[item]; if (it0 && ((it0.yearFrom != null && army.year != null && army.year !== "" && +army.year < it0.yearFrom) || (it0.yearTo != null && army.year != null && army.year !== "" && +army.year > it0.yearTo))) return false;
  const tg = x.slot.replaces, lid = String(L.id); const okUps = (x.slot.upgrades || []).filter((p) => !p.appliesTo || p.appliesTo.includes(item)).map((p) => p.name);
  let n = 0; const tgName = (() => { const y = A.slotById(L, tg); return y ? troopName(y.slot.items[0]) : tg; })();
  army.corps.filter((c) => String(listOf(c).id) === lid).forEach((c) => {
    c.units.forEach((u) => { if (u.slot !== tg) return; n += u.qty; u.slot = slot; u.item = item; u.upgrades = u.upgrades.filter((nm) => okUps.includes(nm)); });
    const out = []; c.units.forEach((u, i) => { const tw = out.find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.slice().sort().join() === u.upgrades.slice().sort().join());
      if (tw) { tw.qty += u.qty; if (c.general.includedIn === i) c.general.includedIn = c.units.indexOf(tw); } else out.push(u); });
    if (c.general.includedIn != null && c.units[c.general.includedIn]) c.general.includedIn = out.indexOf(out.find((v) => v === c.units[c.general.includedIn]) || out[0]);
    c.units = out; });
  if (!n) return false;
  // migliorie «tutti o nessuno»: se una parte delle unità convertite le aveva, valgono per tutte
  (x.slot.upgrades || []).filter((p) => p.mode === "all_or_none" && okUps.includes(p.name)).forEach((p) => {
    if (army.corps.some((c) => String(listOf(c).id) === lid && c.units.some((u) => u.slot === slot && u.upgrades.includes(p.name)))) setUpgradeAll(c0, slot, p.name, true); });
  toast(T("replacedAll", { n, a: tgName, b: troopName(x.slot.items[item]) })); return true;
}
// le migliorie «tutte o nessuna» già prese sulla voce passano anche alle unità nuove
function inheritedUps(c0, slot, item) { const lid = String(listOf(c0).id); const x = A.slotById(listOf(c0), slot); if (!x) return [];
  return (x.slot.upgrades || []).filter((p) => p.mode === "all_or_none" && (!p.appliesTo || p.appliesTo.includes(item))
    && army.corps.some((c) => String(listOf(c).id) === lid && c.units.some((u) => u.slot === slot && u.upgrades.includes(p.name)))).map((p) => p.name); }
// − / + sulle righe delle migliorie della scheda lista
function sheetUpgrade(spec, on) {
  const [lid, slot, pi, isAlly] = spec.split("|");
  const sel = +$("addTo").value;
  const corps = army.corps.map((c, ci) => ({ c, ci })).filter(({ c }) => +isAlly ? (c.ally && String(c.ally.list) === lid) : !c.ally).sort((a, b) => (b.ci === sel) - (a.ci === sel));
  const L = LISTS[/:/.test(lid) ? lid : +lid]; const x = A.slotById(L, slot); const p = x.slot.upgrades[+pi];
  const applies = (u) => u.slot === slot && (!p.appliesTo || p.appliesTo.includes(u.item));
  // la miglioria vale per più truppe del blocco: se ce n'è più d'una possibile si sceglie a quale (es. supporto a spadaccini medi, pesanti o A2M)
  let lastWhy = null; const cands = {};
  for (const { c } of corps) {
    for (let ui = 0; ui < c.units.length; ui++) {
      const u = c.units[ui]; if (!applies(u)) continue;
      const has = u.upgrades.includes(p.name); if (has === on) continue;
      if (on) { const why = checkAdd(c, u.slot, u.item, p.name); if (why) { lastWhy = why; continue; } }
      (cands[u.item] = cands[u.item] || []).push({ c, ui, qty: u.qty });
    }
  }
  function addNew(ii) {
    let ci = sel; if (!corps.some((k) => k.ci === ci)) ci = corps[0].ci; const c = army.corps[ci];
    let why = checkAdd(c, slot, ii); if (why) { toast(T("cannotAdd", { r: why })); return; }
    // aggiungo l'unità, poi verifico la miglioria contando anche lei (es. "max ½")
    c.units.push({ slot, item: ii, qty: 1, upgrades: [] }); const k = c.units.length - 1;
    why = checkAdd(c, slot, ii, p.name);
    if (why) { c.units.pop(); toast(T("cannotAdd", { r: why })); return; }
    setUpgrade(c, k, p.name, true);
    render();
  }
  const doIt = (ii) => { const k = cands[ii][0]; if (p.mode === "all_or_none") setUpgradeAll(k.c, slot, p.name, on); else setUpgrade(k.c, k.ui, p.name, on); render(); };
  if (p.mode === "all_or_none") { const k = Object.values(cands)[0]; if (k) { setUpgradeAll(k[0].c, slot, p.name, on); render(); return; } }
  const kinds = Object.keys(cands).map(Number).sort((a, b) => a - b);
  const items0 = x.slot.items.map((it, ii) => ({ it, ii })).filter(({ ii }) => !p.appliesTo || p.appliesTo.includes(ii));
  if (!on) {
    if (kinds.length === 1) return doIt(kinds[0]); if (!kinds.length) return;
    return pickMenu(kinds.map((ii) => ({ label: `${troopName(x.slot.items[ii])} − ${upName(p.name)} (${cands[ii].reduce((a, k) => a + k.qty, 0)})`, fn: () => doIt(ii) })));
  }
  if (kinds.length && (kinds.length > 1 || items0.length > 1)) {
    // truppe già prese senza la miglioria, più (in fondo) le altre truppe del blocco da aggiungere già migliorate
    const opts = kinds.map((ii) => ({ label: `${troopName(x.slot.items[ii])} + ${upName(p.name)} (${T("upOnTaken", { n: cands[ii].reduce((a, k) => a + k.qty, 0) })})`, fn: () => doIt(ii) }));
    // le truppe nuove si propongono solo se c'è ancora posto nel blocco (altrimenti la voce porta solo a un errore)
    const ciNew = corps.some((k) => k.ci === sel) ? sel : corps[0].ci;
    items0.filter(({ ii }) => !kinds.includes(ii) && !checkAdd(army.corps[ciNew], slot, ii)).forEach(({ it, ii }) => opts.push({ label: `${T("upNewUnit")}: ${troopName(it)} + ${upName(p.name)}`, fn: () => addNew(ii) }));
    if (opts.length === 1) return opts[0].fn();
    return pickMenu(opts);
  }
  if (kinds.length === 1) return doIt(kinds[0]);
  if (lastWhy) { toast(T("cannot", { r: lastWhy })); return; }
  // nessuna unità da migliorare: aggiungo una nuova unità già migliorata
  const items = x.slot.items.map((it, ii) => ({ it, ii })).filter(({ ii }) => !p.appliesTo || p.appliesTo.includes(ii));
  if (items.length === 1) return addNew(items[0].ii);
  pickMenu(items.map(({ it, ii }) => ({ label: `${troopName(it)} + ${upName(p.name)}`, fn: () => addNew(ii) })));
}
// piccolo menu di scelta vicino al pulsante cliccato
let lastClick = { x: 0, y: 0 };
document.addEventListener("pointerdown", (e) => { lastClick = { x: e.clientX, y: e.clientY }; }, true);
function pickMenu(opts) {
  let m = $("pickMenu"); if (m) m.remove();
  m = document.createElement("div"); m.id = "pickMenu"; m.className = "pickmenu";
  m.innerHTML = opts.map((o, i) => `<button data-pick="${i}">${esc(o.label)}</button>`).join("");
  document.body.appendChild(m);
  m.style.left = Math.max(8, Math.min(lastClick.x - m.offsetWidth + 20, innerWidth - m.offsetWidth - 8)) + "px";
  m.style.top = Math.min(lastClick.y + 10, innerHeight - m.offsetHeight - 8) + "px";
  m.onclick = (e) => { const b = e.target.closest("[data-pick]"); if (b) { m.remove(); opts[+b.dataset.pick].fn(); } };
  setTimeout(() => document.addEventListener("click", function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("click", off); } }), 0);
}

// ---------- eventi del costruttore ----------
let LOCKED = false;
document.addEventListener("change", (e) => { if (LOCKED && e.target.closest("#corps,#optBox,#allyBox")) { e.stopImmediatePropagation(); render(); } }, true);
document.addEventListener("click", async (e) => {
  const sec = e.target.closest("[data-togsec]");
  if (sec) { const [k, si] = sec.dataset.togsec.split("|"); const host = k === "main" ? army : army.corps[+k].ally; const Lx = LISTS[k === "main" ? army.list : host.list]; const arr = host.options; const i = arr.indexOf(+si); if (i < 0) host.options = A.optToggle(Lx, arr, +si); else arr.splice(i, 1); render(); return; }
  const t = e.target.closest("button,a,[data-goto]"); if (!t) return;
  // nelle note della lista: l'alleato porta al riquadro «Aggiungi alleato» della stessa pagina, già selezionato
  if (t.dataset.gotoally) { e.preventDefault(); const sel = $("allySel");
    if (sel && [...sel.options].some((o) => o.value === t.dataset.gotoally)) { sel.value = t.dataset.gotoally; sel.dispatchEvent(new Event("change")); }
    const box = $("allyBox"); if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
    if (sel && sel.value === t.dataset.gotoally) { sel.focus({ preventScroll: true }); sel.classList.add("flash"); setTimeout(() => sel.classList.remove("flash"), 1600); } else toast(T("allyNotNow")); return; }
  if (t.dataset.goto) { e.preventDefault(); location.hash = "#builder"; openList(+t.dataset.goto); window.scrollTo(0, 0); return; }
  if (LOCKED && t.closest("#refCard,#corps,#optBox,#allyBox")) { toast($("lockBox").textContent); return; }
  if (t.dataset.upadd) { sheetUpgrade(t.dataset.upadd, true); return; }
  if (t.dataset.uprem) { sheetUpgrade(t.dataset.uprem, false); return; }
  if (t.dataset.q) { const c = army.corps[+t.dataset.c]; const u = c.units[+t.dataset.u];
    if (+t.dataset.q > 0) { const why = checkAdd(c, u.slot, u.item) || u.upgrades.map((n) => checkAdd(c, u.slot, u.item, n)).find(Boolean); if (why) { toast(T("cannotAdd", { r: why })); return; } }
    u.qty += +t.dataset.q;
    if (u.qty <= 0) { const i = +t.dataset.u; c.units.splice(i, 1); if (c.general.includedIn === i) c.general.includedIn = null; else if (c.general.includedIn > i) c.general.includedIn--; }
    render(); return; }
  if (t.id === "allyAdd" && tourOf() && tourOf().allies_allowed === false && !tourOf().allies_required) { toast(T("tNoAllies")); return; }
  if (t.id === "allyAdd") { const ci = +$("allyCorps").value; const c = army.corps[ci];
    const av = $("allySel").value; c.ally = { list: /:/.test(av) ? av : +av, options: [] }; c.units = []; c.general.included = false; c.general.includedIn = null; c.general.unreliable = false; if (c.general.quality === "Stratega") c.general.quality = "Ordinario";
    render(); const ar = $("allyTable"); if (ar) ar.scrollIntoView({ behavior: "smooth" }); toast(T("allyAdded", { n: ci + 1 })); return; }
  if (t.dataset.mkcinc !== undefined) { if (swapCinC(+t.dataset.mkcinc)) { render(); toast(T("mkCinCDone", { n: +t.dataset.mkcinc + 1 })); } return; }
  if (t.dataset.allyrm !== undefined) { const c = army.corps[+t.dataset.allyrm]; c.ally = null; c.units = []; c.general.included = false; c.general.includedIn = null; render(); return; }
  if (t.dataset.rem) {
    const [lid, slot, item, isAlly] = t.dataset.rem.split("|");
    const sel = +$("addTo").value;
    const eligible = army.corps.map((c, ci) => ({ c, ci })).filter(({ c }) => +isAlly ? (c.ally && String(c.ally.list) === lid) : !c.ally).sort((a, b) => (b.ci === sel) - (a.ci === sel));
    for (const { c } of eligible) {
      const idxs = c.units.map((u, i) => i).filter((i) => c.units[i].slot === slot && c.units[i].item === +item); if (!idxs.length) continue;
      idxs.sort((a, b) => c.units[a].upgrades.length - c.units[b].upgrades.length);
      const i = idxs[0]; c.units[i].qty--;
      if (c.units[i].qty <= 0) { c.units.splice(i, 1); if (c.general.includedIn === i) c.general.includedIn = null; else if (c.general.includedIn > i) c.general.includedIn--; }
      render(); return;
    }
    return;
  }
  if (t.dataset.add) { const [lid, slot, item, isAlly] = t.dataset.add.split("|");
    let ci = +$("addTo").value;
    if (+isAlly) { const k = army.corps.findIndex((c) => c.ally && String(c.ally.list) === lid); if (k >= 0) ci = k; }
    else if (army.corps[ci].ally) { const k = army.corps.findIndex((c) => !c.ally); ci = k; toast(T("troopsAddedTo", { n: k + 1 })); }
    const c = army.corps[ci];
    if (String(listOf(c).id) !== lid) { toast(T("wrongCorps", { l: listName(listOf(c)) })); return; }
    if (replaceAllOnAdd(c, slot, +item)) { render(); return; }
    const why = checkAdd(c, slot, +item); if (why) { toast(T("cannotAdd", { r: why })); return; }
    const ups = inheritedUps(c, slot, +item); const key = ups.slice().sort().join();
    const ex = c.units.find((u) => u.slot === slot && u.item === +item && u.upgrades.slice().sort().join() === key);
    if (ex) ex.qty++; else c.units.push({ slot, item: +item, qty: 1, upgrades: ups });
    render(); const ch = document.querySelector(`.cchip[data-addto="${ci}"]`); if (ch) { ch.classList.remove("pulse"); void ch.offsetWidth; ch.classList.add("pulse"); } return; }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.opt !== undefined) {
    const host = t.dataset.opt === "main" ? army : army.corps[+t.dataset.opt].ally; const arr = host.options;
    const si = +t.dataset.si; const i = arr.indexOf(si);
    if (t.checked && i < 0) host.options = A.optToggle(LISTS[t.dataset.opt === "main" ? army.list : host.list], arr, si); if (!t.checked && i >= 0) arr.splice(i, 1);
    render(); return;
  }
  if (t.dataset.c === undefined) return;
  const c = army.corps[+t.dataset.c];
  if (t.dataset.up !== undefined) {
    const u = c.units[+t.dataset.u]; const name = t.dataset.up;
    if (t.checked) { const why = checkAdd(c, u.slot, u.item, name); if (why) { t.checked = false; toast(T("cannot", { r: why })); return; } }
    if (upMode(c, u.slot, name) === "all_or_none") setUpgradeAll(c, u.slot, name, t.checked); else setUpgrade(c, +t.dataset.u, name, t.checked);
    render(); return;
  }
  const f = t.dataset.f;
  if (f === "quality") { const ch = A.generalChoices(army, LISTS, +t.dataset.c).find((o) => o.q === t.value);
    if (ch && !ch.ok) { toast(ch.why === "cmd" ? T("cmdExceeded", { m: A.commandInfo(army, LISTS).max }) : T("Stratega")); render(); return; }
    c.general.quality = t.value; }
  if (f === "unreliable") c.general.unreliable = t.checked;
  if (f === "included") { c.general.included = t.checked; if (!t.checked) c.general.includedIn = null; }
  if (f === "includedIn") c.general.includedIn = t.value === "" ? null : +t.value;
  render();
});

function wireBuilder() {
  // ricerca per numero o nome (italiano, inglese o lingua attuale, senza accenti): suggerimenti propri,
  // perché la <datalist> non funziona su Firefox per Android
  const fold = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const qMatches = (v) => { const q = fold(v).trim(); if (!q) return [];
    const ok = allowedIds(); const num = /^\d+$/.test(q);
    const hay = (i) => fold(`${LISTS[i].name} ${LISTS[i].name_en || ""} ${listName(LISTS[i])}`);
    const words = q.replace(/^\d+\s*[–-]?\s*/, "").split(/\s+/).filter(Boolean);
    const exact = num ? ok.filter((i) => String(i) === q) : [];
    const pre = num ? ok.filter((i) => String(i).startsWith(q) && String(i) !== q) : [];
    const byName = words.length ? ok.filter((i) => words.every((w) => { const h = hay(i); return h.includes(w) || (w.length >= 5 && h.includes(w.slice(0, -2))); })) : [];
    return [...new Set([...exact, ...pre, ...byName])].slice(0, 12); };
  const qHide = () => { $("qSug").hidden = true; $("q").setAttribute("aria-expanded", "false"); };
  const qPick = (id) => { qHide(); if (id && LISTS[id]) { $("q").value = ""; $("q").blur(); openList(+id || id); window.scrollTo(0, 0); } };
  $("q").addEventListener("input", () => { const m = qMatches($("q").value);
    if (!$("q").value.trim()) return qHide();
    $("qSug").innerHTML = m.length ? m.map((i, k) => `<button type="button" role="option" data-qpick="${i}"${k === 0 ? ' class="on"' : ""}><b>${i}</b> ${esc(listName(LISTS[i]))} <small>${esc(TD(LISTS[i].dates) || "")}</small></button>`).join("")
      : `<div class="mut qnone">${esc(T("notFound", { q: $("q").value.trim() }))}</div>`;
    $("qSug").hidden = false; $("q").setAttribute("aria-expanded", "true"); });
  $("q").addEventListener("keydown", (e) => { const bs = [...$("qSug").querySelectorAll("[data-qpick]")]; const cur = bs.findIndex((b) => b.classList.contains("on"));
    if (e.key === "Escape") return qHide();
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && bs.length) { e.preventDefault(); const n = (cur + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, k) => b.classList.toggle("on", k === n)); return; }
    if (e.key === "Enter") { e.preventDefault(); const m = qMatches($("q").value); const b = bs[cur >= 0 ? cur : 0];
      if (b) qPick(b.dataset.qpick); else if (m.length) qPick(m[0]); else if ($("q").value.trim()) toast(T("notFound", { q: $("q").value.trim() })); } });
  // pointerdown: la scelta avviene prima che il campo perda il fuoco (sul telefono il blur chiuderebbe l'elenco)
  $("qSug").addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-qpick]"); if (b) { e.preventDefault(); qPick(b.dataset.qpick); } });
  $("qSug").addEventListener("click", (e) => { const b = e.target.closest("[data-qpick]"); if (b) qPick(b.dataset.qpick); });
  $("q").addEventListener("blur", () => setTimeout(qHide, 200));
  $("selList").onchange = () => { if ($("selList").value) openList(+$("selList").value); };
  $("selPts").onchange = () => { if (!army.list) { army.points = +$("selPts").value; render(); return; } const old = army; army = A.newArmy(old.list, +$("selPts").value, LISTS); army.options = old.options; army.corps.forEach((c, i) => { if (old.corps[i]) Object.assign(c, old.corps[i]); }); render(); };
  $("armyName").oninput = (e) => { armyName = e.target.value; saveLocal(); updateSaveBtn(); };
  // anno esatto dell'esercito (negativo = a.C.)
  const yearIn = () => { const v = $("armyYear").value; army.year = v === "" ? null : ($("armyYearE").value === "bc" ? -Math.abs(+v) : Math.abs(+v)); saveLocal(); validate(); };
  $("armyYear").oninput = yearIn; $("armyYearE").onchange = yearIn;
  $("bNew").onclick = () => { const b = $("bNew"); if (b.dataset.sure) { delete b.dataset.sure; b.textContent = T("newArmy"); army = emptyArmy(army.points, army.tournament); armyName = ""; currentId = null; $("q").value = ""; render(); }
    else { b.dataset.sure = "1"; b.textContent = T("confirmNew"); setTimeout(() => { delete b.dataset.sure; b.textContent = T("newArmy"); }, 4000); } };
  // azzera tutte le unità prese (resta l'esercito con opzioni, generali e alleati); serve un secondo clic
  $("bReset").onclick = () => { const b = $("bReset");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = T("confirmReset"); setTimeout(() => { delete b.dataset.sure; b.textContent = T("resetUnits"); }, 4000); return; }
    delete b.dataset.sure; b.textContent = T("resetUnits");
    army.corps.forEach((c) => { c.units = []; if (c.general) { c.general.included = false; delete c.general.includedIn; } });
    render(); toast(T("unitsReset")); };
  // esportazione nel foglio Excel delle liste (librerie caricate solo al primo uso)
  $("bXlsx").onclick = async () => {
    if (!army.list) { toast(T("emptyTitle")); return; }
    const b = $("bXlsx"); b.disabled = true; const old = b.textContent; b.textContent = T("loading");
    try {
      const { blob, warn, fname } = await makeXlsx();
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(warn.length ? T("xlWarn", { w: warn.join(" · ") }) : T("xlDone"));
    } catch (e) { toast(T("error", { e: e.message || e })); }
    finally { b.disabled = false; b.textContent = old; }
  };
  $("bExport").onclick = () => { $("dlgText").textContent = exportText(); $("dlg").showModal(); };
  $("bClose").onclick = () => $("dlg").close();
  $("bCopy").onclick = () => { try { navigator.clipboard.writeText($("dlgText").textContent).then(() => toast(T("copied")), () => toast(T("copyFail"))); } catch (e) { toast(T("copyFail")); } };
  $("bSave").onclick = () => saveArmy(false);
  $("bSaveAs").onclick = () => saveArmy(true);
  $("bSend").onclick = () => sendToChecker();
  $("bSendAs").onclick = () => sendAsPlayer();
  $("selTour").onchange = () => setTournament($("selTour").value || null);
}

// =====================================================================
// ACCOUNT
// =====================================================================
let authMode = "login";
// captcha Cloudflare Turnstile (attivo solo se configurato in config.js)
const CAP_KEY = CFG.turnstileSiteKey || ""; let capToken = "", capId = null, authOpenedAt = 0;
function loadCaptcha() {
  if (!CAP_KEY) return;
  const draw = () => { if (capId !== null) { window.turnstile.reset(capId); return; }
    capId = window.turnstile.render("#capBox", { sitekey: CAP_KEY, language: LANG, callback: (t) => (capToken = t), "expired-callback": () => (capToken = ""), "error-callback": () => (capToken = "") }); };
  if (window.turnstile) return draw();
  const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = draw; document.head.appendChild(s);
}
let authBusy0 = () => false;
// registrazione: suggerisce numero ELO e giocatore del ranking ufficiale in base a nome e cognome
function aEloSuggest() {
  const box = $("aEloSug"); if (!box || !ELO || authMode !== "register") return;
  const ln = pnorm($("aLast").value), fn = pnorm($("aFirst").value);
  if (ln.length < 2) { box.innerHTML = ""; return; }
  const hit = [...ELO.values()].filter((r) => pnorm(r.last_name) === ln || (ln.length >= 4 && pnorm(r.last_name).startsWith(ln)))
    .sort((a, b) => (pnorm(b.first_name) === fn) - (pnorm(a.first_name) === fn) || (pnorm(b.first_name).startsWith(fn.slice(0, 3)) - pnorm(a.first_name).startsWith(fn.slice(0, 3))) || (b.elo - a.elo)).slice(0, 4);
  box.innerHTML = hit.length ? `<span class="mut small">${T("aEloSug")}</span> ` + hit.map((r) => `<button type="button" class="chip" data-aelo="${r.player_no}">ID <b>${r.player_no}</b> · ${esc(eloFullName(r))}${r.club ? ` · ${esc(r.club)}` : ""}${r.country ? ` · ${esc(r.country)}` : ""}</button>`).join("") : "";
}
const idLabel = (r) => (r ? `${r.player_no} – ${eloFullName(r)}${r.club ? " (" + r.club + ")" : ""}` : "");
function aIdDatalist() {
  if ($("eloIdDL") || !ELO) return;
  const d = document.createElement("datalist"); d.id = "eloIdDL";
  d.innerHTML = [...ELO.values()].sort((a, b) => (a.last_name || "").localeCompare(b.last_name || "")).map((r) => `<option value="${esc(idLabel(r))}"></option>`).join("");
  document.body.appendChild(d);
}
// scelto l'ID: scarica l'ELO aggiornato di quel giocatore dal ranking ufficiale
let aEloSeq = 0;
async function aEloPick(no) {
  const r = ELO && ELO.get(no); const box = $("aEloNow"); if (!r || !box) return;
  $("aElo").value = idLabel(r); const seq = ++aEloSeq;
  box.innerHTML = `<span class="mut small">${T("aEloLoading")}</span>`;
  let p = r; try { const x = await sb.functions.invoke("elo-sync", { body: { player_no: no } }); if (x.data && x.data.player) { p = { ...r, ...x.data.player }; ELO.set(no, p); } } catch (e) {}
  if (seq !== aEloSeq) return;
  box.innerHTML = `✅ ${T("aEloNow", { id: no, n: esc(eloFullName(p)), e: p.elo })}${p.updated_at ? ` <small class="mut">(${esc(new Date(p.updated_at).toLocaleDateString("it-IT", DNUM))})</small>` : ""}`;
}
document.addEventListener("input", (e) => { if (e.target && (e.target.id === "aLast" || e.target.id === "aFirst")) aEloSuggest(); });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-aelo]"); if (!b || !ELO) return; aEloPick(+b.dataset.aelo); });
document.addEventListener("change", (e) => { if (e.target && e.target.id === "aElo") { const no = eloParse(e.target.value); if (no && ELO && ELO.get(no)) aEloPick(no); else $("aEloNow").innerHTML = e.target.value.trim() ? `<span class="bad small">${T("aEloUnknown")}</span>` : ""; } });
// liste da correggere: la nota del list checker compare in alto appena il giocatore entra nel sito
async function reviewNotesPaint() {
  let box = $("revNotes");
  if (!session) { if (box) box.remove(); return; }
  const { data } = await sb.from("submissions").select("id,tournament_id,armylist_id,list_id,list_no,review_status,review_note,reviewed_at,created_at").eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(200);
  const seen = new Set(); const todo = (data || []).filter((x) => { const k = x.tournament_id + ":" + (x.list_no || 1); if (!x.tournament_id || seen.has(k)) return false; seen.add(k); return x.review_status === "rejected"; })
    .filter((x) => { const t = TOURS.find((y) => y.id === x.tournament_id); return !t || !t.closed; });
  REV_NOTES = {}; todo.forEach((x) => { REV_NOTES[x.tournament_id] = x; });
  box = $("revNotes");
  if (!todo.length) { if (box) box.remove(); return; }
  if (!box) { box = document.createElement("div"); box.id = "revNotes"; box.className = "revnotes wrap"; const v0 = document.querySelector("section.view, .view"); v0.parentNode.insertBefore(box, v0); }
  box.innerHTML = todo.map((x) => { const t = TOURS.find((y) => y.id === x.tournament_id);
    return `<div class="card revnote" role="alert"><p>✏️ <b>${T("rnTitle", { t: esc(t ? t.name : "") })}</b> <span class="mut">#${x.list_id} ${esc(LISTS[x.list_id] ? listName(LISTS[x.list_id]) : "")}</span></p>
      ${x.review_note ? `<blockquote class="rnq">${esc(x.review_note).replace(/\n/g, "<br>")}</blockquote>` : `<p class="mut">${T("rnNoText")}</p>`}
      <div class="row">${x.armylist_id ? `<button class="pri" data-fixsub="${x.armylist_id}|${x.tournament_id}">🛠 ${T("rnFix")}</button>` : ""}<span class="mut">${T("rnHelp")}</span></div></div>`; }).join("");
}
let REV_NOTES = {};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-fixsub]"); if (!b) return;
  const [aid, tid] = b.dataset.fixsub.split("|");
  const { data, error } = await sb.from("armylists").select("*").eq("id", aid).single(); if (error) return toast(T("error", { e: error.message }));
  await loadUnlocks(); army = data.data.army; army.tournament = tid; armyName = data.name; currentId = data.id; markSaved();
  location.hash = "#builder"; setupBuilder(); render(); window.scrollTo(0, 0); toast(T("rnFixToast"));
});
// giocatore registrato senza ID: quando nel ranking compare un giocatore con il suo nome glielo si propone
async function eloAskPaint() {
  let box = $("eloAsk");
  if (!session || !profile || profile.elo_no || !profile.elo_suggest) { if (box) box.remove(); return; }
  await eloLoad(); const r = ELO && profile && ELO.get(profile.elo_suggest); if (!r || !session || profile.elo_no) return;
  box = $("eloAsk");
  if (!box) { box = document.createElement("div"); box.id = "eloAsk"; box.className = "eloask wrap"; const v0 = document.querySelector("section.view, .view"); v0.parentNode.insertBefore(box, v0); }
  box.innerHTML = `<div class="card"><p>🎖 ${T("eloAskQ")}</p><p class="eloaskwho"><b>ID ${r.player_no}</b> · ${esc(eloFullName(r))}${r.club ? ` · ${esc(r.club)}` : ""}${r.country ? ` · ${esc(r.country)}` : ""} · ELO <b>${r.elo}</b></p>
    <div class="row"><button class="pri" data-eloans="1">${T("eloAskYes")}</button><button data-eloans="0">${T("eloAskNo")}</button></div></div>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-eloans]"); if (!b) return;
  const yes = b.dataset.eloans === "1"; b.disabled = true;
  const { error } = await sb.rpc("adlg_elo_answer", { p_accept: yes }); if (error) { b.disabled = false; return toast(T("error", { e: error.message })); }
  const { data } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle(); profile = data || profile;
  toast(yes ? T("eloAskDone", { id: profile.elo_no }) : T("eloAskSkip")); SW = null; eloAskPaint();
});
function openAuth(mode) { authMode = mode || "login"; $("authMsg").textContent = ""; $("aSubmit").disabled = false; paintAuth(); $("authDlg").showModal(); authOpenedAt = Date.now(); capToken = ""; loadCaptcha(); }
function paintAuth() {
  if (!authBusy0()) $("aSubmit").disabled = false;
  $("fName").hidden = authMode !== "register"; $("fPass").hidden = authMode === "forgot";
  $("fShowPw").hidden = authMode === "forgot";
  $("fRemember").hidden = authMode === "forgot"; $("aRemember").checked = rememberOn();
  $("fElo").hidden = authMode !== "register";
  if (authMode === "register") eloLoad().then(() => { aIdDatalist(); aEloSuggest(); });
  $("aFirst").required = $("aLast").required = authMode === "register";
  $("aPass").required = authMode !== "forgot";
  $("aSubmit").textContent = authMode === "register" ? T("register") : authMode === "forgot" ? T("forgot") : T("login");
  $("aSwitch").textContent = authMode === "login" ? T("noAccount") + " " + T("register") : T("haveAccount") + " " + T("login");
  $("aPass").autocomplete = authMode === "register" ? "new-password" : "current-password";
  $("fPass2").hidden = authMode !== "register"; $("aPass2").required = authMode === "register";
  $("aPass").minLength = authMode === "register" ? 8 : 6;
}
function wireAuth() {
  $("bAuth").onclick = async () => { if (session) { if (window.ADLG_PUSH) await window.ADLG_PUSH.off(true); await sb.auth.signOut(); toast(T("logout")); } else openAuth("login"); };
  $("bSignup").onclick = () => openAuth("register");
  $("aCancel").onclick = () => $("authDlg").close();
  $("aSwitch").onclick = (e) => { e.preventDefault(); authMode = authMode === "login" ? "register" : "login"; paintAuth(); };
  $("aForgot").onclick = (e) => { e.preventDefault(); authMode = "forgot"; paintAuth(); };
  let authBusy = false; authBusy0 = () => authBusy;
  // messaggi chiari per gli errori più comuni di accesso e registrazione
  const authErr = (er) => {
    const c = er.code || "", m = er.message || "";
    if (c === "over_email_send_rate_limit" || /only request this after/i.test(m)) return T("authRate");
    if (c === "over_request_rate_limit") return T("authRate");
    if (c === "user_already_exists" || /already registered/i.test(m)) return T("authExists");
    if (c === "email_not_confirmed" || /not confirmed/i.test(m)) return T("authNotConfirmed");
    if (c === "invalid_credentials" || /invalid login credentials/i.test(m)) return T("authBadCreds");
    if (c === "weak_password" || /password should/i.test(m)) return T("authWeak");
    if (c === "email_address_invalid" || /email address .* invalid/i.test(m)) return T("authBadEmail");
    if (/captcha/i.test(c + m)) return T("captchaNeeded");
    return T("error", { e: m });
  };
  const resendLink = (email) => {
    $("authMsg").insertAdjacentHTML("beforeend", ` <a href="#" id="aResend">${T("authResend")}</a>`);
    $("aResend").onclick = async (ev) => {
      ev.preventDefault(); if (CAP_KEY && !capToken) { $("authMsg").textContent = T("captchaNeeded"); return; }
      const r = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin + location.pathname, captchaToken: capToken || undefined } });
      if (CAP_KEY && window.turnstile && capId !== null) { window.turnstile.reset(capId); capToken = ""; }
      $("authMsg").textContent = r.error ? authErr(r.error) : T("authResent", { e: email });
    };
  };
  $("authForm").onsubmit = async (e) => {
    e.preventDefault(); if (authBusy) return; // niente doppio invio: il secondo clic faceva scattare il limite di email
    const email = $("aEmail").value.trim(), pw = $("aPass").value;
    if (authMode === "register") {
      if (pw !== $("aPass2").value) { $("authMsg").textContent = T("pwMismatch"); $("aPass2").focus(); return; }
      // trappole per i bot: campo invisibile compilato o modulo inviato in meno di 3 secondi
      if ($("aWebsite").value || Date.now() - authOpenedAt < 3000) { $("authMsg").textContent = T("botBlocked"); return; }
    }
    if (CAP_KEY && !capToken) { $("authMsg").textContent = T("captchaNeeded"); return; }
    $("authMsg").textContent = T("loading");
    const captchaToken = capToken || undefined;
    authBusy = true; $("aSubmit").disabled = true;
    let r;
    try {
    if (authMode !== "forgot") { try { localStorage.setItem(REMEMBER_KEY, $("aRemember").checked ? "1" : "0"); } catch (e) {} }
    // se il server (o il telefono) non risponde, dopo 25 secondi si sblocca il modulo invece di restare fermo
    const limit = (p) => Promise.race([p, new Promise((ok) => setTimeout(() => ok({ error: { code: "timeout", message: T("authTimeout") } }), 25000))]);
    if (authMode === "login") r = await limit(sb.auth.signInWithPassword({ email, password: pw, options: { captchaToken } }));
    else if (authMode === "register") r = await limit(sb.auth.signUp({ email, password: pw, options: { data: { first_name: $("aFirst").value.trim(), last_name: $("aLast").value.trim(), elo_no: eloParse($("aElo").value) || undefined, display_name: [$("aFirst").value.trim(), $("aLast").value.trim()].filter(Boolean).join(" ") || email.split("@")[0] }, emailRedirectTo: location.origin + location.pathname, captchaToken } }));
    else r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname, captchaToken });
    } catch (ex) { r = { error: { message: String(ex.message || ex) } }; }
    finally { authBusy = false; $("aSubmit").disabled = false; }
    if (CAP_KEY && window.turnstile && capId !== null) { window.turnstile.reset(capId); capToken = ""; } // ogni token vale una volta sola
    if (r.error) {
      $("authMsg").textContent = authErr(r.error);
      if (/not confirmed/i.test(r.error.code + r.error.message) || (authMode === "register" && /rate_limit|only request/i.test(r.error.code + r.error.message))) resendLink(email);
      return;
    }
    if (authMode === "login") { $("authDlg").close(); }
    else if (authMode === "register") {
      if (r.data.session) $("authDlg").close();
      else { $("authMsg").textContent = T("signupDone"); $("aSubmit").disabled = true; resendLink(email);
        // nell'app installata il link dell'email si apre nel browser: qui si torna e si accede con le stesse credenziali
        $("authMsg").insertAdjacentHTML("beforeend", `<div class="row"><button type="button" class="pri" id="aConfirmed">${T("signupConfirmedLogin")}</button></div>`);
        $("aConfirmed").onclick = async () => { const b = $("aConfirmed"); b.disabled = true;
          const x = await sb.auth.signInWithPassword({ email, password: pw }); b.disabled = false;
          if (x.error) { toast(/not confirmed/i.test(x.error.code + x.error.message) ? T("signupNotYet") : authErr(x.error)); return; }
          $("authDlg").close(); toast(T("welcome")); }; } // registrazione riuscita: si aspetta l'email
    }
    else { // email inviata: si torna al modulo di accesso, con l'email già scritta e l'avviso ben visibile
      authMode = "login"; paintAuth(); $("aEmail").value = email; $("aPass").value = "";
      $("authMsg").textContent = T("resetSent"); toast(T("resetSent")); setTimeout(() => $("aPass").focus(), 50); }
  };
  // "Mostra password": la spunta rende leggibile il campo collegato (login, registrazione, nuova password)
  // «Mostra password» vale per tutti i campi indicati (in registrazione anche «Ripeti la password»)
  document.querySelectorAll("input.showpw").forEach((c) => { c.onchange = () => { c.dataset.for.split(/\s+/).forEach((id) => { if ($(id)) $(id).type = c.checked ? "text" : "password"; }); }; });
  $("pwForm").onsubmit = async (e) => { e.preventDefault(); const r = await sb.auth.updateUser({ password: $("pwNew").value }); if (r.error) toast(T("error", { e: r.error.message })); else { $("pwDlg").close(); toast(T("passwordSet")); } };
  // il rinnovo automatico della sessione (al ritorno sulla scheda o ogni ora) non deve ridisegnare la pagina:
  // si ricarica tutto solo se cambia davvero l'utente (accesso, uscita, altro account) o i suoi dati
  let lastUid;
  sb.auth.onAuthStateChange((ev, s) => { const uid = s ? s.user.id : null; session = s;
    if (ev === "PASSWORD_RECOVERY" && !$("pwDlg").open) $("pwDlg").showModal();
    if (ev === "TOKEN_REFRESHED" || (uid === lastUid && ev !== "USER_UPDATED" && ev !== "PASSWORD_RECOVERY")) return;
    lastUid = uid; setTimeout(onSession, 0); });
  // link ricevuto via email (recupero password, conferma): l'indirizzo è già stato ripulito all'avvio,
  // quindi la sessione si crea qui a mano con i token letti prima (altrimenti il recupero password non apre nulla)
  if (AUTH_HASH.get("access_token") && AUTH_HASH.get("refresh_token")) {
    sb.auth.setSession({ access_token: AUTH_HASH.get("access_token"), refresh_token: AUTH_HASH.get("refresh_token") }).then((r) => {
      if (AUTH_HASH.get("type") !== "recovery") return;
      if (r.error) toast(T("error", { e: r.error.message })); else if (!$("pwDlg").open) { $("pwNew").value = ""; $("pwDlg").showModal(); }
    });
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && session) sb.rpc("adlg_seen").then(() => {}); });
// sfide ricevute da un altro iscritto: avviso all'accesso nel sito e nell'app (in più arriva l'email)
async function vmInvitesPaint() {
  const old = $("vmInvBar"); if (old) old.remove(); if (!session) return;
  let L = []; try { const r = await sb.rpc("adlg_vmatch_my_invites"); L = (r && r.data) || []; } catch (e) { return; } const o2 = $("vmInvBar"); if (o2) o2.remove(); if (!Array.isArray(L) || !L.length) return;
  const x = L[0]; const bar = document.createElement("div"); bar.id = "vmInvBar"; bar.className = "updbar noprint"; bar.setAttribute("role", "status");
  bar.innerHTML = `<span>⚔ ${L.length > 1 ? T("vmInvBarN", { n: L.length }) : T("vmInvBar", { a: esc(x.name_a || "?"), p: x.points })}</span><a class="btn pri" href="${L.length > 1 ? "#sfida-mine" : "#sfida-i-" + x.token}">${T("vmInvOpen")}</a><button type="button" class="lnk" aria-label="✕">✕</button>`;
  bar.querySelector("button").onclick = () => bar.remove(); bar.querySelector("a").onclick = () => bar.remove(); document.body.appendChild(bar);
}
// inviti alle campagne non ancora accettati: lo stesso avviso, solo per chi è stato invitato
async function cpInvitesPaint() {
  const old = $("cpInvBar"); if (old) old.remove(); if (!session) return;
  let L = []; try { const r = await sb.rpc("adlg_campaign_my_invites"); L = (r && r.data) || []; } catch (e) { return; } const o2 = $("cpInvBar"); if (o2) o2.remove(); if (!Array.isArray(L) || !L.length || location.hash === "#sfida-camp-" + L[0].id) return;
  const x = L[0]; const bar = document.createElement("div"); bar.id = "cpInvBar"; bar.className = "updbar noprint"; bar.setAttribute("role", "status");
  bar.innerHTML = `<span>🗺 ${esc(L.length > 1 ? T("cpInvBarN", { n: L.length }) : T("cpInvBar", { a: x.by || "?", c: x.name }))}</span><a class="btn pri" href="${L.length > 1 ? "#sfida-camp" : "#sfida-camp-" + esc(x.id)}">${T("cpInvOpen")}</a><button type="button" class="lnk" aria-label="✕">✕</button>`;
  bar.querySelector("button").onclick = () => bar.remove(); bar.querySelector("a").onclick = () => bar.remove(); document.body.appendChild(bar);
}
async function onSession() {
  profile = null;
  if (session) { const { data } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle(); profile = data;
    if (window.ADLG_PUSH) window.ADLG_PUSH.session();
    sb.rpc("adlg_seen").then(() => {}); // ultimo accesso (registrato al più ogni 5 minuti)
    // nazione dall'indirizzo IP (lato server), aggiornata al più una volta al mese
    // solo con un accesso ancora valido e una volta per sessione (con il token scaduto il server rispondeva 401)
    if (profile && !window.__geoAsked && session && (session.expires_at || 0) * 1000 > Date.now() + 60000 && (!profile.country || !profile.country_at || Date.now() - new Date(profile.country_at).getTime() > 30 * 864e5) && (window.__geoAsked = true)) sb.functions.invoke("geo-country").then((r) => { if (r.data && r.data.country) profile.country = r.data.country; }).catch(() => {}); }
  const whoName = session ? (profile && profile.display_name) || session.user.email : "";
  // accanto al nome della Federazione Italiana Wargame compare il suo sigillo
  $("who").hidden = !session; $("who").title = T("profileTitle");
  $("who").innerHTML = (/federazione italiana wargame/i.test(whoName) ? `<img class="fiw" src="img/logo-fiw.png" alt="" width="26" height="26">` : "") + esc(whoName);
  // chi non ha ancora nome e cognome viene invitato a completarli
  if (session && profile && !profile.first_name && !profile.last_name && !sessionStorage.getItem("adlgAskedName")) { sessionStorage.setItem("adlgAskedName", "1"); setTimeout(openProfile, 800); }
  eloAskPaint(); reviewNotesPaint(); vmInvitesPaint(); cpInvitesPaint(); supClosedPaint();
  $("bAuth").textContent = session ? T("logout") : T("login");
  $("bSignup").hidden = !!session;
  $("navAdmin").hidden = !(profile && profile.is_admin);
  await loadTours(); await loadUnlocks(); setupBuilder(); render();
  await loadCheckerTours(); $("navChecker").hidden = !CHECKER_TOURS.length;
  MYREG = null; route(); followPoll();
  offBadge(); flushPending();
  document.documentElement.dataset.ready = session ? "user" : "anon"; // per le prove automatiche: dati dell'utente caricati
}

// ---------- salvataggi in attesa di connessione ----------
const PEND_KEY = "adlg-pending";
const pendGet = () => { try { return JSON.parse(localStorage.getItem(PEND_KEY) || "[]"); } catch (e) { return []; } };
const pendSet = (a) => { try { if (a.length) localStorage.setItem(PEND_KEY, JSON.stringify(a)); else localStorage.removeItem(PEND_KEY); } catch (e) {} offBadge(); };
function queueSave(row, id) { const a = pendGet().filter((x) => !(id && x.id === id)); a.push({ row, id, at: Date.now(), owner: session && session.user.id }); pendSet(a); }
let FLUSHING = false;
async function flushPending() {
  if (FLUSHING || !session || !navigator.onLine) return; const a = pendGet(); if (!a.length) return; FLUSHING = true; const left = []; let ok = 0;
  for (const x of a) { if (x.owner && x.owner !== session.user.id) { left.push(x); continue; }
    try { let r = x.id ? await sb.from("armylists").update(x.row).eq("id", x.id).select("id").maybeSingle() : null;
      if (!r || !r.data) r = await sb.from("armylists").insert(x.row).select("id").single();
      if (r.error) left.push(x); else { ok++; if (!x.id && !currentId && army && army.list === x.row.list_id) currentId = r.data.id; } } catch (e) { left.push(x); } }
  pendSet(left); FLUSHING = false; if (ok) { toast(T("offSynced", { n: ok })); saveLocal(); if (location.hash.startsWith("#mine")) renderMine(); }
}
function offBadge() { let b = $("offBadge"); const n = pendGet().length, off = !navigator.onLine;
  if (!b) { b = document.createElement("div"); b.id = "offBadge"; b.setAttribute("role", "status"); b.setAttribute("aria-live", "polite"); document.body.appendChild(b); }
  b.hidden = !off && !n; b.textContent = off ? "📴 " + T("offNow") + (n ? " · " + T("offPend", { n }) : "") : n ? "⏳ " + T("offPend", { n }) : ""; }
window.addEventListener("online", () => { offBadge(); flushPending(); });
window.addEventListener("offline", offBadge);
async function saveArmy(asNew, silent) {
  if (!session) { toast(T("saveLogin")); openAuth("login"); return; }
  if (!army.list) { toast(T("emptyTitle")); return; }
  const v = validate();
  // una lista oltre i punti consentiti (es. 203/200) non si salva: non potrebbe essere usata né nei tornei né nella sfida
  if (v.total > army.points) { if (!silent) toast(T("overNoSave", { t: v.total, p: army.points })); return null; }
  const sigAtSave = armySig();
  const row = { name: armyName || `#${army.list} ${LISTS[army.list].name}`, list_id: army.list, points: army.points, total: v.total, valid: v.valid, data: { army }, summary: summaryOf(), tournament_id: army.tournament || null };
  let r;
  // senza connessione: la lista resta in coda sul dispositivo e si salva da sola quando torna la rete
  if (!navigator.onLine) { queueSave(row, asNew ? null : currentId); saveLocal(); toast(T("offQueued")); return; }
  try {
    if (currentId && !asNew) r = await sb.from("armylists").update(row).eq("id", currentId).select("id").maybeSingle();
    if (!r || !r.data) r = await sb.from("armylists").insert(row).select("id").single();
  } catch (e) { queueSave(row, asNew ? null : currentId); saveLocal(); toast(T("offQueued")); return; }
  if (r.error && /fetch|network/i.test(r.error.message || "")) { queueSave(row, asNew ? null : currentId); saveLocal(); toast(T("offQueued")); return; }
  if (r.error) { toast(T("error", { e: r.error.message })); return; }
  currentId = r.data.id; const named = !armyName; if (named) { armyName = row.name; $("armyName").value = armyName; }
  savedSig = named ? armySig() : sigAtSave; saveLocal(); updateSaveBtn(); if (!silent) toast(T("savedAs", { n: row.name }));
  return currentId;
}

// ---------- torneo a doppia lista: ogni iscritto invia due liste (A e B) dello stesso esercito ----------
let DUAL = { tid: null, sent: {} }; // sent[1|2] = ultima lista inviata (list_id, review_status)
async function dualLoad(t) {
  DUAL = { tid: t.id, uid: session ? session.user.id : null, sent: {} }; if (!session) return;
  const { data } = await sb.from("submissions").select("list_no,list_id,review_status,created_at").eq("tournament_id", t.id).eq("user_id", session.user.id).order("created_at", { ascending: false });
  (data || []).forEach((x) => { const k = x.list_no || 1; if (!DUAL.sent[k]) DUAL.sent[k] = x; });
}
function dualPaint(tt) {
  const sel = $("bSendSlot"); if (!sel) return;
  sel.hidden = true; // la scelta A/B ora si fa al momento dell'invio
  const paintStat = () => { const b = $("dualStat"); if (!b || !(tt && tt.dual_lists)) return;
    b.innerHTML = [1, 2].map((k) => { const x = DUAL.sent[k]; return `<span class="badge${x ? "" : " warn"}">${T(k === 1 ? "dualA" : "dualB")}: ${x ? esc(T("dualSent", { n: x.list_id }) + " (" + T("light_" + ({ approved: "green", rejected: "rejected" }[x.review_status] || "yellow")) + ")") : T("dualSlotEmpty")}</span>`; }).join(" "); };
  if (!(tt && tt.dual_lists)) return;
  const fill = () => { const cur = sel.value;
    sel.innerHTML = [1, 2].map((k) => { const x = DUAL.sent[k]; return `<option value="${k}">${T(k === 1 ? "dualA" : "dualB")}${x ? " · " + T("dualSent", { n: x.list_id }) : ""}</option>`; }).join("");
    // proposta: la lista non ancora inviata (se il giocatore non ha già scelto lui)
    sel.value = sel.dataset.user === tt.id && cur ? cur : DUAL.sent[1] && !DUAL.sent[2] ? "2" : "1";
    sel.title = T("dualHelp"); sel.setAttribute("aria-label", T("dualWhich")); };
  sel.onchange = () => { sel.dataset.user = tt.id; };
  fill(); paintStat(); if (DUAL.tid !== tt.id || DUAL.uid !== (session ? session.user.id : null)) dualLoad(tt).then(() => { fill(); paintStat(); });
}
// ---------- ricerca di un indirizzo sulla mappa ----------
async function geoSearch(addr, loc) {
  const clean = (x) => String(x || "").replace(/\s+/g, " ").trim();
  const parts = clean(addr).split(",").map(clean).filter(Boolean);
  const tries = [];
  const add = (q) => { q = clean(q); if (q && !tries.includes(q)) tries.push(q); };
  const withLoc = (q) => loc && !new RegExp(loc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(q) ? `${q}, ${loc}` : q;
  if (parts.length) add(withLoc(parts.join(", ")));
  if (parts.length > 1) add(withLoc(parts.slice(1).join(", ")));           // senza il nome del locale («Hotel X, Via …»)
  const nominatim = async (q) => { const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&accept-language=" + LANG + "&q=" + encodeURIComponent(q)); if (!r.ok) throw new Error(r.status);
    return (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, label: x.display_name, cc: x.address && x.address.country_code })); };
  const photon = async (q) => { const r = await fetch("https://photon.komoot.io/api/?limit=5&lang=" + (["it", "en", "fr", "de"].includes(LANG) ? LANG : "en") + "&q=" + encodeURIComponent(q)); if (!r.ok) throw new Error(r.status);
    return ((await r.json()).features || []).map((f) => { const p = f.properties || {}; return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], cc: (p.countrycode || "").toLowerCase(),
      label: [p.name, [p.street, p.housenumber].filter(Boolean).join(" "), p.postcode, p.city || p.town || p.village, p.country].filter(Boolean).join(", ") }; }); };
  for (const q of tries) {
    for (const f of [nominatim, photon]) { try { const r = await f(q); if (r.length) return r; } catch (e) { /* prova il servizio successivo */ } }
  }
  // ultimo tentativo: solo la città, segnalato
  if (loc) for (const f of [nominatim, photon]) { try { const r = await f(loc); if (r.length) return [{ ...r[0], city: true }]; } catch (e) { /* niente */ } }
  return [];
}
// ---------- invio al list checker ----------
// admin: invia al list checker la lista del costruttore a nome di un iscritto del torneo, sempre (anche a liste chiuse o scadute)
async function sendAsPlayer(pid, slotPick) {
  const t = tourOf(); if (!t || !(profile && profile.is_admin)) return;
  if (!army.list) { toast(T("emptyTitle")); return; }
  if (!pid) {
    const { data: ps, error } = await sb.from("tournament_players").select("id,name,user_id,dropped").eq("tournament_id", t.id).order("name");
    if (error) return toast(T("error", { e: error.message })); if (!(ps || []).length) return toast(T("tNone"));
    return pickMenu(ps.map((p) => ({ label: `${p.dropped ? "⛔ " : ""}${p.name}${p.user_id ? "" : " · " + T("sendAsNoAcc")}`, fn: () => sendAsPlayer(p.id) })));
  }
  if (t.dual_lists && !slotPick) return pickMenu([1, 2].map((k) => ({ label: `📋 ${T("dualSendAs", { l: T(k === 1 ? "dualA" : "dualB") })}`, fn: () => sendAsPlayer(pid, k) })));
  const v = validate(); const tp = (tourOf() && tourOf().points) || army.points;
  if (v.total > tp) { toast(T("overNoSend", { t: v.total, p: tp })); return; }
  if (!v.valid && !confirm(T("sendAsInvalid"))) return;
  let units = null; try { units = A.cohesion(army, LISTS).breakPoint; } catch (e) {}
  const b = $("bSendAs"); b.disabled = true;
  try {
    const r = await sb.rpc("adlg_admin_submit", { p_player: pid, p_list_no: t.dual_lists ? slotPick : 1, p_list_id: army.list, p_total: v.total, p_valid: v.valid, p_text: exportText(), p_data: { army }, p_units: units });
    if (r.error) return toast(T("error", { e: r.error.message }));
    const m = await sb.functions.invoke("send-list", { body: { player_id: pid, resend: true, share_url: location.origin + location.pathname } }).catch((e) => ({ error: e }));
    const st = m && m.data && m.data.status;
    toast(st === "sent" ? T("sendAsOk") : st === "not_configured" ? T("tgResendNoChecker") : T("sendAsSaved"));
  } finally { b.disabled = false; }
}
async function sendToChecker(slotPick) {
  const t = tourOf(); if (!t) { toast(T("sendNeedT")); return; }
  if (!army.list) { toast(T("emptyTitle")); return; }
  if (!session) { toast(T("saveLogin")); openAuth("login"); return; }
  await loadUnlocks(); const ls = lockState(t);
  if (ls.s === "closed") { toast(T("errLocked")); render(); return; }
  if (ls.s === "unlocked" && army.list !== ls.list) { toast(T("errArmyLocked", { n: ls.list })); return; }
  if (!(profile && profile.club)) { toast(T("needClub")); openProfile(); return; }
  // doppia lista: si sceglie sempre in modo esplicito se si invia la Lista A o la Lista B (con lo stato di quelle già inviate)
  if (t.dual_lists && !slotPick) {
    await dualLoad(t);
    const st = (k) => { const x = DUAL.sent[k]; return x ? T("dualSlotSent", { n: x.list_id, s: T("light_" + ({ approved: "green", rejected: "rejected" }[x.review_status] || "yellow")) }) : T("dualSlotEmpty"); };
    return pickMenu([1, 2].map((k) => ({ label: `📋 ${T("dualSendAs", { l: T(k === 1 ? "dualA" : "dualB") })} — ${st(k)}`, fn: () => sendToChecker(k) })));
  }
  const slot = t.dual_lists ? slotPick : 1;
  if (t.dual_lists) { const o = DUAL.sent[3 - slot]; if (o && o.review_status !== "rejected" && o.list_id !== army.list) { toast(T("dualSameArmy", { n: o.list_id })); return; } }
  const v = validate();
  if (v.total > (t.points || army.points)) { toast(T("overNoSend", { t: v.total, p: t.points || army.points })); return; }
  if (!v.valid) {
    const first = A.tournamentCheck(army, LISTS, t, typeName).concat(A.validate(army, LISTS)).find((m) => m.level === "err");
    toast(T("sendNeedValid") + (first ? " → " + first.text : ""));
    const box = $("msgs"); box.scrollIntoView({ behavior: "smooth", block: "center" }); box.classList.add("flash"); setTimeout(() => box.classList.remove("flash"), 1600);
    return;
  }
  $("bSend").disabled = true;
  try {
    const id = await saveArmy(false); if (!id) return;
    let units = null; try { units = A.cohesion(army, LISTS).breakPoint; } catch (e) {}
    const sub = { tournament_id: t.id, armylist_id: id, player_name: (profile && profile.display_name) || session.user.email, club: (profile && profile.club) || null, list_id: army.list, total: v.total, valid: v.valid, text_export: exportText(), data: { army }, units };
    if (t.dual_lists) sub.list_no = slot;
    const ins = await sb.from("submissions").insert(sub).select("id").single();
    if (ins.error) { const m = ins.error.message || ""; toast(/adlg_army_locked/.test(m) ? T("errArmyLocked", { n: ls.list }) : /adlg_dual_army/.test(m) ? T("dualSameArmy", { n: (m.match(/#(\d+)/) || [])[1] || "?" }) : /adlg_tour_closed/.test(m) ? T("lockedTour", { t: t.name }) : /adlg_locked/.test(m) ? T("errLocked") : T("error", { e: m })); await loadUnlocks(); render(); return; }
    if (ls.s === "unlocked") { await loadUnlocks(); render(); }
    reviewNotesPaint(); if (t.dual_lists) { await dualLoad(t); dualPaint(t); }
    const r = await sb.functions.invoke("send-list", { body: { submission_id: ins.data.id, share_url: location.origin + location.pathname + "#checker" } });
    const st = r.data && r.data.status;
    if (st === "sent") toast(T("sent", { t: t.name }));
    else if (st === "not_configured" && /checker/i.test((r.data && r.data.error) || "")) toast(T("sentNoChecker", { t: t.name }));
    else if (st === "not_configured" || (r.error && /404|not found/i.test(String(r.error.message || r.error)))) toast(T("sentNoEmail", { t: t.name }));
    else toast(T("sendFail", { e: (r.data && r.data.error) || (r.error && r.error.message) || "?" }));
  } finally { $("bSend").disabled = false; }
}

// =====================================================================
// LE MIE ARMYLIST
// =====================================================================
// all'accesso: avviso (una volta) per le segnalazioni chiuse dall'admin, con il link all'area personale
async function supClosedPaint() {
  const old = $("supBar"); if (old) old.remove(); if (!session) return;
  let R = []; try { const r = await sb.from("adlg_support").select("id,status").eq("user_id", session.user.id).eq("status", "done").limit(50); R = (r && r.data) || []; } catch (e) { return; }
  let seen = []; try { seen = JSON.parse(localStorage.getItem("adlg-sup-seen") || "[]"); } catch (e) {}
  const nw = R.filter((r) => !seen.includes(r.id)); const o2 = $("supBar"); if (o2) o2.remove(); if (!nw.length) return;
  const bar = document.createElement("div"); bar.id = "supBar"; bar.className = "updbar noprint"; bar.setAttribute("role", "status");
  bar.innerHTML = `<span>🛟 ${T(nw.length > 1 ? "supClosedBarN" : "supClosedBar", { n: nw.length })}</span><a class="btn pri" href="#mine">${T("supSee")}</a><button type="button" class="lnk" aria-label="✕">✕</button>`;
  const done = () => { try { localStorage.setItem("adlg-sup-seen", JSON.stringify([...seen, ...nw.map((r) => r.id)].slice(-200))); } catch (e) {} bar.remove(); };
  bar.querySelector("a").onclick = done; bar.querySelector("button").onclick = done; document.body.appendChild(bar);
}
// le segnalazioni inviate dall'utente: stato (aperta / chiusa) e commento dell'admin
async function renderMySupport() {
  const W = $("mySupWrap"), B = $("mySup"); if (!W || !B) return; W.hidden = true; if (!session) return;
  const { data } = await sb.from("adlg_support").select("id,created_at,kind,message,status,admin_note").eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(50);
  const R = data || []; if (!R.length) return; W.hidden = false; const K = { bug: "🐞", help: "🙋", idea: "💡" };
  B.innerHTML = `<div class="suplist">${R.map((r) => `<div class="supitem ${r.status}"><div class="row"><b>${K[r.kind] || ""} ${esc(T("supK_" + r.kind))}</b><span class="mut small">${new Date(r.created_at).toLocaleString(LANG)}</span>${r.status === "open" ? `<span class="badge warn">${T("supOpen")}</span>` : `<span class="badge ok">✓ ${T("supClosedL")}</span>`}</div>
    <p class="supmsg">${esc(r.message)}</p>${r.admin_note ? `<p class="supnote"><b>💬 ${T("supAdminReply")}:</b> ${esc(r.admin_note)}</p>` : r.status === "open" ? `<p class="mut small">${T("supWaiting")}</p>` : ""}</div>`).join("")}</div>`;
}
async function renderMine() {
  if (window.ADLG_PUSH) window.ADLG_PUSH.renderBox().catch((e) => console.error(e));
  renderMySupport();
  if (window.ADLG_CAMPAIGN && window.ADLG_CAMPAIGN.mineBox) window.ADLG_CAMPAIGN.mineBox($("myCpWrap"), $("myCp")).catch((e) => console.error(e));
  const B = $("mineBody");
  if (!session) { B.innerHTML = `<p>${T("saveLogin")}</p><button class="pri" id="mLogin">${T("login")}</button>`; $("mLogin").onclick = () => openAuth("login"); return; }
  B.textContent = T("loading");
  const { data, error } = await sb.from("armylists").select("id,name,list_id,points,total,valid,share_token,updated_at,tournament_id,is_public").eq("owner", session.user.id).order("updated_at", { ascending: false });
  if (error) { // senza rete: l'ultimo elenco visto su questo dispositivo
    let c = null; try { c = JSON.parse(localStorage.getItem("adlg-mine-cache") || "null"); } catch (e) {}
    if (c && c.owner === session.user.id && c.rows.length) { B.innerHTML = `<p class="msg warn">📴 ${T("offMine", { d: new Date(c.at).toLocaleString("it-IT", DTNUM) })}</p><table class="st"><tbody>${c.rows.map((r) => `<tr><td>${bannerOf(r.list_id, 22)} <b>${esc(r.name)}</b></td><td>#${r.list_id} ${LISTS[r.list_id] ? esc(listName(LISTS[r.list_id])) : ""}</td><td class="n">${r.total}/${r.points}</td></tr>`).join("")}</tbody></table>`; return; }
    B.textContent = T("error", { e: error.message }); return; }
  try { localStorage.setItem("adlg-mine-cache", JSON.stringify({ owner: session.user.id, at: Date.now(), rows: data.map((r) => ({ name: r.name, list_id: r.list_id, total: r.total, points: r.points })) })); } catch (e) {}
  if (!data.length) { B.innerHTML = `<p class="mut">${T("noSaved")}</p>`; return; }
  const { data: subs } = await sb.from("submissions").select("armylist_id,review_status,review_note,created_at,tournament_id").eq("user_id", session.user.id).order("created_at", { ascending: false });
  const lastSub = {}; (subs || []).forEach((x) => { if (x.armylist_id && !lastSub[x.armylist_id]) lastSub[x.armylist_id] = x; });
  MINE = data;
  B.innerHTML = `<div class="row mbulk"><input type="search" id="mFilter" placeholder="${T("mFilter")}" style="min-width:16em">
      <label><input type="checkbox" id="mAll"> ${T("mSelAll")}</label><span class="mut" id="mCount"></span>
      <button id="mDelSel" disabled>🗑 ${T("mDelSel")}</button><button id="mCmp" disabled title="${esc(T("lcHelp"))}">⚖ ${T("cmpBtn")}</button></div><div id="mCompare" class="card" hidden></div>
    <table class="st"><thead><tr><th></th><th>${T("armyName")}</th><th>${T("listCol")}</th><th class="n">pt</th><th></th><th>${T("updated")}</th><th></th></tr></thead><tbody>${data.map((r) => `
    <tr class="${lastSub[r.id] && lastSub[r.id].review_status === "rejected" ? "rnrow" : ""}" data-mrow="${r.id}" data-q="${esc((r.name + " #" + r.list_id + " " + (LISTS[r.list_id] ? listName(LISTS[r.list_id]) + " " + (LISTS[r.list_id].name_en || "") : "")).toLowerCase())}"><td class="mck"><input type="checkbox" data-msel="${r.id}" aria-label="${esc(r.name)}"></td><td class="mname"><a href="#builder" class="mopen" data-mopen="${r.id}" title="${esc(T("open"))}"><b>${esc(r.name)}</b></a></td><td class="bancell">${bannerOf(r.list_id, 26)}#${r.list_id} ${esc(LISTS[r.list_id] ? listName(LISTS[r.list_id]) : "")}</td><td class="n">${r.total}/${r.points}</td>
    <td><span class="badge ${r.valid ? "ok" : "ko"}">${r.valid ? T("validShort") : T("invalidShort")}</span>${r.tournament_id && TOURS.find((x) => x.id === r.tournament_id) ? `<div class="mut">${T("tournament")}: ${esc(TOURS.find((x) => x.id === r.tournament_id).name)}</div>` : ""}${lastSub[r.id] ? `<div class="mut">${T("tSentOn", { t: esc((TOURS.find((x) => x.id === lastSub[r.id].tournament_id) || {}).name || ""), d: new Date(lastSub[r.id].created_at).toLocaleDateString("it-IT", DNUM) })} · ${T("myReview")}: <span class="badge ${lastSub[r.id].review_status === "approved" ? "ok" : lastSub[r.id].review_status === "rejected" ? "ko" : ""}">${T("rv_" + lastSub[r.id].review_status)}</span></div>` : ""}${lastSub[r.id] && lastSub[r.id].review_status === "rejected" ? `<div class="rnq small">✏️ ${lastSub[r.id].review_note ? esc(lastSub[r.id].review_note) : T("rnNoText")}</div><button class="pri small" data-fixsub="${r.id}|${lastSub[r.id].tournament_id}">🛠 ${T("rnFix")}</button>` : ""}</td><td class="mut">${new Date(r.updated_at).toLocaleString("it-IT", DTNUM)}</td>
    <td class="acts"><div class="row"><button data-mopen="${r.id}">${T("open")}</button>
      ${r.share_token ? `<button data-mcopy="${r.share_token}">${T("linkCopied").split(" ")[0]} 🔗</button><button data-munshare="${r.id}" title="${esc(T("shareOnHelp"))}">${T("unshare")}</button>` : `<button data-mshare="${r.id}" title="${esc(T("shareWarn"))}">${T("share")}</button>`}
      <button data-mpub="${r.id}" data-on="${r.is_public ? 1 : 0}" title="${esc(T(r.is_public ? "libUnpubHelp" : "libPubHelp"))}">${r.is_public ? "📚 " + T("libUnpub") : "📚 " + T("libPub")}</button>
      <button data-mdel="${r.id}" data-name="${esc(r.name)}">${T("del")}</button></div></td></tr>`).join("")}</tbody></table>
    <p class="mut small">📚 ${T("libMineHelp")} <a href="#libreria">${T("libOpen")} →</a></p>`;
  wireMineBulk();
}
let MINE = [];
// selezione multipla: filtro, seleziona tutte (le visibili), elimina selezionate
function wireMineBulk() {
  const B = $("mineBody"); const boxes = () => [...B.querySelectorAll("[data-msel]")];
  const visible = (c) => !c.closest("tr").hidden;
  const upd = () => { const sel = boxes().filter((c) => c.checked); const vis = boxes().filter(visible);
    $("mCount").textContent = sel.length ? T("mSelected", { n: sel.length }) : "";
    $("mDelSel").disabled = !sel.length; $("mCmp").disabled = sel.length !== 2; $("mDelSel").textContent = "🗑 " + T("mDelSel") + (sel.length ? ` (${sel.length})` : ""); delete $("mDelSel").dataset.sure;
    $("mAll").checked = vis.length > 0 && vis.every((c) => c.checked); $("mAll").indeterminate = !$("mAll").checked && vis.some((c) => c.checked); };
  $("mFilter").oninput = () => { const q = $("mFilter").value.trim().toLowerCase(); B.querySelectorAll("[data-mrow]").forEach((tr) => (tr.hidden = !!q && !tr.dataset.q.includes(q))); upd(); };
  $("mAll").onchange = () => { boxes().filter(visible).forEach((c) => (c.checked = $("mAll").checked)); upd(); };
  boxes().forEach((c) => (c.onchange = upd));
  $("mCmp").onclick = () => mineCompare(boxes().filter((c) => c.checked).map((c) => c.dataset.msel));
  $("mDelSel").onclick = async () => {
    const ids = boxes().filter((c) => c.checked).map((c) => c.dataset.msel); if (!ids.length) return;
    const btn = $("mDelSel");
    if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = "✓? " + T("mDelConfirm", { n: ids.length }); setTimeout(() => { if (btn.dataset.sure) upd(); }, 5000); return; }
    btn.disabled = true; let done = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const { error } = await sb.from("armylists").delete().in("id", part).eq("owner", session.user.id);
      if (error) { toast(T("error", { e: error.message })); break; } done += part.length;
    }
    if (ids.includes(currentId)) currentId = null;
    toast(T("mDeleted", { n: done })); renderMine();
  };
}
// lista inviata a un torneo: la vedono solo chi l'ha inviata e il list checker (il database non la dà a nessun altro)
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-subview]"); if (!b) return;
  const { data: x, error } = await sb.from("submissions").select("player_name,list_id,text_export,data").eq("id", b.dataset.subview).maybeSingle();
  if (error || !x) return toast(T("subPrivate"));
  let msgs = ""; try { const keep = army; army = x.data.army; const m = A.validate(army, LISTS); army = keep;
    msgs = m.length ? "\n\n— " + T("subChecks") + " —\n" + m.map((q) => (q.level === "err" ? "✗ " : q.level === "warn" ? "! " : "· ") + q.text).join("\n") : ""; } catch (err) {}
  $("dlgText").textContent = (x.text_export || "") + msgs; $("dlg").showModal();
});
const shareUrl = (tok) => location.origin + location.pathname + "?share=" + tok;
function copyLink(u) { try { navigator.clipboard.writeText(u).then(() => toast(T("linkCopied") + ": " + u), () => toast(u)); } catch (e) { toast(u); } }
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button,a.mopen"); if (!t) return;
  if (t.matches("a.mopen")) e.preventDefault(); // il nome della lista apre il costruttore come «Apri»
  if (t.dataset.mopen) { const { data, error } = await sb.from("armylists").select("*").eq("id", t.dataset.mopen).single(); if (error) return toast(T("error", { e: error.message }));
    army = data.data.army; armyName = data.name; currentId = data.id; markSaved(); location.hash = "#builder"; render(); return; }
  if (t.dataset.mshare) { const tok = crypto.randomUUID().replace(/-/g, ""); const { error } = await sb.from("armylists").update({ share_token: tok }).eq("id", t.dataset.mshare); if (error) return toast(T("error", { e: error.message })); copyLink(shareUrl(tok)); renderMine(); return; }
  if (t.dataset.mcopy) { copyLink(shareUrl(t.dataset.mcopy)); return; }
  if (t.dataset.munshare) { await sb.from("armylists").update({ share_token: null }).eq("id", t.dataset.munshare); renderMine(); return; }
  if (t.dataset.mdel) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = "✓?"; toast(T("confirmDel", { n: t.dataset.name })); setTimeout(() => { delete t.dataset.sure; t.textContent = T("del"); }, 4000); return; }
    const { error } = await sb.from("armylists").delete().eq("id", t.dataset.mdel); if (error) return toast(T("error", { e: error.message }));
    if (currentId === t.dataset.mdel) currentId = null; toast(T("deleted")); renderMine(); return; }
});

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-mpub]"); if (!b || !session) return; const on = b.dataset.on !== "1"; b.disabled = true;
  const { error } = await sb.from("armylists").update({ is_public: on, published_at: on ? new Date().toISOString() : null }).eq("id", b.dataset.mpub).eq("owner", session.user.id);
  b.disabled = false; if (error) return toast(/LIB_TOUR/.test(error.message) ? T("libPubTour") : T("error", { e: error.message }));
  toast(T(on ? "libPubDone" : "libUnpubDone")); if (location.hash.startsWith("#libreria")) renderLibrary(); else renderMine();
});
// ===== trova l'esercito: liste ammesse in un torneo che hanno le tipologie di truppa scelte =====
const FIND = { tid: "", types: new Set(), mode: "all", allies: false, q: "", open: true };
const allTypes = (() => { let c = null; return () => c || (c = [...new Set(ids.flatMap((i) => LISTS[i].sections.flatMap((S) => S.slots.flatMap((sl) => sl.items.map((it) => (it.type || "").trim())))))].filter(Boolean)); })();
// quante unità di quella tipologia può schierare la lista (somma dei minimi e dei massimi delle voci che la contengono)
function typeRange(L, ty) {
  let mn = 0, mx = 0, where = [];
  L.sections.forEach((S) => { if (S.allyTable) return; S.slots.forEach((sl) => { if (!sl.items.some((it) => (it.type || "").trim() === ty)) return;
    mn += S.optional || sl.replaces ? 0 : (sl.min || 0); mx += sl.max == null ? 0 : +sl.max || 0;
    where.push(LBL(sl.items.find((it) => (it.type || "").trim() === ty) || {}) + (S.title ? ` (${S.title})` : "")); }); });
  return { mn, mx, where };
}
const listHasType = (L, ty) => L && L.sections.some((S) => !S.allyTable && S.slots.some((sl) => sl.items.some((it) => (it.type || "").trim() === ty)));
function renderFinder(arg) {
  const B = $("findBody"); if (arg && TOURS.some((t) => t.id === arg)) FIND.tid = arg;
  const t = TOURS.find((x) => x.id === FIND.tid) || null;
  const today = new Date().toISOString().slice(0, 10);
  const tours = TOURS.filter((x) => !x.closed && (x.end_date || x.event_date || "9999") >= today || x.id === FIND.tid);
  const types = allTypes().map((k) => ({ k, n: typeName(k), g: window.ADLG_KIND ? ADLG_KIND.unitGroup(k) : null })).sort((a, b) => a.n.localeCompare(b.n));
  const excluded = new Set((t && t.rules || []).filter((r) => r.kind === "exclude").map((r) => r.type));
  const sel = [...FIND.types];
  const alliesOk = FIND.allies && !(t && t.allies_allowed === false);
  const res = !sel.length ? [] : ids.map((i) => LISTS[i]).filter((L) => L && !L.virtual && A.tournamentAllows(L, t)).map((L) => {
    const per = sel.map((ty) => { if (listHasType(L, ty)) return { ty, own: typeRange(L, ty) };
      const al = alliesOk ? (L.allies || []).map((a) => LISTS[a.list]).filter((x) => x && listHasType(x, ty)) : [];
      return al.length ? { ty, ally: al } : { ty }; });
    const hit = per.filter((x) => x.own || x.ally).length;
    return { L, per, hit };
  }).filter((r) => FIND.mode === "all" ? r.hit === sel.length : r.hit > 0).sort((a, b) => b.hit - a.hit || a.L.id - b.L.id);
  const chip = (x) => x.own ? `<span class="fchip ok" title="${esc(x.own.where.join(" · "))}">${esc(typeName(x.ty))} <b>${x.own.mn}–${x.own.mx}</b></span>`
    : x.ally ? `<span class="fchip al" title="${esc(T("fdViaAlly"))}">${esc(typeName(x.ty))} <small>${T("fdAllyShort")} ${x.ally.map((a) => "#" + a.id).join(", ")}</small></span>` : `<span class="fchip no">${esc(typeName(x.ty))}</span>`;
  B.innerHTML = `<div class="card"><h2>🔎 ${T("fdTitle")}</h2><p class="mut">${T("fdLead")}</p>
      <div class="row"><label>${T("fdTour")} <select id="fdTour"><option value="">${T("fdNoTour")}</option>${tours.map((x) => `<option value="${x.id}" ${x.id === FIND.tid ? "selected" : ""}>${esc(x.name)} · ${esc(tourDates(x))}</option>`).join("")}</select></label>
        <label><input type="radio" name="fdMode" value="all" ${FIND.mode === "all" ? "checked" : ""}> ${T("fdAll")}</label><label><input type="radio" name="fdMode" value="any" ${FIND.mode === "any" ? "checked" : ""}> ${T("fdAny")}</label>
        <label><input type="checkbox" id="fdAllies" ${FIND.allies ? "checked" : ""} ${t && t.allies_allowed === false ? "disabled" : ""}> ${T("fdAllies")}</label></div>
      ${t ? `<p class="small mut">${T("fdTourInfo", { n: ids.filter((i) => A.tournamentAllows(LISTS[i], t)).length })}</p>` : ""}
      <div class="fsel">${sel.length ? sel.map((ty) => `<button type="button" class="fchip on" data-ftype="${esc(ty)}" aria-label="${esc(T("fdRemove") + " " + typeName(ty))}">${esc(typeName(ty))} ✕</button>`).join("") + ` <button type="button" class="sec" id="fdClear">${T("fdClear")}</button>` : `<span class="mut">${T("fdPick")}</span>`}</div>
      ${sel.some((ty) => excluded.has(ty)) ? `<p class="msg warn">${T("fdExcluded", { t: sel.filter((ty) => excluded.has(ty)).map(typeName).join(", ") })}</p>` : ""}
      <details class="fpick" ${FIND.open ? "open" : ""}><summary>${T("fdTypes")} (${types.length})</summary><input type="search" id="fdQ" placeholder="${esc(T("fdSearch"))}" value="${esc(FIND.q)}">
        <div class="ftypes">${["lh", "cv", "kn", "ch", "el", "hi", "mi", "sh", "li", "lv", "art", null].map((g) => { const gt = types.filter((x) => x.g === g); if (!gt.length) return "";
          return `<div class="fgrp"><b>${g ? T("ug_" + g) : T("fdOther")}</b>${gt.map((x) => `<label data-fq="${esc((x.n + " " + x.k).toLowerCase())}"><input type="checkbox" data-ftype="${esc(x.k)}" ${FIND.types.has(x.k) ? "checked" : ""}> ${esc(x.n)}</label>`).join("")}</div>`; }).join("")}</div></details></div>
    ${sel.length ? `<div class="card"><h3>${T("fdResults", { n: res.length })}</h3>${res.length ? `<div class="flist">${res.map((r) => `<div class="fres">${bannerOf(r.L.id, 34)}<div class="fresb"><b>#${r.L.id} ${esc(listName(r.L))}</b> <span class="mut small">${esc(TD(r.L.dates) || "")}</span>
        <div class="fchips">${r.per.map(chip).join("")}</div></div><button class="${t ? "pri" : ""}" data-fopen="${r.L.id}">${t ? T("createForT") : T("fdOpen")}</button></div>`).join("")}</div>` : `<p class="mut">${T("fdNone")}</p>`}
      <p class="mut small">${T("fdHow")}</p></div>` : ""}`;
  const again = () => renderFinder();
  $("fdTour").onchange = (e) => { FIND.tid = e.target.value; again(); };
  B.querySelectorAll("input[name=fdMode]").forEach((r) => (r.onchange = () => { FIND.mode = r.value; again(); }));
  $("fdAllies").onchange = (e) => { FIND.allies = e.target.checked; again(); };
  B.querySelectorAll("input[data-ftype]").forEach((c) => (c.onchange = () => { if (c.checked) FIND.types.add(c.dataset.ftype); else FIND.types.delete(c.dataset.ftype); again(); }));
  B.querySelectorAll("button[data-ftype]").forEach((b) => (b.onclick = () => { FIND.types.delete(b.dataset.ftype); again(); }));
  if ($("fdClear")) $("fdClear").onclick = () => { FIND.types.clear(); again(); };
  B.querySelector(".fpick").ontoggle = (e) => { FIND.open = e.target.open; };
  const q = $("fdQ"); const filt = () => { const v = q.value.trim().toLowerCase(); FIND.q = q.value; B.querySelectorAll("[data-fq]").forEach((l) => (l.hidden = !!v && !l.dataset.fq.includes(v)));
    B.querySelectorAll(".fgrp").forEach((g) => (g.hidden = ![...g.querySelectorAll("[data-fq]")].some((l) => !l.hidden))); };
  q.oninput = filt; filt();
  B.querySelectorAll("[data-fopen]").forEach((b) => (b.onclick = () => { const id = +b.dataset.fopen;
    army = A.newArmy(id, t ? t.points : (army && army.points) || 200, LISTS); if (t) army.tournament = t.id; armyName = ""; currentId = null;
    location.hash = "#builder"; setupBuilder(); render(); window.scrollTo(0, 0); }));
}
// ===== libreria di liste pubbliche =====
async function renderLibrary(arg) {
  const B = $("libBody"); B.textContent = T("loading");
  const lid = arg && /^\d+$/.test(arg) ? +arg : null;
  const { data, error } = await sb.rpc("adlg_public_lists", { p_list: lid, p_limit: 300 });
  if (error) { B.innerHTML = `<p class="msg err">${esc(error.message)}</p>`; return; }
  const rows = (data || []).filter((r) => r.data && r.data.army && LISTS[r.list_id]); LIB = rows;
  const armies = [...new Set(rows.map((r) => r.list_id))].sort((a, b) => a - b);
  const rec = (x) => x.reduce((a, r) => ({ w: a.w + r.w, d: a.d + r.d, l: a.l + r.l }), { w: 0, d: 0, l: 0 });
  B.innerHTML = `<div class="card"><h2>📚 ${T("libTitle")}</h2><p class="mut">${T("libLead")}</p>
      <div class="row"><label>${T("libFilter")} <select id="libSel"><option value="">${T("libAll")}</option>${(lid && !armies.includes(lid) ? [lid, ...armies] : armies).map((i) => `<option value="${i}" ${i === lid ? "selected" : ""}>#${i} ${esc(listName(LISTS[i]))}</option>`).join("")}</select></label>
      <input type="search" id="libQ" placeholder="${esc(T("libSearch"))}">${session ? `<a class="btnlink" href="#mine">${T("libMine")}</a>` : ""}</div></div>
    ${rows.length ? `<div class="libgrid">${rows.map((r, i) => { const k = rec(r.results || []); const c = A.cohesion(r.data.army, LISTS);
      return `<article class="card libcard" data-libq="${esc((r.name + " " + r.author + " #" + r.list_id + " " + listName(LISTS[r.list_id])).toLowerCase())}">
        <div class="libhead">${bannerOf(r.list_id, 40)}<div><b>${esc(r.name)}</b><div class="mut small">#${r.list_id} ${esc(listName(LISTS[r.list_id]))} · ${r.total}/${r.points} pt · ${c.units} ${T("unitsWord")}</div>
          <div class="mut small">${T("libBy", { a: esc(r.author) })}${r.published_at ? " · " + new Date(r.published_at).toLocaleDateString("it-IT", DNUM) : ""}</div></div></div>
        ${r.note ? `<p class="libnote">${esc(r.note)}</p>` : ""}
        ${(r.results || []).length ? `<div class="libres"><span class="badge ${k.w > k.l ? "ok" : ""}">${T("libRecord", { w: k.w, d: k.d, l: k.l })}</span>${r.results.map((x) => `<span class="mut small">${esc(x.tournament)} (${x.w}-${x.d}-${x.l})</span>`).join(" · ")}</div>` : `<div class="mut small">${T("libNoRes")}</div>`}
        ${r.mine ? `<label class="small libnoteed">${T("libNoteLbl")}<input type="text" maxlength="300" value="${esc(r.note || "")}" data-libnote="${r.id}" placeholder="${esc(T("libNotePh"))}"></label>` : ""}
        <div class="row"><button data-libview="${i}">👁 ${T("libView")}</button><button class="pri" data-libcopy="${i}">📋 ${T("libCopy")}</button>${r.mine ? `<button data-mpub="${r.id}" data-on="1">${T("libUnpub")}</button>` : profile && profile.is_admin ? `<button data-libadm="${r.id}" title="${esc(T("libAdmHelp"))}">🚫 ${T("libAdmUnpub")}</button>` : ""}</div></article>`; }).join("")}</div>`
      : `<p class="mut">${T("libEmpty")}</p>`}`;
  $("libSel").onchange = (e) => { location.hash = "#libreria" + (e.target.value ? "-" + e.target.value : ""); };
  $("libQ").oninput = (e) => { const q = e.target.value.trim().toLowerCase(); B.querySelectorAll("[data-libq]").forEach((c) => (c.hidden = !!q && !c.dataset.libq.includes(q))); };
}
let LIB = [];
// admin: toglie dalla libreria la lista di chiunque (resta all'autore, solo non più pubblica)
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-libadm]"); if (!b || !(profile && profile.is_admin)) return;
  if (!confirm(T("libAdmAsk"))) return; b.disabled = true;
  const { error } = await sb.rpc("adlg_admin_unpublish", { p_id: b.dataset.libadm }); b.disabled = false;
  if (error) return toast(T("error", { e: error.message })); toast(T("libUnpubDone")); renderLibrary(location.hash.replace(/^#libreria-?/, ""));
});
document.addEventListener("click", (e) => {
  const v = e.target.closest("[data-libview]"), c = e.target.closest("[data-libcopy]"); if (!v && !c) return;
  const r = LIB[+(v || c).dataset[v ? "libview" : "libcopy"]]; if (!r) return;
  if (v) { const keep = [army, armyName]; army = r.data.army; armyName = r.name; const txt = exportText(); [army, armyName] = keep; $("dlgText").textContent = txt; $("dlg").showModal(); return; }
  army = JSON.parse(JSON.stringify(r.data.army)); delete army.tournament; armyName = T("libCopyName", { n: r.name }); currentId = null; saveLocal();
  location.hash = "#builder"; toast(T("libCopied"));
});
document.addEventListener("change", async (e) => {
  const i = e.target.closest && e.target.closest("[data-libnote]"); if (!i || !session) return;
  const { error } = await sb.from("armylists").update({ public_note: i.value.trim() || null }).eq("id", i.dataset.libnote).eq("owner", session.user.id);
  if (error) return toast(T("error", { e: error.message })); i.classList.add("saved"); setTimeout(() => i.classList.remove("saved"), 800);
});
// ===== classifica annuale dei giocatori e dei club, dai tornei conclusi registrati sul sito =====
// nome della nazione nel ranking ELO → codice della bandiera
const NAT_CODES = { "great britain": "gb", "united kingdom": "gb", england: "gb", scotland: "gb-sct", usa: "us", "united states": "us", italia: "it", italy: "it", france: "fr", spain: "es", "españa": "es", germany: "de", deutschland: "de",
  portugal: "pt", greece: "gr", ireland: "ie", "new zealand": "nz", canada: "ca", belgium: "be", switzerland: "ch", australia: "au", finland: "fi", norway: "no", netherlands: "nl", sweden: "se", denmark: "dk", austria: "at", poland: "pl", argentina: "ar", brazil: "br", mexico: "mx" };
function natCode(c) { const k = String(c || "").trim().toLowerCase(); if (!k) return ""; if (NAT_CODES[k]) return NAT_CODES[k];
  try { const dn = new Intl.DisplayNames(["en"], { type: "region" }); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const cc = String.fromCharCode(a, b); if ((dn.of(cc) || "").toLowerCase() === k) return (NAT_CODES[k] = cc.toLowerCase()); } } catch (e) {}
  return ""; }
async function renderRanking(arg) {
  const B = $("rankBody"); B.textContent = T("loading");
  const W = await swLoad();
  const yr = (e) => (e.tour.t.event_date || "").slice(0, 4);
  const done = W.entries.filter((e) => e.tour.done && !e.dropped && e.rank && e.N);
  const years = [...new Set(done.map(yr))].filter(Boolean).sort().reverse();
  const [aY, aC] = String(arg || "").split("/");
  const Y = aY && years.includes(aY) ? aY : years[0];
  const E0 = done.filter((e) => yr(e) === Y);
  // nazione di ogni giocatore: dal ranking ELO internazionale (chi non è nel ranking resta senza nazione)
  const nos = [...new Set(E0.map((e) => e.elo_no).filter(Boolean))]; const NAT = {};
  for (let i = 0; i < nos.length; i += 200) { const { data } = await sb.from("adlg_elo").select("player_no,country").in("player_no", nos.slice(i, i + 200)); (data || []).forEach((r) => (NAT[r.player_no] = natCode(r.country))); }
  const natOf = (e) => (e.elo_no && NAT[e.elo_no]) || "";
  const CC = aC || ""; const natT = (e) => e.tour.t.national_ranking && e.tour.t.country;
  const E = CC ? E0.filter((e) => natT(e) === CC) : E0;
  const pts = (e) => Math.round(100 * (e.N - e.rank + 1) / e.N);
  const P = {}; E.forEach((e) => { const x = P[e.key] = P[e.key] || { key: e.key, name: e.name, club: e.club, cc: natOf(e), res: [] }; if (e.club) x.club = e.club; x.res.push({ p: pts(e), t: e.tour.t.name, r: e.rank, N: e.N }); });
  const pl = Object.values(P).map((x) => { const best = [...x.res].sort((a, b) => b.p - a.p).slice(0, 5); return { ...x, tot: best.reduce((a, r) => a + r.p, 0), n: x.res.length }; })
    .sort((a, b) => b.tot - a.tot || b.n - a.n).map((x, i) => ({ ...x, rank: i + 1 }));
  const C = {}; pl.forEach((x) => { if (!x.club) return; const k = x.club.trim().toLowerCase(); const c = C[k] = C[k] || { name: x.club, tot: 0, players: 0 }; c.tot += x.tot; c.players++; });
  const cl = Object.values(C).sort((a, b) => b.tot - a.tot).map((x, i) => ({ ...x, rank: i + 1 }));
  // classifiche nazionali: una per ogni nazione con tornei validi nell'anno
  const NT = {}; E0.forEach((e) => { const cc = natT(e); if (!cc) return; const x = NT[cc] = NT[cc] || { cc, tours: new Set(), players: new Set() }; x.tours.add(e.tour.t.id); x.players.add(e.key); });
  const nat = Object.values(NT).map((x) => ({ cc: x.cc, tours: x.tours.size, players: x.players.size })).sort((a, b) => b.tours - a.tours || b.players - a.players);
  const nname = (cc) => `${flagImg(cc)} ${esc(countryName(cc))}`;
  const link = (x) => x.key && x.key[0] === "e" ? `<a href="#giocatore-${x.key}">${esc(x.name)}</a>` : esc(x.name);
  B.innerHTML = `<div class="card"><h2>🏅 ${T("rkTitle")}</h2><p class="mut">${T("rkLead")}</p>
      <div class="row"><label>${T("rkYear")} <select id="rkY">${years.map((y) => `<option ${y === Y ? "selected" : ""}>${y}</option>`).join("")}</select></label>
        <label>${T("rkNation")} <select id="rkC"><option value="">${T("rkAllNations")}</option>${[...new Set([...nat.map((x) => x.cc), ...(CC ? [CC] : [])])].sort((a, b) => countryName(a).localeCompare(countryName(b))).map((cc) => `<option value="${cc}" ${cc === CC ? "selected" : ""}>${esc(countryName(cc))}</option>`).join("")}</select></label>
        <a class="btnlink" href="#giocatori">👥 ${T("psAll")}</a></div>
      ${CC ? `<h3 class="rknat">${nname(CC)} · ${Y}</h3>` : ""}</div>
    ${!CC ? `<div class="card"><h3>🌍 ${T("rkNations")}</h3>${nat.length ? `<table class="st"><thead><tr><th>${T("rkNation")}</th><th class="n">${T("rkTours")}</th><th class="n">${T("rkPlayersN")}</th><th></th></tr></thead><tbody>${nat.map((x) =>
      `<tr><td>${nname(x.cc)}</td><td class="n">${x.tours}</td><td class="n">${x.players}</td><td><a href="#ranking-${Y}/${x.cc}">${T("rkNatOpen")} →</a></td></tr>`).join("")}</tbody></table>` : `<p class="mut">${T("rkNatNone")}</p>`}
      <p class="mut small">${T("rkNatHow")}</p></div>` : `<p class="mut small">${T("rkNatHowOne", { n: nat.find((x) => x.cc === CC) ? nat.find((x) => x.cc === CC).tours : 0 })}</p>`}
    ${pl.length ? `<div class="cmpgrid"><div class="card"><h3>${T("rkPlayers")}</h3><table class="st"><thead><tr><th class="n">#</th><th>${T("player")}</th><th>${T("tgClubCol")}</th><th class="n">${T("rkTours")}</th><th class="n">${T("rkPts")}</th></tr></thead><tbody>${pl.slice(0, 100).map((x) =>
      `<tr><td class="n">${x.rank === 1 ? "🥇" : x.rank === 2 ? "🥈" : x.rank === 3 ? "🥉" : x.rank}</td><td>${x.cc ? flagImg(x.cc) + " " : ""}${link(x)}</td><td>${x.club ? `<a href="#club-${encodeURIComponent(x.club)}">${esc(x.club)}</a>` : ""}</td><td class="n" title="${esc(x.res.map((r) => `${r.t}: ${r.r}°/${r.N} = ${r.p}`).join("\n"))}">${x.n}</td><td class="n"><b>${x.tot}</b></td></tr>`).join("")}</tbody></table></div>
      <div class="card"><h3>${T("rkClubs")}</h3><table class="st"><thead><tr><th class="n">#</th><th>Club</th><th class="n">${T("rkPlayersN")}</th><th class="n">${T("rkPts")}</th></tr></thead><tbody>${cl.map((x) =>
      `<tr><td class="n">${x.rank}</td><td><a href="#club-${encodeURIComponent(x.name)}">${esc(x.name)}</a></td><td class="n">${x.players}</td><td class="n"><b>${x.tot}</b></td></tr>`).join("")}</tbody></table></div></div>` : `<p class="mut">${T("rkNone")}</p>`}
    <p class="mut small">${T("rkHow")}</p>`;
  if ($("rkY")) $("rkY").onchange = (e) => { location.hash = "#ranking-" + e.target.value + (CC ? "/" + CC : ""); };
  if ($("rkC")) $("rkC").onchange = (e) => { location.hash = "#ranking-" + Y + (e.target.value ? "/" + e.target.value : ""); };
}
async function loadShared(tok) {
  const { data, error } = await sb.rpc("adlg_get_shared", { p_token: tok });
  if (error || !data) { toast(T("sharedMissing")); return; }
  army = data.data.army; armyName = data.name; currentId = null;
  const b = $("banner"); b.hidden = false;
  b.innerHTML = `<span>${esc(T("sharedView", { n: data.name, a: data.author || "?" }))}</span><button class="pri" id="bCopyShared">${T("saveCopy")}</button>`;
  $("bCopyShared").onclick = () => saveArmy(true);
  history.replaceState(null, "", location.pathname + "#builder");
}

// =====================================================================
// STATISTICHE
// =====================================================================
const bar = (p) => `<div class="bar" style="width:${Math.max(0, Math.min(100, +p || 0))}%"></div>`;
// tipi di truppa presenti nelle liste (chiave = tipo del catalogo Excel)
let TYPES = null;
function typesInLists() {
  if (TYPES) return TYPES;
  const used = new Set();
  ids.forEach((i) => LISTS[i].sections.forEach((s) => s.slots.forEach((sl) => sl.items.forEach((it) => { if (it.type) used.add(it.type.trim()); }))));
  TYPES = CATALOG.map((c) => c.key.trim()).filter((k) => used.has(k));
  return TYPES;
}
const typeName = (k) => (NAMES[k] || {})[LANG] || (NAMES[k] || {}).en || k;
// Filtri della ricerca eserciti (restano attivi passando da una vista all'altra)
const STF = { q: "", types: [], yf: "", yt: "", ym: "overlap", df: "", dt: "", terr: [], sp: [] };
// Classificazione ufficiale delle liste (Army List V4, "Classificazione delle liste")
const SUBPER = [["spAnt", 1, 37, "Ant"], ["spClass", 38, 82, "Ant"], ["spRome", 83, 123, "Ant"], ["spDark", 124, 178, "Med"], ["spFeud", 179, 229, "Med"], ["spLate", 230, 282, "Med"], ["spAmer", 283, 300, ""]];
const subPeriod = (id) => SUBPER.find(([, a, b]) => id >= a && id <= b);
const TERRAINS = ["Pianura", "Foresta", "Montagna", "Steppa", "Deserto"];
const terrBase = (t) => TERRAINS.find((x) => t.startsWith(x));
const terrTxt = (t) => { const b = terrBase(t); return b ? T("ter" + b) + t.slice(b.length) : t; };
const listTerr = (L) => (L.terrain || []).map(terrTxt).join(", ");
const listTerrSet = (L) => new Set((L.terrain || []).map(terrBase).filter(Boolean));
const yearIn = (id, v) => { const n = v === "" ? "" : Math.abs(+v); const bc = v !== "" && +v < 0;
  return `<span class="yin"><input id="${id}" type="number" min="0" step="1" value="${n}"><select id="${id}E"><option value="bc" ${bc ? "selected" : ""}>${T("bc")}</option><option value="ad" ${v !== "" && !bc ? "selected" : ""}>${T("ad")}</option></select></span>`; };
const yearOut = (id) => { const v = $(id).value; if (v === "") return ""; return String($(id + "E").value === "bc" ? -Math.abs(+v) : Math.abs(+v)); };
const dateArgs = () => ({ p_from: STF.df || null, p_to: STF.dt || null });
function statsPickers(sel) {
  const types = typesInLists().map((k, i) => ({ k, i, n: typeName(k) })).sort((a, b) => a.n.localeCompare(b.n, LANG));
  return `<div class="grid2 pickers">
    <div class="card"><h3>${T("byArmy")}</h3><select id="stArmy" style="width:100%"><option value="">— ${T("chooseArmy")} —</option>${ids.map((i) => `<option value="${i}" ${sel.army === i ? "selected" : ""}>${i} – ${esc(listName(LISTS[i]))}</option>`).join("")}</select></div>
    <div class="card"><h3>${T("byType")}</h3><select id="stType" style="width:100%"><option value="">— ${T("chooseType")} —</option>${types.map((t) => `<option value="${t.i}" ${sel.type === t.i ? "selected" : ""}>${esc(t.n)}</option>`).join("")}</select></div>
  </div>
  <div class="card" id="ctCard"></div>
  <div class="card" id="cmpCard"><h3>${T("cmpTitle")}</h3><p class="mut">${T("cmpHelp")}</p>
    <div class="oddsPick"><select id="cA">${listOpts(sel.army || 53)}</select><span class="mut">${T("vs")}</span><select id="cB">${listOpts(89)}</select><button class="pri" id="cRun">${T("oddsRun")}</button></div>
    <div id="cOut"></div></div>
  <div class="card srch" id="srch"><h3>${T("srchTitle")}</h3><p class="mut">${T("srchHint")}</p>
    <div class="srow">
      <label>${T("srchText")}<input id="sQ" type="search" value="${esc(STF.q)}"></label>
      <fieldset class="per"><legend>${T("srchYears")}</legend><label>${T("srchYFrom")}${yearIn("sYF", STF.yf)}</label><label>${T("srchYTo")}${yearIn("sYT", STF.yt)}</label>
        <label>${T("perMode")}<select id="sYM"><option value="overlap" ${STF.ym === "overlap" ? "selected" : ""}>${T("perOverlap")}</option><option value="within" ${STF.ym === "within" ? "selected" : ""}>${T("perWithin")}</option></select></label>
</fieldset>
      <fieldset class="spf"><legend>${T("perType")}</legend>
        ${[["Ant", T("macroAnt")], ["Med", T("macroMed")], ["", ""]].map(([m, lbl]) => `<div class="spg">${lbl ? `<label class="mac"><input type="checkbox" data-mac="${m}"> <b>${lbl}</b></label>` : ""}${SUBPER.filter((x) => x[3] === m).map(([k, f, t]) => `<label title="${f}–${t}"><input type="checkbox" class="spc" value="${k}" data-m="${m}" ${STF.sp.includes(k) ? "checked" : ""}> ${T(k)}</label>`).join("")}</div>`).join("")}</fieldset>
      <fieldset class="trf"><legend>${T("terrAny")}</legend>${TERRAINS.map((t) => `<label><input type="checkbox" class="trc" value="${t}" ${STF.terr.includes(t) ? "checked" : ""}> ${T("ter" + t)}</label>`).join("")}</fieldset>
      <fieldset><legend>${T("savedRange")}</legend><label>${T("srchSaved")}<input id="sDF" type="date" value="${esc(STF.df)}"></label><label>${T("srchSavedTo")}<input id="sDT" type="date" value="${esc(STF.dt)}"></label></fieldset>
    </div>
    <div class="tysel"><div class="tyhead"><b>${T("srchTypes")}</b> <span class="mut" id="sTN"></span><input id="sTF" type="search" placeholder="${T("srchTypeFilter")}"></div>
      <div class="chips" id="sTC"></div>
      <div class="tybox" id="sTB">${types.map((t) => `<label data-n="${esc(t.n.toLowerCase())}"><input type="checkbox" value="${esc(t.k)}" ${STF.types.includes(t.k) ? "checked" : ""}> ${esc(t.n)}</label>`).join("")}</div></div>
    <p><button id="sClr">${T("srchClear")}</button> <span class="mut">${T("sortHint")}</span></p>
    <div id="sRes"></div></div>`;
}
// ===== contromosse: le unità e gli eserciti che battono meglio un tipo di unità avversaria (js/counters.js) =====
const CTR = { tid: "", army: "", foe: "", terr: 0, by: "net", allU: false, allA: false };
function renderCounters() {
  const B = $("ctCard"), C = window.ADLG_COUNTER; if (!B || !C) return;
  const today = new Date().toISOString().slice(0, 10), t = TOURS.find((x) => x.id === CTR.tid) || null; if (!t) CTR.tid = "";
  const tours = TOURS.filter((x) => !x.closed && (x.end_date || x.event_date || "9999") >= today || x.id === CTR.tid);
  const allowed = ids.map((i) => LISTS[i]).filter((L) => L && !L.virtual && A.tournamentAllows(L, t)); if (CTR.army && !allowed.some((L) => L.id === +CTR.army)) CTR.army = "";
  const rules = (t && t.rules) || [], out = new Set(rules.filter((r) => r.kind === "exclude").map((r) => r.type)), cap = {}; rules.filter((r) => r.kind === "max").forEach((r) => (cap[r.type] = r.n));
  const foeLists = CTR.army ? [LISTS[CTR.army]] : allowed, keys = C.enemyKeys(foeLists);
  const fam = (f) => (I.S.it["ctF_" + f] ? T("ctF_" + f) : T("ug_" + f));
  const famO = keys.fams.map((f) => ["f:" + f, fam(f)]), tyO = keys.types.filter((k) => !out.has(k)).map((k) => ["t:" + k, typeName(k)]).sort((a, b) => a[1].localeCompare(b[1], LANG));
  const known = new Map([...famO, ...tyO]); if (!known.has(CTR.foe)) CTR.foe = "";
  const op = (v, n, s) => `<option value="${esc(v)}" ${String(v) === String(s) ? "selected" : ""}>${esc(n)}</option>`;
  const nf = (x) => x.toLocaleString(LANG, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  let h = `<h3>🎯 ${T("ctTitle")}</h3><p class="mut">${T("ctLead")}</p><div class="ctf">
    <label>${T("ctTour")}<select id="ctTour">${op("", T("fdNoTour"), CTR.tid)}${tours.map((x) => op(x.id, x.name + " · " + tourDates(x), CTR.tid)).join("")}</select></label>
    <label>${T("ctFoeArmy")}<select id="ctArmy">${op("", T("ctAny"), CTR.army)}${allowed.map((L) => op(L.id, L.id + " – " + listName(L), CTR.army)).join("")}</select></label>
    <label>${T("ctFoe")}<select id="ctFoe">${op("", "— " + T("ctPick") + " —", CTR.foe)}<optgroup label="${esc(T("ctFams"))}">${famO.map((o) => op(o[0], o[1], CTR.foe)).join("")}</optgroup><optgroup label="${esc(T("ctTypes"))}">${tyO.map((o) => op(o[0], o[1], CTR.foe)).join("")}</optgroup></select></label>
    <label>${T("ctTerr")}<select id="ctTerr">${[0, 1, 2].map((i) => op(i, T("ctT" + i), CTR.terr)).join("")}</select></label>
    <label>${T("ctBy")}<select id="ctBy">${op("net", T("ctNet"), CTR.by)}${op("value", T("ctValue"), CTR.by)}</select></label></div>`;
  if (CTR.foe) {
    const R = C.rank({ lists: allowed, foeLists, foe: CTR.foe, terr: CTR.terr, by: CTR.by, points: (t && t.points) || 200, exclude: out, maxOf: cap });
    const uN = (r) => `${esc(typeName(r.type))}${r.q === "E" ? " " + T("elite") : r.q === "M" ? " " + T("mediocre") : ""}`, ups = (r) => r.ups.map((u) => esc(upName(u.name))).join(" · ");
    if (!R.armies.length) h += `<p class="mut">${T("ctNone")}</p>`;
    else {
      const US = CTR.allU ? R.units : R.units.slice(0, 8), AS = CTR.allA ? R.armies : R.armies.slice(0, 12);
      if (!CTR.army) h += `<details class="small"><summary>${T("ctWho", { n: R.foe.who.length })}</summary><p>${R.foe.who.map((i) => `<a href="#stats-${i}">#${i} ${esc(listName(LISTS[i]))}</a>`).join(" · ")}</p></details>`;
      if (R.units[0].d.net <= 0) h += `<p class="msg warn">${T("ctBad")}</p>`;
      h += `<h4>${T("ctUnits")}</h4><div class="ctl">${US.map((r, i) => `<div class="ctu"><b class="ctn">${i + 1}</b><div class="ctb"><b>${uN(r)}</b> <span class="mut small">${r.min}${r.maxc > r.min ? "–" + r.maxc : ""} pt · ${T("ctHave")}: ${r.lists.length}</span>${r.ups.length ? `<div class="mut small">${ups(r)}</div>` : ""}
          <div class="ctm"><span class="g">${T("ctDone")} <b>${nf(r.d.done)}</b></span><span class="b">${T("ctTaken")} <b>${nf(r.d.taken)}</b></span><span>${T("ctKill")} <b>${Math.round(r.d.kill * 100)}%</b></span></div>
          <div class="fchips">${R.why(r.p).map((k) => `<span class="fchip">${T("ctR_" + k)}</span>`).join("")}</div></div></div>`).join("")}</div>${!CTR.allU && R.units.length > US.length ? `<button type="button" id="ctAllU">${T("ctMore", { n: R.units.length })}</button>` : ""}
        <h4>${T("ctArmies")}</h4><div class="flist">${AS.map((a, i) => `<div class="fres"><b class="ctn">${i + 1}</b>${bannerOf(a.list, 34)}<div class="fresb"><b><a href="#stats-${a.list}">#${a.list} ${esc(listName(LISTS[a.list]))}</a></b> <span class="mut small">${esc(TD(LISTS[a.list].dates) || "")}</span>
          ${a.pick.slice(0, 3).map((r) => `<div class="small">${esc(LBL(r.it) || "")}${r.it.label ? ": " : ""}${uN(r)} <b>${r.n >= 99 ? T("all") : T("ctUpTo", { n: r.n })}</b> <span class="mut">${r.cost} pt${r.ups.length ? " · " + ups(r) : ""}${r.opt && r.sec.title ? " · " + esc(TD(r.sec.title)) : ""}</span></div>`).join("")}</div>
          <button type="button" class="${t ? "pri" : ""}" data-ctopen="${a.list}">${t ? T("createForT") : T("fdOpen")}</button></div>`).join("")}</div>${!CTR.allA && R.armies.length > AS.length ? `<button type="button" id="ctAllA">${T("ctMore", { n: R.armies.length })}</button>` : ""}
        <p class="mut small">${T("ctBlock")} ${T("ctHow")}</p>`;
    }
  }
  B.innerHTML = h;
  const set = (id, k, n) => ($(id).onchange = (e) => { CTR[k] = n ? +e.target.value : e.target.value; CTR.allU = CTR.allA = false; renderCounters(); $(id).focus({ preventScroll: true }); });
  set("ctTour", "tid"); set("ctArmy", "army"); set("ctFoe", "foe"); set("ctTerr", "terr", 1); set("ctBy", "by");
  if ($("ctAllU")) $("ctAllU").onclick = () => { CTR.allU = true; renderCounters(); }; if ($("ctAllA")) $("ctAllA").onclick = () => { CTR.allA = true; renderCounters(); };
  B.querySelectorAll("[data-ctopen]").forEach((b) => (b.onclick = () => { army = A.newArmy(+b.dataset.ctopen, t ? t.points : (army && army.points) || 200, LISTS); if (t) army.tournament = t.id; armyName = ""; currentId = null;
    location.hash = "#builder"; setupBuilder(); render(); window.scrollTo(0, 0); }));
}
function wirePickers() {
  renderCounters();
  $("stArmy").onchange = (e) => { if (e.target.value) location.hash = "#stats-" + e.target.value; };
  $("cRun").onclick = async () => { const a = +$("cA").value, b = +$("cB").value; const [ta, tb] = await Promise.all([typicalOf(a, 200), typicalOf(b, 200)]);
    const note = [[a, ta], [b, tb]].map(([id, t]) => srcNote(id, t)).join(" · ");
    runOdds($("cOut"), ta.army, tb.army, { a: listName(LISTS[a]), b: listName(LISTS[b]), note }); };
  $("stType").onchange = (e) => { if (e.target.value) location.hash = "#stats-t" + e.target.value; };
  const upd = () => {
    STF.q = $("sQ").value.trim(); STF.yf = yearOut("sYF"); STF.yt = yearOut("sYT"); STF.ym = $("sYM").value;
    STF.sp = [...document.querySelectorAll(".spc:checked")].map((c) => c.value);
    STF.terr = [...document.querySelectorAll(".trc:checked")].map((c) => c.value);
    document.querySelectorAll("[data-mac]").forEach((m) => { const ch = [...document.querySelectorAll(`.spc[data-m="${m.dataset.mac}"]`)]; const n = ch.filter((c) => c.checked).length; m.checked = n === ch.length; m.indeterminate = n > 0 && n < ch.length; });
    STF.types = [...document.querySelectorAll("#sTB input:checked")].map((c) => c.value);
    runSearch();
  };
  ["sQ", "sYF", "sYT"].forEach((id) => ($(id).oninput = upd));
  ["sYFE", "sYTE", "sYM"].forEach((id) => ($(id).onchange = upd));
  document.querySelectorAll(".spc,.trc").forEach((c) => (c.onchange = upd));
  document.querySelectorAll("[data-mac]").forEach((m) => (m.onchange = () => { document.querySelectorAll(`.spc[data-m="${m.dataset.mac}"]`).forEach((c) => (c.checked = m.checked)); upd(); }));

  $("sTB").onchange = upd;
  const updDates = () => { STF.df = $("sDF").value; STF.dt = $("sDT").value; runSearch(); if ($("stOverview")) loadOverview($("stOverview")); };
  $("sDF").onchange = updDates; $("sDT").onchange = updDates;
  $("sTF").oninput = (e) => { const q = e.target.value.trim().toLowerCase(); document.querySelectorAll("#sTB label").forEach((l) => (l.hidden = q && !l.dataset.n.includes(q))); };
  $("sTC").onclick = (e) => { const k = e.target.closest("[data-k]"); if (!k) return; const c = [...document.querySelectorAll("#sTB input")].find((x) => x.value === k.dataset.k); if (c) { c.checked = false; upd(); } };
  $("sClr").onclick = () => { Object.assign(STF, { q: "", types: [], yf: "", yt: "", ym: "overlap", df: "", dt: "", terr: [], sp: [] }); $("sYM").value = "overlap"; document.querySelectorAll(".spc,.trc,[data-mac]").forEach((c) => { c.checked = false; c.indeterminate = false; }); ["sQ", "sYF", "sYT", "sDF", "sDT", "sTF"].forEach((id) => ($(id).value = "")); document.querySelectorAll("#sTB input").forEach((c) => (c.checked = false)); document.querySelectorAll("#sTB label").forEach((l) => (l.hidden = false)); updDates(); };
  runSearch();
}
// tipi di truppa presenti in una lista
const LTYPES = {};
const listTypes = (L) => LTYPES[L.id] || (LTYPES[L.id] = new Set(L.sections.flatMap((s) => s.slots.flatMap((sl) => sl.items.filter((it) => it.type).map((it) => it.type.trim())))));
let searchSeq = 0;
async function runSearch() {
  const box = $("sRes"); if (!box) return;
  $("sTN").textContent = STF.types.length ? T("srchSel", { n: STF.types.length }) : "";
  $("sTC").innerHTML = STF.types.map((k) => `<span class="chip on" data-k="${esc(k)}" title="✕">${esc(typeName(k))} ✕</span>`).join("");
  const q = STF.q.toLowerCase(), yf = STF.yf === "" ? null : +STF.yf, yt = STF.yt === "" ? null : +STF.yt;
  const hit = ids.filter((i) => {
    const L = LISTS[i];
    if (q && !(String(i) === q.replace(/^#/, "") || listName(L).toLowerCase().includes(q) || (L.name || "").toLowerCase().includes(q))) return false;
    if (yf != null || yt != null) { const y = L.years; if (!y) return false; if (STF.ym === "within") { if (yf != null && y[0] < yf) return false; if (yt != null && y[1] > yt) return false; }
      else { if (yf != null && y[1] < yf) return false; if (yt != null && y[0] > yt) return false; } }
    if (STF.sp.length) { const sp = subPeriod(i); if (!sp || !STF.sp.includes(sp[0])) return false; }
    if (STF.terr.length) { const tr = listTerrSet(L); if (!STF.terr.some((t) => tr.has(t))) return false; }
    const ts = listTypes(L); return STF.types.every((k) => ts.has(k));
  });
  const seq = ++searchSeq; let used = null;
  if (session) {
    let r = await sb.rpc("adlg_stats_search", { p_types: STF.types.length ? STF.types : null, ...dateArgs() });
    if (r.error && !STF.types.length && !STF.df && !STF.dt) r = await sb.rpc("adlg_stats_overview");
    if (seq !== searchSeq) return;
    if (!r.error) { used = {}; (r.data || []).forEach((x) => (used[x.list_id] = x)); }
  }
  const dash = `<span class="mut">–</span>`;
  box.innerHTML = `<p><b>${T("srchRes", { n: hit.length })}</b></p>` + (hit.length ? `<div class="scrollbox"><table class="st sortable"><thead><tr>
    <th class="n" data-s="n">${T("colCode")}</th><th data-s="t">${T("colName")}</th><th class="n" data-s="n">${T("colDates")}</th><th data-s="n">${T("perType")}</th><th data-s="t">${T("colTerr")}</th>
    ${session ? `<th class="n" data-s="n">${T("colSaved")}</th><th class="n" data-s="n">${T("players")}</th><th class="n" data-s="n">${T("avgPts")}</th><th class="n" data-s="n">${T("pctValid")}</th>${used && Object.values(used).some((x) => x.last_saved) ? `<th class="n" data-s="t">${T("colLast")}</th>` : ""}` : ""}</tr></thead><tbody>` +
    hit.map((i) => { const L = LISTS[i], u = used && used[i], hasLast = used && Object.values(used).some((x) => x.last_saved);
      return `<tr><td class="n">${i}</td><td data-v="${esc(listName(L))}"><a href="#stats-${i}">${esc(listName(L))}</a> <a href="#" data-goto="${i}" class="mut" title="${T("openInBuilder")}">→</a></td><td class="n" data-v="${L.years ? L.years[0] : ""}">${esc(TD(L.dates) || "")}</td><td data-v="${i}">${subPeriod(i) ? T(subPeriod(i)[0]) : ""}</td><td class="terr">${esc(listTerr(L))}</td>` +
        (session ? `<td class="n">${u ? u.n_lists : 0}</td><td class="n">${u ? u.n_players : dash}</td><td class="n">${u ? u.avg_total : dash}</td><td class="n" data-v="${u ? u.pct_valid : ""}">${u ? u.pct_valid + "%" : dash}</td>${hasLast ? `<td class="n" data-v="${u && u.last_saved || ""}">${u && u.last_saved ? new Date(u.last_saved + "T12:00:00").toLocaleDateString("it-IT", DNUM) : dash}</td>` : ""}` : "") + `</tr>`; }).join("") +
    `</tbody></table></div>` : `<p class="mut">${T("srchNone")}</p>`);
}
// Ordinamento di qualsiasi tabella .sortable cliccando l'intestazione
document.addEventListener("click", (e) => {
  const th = e.target.closest("table.sortable th[data-s]"); if (!th) return;
  const tr = th.parentNode, idx = [...tr.children].indexOf(th), tb = th.closest("table").tBodies[0];
  const dir = th.dataset.dir === "asc" ? "desc" : "asc";
  tr.querySelectorAll("th").forEach((x) => { delete x.dataset.dir; });
  th.dataset.dir = dir;
  const col = new Intl.Collator(LANG, { numeric: true, sensitivity: "base" });
  const val = (r) => { const c = r.children[idx]; return c ? (c.dataset.v != null ? c.dataset.v : c.textContent.trim()) : ""; };
  const num = (v) => { const n = parseFloat(String(v).replace("%", "").replace(",", ".")); return isNaN(n) ? null : n; };
  const rows = [...tb.rows];
  rows.sort((a, b) => {
    const va = val(a), vb = val(b); let c;
    if (th.dataset.s === "n") { const na = num(va), nb = num(vb); c = na == null && nb == null ? 0 : na == null ? 1 : nb == null ? -1 : na - nb; if (na == null || nb == null) return c; }
    else c = col.compare(va, vb);
    return dir === "asc" ? c : -c;
  });
  rows.forEach((r) => tb.appendChild(r));
});

async function renderStats(arg) {
  const B = $("statsBody");
  const sel = { army: arg && /^\d+$/.test(arg) ? +arg : null, type: arg && /^t\d+$/.test(arg) ? +arg.slice(1) : null };
  B.innerHTML = statsPickers(sel) + `<div id="stOut">${T("loading")}</div>`; wirePickers();
  const O = $("stOut");
  if (sel.type != null) return renderTypeStats(O, typesInLists()[sel.type]);
  if (sel.army) return renderArmyStats(O, sel.army);
  O.insertAdjacentHTML("beforebegin", `<div class="card psentry"><h2 style="margin:0">👥 ${T("psEntryT")}</h2><p class="mut">${T("psEntryH")}</p><div class="row"><a class="btnlink" href="#giocatori">👥 ${T("psAll")}</a>${session ? `<a class="btnlink" href="#giocatore-me">📊 ${T("psMine")}</a>` : ""}</div></div><div id="stMeta"></div>`); renderMeta($("stMeta"));
  O.insertAdjacentHTML("beforebegin", `<div class="card" id="stCountries"></div>`); renderCountries($("stCountries"));
  if (!session) { O.innerHTML = `<p>${T("statsLogin")}</p><button class="pri" id="sLogin">${T("login")}</button>`; $("sLogin").onclick = () => openAuth("login"); return; }
  O.innerHTML = `<div id="stOverview">${T("loading")}</div><div id="stPlayers"></div>`;
  loadOverview($("stOverview"));
  renderPlayers($("stPlayers"));
}
async function loadOverview(O) {
  const args = dateArgs(), dated = args.p_from || args.p_to;
  let [ov, ty] = await Promise.all([sb.rpc("adlg_stats_overview", args), sb.rpc("adlg_stats_types", args)]);
  if (ov.error && dated) [ov, ty] = await Promise.all([sb.rpc("adlg_stats_overview"), sb.rpc("adlg_stats_types")]);
  if (ov.error) { O.textContent = T("error", { e: ov.error.message }); return; }
  const rows = ov.data || [];
  const tot = rows.reduce((a, r) => a + +r.n_lists, 0);
  let h = `<p class="mut">${T("statsIntro")}${dated ? ` — ${T("savedRange")}: ${args.p_from ? new Date(args.p_from + "T12:00:00").toLocaleDateString("it-IT", DNUM) : "…"} – ${args.p_to ? new Date(args.p_to + "T12:00:00").toLocaleDateString("it-IT", DNUM) : "…"}` : ""}</p><div class="kpis"><div class="kpi"><b>${tot}</b>${T("nLists")}</div><div class="kpi"><b>${rows.length}</b>${T("army")}</div></div>`;
  if (!rows.length) { O.innerHTML = h + `<p>${T("noData")}</p>`; return; }
  h += `<div class="grid2"><div><h3>${T("armiesTitle")}</h3><table class="st sortable"><thead><tr><th class="n" data-s="n">${T("colCode")}</th><th data-s="t">${T("colName")}</th><th class="n" data-s="n">${T("nLists")}</th><th class="n" data-s="n">${T("pctLists")}</th><th></th><th class="n" data-s="n">${T("players")}</th><th class="n" data-s="n">${T("avgPts")}</th><th class="n" data-s="n">${T("pctValid")}</th><th class="n" data-s="n">${T("pctAlly")}</th></tr></thead><tbody>` +
    rows.map((r) => { const nm = LISTS[r.list_id] ? listName(LISTS[r.list_id]) : ""; return `<tr><td class="n">${r.list_id}</td><td data-v="${esc(nm)}"><a href="#stats-${r.list_id}">${esc(nm)}</a></td><td class="n">${r.n_lists}</td><td class="n">${r.pct_lists}%</td><td class="barcell">${bar(r.pct_lists)}</td><td class="n">${r.n_players}</td><td class="n">${r.avg_total}</td><td class="n">${r.pct_valid}%</td><td class="n">${r.pct_with_ally}%</td></tr>`; }).join("") + `</tbody></table></div>`;
  const tIdx = typesInLists();
  h += `<div><h3>${T("topTypes")}</h3><table class="st sortable"><thead><tr><th data-s="t">${T("colTroop")}</th><th class="n" data-s="n">${T("pctListsUsing")}</th><th></th><th class="n" data-s="n">${T("colUnits")}</th></tr></thead><tbody>` +
    (ty.data || []).map((r) => { const k = r.type_key.trim(), i = tIdx.indexOf(k); return `<tr><td data-v="${esc(typeName(k))}">${i >= 0 ? `<a href="#stats-t${i}">${esc(typeName(k))}</a>` : esc(typeName(k))}</td><td class="n">${r.pct_lists}%</td><td class="barcell">${bar(r.pct_lists)}</td><td class="n">${r.units}</td></tr>`; }).join("") + `</tbody></table></div></div>`;
  O.innerHTML = h;
}

// Iscritti: nome, bandiera della nazione, liste salvate
const regionName = (cc) => { try { return new Intl.DisplayNames([LANG], { type: "region" }).of(cc); } catch (e) { return cc; } };
const flagImg = (cc) => cc ? `<img class="cflag" src="img/flags/${cc.toLowerCase()}.svg" alt="" loading="lazy">` : `<span class="noflag"></span>`;
// nazioni degli utenti registrati, con bandiera: visibili a tutti (solo i conteggi)
async function renderCountries(box) {
  const { data, error } = await sb.rpc("adlg_stats_countries"); if (!box) return;
  const C = (data || []).filter((r) => /^[A-Z]{2}$/.test(r.country)); if (error || !C.length) { box.remove(); return; }
  const tot = C.reduce((a, r) => a + +r.n_users, 0);
  box.innerHTML = `<h3>🌍 ${T("ctryTitle")}</h3><p class="mut small">${T("ctryLead", { n: tot, c: C.length })}</p>
    <div class="ctry ctrybig">${C.map((r) => `<span title="${esc(regionName(r.country))}: ${r.n_users}">${flagImg(r.country)}${esc(regionName(r.country))} <b>${r.n_users}</b></span>`).join("")}</div>`;
}
async function renderPlayers(box) {
  const { data, error } = await sb.rpc("adlg_stats_players"); if (error || !box) return;
  const P = data || []; const byC = {};
  P.forEach((p) => { if (p.country) byC[p.country] = (byC[p.country] || 0) + 1; });
  const cs = Object.entries(byC).sort((a, b) => b[1] - a[1]);
  box.innerHTML = `<h3>${T("playersTitle")}</h3>
    <div class="kpis"><div class="kpi"><b>${P.length}</b>${T("nPlayersK")}</div><div class="kpi"><b>${cs.length}</b>${T("nCountriesK")}</div><div class="kpi"><b>${P.reduce((a, p) => a + p.n_lists, 0)}</b>${T("nLists")}</div></div>
    <div class="players"><table class="st sortable"><thead><tr><th data-s="t">${T("colPlayer")}</th><th data-s="t">${T("colCountry")}</th><th class="n" data-s="n">${T("colSavedLists")}</th><th class="n" data-s="t">${T("colJoined")}</th></tr></thead><tbody>` +
    P.map((p) => `<tr><td>${esc(p.player)}</td><td>${flagImg(p.country)}${p.country ? esc(regionName(p.country)) : `<span class="mut">${T("countryUnknown")}</span>`}</td><td class="n">${p.n_lists}</td><td class="n" data-v="${p.joined || ""}">${p.joined ? new Date(p.joined + "T12:00:00").toLocaleDateString("it-IT", DNUM) : ""}</td></tr>`).join("") +
    `</tbody></table></div><p class="mut">${T("countryNote")}</p>`;
}

// Utilizzo di tutte le unità di un esercito (anche quelle mai scelte)
async function renderArmyStats(O, id) {
  const L = LISTS[id];
  let d = null;
  if (session) { const r = await sb.rpc("adlg_stats_army", { p_list: id }); if (r.error) { O.textContent = T("error", { e: r.error.message }); return; } d = r.data; }
  const use = {}; ((d && d.units) || []).forEach((u) => (use[u.key] = u));
  const n = d ? +d.n_lists : 0;
  let h = `<h3 class="bhead">${bannerOf(id, 56)}#${id} ${esc(listName(L))} <span class="mut">${esc(TD(L.dates))}</span> <a href="#" data-goto="${id}" class="mut">→ ${T("openInBuilder")}</a></h3>` + `<p class="mut">${subPeriod(id) ? T(subPeriod(id)[0]) + " · " : ""}${T("colTerr")}: ${esc(listTerr(L))}</p>`;
  if (!session) h += `<p class="msg info">${T("statsLoginShort")}</p>`;
  else if (!n) h += `<p class="mut">${T("noData")}</p>`;
  else h += `<div class="kpis"><div class="kpi"><b>${d.n_lists}</b>${T("nLists")}</div><div class="kpi"><b>${d.pct_of_all}%</b>${T("pctLists")}</div><div class="kpi"><b>${d.n_players}</b>${T("players")}</div><div class="kpi"><b>${d.avg_total}</b>${T("avgPts")}</div><div class="kpi"><b>${d.pct_valid}%</b>${T("pctValid")}</div><div class="kpi"><b>${d.avg_units}</b>${T("avgUnits")}</div></div>`;
  h += `<p class="mut">${T("allUnitsOfList")}</p><table class="st"><thead><tr><th>${T("colTroop")}</th><th class="n">${T("colPts")}</th><th class="n">${T("colUnits")}</th>${session ? `<th class="n">${T("pctListsUsing")}</th><th></th><th class="n">${T("avgQty")}</th><th class="n">${T("pctUnits")}</th>` : ""}</tr></thead><tbody>`;
  L.sections.forEach((s) => {
    if (s.title) h += `<tr class="sec"><td colspan="${session ? 7 : 3}"><b>${esc(TD(s.title))}</b></td></tr>`;
    s.slots.forEach((sl) => sl.items.forEach((it, ii) => {
      const u = use[sl.id + "|" + ii]; const p = u ? +u.pct_lists : 0;
      h += `<tr><td>${it.label ? `<span class="lbl">${esc(LBL(it))}</span> – ` : ""}${esc(troopName(it))}</td><td class="n">${it.cost}</td><td class="n">${ii === 0 ? (sl.min === "all" ? T("all") : sl.min + "-" + sl.max) : ""}</td>` +
        (session ? `<td class="n">${n ? p + "%" : "–"}</td><td class="barcell">${n ? bar(p) : ""}</td><td class="n">${u ? u.avg_qty : ""}</td><td class="n">${u ? u.pct_units + "%" : ""}</td>` : "") + `</tr>`;
    }));
  });
  h += `</tbody></table>`;
  if (n) {
    h += `<div class="grid2">`;
    h += `<div><h3>${T("alliesUsed")}</h3>${d.allies.length ? `<table class="st"><tbody>${d.allies.map((a) => `<tr><td>#${a.list} ${esc(LISTS[a.list] ? listName(LISTS[a.list]) : "")}</td><td class="n">${a.pct}%</td><td class="barcell">${bar(a.pct)}</td></tr>`).join("")}</tbody></table>` : `<p class="mut">–</p>`}</div>`;
    const gTot = d.generals.reduce((a, g) => a + +g.n, 0);
    h += `<div><h3>${T("generalsQ")}</h3><table class="st"><tbody>${d.generals.map((g) => { const p = Math.round(1000 * g.n / gTot) / 10; return `<tr><td>${T(g.quality)}</td><td class="n">${p}%</td><td class="barcell">${bar(p)}</td></tr>`; }).join("")}</tbody></table></div>`;
    h += `<div><h3>${T("optionsUsed")}</h3>${d.options.length ? `<table class="st"><tbody>${d.options.map((o) => `<tr><td>${esc(o.option)}</td><td class="n">${o.pct}%</td><td class="barcell">${bar(o.pct)}</td></tr>`).join("")}</tbody></table>` : `<p class="mut">–</p>`}</div>`;
    h += `<div><h3>${T("pointsDist")}</h3><table class="st"><tbody>${d.points.map((p) => `<tr><td>${p.points} pt</td><td class="n">${p.n}</td></tr>`).join("")}</tbody></table></div>`;
    h += `</div>`;
  }
  O.innerHTML = h;
}

// Tutte le liste in cui compare un tipo di truppa
async function renderTypeStats(O, key) {
  if (!key) { O.innerHTML = ""; return; }
  const rows = [];
  ids.forEach((i) => LISTS[i].sections.forEach((s) => s.slots.forEach((sl) => sl.items.forEach((it, ii) => {
    if (it.type && it.type.trim() === key) rows.push({ L: LISTS[i], s, sl, it, ii });
  }))));
  const byList = new Set(rows.map((r) => r.L.id));
  let use = {};
  if (session) { const r = await sb.rpc("adlg_stats_type", { p_type: key }); (r.data || []).forEach((x) => (use[x.list_id] = x)); }
  const q = { M: T("mediocre"), O: T("ordinary"), E: T("elite") };
  let h = `<h3>${esc(typeName(key))}</h3><p>${T("listsWithType", { n: byList.size })}</p>`;
  if (!session) h += `<p class="msg info">${T("statsLoginShort")}</p>`;
  h += `<table class="st sortable"><thead><tr><th class="n" data-s="n">${T("colCode")}</th><th data-s="t">${T("colName")}</th><th data-s="t">${T("colSection")}</th><th data-s="t">${T("colBox")}</th><th data-s="t">${T("colQuality")}</th><th class="n" data-s="n">${T("colPts")}</th><th class="n" data-s="t">${T("colUnits")}</th>${session ? `<th class="n" data-s="n">${T("pctArmyLists")}</th><th></th>` : ""}</tr></thead><tbody>`;
  let last = null;
  rows.forEach((r) => {
    const first = last !== r.L.id; last = r.L.id; const u = use[r.L.id];
    h += `<tr class="${first ? "" : "cont"}"><td class="n">${r.L.id}</td><td data-v="${esc(listName(r.L))}"><a href="#stats-${r.L.id}">${esc(listName(r.L))}</a> <a href="#" data-goto="${r.L.id}" class="mut" title="${T("openInBuilder")}">→</a></td>
      <td class="mut">${esc(TD(r.s.title) || T("baseSection"))}</td><td>${esc(LBL(r.it))}</td><td>${q[r.it.quality] || ""}${r.it.max != null ? ` (max ${esc(r.it.max)})` : ""}</td>
      <td class="n">${r.it.cost}</td><td class="n">${r.sl.min === "all" ? T("all") : r.sl.min + "-" + r.sl.max}</td>
      ${session ? `<td class="n">${u ? u.pct_lists + "%" : "0%"}</td><td class="barcell">${u ? bar(u.pct_lists) : ""}</td>` : ""}</tr>`;
  });
  h += `</tbody></table>`;
  O.innerHTML = h;
}


// =====================================================================
// TORNEI
// =====================================================================
function tourListsHtml(t) {
  if (t.list_mode === "period") { const n = ids.filter((i) => A.tournamentAllows(LISTS[i], t)).length; return `${T("tPeriod")}: ${T("tFrom")} ${yearTxt(t.period_from)} ${T("tTo")} ${yearTxt(t.period_to)} (${n})`; }
  const chips = () => `<div class="chips">${(t.allowed_lists || []).filter((i) => LISTS[i] && A.tournamentAllows(LISTS[i], t)).map((i) => `<button type="button" class="chip chipbtn" data-tbuild="${t.id}" data-tlist="${i}" title="${esc(T("createForT"))}">#${i} ${esc(listName(LISTS[i]))}</button>`).join("")}</div>`;
  if (t.list_mode === "lists") return chips();
  if (t.list_mode === "mixed") { const n = ids.filter((i) => A.tournamentAllows(LISTS[i], t)).length; return `${T("tPeriod")}: ${T("tFrom")} ${yearTxt(t.period_from)} ${T("tTo")} ${yearTxt(t.period_to)} (${n}) + ${chips()}`; }
  if (t.allies_required) return `${T("tAllLists")} (${ids.filter((i) => A.tournamentAllows(LISTS[i], t)).length})`;
  return T("tAllLists");
}
const alliesTxt = (t) => t.allies_required ? T("alliesReq") : t.allies_allowed ? T("alliesYes") : T("alliesNo");
function tourRuleTexts(t) { return (t.rules || []).map((x) => x.kind === "mountedPts" ? T("ruleMounted", { n: x.n }) : x.kind === "allyOnly" ? T("ruleAllyOnly", { l: compactNums(x.lists) }) : x.kind === "alliesInList" ? T("ruleAlliesIn") : x.kind === "yearRequired" ? T("ruleYear", { p: t.period_from != null || t.period_to != null ? ` (${[t.period_from, t.period_to].map((y) => y == null ? "…" : Math.abs(y) + " " + (y < 0 ? T("bc") : T("ad"))).join(" – ")})` : "" })
    : x.kind === "exclude" ? T("ruleExclude", { u: typeName(x.type) }) : T(x.kind === "min" ? "ruleMin" : "ruleMax", { n: x.n, u: typeName(x.type) })); }
function tourRulesHtml(t) {
  const r = tourRuleTexts(t);
  return r.length ? r.map((x) => `<li>${esc(x)}</li>`).join("") : "";
}
// ---- date, programma e mappa dei tornei ----
const dFmt = (d, o) => new Date(d + "T12:00:00").toLocaleDateString(o ? DLANG() : "it-IT", o || DNUM);
function tourDates(t, long) {
  const a = t.event_date, b = t.end_date && t.end_date !== t.event_date ? t.end_date : null;
  if (!a) return "?";
  const o = long ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" };
  return b ? `${dFmt(a, long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" })} – ${dFmt(b, o)}` : dFmt(a, o);
}
function daysBetween(a, b) {
  if (!a) return []; const out = []; const d = new Date(a + "T12:00:00"), e = new Date((b && b >= a ? b : a) + "T12:00:00");
  for (let i = 0; d <= e && i < 14; i++) { out.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); } return out;
}
function schedHtml(t) {
  const S = (t.schedule || []).filter((x) => (x.games || []).length);
  if (!S.length) return `<span class="mut">${T("schedNone")}</span>`;
  return `<ul class="sched">${S.map((x) => `<li><b>${esc(dFmt(x.date, { weekday: "long", day: "numeric", month: "long" }))}</b> <span class="mut">(${x.games.length === 1 ? T("dayGame1") : T("dayGames", { n: x.games.length })})</span>
    <span class="games">${x.games.map((g, i) => `<span class="game">${T("gameN", { n: i + 1 })} <b>${esc(g.time || "–")}</b></span>`).join("")}</span></li>`).join("")}</ul>`;
}
const PIN = (past, draft) => L.divIcon({ className: "tpin" + (past ? " past" : "") + (draft ? " draft" : ""), iconSize: [28, 38], iconAnchor: [14, 37], popupAnchor: [0, -32],
  html: `<svg viewBox="0 0 28 38" width="28" height="38"><path d="M14 1C6.8 1 1.5 6.4 1.5 13.3 1.5 23 14 37 14 37s12.5-14 12.5-23.7C26.5 6.4 21.2 1 14 1z" fill="currentColor" stroke="#2b1e1c" stroke-width="1.4"/><circle cx="14" cy="13.5" r="5" fill="#e0b878" stroke="#2b1e1c" stroke-width="1"/></svg>` });
const OSM = () => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
let TMAP = null, TMARK = {};
// root: il contenitore della pagina (elenco tornei o pagina del singolo torneo), così si usa la mappa visibile e non un'altra con lo stesso id
function renderTourMap(list, root) {
  const box = (root && root.querySelector("#tourMap")) || $("tourMap"); if (!box || typeof L === "undefined") return;
  if (TMAP) { TMAP.stop(); TMAP.remove(); TMAP = null; }
  TMAP = L.map(box, { scrollWheelZoom: false }).setView([42.5, 12.5], 5); OSM().addTo(TMAP); TMARK = {};
  const today = new Date().toISOString().slice(0, 10);
  const pts = list.filter((t) => t.lat != null && t.lng != null);
  pts.forEach((t) => {
    const past = (t.end_date || t.event_date || "9999") < today;
    TMARK[t.id] = L.marker([t.lat, t.lng], { icon: PIN(past, !t.published), title: t.name }).addTo(TMAP).bindPopup(`<div class="tpop"><b>${esc(t.name)}</b>${t.published ? "" : ` <span class="badge warn">${T("draft")}</span><br><small class="mut">${T("tDraftMap")}</small>`}<br>${esc(tourDates(t))}<br>${esc(t.location || "")}${t.address ? `<br><span class="mut">${esc(t.address)}</span>` : ""}<br>${t.points} pt
      <div class="row"><a href="#tournaments-${t.id}">${T("tOpenPage")} →</a>${past || deadlinePassed(t) ? "" : ` <button class="pri" data-tbuild="${t.id}">${T("createForT")}</button>`}</div></div>`);
  });
  if (pts.length === 1) TMAP.setView([pts[0].lat, pts[0].lng], 9, { animate: false });
  else if (pts.length > 1) TMAP.fitBounds(L.latLngBounds(pts.map((t) => [t.lat, t.lng])), { padding: [40, 40], maxZoom: 9, animate: false });
  { const note = (root && root.querySelector("#tourMapNote")) || $("tourMapNote"); if (note) note.hidden = !!pts.length; }
  const me = TMAP; setTimeout(() => { if (TMAP === me) TMAP.invalidateSize({ animate: false }); }, 60);
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-tmap]"); if (a && TMAP && TMARK[a.dataset.tmap]) { (TMAP.getContainer() || $("tourMap")).scrollIntoView({ behavior: "smooth" }); TMAP.setView(TMARK[a.dataset.tmap].getLatLng(), 11); TMARK[a.dataset.tmap].openPopup(); return; }
  const g = e.target.closest("[data-tgo]"); if (g) { e.preventDefault(); const c = $("tc-" + g.dataset.tgo); if (c) { c.scrollIntoView({ behavior: "smooth" }); c.classList.add("hl"); setTimeout(() => c.classList.remove("hl"), 1600); } }
});
function renderGuide() {
  $("guideBody").innerHTML = window.ADLG_GUIDE.html({ lang: LANG, T });
  $("gStart").onclick = (e) => { e.preventDefault(); if (!session) return openAuth("login"); location.hash = "#tournaments"; setTimeout(() => { const b = $("myNewTour"); if (b) b.click(); }, 200); };
  window.scrollTo(0, 0);
}
let ADMIN_OTHERS_OPEN = false, PENDING_TEDIT = null;
function myToursHtml() {
  if (!session) return `<div class="card mytours"><p class="mut">${T("orgLogin")} <a href="#guida">${T("guideLink")}</a></p></div>`;
  const me = session.user.id;
  const mine = TOURS.filter((t) => t.created_by === me);
  const staff = (CHECKER_TOURS || []).filter((t) => t.created_by !== me && !mine.some((m) => m.id === t.id) && !(profile && profile.is_admin));
  const row = (t, own) => `<tr><td><b>${esc(t.name)}</b>${t.published ? "" : ` <span class="badge">${T("draft")}</span>`}<br><small class="mut">${esc(tourDates(t))}${t.location ? " · " + esc(t.location) : ""}</small></td>
    <td class="acts"><div class="row">${own ? `<button data-myedit="${t.id}">${T("edit")}</button><button data-mysubs="${t.id}">${T("submissionsT")}</button>${tourCloseBtns(t)}` : ""}<a class="btnlink" href="#tgame-${t.id}">🏆 ${T("tgManage")}</a>${own ? `<button data-mydel="${t.id}">${T("del")}</button>` : ""}</div></td></tr>`;
  return `<div class="card mytours"><div class="row"><h3 style="margin:0">${T("myTours")}</h3><button class="pri" id="myNewTour">${T("orgNew")}</button></div>
    <p class="mut">${T("orgHelp")} <a href="#guida">${T("guideLink")}</a></p>
    ${mine.length || staff.length ? `<table class="st"><tbody>${mine.map((t) => row(t, true)).join("")}${staff.map((t) => row(t, false)).join("")}</tbody></table>` : ""}
    ${(() => { // l'admin può modificare anche i tornei degli altri organizzatori, pubblicati e aperti compresi
      const others = profile && profile.is_admin ? TOURS.filter((t) => t.created_by !== me) : [];
      return others.length ? `<details class="adothers"${ADMIN_OTHERS_OPEN ? " open" : ""}><summary><b>${T("adOtherTours")}</b> <span class="mut">(${others.length})</span></summary><table class="st"><tbody>${others.map((t) => row(t, true)).join("")}</tbody></table></details>` : ""; })()}
    <div id="myTourForm"></div></div>`;
}
// chiusura dell'invio liste e del torneo (solo chi ha creato il torneo o l'admin: la tabella lo consente solo a loro)
function tourCloseBtns(t) {
  return (t.closed ? "" : t.lists_closed ? `<button data-tclose="lists:0:${t.id}">🔓 ${T("listsReopen")}</button>` : `<button data-tclose="lists:1:${t.id}">🔒 ${T("listsCloseNow")}</button>`) +
    (t.closed ? `<button data-tclose="tour:0:${t.id}">↩ ${T("tourReopen")}</button>` : `<button data-tclose="tour:1:${t.id}">🏁 ${T("tourClose")}</button>`);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tclose]"); if (!b) return;
  const [what, on, id] = b.dataset.tclose.split(":"); const t = TOURS.find((x) => x.id === id); if (!t) return;
  const ask = { "lists:1": "listsCloseAsk", "lists:0": "listsReopenAsk", "tour:1": "tourCloseAsk", "tour:0": "tourReopenAsk" }[what + ":" + on];
  if (!confirm(T(ask, { n: t.name }))) return;
  const row = what === "lists" ? { lists_closed: on === "1" } : { closed: on === "1", closed_at: on === "1" ? new Date().toISOString() : null, ...(on === "1" ? { lists_closed: true } : {}) };
  b.disabled = true; const { error } = await sb.from("tournaments").update(row).eq("id", id);
  if (error) { b.disabled = false; return toast(T("error", { e: error.message })); }
  toast(T({ "lists:1": "listsClosedT", "lists:0": "listsReopenedT", "tour:1": "tourClosedT", "tour:0": "tourReopenedT" }[what + ":" + on]));
  await loadTours(); setupBuilder(); route();
  if (what === "tour" && on === "1") tgBackupFinal(TOURS.find((x) => x.id === id) || t);
});
function staffHtml(t) {
  const parts = [[T("tOrganizer"), t.organizer_name], [T("tRefereeL"), t.referee_name], [T("tCheckerL"), t.checker_name]].filter(([, v]) => v);
  return parts.length ? `<div class="row staff">${parts.map(([k, v]) => `<span><b>${k}:</b> ${esc(v)}</span>`).join("")}</div>` : "";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tshare]"); if (!b) return; const t = TOURS.find((x) => x.id === b.dataset.tshare); if (!t) return;
  const base = location.origin + location.pathname;
  shareMenu(b, [{ label: T("shTour"), url: base + "#tournaments-" + t.id, text: t.name },
    { label: T("shStand"), url: base + "#tgame-" + t.id + "/classifica", text: `${t.name} – ${T("tg_standings")}` },
    { label: T("shRoundsAll"), url: base + "#tgame-" + t.id + "/turni", text: `${t.name} – ${T("tg_rounds")}` }]);
});
function renderTournaments(arg, target) {
  const B = target || $("tourBody");
  // la scheda del singolo torneo si apre dentro la pagina del torneo (scheda «Info»); chi lo gestisce la vede anche prima della pubblicazione
  let list = TOURS.filter((t) => t.published || (arg && t.id === arg && TG.org && TG.t && TG.t.id === arg));
  if (arg) list = list.filter((t) => t.id === arg);
  const head = (arg ? "" : `<div class="row guidebar"><a class="btn" href="#guida">📖 ${T("guideBtn")}</a><span class="mut">${T("guideBtnHelp")}</span></div>`) + (arg ? "" : myToursHtml());
  if (!list.length) { B.innerHTML = head + `<p class="mut">${T("noTournaments")}</p>`; wireMyTours(); return; }
  if (!arg) return renderTourList(B, head, list);
  // nella pagina del torneo (scheda Info) la mappa della sede va in fondo, più piccola
  const mapH = `<h3 class="maph">${T("mapTitle")}</h3><div id="tourMap" class="tmap${target ? " tmapsm" : ""}" role="region" aria-label="${esc(T("mapTitle"))}"></div><p id="tourMapNote" class="mut" hidden>${T("mapNone")}</p>`;
  B.innerHTML = (target ? "" : `<div class="row"><a href="#tournaments">← ${T("tAllTours")}</a></div>` + mapH) + list.map((t) => `<div class="tcard" id="tc-${t.id}">
    <h3>${esc(t.name)}${t.closed ? ` <span class="badge">${T("tourClosedB")}</span>` : ""}</h3>
    <div class="row mut"><span>📅 ${esc(tourDates(t, true))}</span><span>📍 ${esc(t.location || "?")}${t.address ? ` – ${esc(t.address)}` : ""}</span><span>${t.points} pt</span>${t.lat != null ? `<button class="lnk" data-tmap="${t.id}">${T("showOnMap")}</button>` : ""}</div>
    ${staffHtml(t)}
    ${t.description ? `<p>${esc(t.description)}</p>` : ""}
    ${t.closed ? `<div class="msg tclosed">🏁 ${T("tourClosedInfo")}</div>` : ""}
    ${t.lists_deadline || t.lists_closed ? `<div><b>${T("tDeadline")}:</b> ${t.lists_deadline ? esc(dtFmt(t.lists_deadline)) : ""}${deadlinePassed(t) && !t.closed ? ` <span class="badge ko">${T(t.lists_closed ? "closedManualB" : "closedB")}</span>` : ""}</div>` : ""}
    <div><b>${T("tSchedule")}:</b> ${schedHtml(t)}</div>
    <div><b>${T("tLists")}:</b> ${tourListsHtml(t)}</div>
    <div><b>${T("tAllies")}:</b> ${alliesTxt(t)}</div>
    ${(t.rules || []).length ? `<div><b>${T("tRules")}:</b><ul>${tourRulesHtml(t)}</ul></div>` : ""}
    <div class="entrants" id="entw-${t.id}" hidden><b>${T("entriesTitle")}:</b> <div id="ent-${t.id}" class="mut"></div></div>
    ${t.country && t.national_ranking ? `<p class="tfeeinfo">🏅 <a href="#ranking-${(t.event_date || "").slice(0, 4)}/${t.country}">${T("tNatYes", { c: esc(countryName(t.country)) })}</a></p>` : ""}
    ${t.dual_lists ? `<p class="tfeeinfo">📋 <b>${T("tDual")}:</b> ${T("tDualHelp")}</p>` : ""}
    ${t.fee != null || t.team_size ? `<p class="tfeeinfo">${t.fee != null ? feeInfoTxt(t) : ""}${t.team_size ? ` ${t.fee != null ? "· " : ""}👥 ${T("teamInfo", { n: t.team_size })}` : ""}</p>` : ""}
    <div class="row">${target ? "" : `<a class="btnlink" href="#tgame-${t.id}">🏆 ${T("tgOpen")}</a><a class="btnlink" href="#tgame-${t.id}/classifica">📊 ${T("tg_standings")}</a>`}<a class="btnlink" href="#proiettore-${t.id}" target="_blank" rel="noopener">📺 ${T("liveBtn")}</a><button data-tshare="${t.id}">🔗 ${T("shShare")}</button>${t.event_date ? `<button data-tcal="${t.id}">📅 ${T("calBtn")}</button>` : ""}<a class="btnlink" href="#trova-${t.id}">🔎 ${T("fdBtn")}</a></div>
    ${session && (t.created_by === session.user.id || (profile && profile.is_admin)) ? `<div class="row"><button type="button" data-tpedit="${t.id}">✏️ ${T("tEditTour")}</button></div>` : ""}
    <div class="row treg" id="reg-${t.id}"></div>
    ${deadlinePassed(t) ? "" : `<div class="row"><button class="pri" data-tbuild="${t.id}">${T("createForT")}</button></div>`}
  </div>`).join("") + (target && list.some((t) => t.lat != null) ? mapH : "");
  renderTourMap(list, B); wireMyTours(); tourRegPaint(list);
  B.querySelectorAll("[data-tpedit]").forEach((b) => (b.onclick = () => { PENDING_TEDIT = b.dataset.tpedit; ADMIN_OTHERS_OPEN = true; location.hash = "#tournaments"; }));
  // iscritti: con le liste aperte chi ha un account vede nomi, ID, ELO e semaforo della lista; a liste chiuse solo nomi, ID ed ELO;
  // quando il list checker pubblica le liste anche l'esercito di ciascuno. Chi gestisce il torneo vede sempre tutto (mai unità né alleati).
  list.forEach(async (t) => {
    const { data } = await sb.rpc("adlg_tournament_entrants", { p_tournament: t.id });
    const el = $("ent-" + t.id), w = $("entw-" + t.id); if (!el || !w || !data || !data.show) return;
    const P = data.players || []; w.hidden = false;
    const staff = session && (t.created_by === session.user.id || (CHECKER_TOURS || []).some((c) => c.id === t.id) || (profile && profile.is_admin));
    const showSt = P.some((x) => x.st), showArmy = P.some((x) => x.list_id);
    const note = data.phase === "public" ? T("entPhasePublic") : data.phase === "closed" ? T("entPhaseClosed") : T("entPhaseOpen");
    el.innerHTML = P.length ? `<p class="small">${note}${staff && !data.complete ? " " + T("entPartial") : ""}</p>${showSt ? `<div class="row lights">${lightsLegend(P.map((x) => x.st))}</div>` : ""}
      <div class="wideonly"><table class="st"><thead><tr><th>${T("player")}</th><th class="n">ID</th><th class="n">ELO</th>${showArmy ? `<th>${T("listCol")}</th>` : ""}</tr></thead><tbody>${P.map((x) =>
        `<tr><td>${showSt ? listLight(x.st) + " " : ""}${esc(x.name || "")}</td><td class="n">${x.elo_no || ""}</td><td class="n">${x.elo || ""}</td>${showArmy ? `<td class="bancell">${x.list_id && LISTS[x.list_id] ? `${bannerOf(x.list_id, 20)}${esc(listName(LISTS[x.list_id]))}` : `<span class="mut">—</span>`}${x.pid && x.sent ? ` <button class="lnk" data-entdl="${x.pid}" data-tour="${t.id}" data-name="${esc(x.name || "")}">⬇ ${T("tlDownload")}</button>` : ""}${profile && profile.is_admin && x.pid && x.sent ? ` <button class="lnk" data-tgresend="${x.pid}" data-name="${esc(x.name || "")}" title="${esc(T("tgResendHelp"))}">📧 ${T("tgResend")}</button>` : ""}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : T("noEntries");
  });
}
// pagina generale: solo l'elenco con le informazioni principali; il pulsante porta alla pagina del torneo
function tourShort(txt, n = 240) { const s0 = String(txt || "").split(/\n\s*\n/)[0].replace(/\s+/g, " ").trim(); return s0.length > n ? s0.slice(0, n).replace(/\s+\S*$/, "") + "…" : s0; }
function tourStatus(t) {
  if (t.closed) return `<span class="badge">${T("tourClosedB")}</span>`;
  if (tourEnded(t)) return `<span class="badge">${T("tEndedB")}</span>`;
  if (deadlinePassed(t)) return `<span class="badge ko">${T("tListsClosedB")}</span>`;
  return `<span class="badge ok">${T("tOpenB")}</span>`;
}
// filtri della pagina tornei: di norma solo i tornei futuri (anche sulla mappa) e tutte le nazioni
const TFILT = (() => { try { return JSON.parse(sessionStorage.getItem("adlg-tfilt")) || {}; } catch (e) { return {}; } })();
async function renderTourList(B, head, all) {
  const today = new Date().toISOString().slice(0, 10);
  const ccs = [...new Set(all.map((t) => t.country).filter(Boolean))].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  if (TFILT.cc && !ccs.includes(TFILT.cc)) TFILT.cc = "";
  const list = TFILT.cc ? all.filter((t) => t.country === TFILT.cc) : all;
  const up = list.filter((t) => !(tourEnded(t) || t.closed)), past = list.filter((t) => tourEnded(t) || t.closed).reverse();
  const filt = `<div class="row tfilt"><label>${T("tfCountryF")} <select id="tfCc"><option value="">${T("tfAllCountries")}</option>${ccs.map((c) => `<option value="${esc(c)}"${TFILT.cc === c ? " selected" : ""}>${esc(countryName(c))}</option>`).join("")}</select></label>
    <label class="chk"><input type="checkbox" id="tfPast"${TFILT.past ? " checked" : ""}> ${T("tfShowPast")}</label></div>`;
  const card = (t) => `<div class="tcard tshort" id="tc-${t.id}">
    <div class="row tshead"><h3><a href="#tournaments-${t.id}">${esc(t.name)}</a></h3>${tourStatus(t)}<span id="regb-${t.id}"></span></div>
    <div class="row mut"><span>📅 ${esc(tourDates(t, true))}</span><span>📍 ${esc(t.location || "?")}</span><span>${t.points} pt</span>${t.lat != null ? `<button class="lnk" data-tmap="${t.id}">${T("showOnMap")}</button>` : ""}</div>
    ${t.description ? `<p class="tsdesc">${esc(tourShort(t.description))}</p>` : ""}
    ${t.lists_deadline && !t.closed && !tourEnded(t) ? `<div class="small"><b>${T("tDeadline")}:</b> ${esc(dtFmt(t.lists_deadline))}</div>` : ""}
    <div class="row"><a class="btnlink pri" href="#tournaments-${t.id}">${T(t.closed || tourEnded(t) ? "tOpenPast" : "tOpenPage")} →</a><a class="btnlink" href="#tgame-${t.id}/classifica">📊 ${T("tg_standings")}</a><button data-tshare="${t.id}">🔗 ${T("shShare")}</button></div>
  </div>`;
  B.innerHTML = head + filt + `<h3 class="maph">${T("mapTitle")}</h3><div id="tourMap" class="tmap" role="region" aria-label="${esc(T("mapTitle"))}"></div><p id="tourMapNote" class="mut" hidden>${T("mapNone")}</p>`
    + (up.length ? `<h3>${T("tUpcoming")}</h3>` + up.map(card).join("") : `<p class="mut">${T("noTournaments")}</p>`)
    + (past.length && TFILT.past ? `<details class="tpast" open><summary><b>${T("tPast")}</b> <span class="mut">(${past.length})</span></summary>${past.map(card).join("")}</details>` : "");
  const refilter = () => { try { sessionStorage.setItem("adlg-tfilt", JSON.stringify(TFILT)); } catch (e) {} renderTourList(B, head, all); };
  $("tfCc").onchange = (e) => { TFILT.cc = e.target.value; refilter(); };
  $("tfPast").onchange = (e) => { TFILT.past = e.target.checked; refilter(); };
  // le bozze compaiono sulla mappa solo a chi le gestisce (segnaposto tratteggiato «bozza»)
  const drafts = session ? TOURS.filter((t) => !t.published && (t.created_by === session.user.id || (profile && profile.is_admin) || (CHECKER_TOURS || []).some((c) => c.id === t.id))) : [];
  renderTourMap(list.concat(drafts.filter((t) => !TFILT.cc || t.country === TFILT.cc)).filter((t) => TFILT.past || !(tourEnded(t) || t.closed)), B); wireMyTours();
  if (PENDING_TEDIT) { const te = TOURS.find((x) => x.id === PENDING_TEDIT); PENDING_TEDIT = null; if (te) { TF_HOST = "myTourForm"; tourForm(te); } }
  await loadMyReg();
  list.forEach((t) => { const r = MYREG[t.id], el = $("regb-" + t.id); if (el && r && !r.dropped) el.innerHTML = `<span class="badge ok">✓ ${T("tRegistered")}</span>`; });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tbuild]"); if (!b) return;
  const t = TOURS.find((x) => x.id === b.dataset.tbuild); if (!t) return;
  const ok = ids.filter((i) => A.tournamentAllows(LISTS[i], t));
  const want = +b.dataset.tlist; army = A.newArmy(ok.includes(want) ? want : ok.includes(army.list) ? army.list : ok[0], t.points, LISTS); army.tournament = t.id; armyName = ""; currentId = null;
  location.hash = "#builder"; setupBuilder(); render(); window.scrollTo(0, 0);
});

// «⬇ Scarica lista» nell'elenco iscritti: per chi gestisce il torneo (list checker, organizzatori, arbitri, admin) l'Excel dell'ultima lista inviata
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-entdl]"); if (!b || b.disabled) return; e.preventDefault(); b.disabled = true;
  try {
    const { data, error } = await sb.rpc("adlg_tournament_lists", { p_tournament: b.dataset.tour }); if (error || !data) throw new Error(error ? error.message : T("tlNoData"));
    const r = data.find((x) => x.player_id === b.dataset.entdl); const ls = (r && r.lists) || []; if (!ls.length) return toast(T("tlNoData"));
    for (const x of ls) { const a = x.data && (x.data.army || x.data); if (!a) continue;
      const { blob, fname } = await makeXlsxFor(a, b.dataset.name); const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = fname; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); }
  } catch (err) { toast(T("error", { e: err.message })); } finally { b.disabled = false; }
});
// «📧 Al correttore»: l'admin rimanda al list checker l'ultima lista di un iscritto (scheda Giocatori ed elenco iscritti)
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tgresend]"); if (!b || b.disabled) return; e.preventDefault();
  if (!confirm(T("tgResendAsk", { n: b.dataset.name }))) return; b.disabled = true;
  const r = await sb.functions.invoke("send-list", { body: { player_id: b.dataset.tgresend, resend: true, share_url: location.origin + location.pathname } }).catch((e) => ({ error: e }));
  b.disabled = false; const st = r && r.data && r.data.status;
  toast(st === "sent" ? T("tgResendOk", { n: b.dataset.name }) : st === "no_list" ? T("tgResendNoList", { n: b.dataset.name }) : st === "not_configured" ? T("tgResendNoChecker") : T("error", { e: (r && r.error && r.error.message) || (r && r.data && r.data.error) || "?" }));
});

function wireMyTours() {
  if ($("myNewTour")) $("myNewTour").onclick = () => tourForm(null);
  document.querySelectorAll("[data-myedit]").forEach((b) => (b.onclick = () => tourForm(TOURS.find((t) => t.id === b.dataset.myedit))));
  document.querySelectorAll("[data-mysubs]").forEach((b) => (b.onclick = () => { TF_HOST = "myTourForm"; showSubmissions(b.dataset.mysubs); }));
  document.querySelectorAll("[data-mydel]").forEach((b) => (b.onclick = async () => {
    const t = TOURS.find((x) => x.id === b.dataset.mydel); if (!t || !confirm(T("confirmDelT", { n: t.name }))) return;
    const { error } = await sb.from("tournaments").delete().eq("id", t.id); if (error) return toast(T("error", { e: error.message }));
    await loadTours(); await loadCheckerTours(); $("navChecker").hidden = !CHECKER_TOURS.length; setupBuilder(); renderTournaments();
  }));
}
// ---- admin: gestione tornei ----
function parseListNums(txt) {
  const out = new Set();
  String(txt || "").split(/[,;\s]+/).forEach((p) => { const m = p.match(/^(\d+)(?:-(\d+))?$/); if (!m) return;
    const a = +m[1], b = m[2] ? +m[2] : a; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (LISTS[i]) out.add(i); });
  return [...out].sort((a, b) => a - b);
}
function compactNums(arr) {
  const r = []; let s0 = null, p = null;
  (arr || []).forEach((n) => { if (s0 === null) { s0 = p = n; } else if (n === p + 1) p = n; else { r.push(s0 === p ? s0 : s0 + "-" + p); s0 = p = n; } });
  if (s0 !== null) r.push(s0 === p ? s0 : s0 + "-" + p); return r.join(", ");
}
function yearFields(id, y) {
  const v = y == null ? "" : Math.abs(y), bc = y != null && y < 0;
  return `<span class="row"><input type="number" id="${id}N" min="0" max="3000" value="${v}" style="width:90px"><select id="${id}E"><option value="bc" ${bc ? "selected" : ""}>${T("bc")}</option><option value="ad" ${!bc && y != null ? "selected" : ""}>${T("ad")}</option></select></span>`;
}
const readYear = (id) => { const v = $(id + "N").value; if (v === "") return null; return $(id + "E").value === "bc" ? -Math.abs(+v) : Math.abs(+v); };
// il modulo torneo si apre nell'area admin o nella pagina Tornei ("I miei tornei")
let TF_HOST = "adTourForm";
const tfBox = () => $(TF_HOST) || $("adTourForm") || $("myTourForm");
// le nuove colonne (quota, squadre, promemoria) esistono solo dopo l'aggiornamento del database
const NEWCOLS = () => TOURS.some((x) => "fee" in x);
// elenco delle nazioni per il modulo torneo (nomi nella lingua del sito)
const countryName = (cc) => cc === "gb-sct" ? "Scotland" : regionName(String(cc).toUpperCase());
function countryOpts(sel) {
  const codes = ["it", "fr", "es", "pt", "gb", "gb-sct", "ie", "de", "at", "ch", "be", "nl", "lu", "dk", "se", "no", "fi", "pl", "cz", "sk", "hu", "si", "hr", "gr", "cy", "mt", "ro", "bg", "rs", "us", "ca", "mx", "ar", "br", "cl", "au", "nz", "za", "jp"];
  if (sel && !codes.includes(sel)) codes.push(sel);
  return codes.map((c) => ({ c, n: countryName(c) })).sort((a, b) => a.n.localeCompare(b.n)).map((x) => `<option value="${x.c}" ${x.c === sel ? "selected" : ""}>${esc(x.n)}</option>`).join("");
}
// bozza automatica del modulo torneo: ogni modifica si salva sul dispositivo; riaprendo il modulo si riparte da lì
const TDRAFT = (id) => "adlg-tdraft:" + (id || "new");
const readTDraft = (id) => { try { const d = JSON.parse(localStorage.getItem(TDRAFT(id))); return d && d.row ? d : null; } catch (e) { return null; } };
const dropTDraft = (id) => { try { localStorage.removeItem(TDRAFT(id)); } catch (e) {} };
async function tourForm(t, noDraft) {
  TF_HOST = !$("view-admin").hidden && tfBox() ? "adTourForm" : "myTourForm";
  const t0 = t, dr = noDraft ? null : readTDraft(t && t.id);
  if (dr) t = Object.assign({}, t || {}, dr.row);
  t = t || { name: "", location: "", event_date: "", end_date: "", address: "", lat: null, lng: null, schedule: [], description: "", points: 200, list_mode: "all", allowed_lists: [], period_from: null, period_to: null, allies_allowed: true, rules: [], published: true };
  // Staff attuale (list checker e arbitro): utente registrato o email invitata.
  const STAFF = { checker: null, referee: null }, STAFF0 = {};
  if (t.id) {
    const { data } = await sb.rpc("adlg_staff_info", { p_tournament: t.id });
    (data || []).forEach((x) => { STAFF[x.role] = { email: x.email, registered: x.registered, user_id: x.user_id, name: x.display_name }; });
  }
  const staffKey = (x) => !x ? "" : x.user_id ? "u:" + x.user_id : "e:" + x.email;
  Object.assign(STAFF0, { checker: staffKey(STAFF.checker), referee: staffKey(STAFF.referee) });
  const orgDefault = t.organizer_name || (!t.id && profile && profile.display_name) || "";
  const types = typesInLists().map((k) => ({ k, n: typeName(k) })).sort((a, b) => a.n.localeCompare(b.n, LANG));
  const ruleRow = (r) => `<div class="rulerow"><select class="rk"><option value="min" ${r.kind === "min" ? "selected" : ""}>${T("kindMin")}</option><option value="max" ${r.kind === "max" ? "selected" : ""}>${T("kindMax")}</option><option value="mountedPts" ${r.kind === "mountedPts" ? "selected" : ""}>${T("kindMounted")}</option><option value="exclude" ${r.kind === "exclude" ? "selected" : ""}>${T("kindExclude")}</option></select>
    <input type="number" class="rn" min="0" value="${r.n ?? 1}" style="width:70px" ${r.kind === "exclude" ? "hidden" : ""}>
    <select class="rt" ${r.kind === "mountedPts" ? "hidden" : ""}>${types.map((x) => `<option value="${esc(x.k)}" ${x.k === r.type ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select><button type="button" class="rdel">✕</button></div>`;
  tfBox().innerHTML = `<div class="card"><h3>${t.id ? T("edit") : T("newTour")}</h3>
    ${dr ? `<div class="msg warn tdraftmsg">${T("tDraftRestored", { d: new Date(dr.at).toLocaleString(LANG) })} <button type="button" class="lnk" id="tfDropDraft">${T("tDraftDrop")}</button></div>` : ""}
    <div class="tform">
      <label>${T("tName")}<input type="text" id="tfName" value="${esc(t.name)}" required></label>
      <label>${T("tLocation")}<input type="text" id="tfLoc" value="${esc(t.location || "")}"></label>
      <label>${T("tStart")}<input type="date" id="tfDate" value="${esc(t.event_date || "")}"></label>
      <label>${T("tEnd")}<input type="date" id="tfEnd" value="${esc(t.end_date || t.event_date || "")}"></label>
      <label>${T("tDeadline")} *<input type="datetime-local" id="tfDead" required value="${t.lists_deadline ? (() => { const d = new Date(t.lists_deadline); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); })() : ""}"></label>
      <label>${T("tPointsL")}<select id="tfPts">${[100, 200, 300].map((p) => `<option ${t.points === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <label class="chk" title="${esc(T("tDualHelp"))}"><input type="checkbox" id="tfDual" ${t.dual_lists ? "checked" : ""}> 📋 ${T("tDual")}</label>
      ${sfidaOn() || t.virtual ? `<label class="chk" title="${esc(T("tVirtHelp"))}"><input type="checkbox" id="tfVirt" ${t.virtual ? "checked" : ""}> ⚔ ${T("tVirt")}</label>
      <label>${T("vmDays")}<select id="tfVDays">${[1, 2, 3, 5, 7].map((d) => `<option value="${d}"${(t.vdays || 2) === d ? " selected" : ""}>${T("vmDaysN", { n: d })}</option>`).join("")}</select></label>` : ""}
      <fieldset class="tfreg"><legend>🔐 ${T("tRegAccess")}</legend>
        <label class="chk" title="${esc(T("tRegInviteHelp"))}"><input type="checkbox" id="tfRegInv" ${t.reg_invite ? "checked" : ""}> ${T("tRegInvite")}</label>
        <label>${T("tRegPass")} <input type="password" id="tfRegPass" maxlength="60" autocomplete="new-password" placeholder="${esc(t.reg_has_pass ? T("tRegPassKeep") : T("tRegPassNone"))}"></label>
        ${t.reg_has_pass ? `<label class="chk"><input type="checkbox" id="tfRegPassDel"> ${T("tRegPassDel")}</label>` : ""}
        <p class="mut small">${T("tRegAccessHelp")}</p></fieldset>
      <label>${T("tOrganizer")}<input type="text" id="tfOrg" maxlength="120" value="${esc(orgDefault)}"></label>
      <label>${T("tCheckerName")}<input type="text" id="tfChkName" maxlength="120" value="${esc(t.checker_name || "")}"></label>
      <div class="staffpick" id="spChecker"></div>
      <label>${T("tRefName")}<input type="text" id="tfRefName" maxlength="120" value="${esc(t.referee_name || "")}"></label>
      <div class="staffpick" id="spReferee"></div>
      <label>${T("tAllies")}<select id="tfAllies"><option value="yes" ${t.allies_allowed && !t.allies_required ? "selected" : ""}>${T("alliesYes")}</option><option value="no" ${!t.allies_allowed ? "selected" : ""}>${T("alliesNo")}</option><option value="req" ${t.allies_required ? "selected" : ""}>${T("alliesReq")}</option></select></label>
      <label><span style="display:none"></span><span><input type="checkbox" id="tfPub" ${t.published ? "checked" : ""}> ${T("published")}</span></label>
      <label>${T("tCountry")} *<select id="tfCountry" required><option value="">—</option>${countryOpts(t.country || (!t.id && profile && profile.country ? String(profile.country).toLowerCase() : ""))}</select></label>
      <fieldset class="tfnat"><legend>${T("tNatQ")} *</legend><label><input type="radio" name="tfNat" value="1" ${t.national_ranking === true ? "checked" : ""}> ${T("tNatY")}</label><label><input type="radio" name="tfNat" value="0" ${t.national_ranking === false ? "checked" : ""}> ${T("tNatN")}</label>
        <span class="mut small" id="tfNatHelp"></span></fieldset>
      <label>${T("tFee")}<input type="number" id="tfFee" min="0" step="0.5" value="${t.fee != null ? esc(t.fee) : ""}" placeholder="25"></label>
      <label>${T("tFeeEarly")}<input type="number" id="tfFeeEarly" min="0" step="0.5" value="${t.fee_early != null ? esc(t.fee_early) : ""}" placeholder="20"></label>
      <label>${T("tFeeEarlyUntil")}<input type="date" id="tfFeeEarlyUntil" value="${esc(t.fee_early_until || "")}"></label>
      <label>${T("tFeeLink")}<input type="url" id="tfFeeLink" maxlength="300" value="${esc(t.fee_link || "")}" placeholder="https://paypal.me/nome"></label>
      <label id="tfFeeLinkEarlyL">${T("tFeeLinkEarly")}<input type="url" id="tfFeeLinkEarly" maxlength="300" value="${esc(t.fee_link_early || "")}" placeholder="https://buy.stripe.com/…"></label>
      <p class="mut small tffeehelp">${T("tFeeLinkHelp")}</p>
      <label>${T("tFeeNote")}<input type="text" id="tfFeeNote" maxlength="200" value="${esc(t.fee_note || "")}" placeholder="${esc(T("tFeeNotePh"))}"></label>
      <label>${T("tTeamSize")}<input type="number" id="tfTeam" min="2" max="8" value="${t.team_size || ""}" placeholder="${esc(T("tTeamNone"))}"></label>
      <label>${T("tRemind")}<select id="tfRemind">${[0, 1, 2, 3, 5, 7].map((d) => `<option value="${d}" ${(t.reminder_days ?? 3) === d ? "selected" : ""}>${d ? T("tRemindN", { n: d }) : T("tRemindOff")}</option>`).join("")}</select></label>
    </div>
    <label style="display:grid;margin-top:8px">${T("tDesc")}<textarea id="tfDesc">${esc(t.description || "")}</textarea></label>
    <h3>${T("tPlace")}</h3>
    <div class="row"><input type="text" id="tfAddr" style="flex:1;min-width:240px" value="${esc(t.address || "")}" placeholder="Via Roma 1, Salerno"><button type="button" id="tfGeo">${T("findOnMap")}</button><button type="button" id="tfClr">${T("clearPos")}</button></div>
    <div id="tfGeoRes" class="georesults" role="listbox" aria-label="${esc(T("geoPick"))}"></div>
    <div class="mut">${T("mapHelp")} <span id="tfPos"></span></div>
    <div id="tfMap" class="tmap small"></div>
    <h3>${T("tSchedule")}</h3><div id="tfSched"></div>
    <h3>${T("tLists")}</h3>
    <div class="row"><select id="tfMode"><option value="all" ${t.list_mode === "all" ? "selected" : ""}>${T("modeAll")}</option><option value="lists" ${t.list_mode === "lists" ? "selected" : ""}>${T("modeLists")}</option><option value="period" ${t.list_mode === "period" ? "selected" : ""}>${T("modePeriod")}</option><option value="mixed" ${t.list_mode === "mixed" ? "selected" : ""}>${T("modeMixed")}</option></select></div>
    <div id="tfMixedHelp" class="mut" ${t.list_mode === "mixed" ? "" : "hidden"}>${T("mixedHelp")}</div>
    <div id="tfListsBox" ${t.list_mode === "lists" || t.list_mode === "mixed" ? "" : "hidden"}><input type="text" id="tfLists" style="width:100%" value="${esc(compactNums(t.allowed_lists))}" placeholder="1-20, 53, 61"><div class="mut">${T("listsHelp")}</div></div>
    <div id="tfPeriodBox" class="row" ${t.list_mode === "period" || t.list_mode === "mixed" ? "" : "hidden"}>${T("tFrom")} ${yearFields("tfFrom", t.period_from)} ${T("tTo")} ${yearFields("tfTo", t.period_to)}</div>
    <div id="tfCount" class="mut"></div>
    <div class="row"><label>${T("tfAllyOnly")} <input type="text" id="tfAllyOnly" style="width:16em" value="${esc(compactNums(((t.rules || []).find((r) => r.kind === "allyOnly") || {}).lists))}" placeholder="144, 159, 161"></label><span class="mut">${T("tfAllyOnlyHelp")}</span></div>
    <label class="chk"><input type="checkbox" id="tfYearReq" ${(t.rules || []).some((r) => r.kind === "yearRequired") ? "checked" : ""}> ${T("tfYearReq")} <span class="mut">${T("tfYearReqHelp")}</span></label>
    <div class="row" id="tfYearBox">${T("tFrom")} ${yearFields("tfYFrom", t.period_from)} ${T("tTo")} ${yearFields("tfYTo", t.period_to)}</div>
    <label class="chk"><input type="checkbox" id="tfAlliesIn" ${(t.rules || []).some((r) => r.kind === "alliesInList") ? "checked" : ""}> ${T("tfAlliesIn")}</label>
    <h3>${T("tRules")}</h3><div id="tfRules">${(t.rules || []).filter((r) => r.kind !== "allyOnly" && r.kind !== "alliesInList" && r.kind !== "yearRequired").map(ruleRow).join("")}</div><button type="button" id="tfAddRule">${T("addRule")}</button>
    <div class="row" style="margin-top:12px"><button class="pri" id="tfSave">${T("saveT")}</button><button id="tfCancel">${T("cancel")}</button></div></div>`;
  staffPicker("spChecker", "checker", STAFF, "tfChkName");
  staffPicker("spReferee", "referee", STAFF, "tfRefName");
  // posizione sulla mappa
  let pos = t.lat != null ? { lat: t.lat, lng: t.lng } : null, mk = null;
  const fm = L.map($("tfMap"), { scrollWheelZoom: false }).setView(pos ? [pos.lat, pos.lng] : [42.5, 12.5], pos ? 13 : 5); OSM().addTo(fm);
  const showPos = () => { $("tfPos").textContent = pos ? T("posSet", { a: pos.lat.toFixed(5), b: pos.lng.toFixed(5) }) : "";
    if (!pos) { if (mk) { fm.removeLayer(mk); mk = null; } return; }
    if (!mk) { mk = L.marker([pos.lat, pos.lng], { icon: PIN(false), draggable: true }).addTo(fm); mk.on("dragend", () => { const ll = mk.getLatLng(); pos = { lat: ll.lat, lng: ll.lng }; showPos(); }); }
    else mk.setLatLng([pos.lat, pos.lng]); };
  fm.on("click", (e) => { pos = { lat: e.latlng.lat, lng: e.latlng.lng }; showPos(); }); showPos(); setTimeout(() => fm.invalidateSize(), 80);
  $("tfClr").onclick = () => { pos = null; showPos(); };
  const natHelp = () => { const c = $("tfCountry").value; $("tfNatHelp").textContent = c ? T("tNatHelp", { c: countryName(c) }) : ""; };
  $("tfCountry").onchange = natHelp; natHelp();
  // ricerca dell'indirizzo: più tentativi (indirizzo completo, senza il nome del locale, solo via e città, solo città)
  // su due servizi (Nominatim e Photon); con più risultati si sceglie dall'elenco
  const pick = (x) => { pos = { lat: x.lat, lng: x.lng }; showPos(); fm.setView([pos.lat, pos.lng], x.city ? 12 : 16); $("tfGeoRes").innerHTML = "";
    if (x.cc && !$("tfCountry").value && $("tfCountry").querySelector(`option[value="${x.cc}"]`)) { $("tfCountry").value = x.cc; natHelp(); }
    if (x.city) toast(T("geoCityOnly")); };
  $("tfGeo").onclick = async () => {
    const addr = $("tfAddr").value.trim(), loc = $("tfLoc").value.trim(); if (!addr && !loc) return;
    const b = $("tfGeo"); b.disabled = true; const old = b.textContent; b.textContent = T("loading"); $("tfGeoRes").innerHTML = "";
    try {
      const res = await geoSearch(addr, loc);
      if (!res.length) { toast(T("geoNotFound")); return; }
      if (res.length === 1 || res[0].city) { pick(res[0]); return; }
      $("tfGeoRes").innerHTML = `<p class="small mut">${T("geoPick")}</p>` + res.map((x, k) => `<button type="button" class="geoopt" data-geo="${k}">📍 ${esc(x.label)}</button>`).join("");
      $("tfGeoRes").querySelectorAll("[data-geo]").forEach((bt) => (bt.onclick = () => pick(res[+bt.dataset.geo])));
    } finally { b.disabled = false; b.textContent = old; }
  };
  // programma: un riquadro per ogni giorno tra inizio e fine
  const schedNow = () => [...$("tfSched").querySelectorAll(".sday")].map((d) => ({ date: d.dataset.date, games: [...d.querySelectorAll("input[type=time]")].map((i) => ({ time: i.value })) }));
  let sched = (t.schedule || []).slice();
  const drawSched = () => {
    const prev = Object.fromEntries(sched.map((x) => [x.date, x.games]));
    const days = daysBetween($("tfDate").value, $("tfEnd").value);
    if (!days.length) { $("tfSched").innerHTML = `<p class="mut">${T("setDatesFirst")}</p>`; return; }
    $("tfSched").innerHTML = days.map((d) => { const g = prev[d] || [];
      return `<div class="sday" data-date="${d}"><b>${esc(dFmt(d, { weekday: "long", day: "numeric", month: "long" }))}</b>
        <label>${T("gamesN")} <input type="number" class="sn" min="0" max="8" value="${g.length}" style="width:60px"></label>
        <span class="stimes">${g.map((x, i) => `<label>${T("gameN", { n: i + 1 })} <input type="time" value="${esc(x.time || "")}"></label>`).join("")}</span></div>`; }).join("");
  };
  $("tfSched").addEventListener("change", (e) => {
    if (!e.target.classList.contains("sn")) return; sched = schedNow();
    const d = e.target.closest(".sday").dataset.date, n = Math.max(0, Math.min(8, +e.target.value || 0));
    const day = sched.find((x) => x.date === d); const def = ["09:30", "14:00", "18:00", "21:00"];
    while (day.games.length < n) day.games.push({ time: "" });
    day.games.forEach((g, i) => { if (!g.time) g.time = def[i] || ""; }); day.games.length = n; drawSched();
  });
  ["tfDate", "tfEnd"].forEach((id) => ($(id).onchange = () => { if (id === "tfDate" && (!$("tfEnd").value || $("tfEnd").value < $("tfDate").value)) $("tfEnd").value = $("tfDate").value; if ($("tfSched").querySelector(".sday")) sched = schedNow(); drawSched(); }));
  drawSched();
  const tmp = () => ({ allies_required: $("tfAllies").value === "req", list_mode: $("tfMode").value, allowed_lists: parseListNums($("tfLists").value), period_from: readYear("tfFrom"), period_to: readYear("tfTo"), rules: parseListNums($("tfAllyOnly").value).length ? [{ kind: "allyOnly", lists: parseListNums($("tfAllyOnly").value) }] : [] });
  const count = () => { const x = tmp(); const n = ids.filter((i) => A.tournamentAllows(LISTS[i], x)).length; $("tfCount").textContent = `${T("tLists")}: ${n}`; };
  $("tfMode").onchange = () => { const m = $("tfMode").value; $("tfListsBox").hidden = !(m === "lists" || m === "mixed"); $("tfPeriodBox").hidden = !(m === "period" || m === "mixed"); $("tfMixedHelp").hidden = m !== "mixed"; $("tfYearBox").hidden = m === "period" || m === "mixed"; count(); };
  $("tfYearBox").hidden = $("tfMode").value === "period" || $("tfMode").value === "mixed";
  $("tfAllies").onchange = count;
  ["tfLists", "tfAllyOnly", "tfFromN", "tfFromE", "tfToN", "tfToE"].forEach((id) => { $(id).oninput = count; $(id).onchange = count; }); count();
  $("tfAddRule").onclick = () => { $("tfRules").insertAdjacentHTML("beforeend", ruleRow({ kind: "max", n: 1, type: types[0] && types[0].k })); };
  $("tfRules").onclick = (e) => { if (e.target.classList.contains("rdel")) e.target.parentElement.remove(); };
  $("tfRules").onchange = (e) => { if (e.target.classList.contains("rk")) { e.target.parentElement.querySelector(".rn").hidden = e.target.value === "exclude"; e.target.parentElement.querySelector(".rt").hidden = e.target.value === "mountedPts"; } };
  $("tfCancel").onclick = () => { clearTimeout(dTimer); dropTDraft(t.id); tfBox().innerHTML = ""; };
  const collectRow = () => {
    const sd = $("tfSched").querySelector(".sday") ? schedNow() : [];
    return { name: $("tfName").value.trim(), location: $("tfLoc").value.trim() || null, event_date: $("tfDate").value || null, end_date: $("tfEnd").value || $("tfDate").value || null,
      lists_deadline: $("tfDead").value ? new Date($("tfDead").value).toISOString() : null,
      address: $("tfAddr").value.trim() || null, lat: pos ? pos.lat : null, lng: pos ? pos.lng : null, schedule: sd.filter((x) => x.games.length),
      description: $("tfDesc").value.trim() || null,
      organizer_name: $("tfOrg").value.trim() || null, checker_name: $("tfChkName").value.trim() || null, referee_name: $("tfRefName").value.trim() || null,
      points: +$("tfPts").value, allies_allowed: $("tfAllies").value !== "no", published: $("tfPub").checked, ...tmp(),
      rules: [...$("tfRules").querySelectorAll(".rulerow")].map((r) => { const k = r.querySelector(".rk").value; return k === "mountedPts" ? { kind: k, n: +r.querySelector(".rn").value || 0 } : { kind: k, type: r.querySelector(".rt").value, n: +r.querySelector(".rn").value || 0 }; })
        .concat(parseListNums($("tfAllyOnly").value).length ? [{ kind: "allyOnly", lists: parseListNums($("tfAllyOnly").value) }] : [])
        .concat($("tfAlliesIn").checked ? [{ kind: "alliesInList" }] : [])
        .concat($("tfYearReq").checked ? [{ kind: "yearRequired" }] : []) }; };
  // istantanea per la bozza: tutti i campi, anche se non ancora validi
  const draftRow = () => { const row = collectRow(); const nr = document.querySelector("input[name=tfNat]:checked");
    row.country = $("tfCountry").value || null; if (nr) row.national_ranking = nr.value === "1";
    if ($("tfFee")) Object.assign(row, { fee: $("tfFee").value === "" ? null : +$("tfFee").value, fee_early: $("tfFeeEarly").value === "" ? null : +$("tfFeeEarly").value, fee_early_until: $("tfFeeEarlyUntil").value || null,
      fee_link: $("tfFeeLink").value.trim() || null, fee_link_early: $("tfFeeLinkEarly").value.trim() || null, fee_note: $("tfFeeNote").value.trim() || null, team_size: +$("tfTeam").value || null, reminder_days: +$("tfRemind").value });
    if ($("tfDual")) row.dual_lists = $("tfDual").checked; if ($("tfVirt")) { row.virtual = $("tfVirt").checked; row.vdays = +$("tfVDays").value; } return row; };
  let dTimer = null;
  const saveDraft = () => { clearTimeout(dTimer); dTimer = setTimeout(() => { if (!card.isConnected) return;
    try { localStorage.setItem(TDRAFT(t.id), JSON.stringify({ at: Date.now(), row: draftRow() })); } catch (e) {} }, 600); };
  const card = tfBox().firstElementChild; // il riquadro di questo modulo (nuovo a ogni apertura)
  ["input", "change", "click"].forEach((ev) => card.addEventListener(ev, (e) => { if (e.target.closest("#tfSave,#tfCancel,#tfDropDraft")) return; saveDraft(); }));
  fm.on("click", saveDraft);
  if ($("tfDropDraft")) $("tfDropDraft").onclick = () => { dropTDraft(t.id); tourForm(t0, true); };
  $("tfSave").onclick = async () => {
    const row = collectRow();
    // periodo per l'anno dell'esercito: se il modo liste non usa già il periodo, vale quello indicato qui
    if (!(row.list_mode === "period" || row.list_mode === "mixed")) { row.period_from = readYear("tfYFrom"); row.period_to = readYear("tfYTo"); }
    { const nr = document.querySelector("input[name=tfNat]:checked");
      if (!$("tfCountry").value) { toast(T("tCountryNeeded")); $("tfCountry").focus(); return; }
      if (!nr) { toast(T("tNatNeeded")); document.querySelector("input[name=tfNat]").focus(); return; }
      row.country = $("tfCountry").value; row.national_ranking = nr.value === "1"; }
    if (NEWCOLS() || "fee" in t) { const fl = fixUrl($("tfFeeLink").value), fle = fixUrl($("tfFeeLinkEarly").value);
      const fee = $("tfFee").value === "" ? null : Math.max(0, +$("tfFee").value), fe = $("tfFeeEarly").value === "" ? null : Math.max(0, +$("tfFeeEarly").value), feu = $("tfFeeEarlyUntil").value || null;
      if (fl && !payKind(fl)) { toast(T("tFeeLinkBad")); $("tfFeeLink").focus(); return; }
      if (fle && payKind(fle) !== "stripe") { toast(T("tFeeLinkEarlyBad")); $("tfFeeLinkEarly").focus(); return; }
      if (fl && fee == null) { toast(T("tFeeNeeded")); $("tfFee").focus(); return; }
      if (fe != null && fee == null) { toast(T("tFeeNeeded")); $("tfFee").focus(); return; }
      if (fe != null && !feu) { toast(T("tFeeEarlyUntilNeeded")); $("tfFeeEarlyUntil").focus(); return; }
      if (fe != null && $("tfDate").value && feu > $("tfDate").value) { toast(T("tFeeEarlyAfter")); $("tfFeeEarlyUntil").focus(); return; }
      if (fe != null && payKind(fl) === "stripe" && !fle) { toast(T("tFeeStripeEarly")); $("tfFeeLinkEarly").focus(); return; }
      Object.assign(row, { fee_early: fe, fee_early_until: fe != null ? feu : null, fee_link_early: fe != null ? fle || null : null });
      Object.assign(row, { fee, fee_link: fl || null, fee_note: $("tfFeeNote").value.trim() || null,
        team_size: +$("tfTeam").value >= 2 ? Math.min(8, +$("tfTeam").value) : null, reminder_days: +$("tfRemind").value }); }
    if ($("tfDual")) row.dual_lists = $("tfDual").checked;
    if ($("tfVirt")) { row.virtual = $("tfVirt").checked; row.vdays = +$("tfVDays").value; }
    if ($("tfRegInv")) row.reg_invite = $("tfRegInv").checked;
    const regPass = $("tfRegPass") ? $("tfRegPass").value.trim() : "", regPassDel = $("tfRegPassDel") && $("tfRegPassDel").checked;
    if (regPass && regPass.length < 4) { toast(T("tRegPassShort")); $("tfRegPass").focus(); return; }
    if (!row.name) { toast(T("tName") + "?"); return; }
    if (!row.lists_deadline) { toast(T("tDeadlineNeeded")); $("tfDead").focus(); return; }
    if (row.end_date && row.event_date && row.end_date < row.event_date) { toast(T("tEnd") + "?"); return; }
    const q = t.id ? sb.from("tournaments").update(row).eq("id", t.id).select("id").single() : sb.from("tournaments").insert(row).select("id").single();
    const r = await q; if (r.error) { toast(T("error", { e: r.error.message })); return; }
    // password per iscriversi: salvata dal server solo come hash (mai riletta dal sito)
    if (regPass || regPassDel) { const pr = await sb.rpc("adlg_set_reg_password", { p_tournament: r.data.id, p_pass: regPassDel ? "" : regPass }); if (pr.error) { toast(T("error", { e: pr.error.message })); return; } }
    // Staff: si salva solo ciò che è cambiato; i nuovi nominati ricevono un avviso (o un invito a registrarsi).
    const notes = [];
    for (const role of ["checker", "referee"]) {
      const x = STAFF[role];
      if (staffKey(x) === STAFF0[role]) continue;
      const res = await sb.rpc("adlg_set_staff", { p_tournament: r.data.id, p_role: role, p_user: x && x.pick ? x.user_id : null, p_email: x && !x.pick ? x.email : null });
      if (res.error) { toast(T("error", { e: res.error.message })); return; }
      if (!res.data || !res.data.email) continue;
      const inv = await sb.functions.invoke("send-invite", { body: { tournament_id: r.data.id, role, lang: LANG, site: location.origin + location.pathname } }).catch((e) => ({ error: e }));
      const st = inv && inv.data && inv.data.status;
      const who = res.data.registered ? res.data.display_name : res.data.email;
      notes.push(st === "sent" ? T(res.data.registered ? "staffNotified" : "staffInvited", { n: who }) : T("staffMailNot", { n: who }));
    }
    clearTimeout(dTimer); dropTDraft(t.id); toast([T("tSaved"), ...notes].join(" · ")); tfBox().innerHTML = ""; await loadTours(); await loadCheckerTours(); $("navChecker").hidden = !CHECKER_TOURS.length; setupBuilder();
    if (TF_HOST === "adTourForm") renderAdmin(); else renderTournaments();
  };
  tfBox().scrollIntoView({ behavior: "smooth" });
}
// Selettore dello staff: cerca tra gli utenti registrati oppure invita un'email.
function staffPicker(boxId, role, STAFF, nameId) {
  const box = $(boxId), label = role === "checker" ? T("tCheckerL") : T("tRefereeL");
  let timer = null;
  const draw = () => {
    const x = STAFF[role];
    const cur = !x ? `<span class="mut">${T("staffNone")}</span>`
      : x.registered || x.pick ? `<span class="badge ok">✓ ${T("staffRegistered")}</span> <b>${esc(x.name || "")}</b>${x.hint ? ` <span class="mut">${esc(x.hint)}</span>` : ""}`
      : `<span class="badge">✉ ${T("staffPending")}</span> <b>${esc(x.email)}</b> <span class="mut">${T("staffPendingHelp")}</span>`;
    box.innerHTML = `<div class="sphead"><b>${esc(label)}</b> · ${cur} ${x ? `<button type="button" class="lnk" data-sprm>${T("staffRemove")}</button>` : ""}</div>
      <div class="row"><input type="search" class="spq" placeholder="${esc(T("staffSearch"))}" aria-label="${esc(T("staffSearch"))}" autocomplete="off" style="flex:1;min-width:220px"></div>
      <div class="spres" role="listbox"></div>
      <details class="spinv"><summary>${T("staffInviteToggle")}</summary>
        <div class="row"><input type="email" class="spmail" placeholder="nome@esempio.it" style="flex:1;min-width:220px"><button type="button" class="spinvbtn">${T("staffInviteBtn")}</button></div>
        <small class="mut">${T("staffInviteHelp")}</small></details>`;
    box.querySelector("[data-sprm]") && (box.querySelector("[data-sprm]").onclick = () => { STAFF[role] = null; draw(); });
    const q = box.querySelector(".spq"), res = box.querySelector(".spres");
    q.oninput = () => { clearTimeout(timer); const v = q.value.trim(); if (v.length < 2) { res.innerHTML = ""; return; }
      timer = setTimeout(async () => {
        const { data, error } = await sb.rpc("adlg_search_users", { p_q: v });
        if (error) { res.innerHTML = `<p class="mut">${esc(T("error", { e: error.message }))}</p>`; return; }
        res.innerHTML = (data || []).length ? (data || []).map((u, i) => `<button type="button" class="spitem" role="option" data-i="${i}"><b>${esc(u.display_name)}</b>${u.club ? ` · ${esc(u.club)}` : ""}${u.country ? ` · ${esc(u.country)}` : ""} <span class="mut">${esc(u.email_hint)}</span></button>`).join("")
          : `<p class="mut">${T("staffNoResults")}</p>`;
        res.querySelectorAll(".spitem").forEach((b) => (b.onclick = () => { const u = data[+b.dataset.i];
          STAFF[role] = { pick: true, user_id: u.id, name: u.display_name, hint: [u.club, u.email_hint].filter(Boolean).join(" · "), registered: true, email: null };
          if ($(nameId) && !$(nameId).value.trim()) $(nameId).value = u.display_name; draw(); }));
      }, 250); };
    box.querySelector(".spinvbtn").onclick = () => { const m = box.querySelector(".spmail").value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { toast(T("staffBadEmail")); return; }
      STAFF[role] = { pick: false, email: m, registered: false }; draw(); };
  };
  draw();
}
// Contatti dei partecipanti (solo organizzatore del torneo o admin): email, nome, cognome, club o città.
async function tourContacts(tid) {
  const { data, error } = await sb.rpc("adlg_tournament_contacts", { p_tournament: tid });
  return error ? null : new Map((data || []).map((c) => [c.user_id, c]));
}
const contactName = (c) => c ? [c.first_name, c.last_name].filter(Boolean).join(" ") : "";
const contactCell = (c) => !c ? `<span class="mut">—</span>` : `${contactName(c) ? `<b>${esc(contactName(c))}</b><br>` : ""}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>${c.club ? `<div class="mut">${esc(c.club)}</div>` : ""}`;
function contactsCsv(rows, file) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [[T("firstName"), T("lastName"), "Email", T("tgClubCol"), T("player"), T("listCol")].map(q).join(";"), ...rows.map((r) => r.map(q).join(";"))].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function showSubmissions(tid) {
  const t = TOURS.find((x) => x.id === tid);
  const { data, error } = await sb.from("submissions").select("*").eq("tournament_id", tid).order("created_at", { ascending: false });
  if (error) { toast(T("error", { e: error.message })); return; }
  const CT = (await tourContacts(tid)) || new Map();
  tfBox().innerHTML = `<div class="card"><div class="row"><h3 style="margin:0">${T("submissionsT")}: ${esc(t ? t.name : "")}</h3>${CT.size ? `<button id="subCsv">⬇ ${T("contactsCsv")}</button>` : ""}</div>` + (data.length ? `<div class="scrollbox"><table class="st"><thead><tr><th>${T("player")}</th><th>${T("contactsCol")}</th><th>${T("listCol")}</th><th class="n">pt</th><th></th><th>${T("tDate")}</th><th>${T("emailStatus")}</th><th></th></tr></thead><tbody>` +
    data.map((x) => `<tr><td>${esc(x.player_name || "")}</td><td>${contactCell(CT.get(x.user_id))}</td><td>#${x.list_id} ${esc(LISTS[x.list_id] ? listName(LISTS[x.list_id]) : "")}</td><td class="n">${x.total}</td><td><span class="badge ${x.valid ? "ok" : "ko"}">${x.valid ? T("validShort") : T("invalidShort")}</span></td>
      <td class="mut">${new Date(x.created_at).toLocaleString("it-IT", DTNUM)}</td><td>${T("st_" + x.email_status)}${x.email_error ? `<div class="mut">${esc(x.email_error)}</div>` : ""}</td>
      <td><button data-subview="${x.id}">👁 ${T("viewList")}</button><details class="sub"><summary>txt</summary><pre>${esc(x.text_export)}</pre></details></td></tr>`).join("") + `</tbody></table></div>` : `<p class="mut">${T("tNone")}</p>`) + `</div>`;
  if ($("subCsv")) $("subCsv").onclick = () => { const seen = new Set();
    contactsCsv(data.filter((x) => x.user_id && !seen.has(x.user_id) && seen.add(x.user_id)).map((x) => { const c = CT.get(x.user_id) || {}; return [c.first_name, c.last_name, c.email, c.club || x.club, x.player_name, "#" + x.list_id + " " + (LISTS[x.list_id] ? listName(LISTS[x.list_id]) : "")]; }), `contatti-${(t ? t.name : "torneo").replace(/[^\w-]+/g, "_")}.csv`); };
  tfBox().scrollIntoView({ behavior: "smooth" });
}


// =====================================================================
// LIST CHECKER
// =====================================================================
let CHECKER_TOURS = [];
async function loadCheckerTours() {
  CHECKER_TOURS = [];
  if (!session) return;
  const { data } = await sb.rpc("adlg_my_checker_tournaments");
  CHECKER_TOURS = data || [];
}
async function renderChecker() {
  const B = $("checkerBody");
  if (!session) { B.innerHTML = `<p>${T("saveLogin")}</p>`; return; }
  await loadCheckerTours();
  if (!CHECKER_TOURS.length) { B.innerHTML = `<p class="mut">${T("noChecker")}</p>`; return; }
  B.textContent = T("loading");
  const ids_ = CHECKER_TOURS.map((t) => t.id);
  const { data, error } = await sb.from("submissions").select("id,tournament_id,user_id,player_name,list_id,list_no,total,valid,share_token,text_export,review_status,review_note,note_email,email_status,created_at").in("tournament_id", ids_).order("created_at", { ascending: false });
  const { data: unl } = await sb.from("tournament_unlocks").select("tournament_id,user_id").in("tournament_id", ids_).is("used_at", null);
  const isUnl = (x) => (unl || []).some((u) => u.tournament_id === x.tournament_id && u.user_id === x.user_id);
  if (error) { B.textContent = T("error", { e: error.message }); return; }
  const { data: offx } = await sb.from("adlg_offline_lists").select("player_id,file_name,total,valid,text_export").in("tournament_id", ids_);
  OFFX_SAVED = {}; (offx || []).forEach((x) => { OFFX_SAVED[x.player_id] = x; });
  const { data: tps } = await sb.from("tournament_players").select("id,tournament_id,user_id,name,club,list_id,units,dropped,submission_id,list_offline_at,list_offline_by").in("tournament_id", ids_).order("name");
  B.innerHTML = `<p class="mut">${T("latestNote")}</p>` + CHECKER_TOURS.map((t) => {
    const subs = data.filter((x) => x.tournament_id === t.id);
    const seen = new Set(); subs.forEach((x) => { const k = x.user_id + ":" + (t.dual_lists ? x.list_no || 1 : 1); x.latest = !seen.has(k); seen.add(k); });
    const latest = subs.filter((x) => x.latest);
    const ok = latest.filter((x) => x.review_status === "approved").length;
    return `<div class="tcard"><h3>${esc(t.name)} ${t.published ? "" : `<span class="badge">${T("draft")}</span>`}</h3>
      <div class="row mut"><span>📅 ${esc(tourDates(t))}</span><span>📍 ${esc(t.location || "?")}</span><span><b>${T("confirmedOf", { a: ok, n: latest.length })}</b></span>${t.lists_deadline ? `<span>${T(deadlinePassed(t) ? "deadlineClosed" : "deadlineInfo", { d: dtFmt(t.lists_deadline) })}</span>` : ""}</div>
      <label class="row"><input type="checkbox" data-entries="${t.id}" ${t.entries_public ? "checked" : ""}> ${T("publishEntries")}</label>
      <div class="row"><a class="btnlink pri" href="#tgame-${t.id}">🏆 ${T("tgManage")}</a></div>
      ${offlineBox(t, (tps || []).filter((p) => p.tournament_id === t.id), subs)}
      ${subs.length ? `<table class="st"><thead><tr><th>${T("player")}</th><th>${T("listCol")}</th><th class="n">pt</th><th></th><th>${T("tDate")}</th><th>${T("myReview")}</th><th></th></tr></thead><tbody>` +
        subs.map((x) => `<tr style="${x.latest ? "" : "opacity:.45"}"><td>${x.latest ? listLight(x.review_status) + " " : ""}${esc(x.player_name || "")}${t.dual_lists ? ` <span class="badge">${x.list_no === 2 ? "B" : "A"}</span>` : ""}${x.latest ? "" : ` <span class="mut">(${T("older")})</span>`}</td><td>#${x.list_id} ${esc(LISTS[x.list_id] ? listName(LISTS[x.list_id]) : "")}</td><td class="n">${x.total}</td>
          <td><span class="badge ${x.valid ? "ok" : "ko"}">${x.valid ? T("validShort") : T("invalidShort")}</span></td><td class="mut">${new Date(x.created_at).toLocaleString("it-IT", DTNUM)}</td>
          <td><span class="badge ${x.review_status === "approved" ? "ok" : x.review_status === "rejected" ? "ko" : ""}">${T("rv_" + x.review_status)}</span>${x.review_status === "rejected" && x.review_note ? `<div class="rnq small">✏️ ${esc(x.review_note)}</div><div class="mut small">${x.note_email === "sent" ? "✉️ " + T("rnMailed") : x.note_email ? "⚠ " + T("rnMailFail") : ""}</div>` : ""}</td>
          <td class="acts"><div class="row"><button data-subview="${x.id}">👁 ${T("viewList")}</button>
            <button data-review="${x.id}" data-st="approved">${T("approve")}</button><button data-rnote="${x.id}">✏️ ${T("rnAsk")}</button>
            ${x.latest && deadlinePassed(t) ? (isUnl(x) ? `<span class="badge ok">${T("unlockedB")}</span>` : `<button data-unlock="${t.id}|${x.user_id}">🔓 ${T("unlock")}</button>`) : ""}
            <details class="sub"><summary>txt</summary><pre>${esc(x.text_export)}</pre></details></div></td></tr>`).join("") + `</tbody></table>` : `<p class="mut">${T("tNone")}</p>`}
    </div>`;
  }).join("");
}
// iscritti senza lista: il list checker registra la lista ricevuta fuori dal sito (email, carta…) con esercito e unità;
// così il promemoria automatico arriva solo a chi non l'ha davvero mandata
function offlineBox(t, players, subs) {
  const nSent = {}; subs.filter((x) => x.user_id && (!t.dual_lists || x.review_status !== "rejected")).forEach((x) => { (nSent[x.user_id] = nSent[x.user_id] || new Set()).add(x.list_no || 1); });
  const need = t.dual_lists ? 2 : 1;
  const act = players.filter((p) => !p.dropped);
  const off = act.filter((p) => p.list_offline_at);
  const miss = act.filter((p) => !p.list_offline_at && (t.dual_lists || !p.submission_id) && !(p.user_id && (nSent[p.user_id] || new Set()).size >= need));
  if (!off.length && !miss.length) return "";
  const ln = (id) => `#${id} ${esc(LISTS[id] ? listName(LISTS[id]) : "?")}`;
  return `<details class="offl" data-tid="${t.id}"${miss.length ? " open" : ""}><summary><b>${T("offMissing", { n: miss.length })}</b>${off.length ? ` · ${T("offCount", { n: off.length })}` : ""}</summary>
    <p class="mut small">${T("offHelp")}</p>
    ${miss.length ? `<table class="st"><thead><tr><th>${T("player")}</th><th>${T("tgClubCol")}</th><th>${T("offList")}</th><th>${T("offUnits")}</th><th></th></tr></thead><tbody>
      ${miss.map((p) => `<tr data-offrow="${p.id}"><td>${listLight("missing")} ${esc(p.name)}${p.user_id ? "" : ` <span class="mut small">(${T("offNoAcc")})</span>`}</td><td>${esc(p.club || "")}</td>
        <td><input type="number" min="1" max="999" class="offl-l" style="width:5.5em" placeholder="n°" value="${p.list_id || ""}" aria-label="${esc(T("offList"))}"> <span class="offl-n mut small">${p.list_id ? ln(p.list_id) : ""}</span></td>
        <td><input type="number" min="1" max="99" class="offl-u" style="width:4.5em" value="${p.units || ""}" aria-label="${esc(T("offUnits"))}"></td>
        <td><label class="btnlink offxbtn" title="${esc(T("offXlsHelp"))}">📄 ${T("offXls")}<input type="file" accept=".xlsx,.xlsm,.xls,.ods" data-offxls="${p.id}" hidden></label>
          <button data-offsave="${p.id}">📥 ${T("offSave")}</button><div class="offl-x small"></div></td></tr>`).join("")}</tbody></table>` : ""}
    ${off.length ? `<h4>${T("offDoneT")}</h4><table class="st"><tbody>${off.map((p) => `<tr><td>${listLight("offline")} ${esc(p.name)}</td><td>${p.list_id ? ln(p.list_id) : "?"}</td><td class="n">${p.units || "?"} ${T("offUnitsShort")}</td>
        <td class="mut small">${new Date(p.list_offline_at).toLocaleString("it-IT", DTNUM)}${p.list_offline_by ? " · " + esc(p.list_offline_by) : ""}</td><td>${OFFX_SAVED[p.id] ? `<button data-offview="${p.id}">👁 ${T("offView")}</button> ` : ""}<button data-offundo="${p.id}">↩️ ${T("offUndo")}</button></td></tr>`).join("")}</tbody></table>` : ""}
  </details>`;
}
// lista arrivata in Excel (il file classico di ADLG): il sito la converte, compila esercito e unità e la controlla
let OFFX = {}, OFFX_SAVED = {};
function exportTextFor(a, tid) { const keep = [army, armyName]; try { army = JSON.parse(JSON.stringify(a)); army.tournament = tid; armyName = ""; return exportText(); } finally { [army, armyName] = keep; } }
document.addEventListener("change", async (e) => {
  const inp = e.target.closest("[data-offxls]"); if (!inp) return;
  const f = inp.files[0]; inp.value = ""; if (!f) return;
  const tr = inp.closest("tr"), box = tr.querySelector(".offl-x"), pid = inp.dataset.offxls;
  box.textContent = T("loading");
  try {
    await loadXlsx(); if (!window.ADLG_XLSX_IMPORT) await new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "js/xlsximport.js"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
    const r = window.ADLG_XLSX_IMPORT.parseWorkbook(XLSX.read(await f.arrayBuffer()), { LISTS, A });
    if (r.error) { delete OFFX[pid]; box.innerHTML = `<span class="err">${esc(r.error === "noList" ? T("xiNoList", { n: r.id }) : T("xiNoSheet"))}</span>`; return; }
    const tid = tr.closest("details.offl").dataset.tid;
    const t = TOURS.find((x) => x.id === tid) || (CHECKER_TOURS || []).find((x) => x.id === tid) || null; const a = r.army; if (t) a.tournament = t.id;
    const cost = A.armyCost(a, LISTS), units = A.cohesion(a, LISTS).units;
    const errs = (t ? A.tournamentCheck(a, LISTS, t, typeName) : []).concat(A.validate(a, LISTS)).filter((m) => m.level === "err");
    OFFX[pid] = { file_name: f.name, army: a, text_export: exportTextFor(a, t && t.id), total: cost.total, valid: !errs.length };
    tr.querySelector(".offl-l").value = a.list; tr.querySelector(".offl-u").value = units;
    tr.querySelector(".offl-l").dispatchEvent(new Event("input", { bubbles: true }));
    // riepilogo di quello che il sito ha letto: data, alleati, generali; e gli avvisi della conversione
    const gens = a.corps.map((c, i) => `${i + 1}: ${T(c.general.quality)}${c.general.included ? " ★" + T("included") : ""}${c.general.unreliable ? " · " + T("unreliable") : ""}`).join(" / ");
    const allies = a.corps.filter((c) => c.ally).map((c) => `#${c.ally.list} ${esc(LISTS[c.ally.list] ? listName(LISTS[c.ally.list]) : "")}`).join(", ");
    const warns = r.notes.filter((n) => ["xiNoMatch", "xiAllyUnknown", "xiAllyGuess", "xiYearBad", "xiYearOut", "xiNoIncl", "xiNoSpecial", "xiTooMany", "xiRenum"].includes(n.k));
    box.innerHTML = `${errs.length ? "⚠️" : "✅"} ${esc(f.name)} · ${cost.total}/${a.points} pt · ${T("offUnits")}: ${units}${r.approx ? ` · ${T("xlsInApprox", { n: r.approx })}` : ""}
      <br>${T("offXlsDate")}: <b>${a.year != null ? `${Math.abs(a.year)} ${a.year < 0 ? T("bc") : T("ad")}` : "—"}</b> · ${T("offXlsAlly")}: <b>${allies || "—"}</b> · ${T("offXlsGen")}: ${esc(gens)}
      ${warns.length ? `<ul class="warn">${warns.map((n) => `<li>${esc(T(n.k, n.p))}</li>`).join("")}</ul>` : ""}
      ${errs.length ? `<ul class="err">${errs.slice(0, 4).map((m) => `<li>${esc(m.text)}</li>`).join("")}${errs.length > 4 ? `<li>… +${errs.length - 4}</li>` : ""}</ul>` : ` · ${T("offXlsOk")}`}`;
  } catch (err) { delete OFFX[pid]; box.innerHTML = `<span class="err">${esc(T("xiBad", { e: err.message || err }))}</span>`; }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-offview]"); if (!b) return; const x = OFFX_SAVED[b.dataset.offview]; if (!x) return;
  let d = $("offViewDlg"); if (!d) { d = document.createElement("dialog"); d.id = "offViewDlg"; d.className = "dlg"; document.body.appendChild(d); }
  d.innerHTML = `<h3>📄 ${esc(x.file_name || "")}</h3><p class="small">${x.valid ? "✅ " + T("offXlsOk") : "⚠️ " + T("offXlsBad")} · ${x.total ?? "?"} pt</p><pre class="offpre">${esc(x.text_export || "")}</pre><div class="row"><button class="pri" data-offclose>OK</button></div>`;
  d.querySelector("[data-offclose]").onclick = () => d.close(); d.showModal();
});
document.addEventListener("input", (e) => {
  const i = e.target.closest(".offl-l"); if (!i) return; const n = i.parentElement.querySelector(".offl-n"); const L = LISTS[+i.value];
  if (n) n.textContent = L ? `#${i.value} ${listName(L)}` : i.value ? T("offBadList") : "";
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-offsave]"), u = e.target.closest("[data-offundo]"); if (!b && !u) return;
  let patch;
  if (b) { const tr = b.closest("tr"); const l = +tr.querySelector(".offl-l").value, n = +tr.querySelector(".offl-u").value;
    if (!LISTS[l]) return toast(T("offBadList")); if (!(n >= 1 && n <= 99)) return toast(T("offBadUnits"));
    patch = { list_id: l, units: n, list_offline_at: new Date().toISOString(), list_offline_by: (session && session.user.email) || null };
  } else { if (!confirm(T("offUndoAsk"))) return; patch = { list_offline_at: null, list_offline_by: null, list_id: null, units: null }; }
  (b || u).disabled = true;
  const pid = (b || u).dataset[b ? "offsave" : "offundo"];
  const { data: pr, error } = await sb.from("tournament_players").update(patch).eq("id", pid).select("tournament_id").maybeSingle();
  if (error) { (b || u).disabled = false; return toast(T("error", { e: error.message })); }
  // lista convertita dall'Excel: si conserva (visibile solo al list checker)
  if (b && OFFX[pid] && OFFX[pid].army.list === patch.list_id && pr) { const { error: xe } = await sb.from("adlg_offline_lists").upsert({ player_id: pid, tournament_id: pr.tournament_id, ...OFFX[pid] }); if (xe) toast(T("error", { e: xe.message })); delete OFFX[pid]; }
  if (u) await sb.from("adlg_offline_lists").delete().eq("player_id", pid);
  toast(b ? T("offSaved") : T("offUndone")); renderChecker();
});
document.addEventListener("click", async (e) => {
  const u = e.target.closest("[data-unlock]"); if (!u) return;
  const [tid, uid] = u.dataset.unlock.split("|"); u.disabled = true;
  const { error } = await sb.rpc("adlg_unlock_submission", { p_tournament: tid, p_user: uid });
  if (error) { u.disabled = false; return toast(T("error", { e: error.message })); }
  toast(T("unlockDone")); renderChecker();
});
// "Da correggere": il list checker scrive la nota, che il giocatore vede sul sito e riceve via email (in copia al list checker)
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rnote]"); if (!b) return; const tr = b.closest("tr");
  if (tr.nextElementSibling && tr.nextElementSibling.classList.contains("rnedit")) { tr.nextElementSibling.remove(); return; }
  tr.insertAdjacentHTML("afterend", `<tr class="rnedit"><td colspan="7"><label>${T("rnLabel")}<textarea rows="3" maxlength="2000" placeholder="${esc(T("rnPh"))}"></textarea></label>
    <div class="row"><button class="pri" data-rnsend="${b.dataset.rnote}">✉️ ${T("rnSend")}</button><span class="mut">${T("rnSendHelp")}</span></div></td></tr>`);
  tr.nextElementSibling.querySelector("textarea").focus();
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-rnsend]"); if (!b) return;
  const note = b.closest("tr").querySelector("textarea").value.trim(); if (!note) { toast(T("rnEmpty")); return; }
  b.disabled = true;
  const { error } = await sb.rpc("adlg_review_submission", { p_id: b.dataset.rnsend, p_status: "rejected", p_note: note });
  if (error) { b.disabled = false; return toast(T("error", { e: error.message })); }
  const r = await sb.functions.invoke("review-note", { body: { submission_id: b.dataset.rnsend, site: location.origin + location.pathname } });
  toast(r.data && r.data.status === "sent" ? T("rnSentOk") : T("rnSentNoMail"));
  renderChecker();
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-review]"); if (!b) return;
  const { error } = await sb.rpc("adlg_review_submission", { p_id: b.dataset.review, p_status: b.dataset.st });
  if (error) return toast(T("error", { e: error.message }));
  renderChecker();
});
document.addEventListener("change", async (e) => {
  const c = e.target.closest("[data-entries]"); if (!c) return;
  const { error } = await sb.rpc("adlg_set_entries_public", { p_tournament: c.dataset.entries, p_public: c.checked });
  if (error) { c.checked = !c.checked; return toast(T("error", { e: error.message })); }
  await loadTours();
});

// =====================================================================
// ADMIN
// =====================================================================
let pendingNames = null;
async function renderAdmin() {
  const B = $("adminBody");
  if (!(profile && profile.is_admin)) { B.innerHTML = `<p>${T("onlyAdmin")}</p>`; return; }
  const c = await sb.rpc("adlg_admin_counts");
  const k = c.data || {};
  B.innerHTML = `<div class="kpis"><div class="kpi"><b>${k.users ?? "–"}</b>${T("users")}</div><div class="kpi"><b>${k.lists ?? "–"}</b>${T("savedLists")}</div></div>
    <h3>🛟 ${T("supAdminT")}</h3><div id="adSup">${T("loading")}</div>
    <h3>${T("vwTitle")}</h3><div id="adViews">${T("loading")}</div>
    <h3>🤖 ${T("aiUseTitle")}</h3><div id="adAI">${T("loading")}</div>
    <details class="adban"><summary><b>🚩 ${T("bnTitle")}</b></summary><div id="adBan">${T("loading")}</div></details>
    <h3>💾 ${T("dbxTitle")}</h3><div id="adDbx">${T("loading")}</div>
    <h3>💬 ${T("waAdminT")}</h3><div id="adWa">${T("loading")}</div>
    <h3>📥 ${T("xiCheckTitle")}</h3><div id="adImp">${T("loading")}</div>
    <h3>${T("adUsersTitle")}</h3><div id="adUsers">${T("loading")}</div>
    <h3>${T("adminTour")}</h3>
    <table class="st"><tbody>${TOURS.map((t) => `<tr><td><b>${esc(t.name)}</b> ${t.published ? "" : `<span class="badge">${T("draft")}</span>`}</td><td class="mut">${t.event_date ? esc(tourDates(t)) : ""} ${esc(t.location || "")}</td><td class="acts"><div class="row"><button data-tedit="${t.id}">${T("edit")}</button><button data-tsubs="${t.id}">${T("submissionsT")}</button>${tourCloseBtns(t)}<a class="btnlink" href="#tgame-${t.id}">🏆 ${T("tgManage")}</a><button data-tdel="${t.id}">${T("del")}</button></div></td></tr>`).join("")}</tbody></table>
    <div class="row"><button class="pri" id="adNewTour">${T("newTour")}</button></div>
    <div id="adTourForm"></div>
    <h3>${T("xiTitle")}</h3><p class="mut">${T("xiHelp")}</p>
    <div class="row"><label class="pri"><span>📄 ${T("xiFiles")}:</span> <input type="file" id="xiFiles" accept=".xlsx,.xlsm,.xls,.ods" multiple></label>
      <label class="pri"><span>📁 ${T("xiFolder")}:</span> <input type="file" id="xiDir" webkitdirectory directory multiple></label></div>
    <div id="xiPrev"></div>
    <h3>${T("namesTitle")}</h3><p class="mut">${T("namesHelp")}</p>
    <div class="row"><a href="assets/ADLG_nomi_unita_modello.xlsx" download><button type="button">${T("template")}</button></a>
      <button id="adCur">${T("currentNames")}</button>
      <label class="pri"><span>${T("chooseFile")}:</span> <input type="file" id="adFile" accept=".xlsx,.xls,.csv"></label></div>
    <div id="adPrev"></div>`;
  $("adNewTour").onclick = () => tourForm(null);
  renderAdminSupport($("adSup")); renderAdminViews($("adViews"));
  renderAdminAI($("adAI")); renderAdminDropbox($("adDbx"));
  const adb = document.querySelector(".adban"); if (adb) adb.addEventListener("toggle", () => { if (adb.open && !adb.dataset.done) { adb.dataset.done = 1; renderAdminBanners($("adBan")); } });
  renderAdminImports($("adImp"));
  renderAdminWa($("adWa"));
  renderAdminUsers($("adUsers"));
  $("adCur").onclick = async () => { await loadXlsx(); const rows = Object.values(NAMES).map((n) => ({ type_key: n.type_key, EN: n.en || "", IT: n.it || "", FR: n.fr || "", ES: n.es || "", DE: n.de || "" }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Unit names"); XLSX.writeFile(wb, "ADLG_nomi_unita_attuali.xlsx"); };
  $("xiFiles").onchange = (e) => xiPreview([...e.target.files]);
  $("xiDir").onchange = (e) => xiPreview([...e.target.files]);
  $("adFile").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; await loadXlsx(); previewNames(XLSX.read(await f.arrayBuffer())); };
}
// ---------- import di liste già fatte dai fogli Excel ufficiali (solo admin) ----------
let XI = [];
async function xiPreview(files) {
  const box = $("xiPrev");
  files = files.filter((f) => /\.(xlsx|xlsm|xls)$/i.test(f.name) && !/^~\$/.test(f.name));
  if (!files.length) { box.innerHTML = `<p class="mut">${T("xiNone")}</p>`; return; }
  box.innerHTML = `<p class="mut">${T("xiReading", { n: files.length })}</p>`;
  const load = (src) => new Promise((ok, ko) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  await loadXlsx(); if (!window.ADLG_XLSX_IMPORT) await load("js/xlsximport.js");
  XI = [];
  for (const f of files) {
    const name = f.name.replace(/\.(xlsx|xlsm|xls)$/i, "").replace(/_/g, " ").trim();
    const path = f.webkitRelativePath || f.name;
    try {
      const wb = XLSX.read(await f.arrayBuffer());
      const r = window.ADLG_XLSX_IMPORT.parseWorkbook(wb, { LISTS, A });
      if (r.error) { XI.push({ path, name, error: r.error === "noList" ? T("xiNoList", { n: r.id }) : T("xiNoSheet") }); continue; }
      const cost = A.armyCost(r.army, LISTS);
      const errs = A.validate(r.army, LISTS).filter((m) => m.level === "err");
      XI.push({ path, name, ...r, total: cost.total, valid: !errs.length, errs, on: r.imported > 0 });
    } catch (e) { XI.push({ path, name, error: T("xiBad", { e: e.message || e }) }); }
  }
  xiDraw();
}
function xiNote(n) { return T(n.k, n.p); }
function xiDraw() {
  const box = $("xiPrev"); const ok = XI.filter((x) => !x.error);
  box.innerHTML = `<p><b>${T("xiFound", { n: XI.length, k: ok.length })}</b></p>
    <div class="tscroll"><table class="st"><thead><tr><th><input type="checkbox" id="xiAll" ${ok.length && ok.every((x) => x.on) ? "checked" : ""}></th><th>${T("xiFile")}</th><th>${T("xiName")}</th><th>${T("listCol")}</th><th class="n">${T("points")}</th><th class="n">${T("unitsWord")}</th><th>${T("xiCheck")}</th></tr></thead><tbody>
    ${XI.map((x, i) => x.error ? `<tr><td></td><td class="mut">${esc(x.path)}</td><td colspan="5" class="err">⚠ ${esc(x.error)}</td></tr>` :
      `<tr><td><input type="checkbox" data-xi="${i}" ${x.on ? "checked" : ""}></td><td class="mut">${esc(x.path)}</td>
      <td><input type="text" data-xin="${i}" value="${esc(x.name)}" style="min-width:12em"></td>
      <td>#${x.list.id} ${esc(listName(x.list))}${x.notes.some((n) => n.k === "xiRenum") ? `<div class="mut">${T("xiSheetNum", { n: x.notes.find((n) => n.k === "xiRenum").p.a })}</div>` : ""}${x.army.corps.some((c) => c.ally) ? `<div class="mut">${T("allies")}: ${x.army.corps.filter((c) => c.ally).map((c) => "#" + c.ally.list + " " + esc(listName(LISTS[c.ally.list]))).join(", ")}</div>` : ""}</td>
      <td class="n">${x.total}/${x.points}</td><td class="n">${x.imported}/${x.sheetUnits}${x.approx ? `<div class="warn" title="${esc(T("xiApproxHelp"))}">≈ ${x.approx}</div>` : ""}</td>
      <td>${x.valid ? `<span class="ok">${T("valid")}</span>` : `<span class="err">${T("problems", { n: x.errs.length })}</span>`}
        ${x.notes.length || x.errs.length ? `<details><summary class="mut">${T("xiDetails")}</summary><ul>${x.notes.map((n) => `<li>${esc(xiNote(n))}</li>`).join("")}${x.errs.map((m) => `<li class="err">${esc(m.text)}</li>`).join("")}</ul></details>` : ""}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="mut">${T("xiSaveHelp")}</p>
    <div class="row"><button class="pri" id="xiGo" ${ok.some((x) => x.on) ? "" : "disabled"}>${T("xiImport", { n: ok.filter((x) => x.on).length })}</button></div><div id="xiRes"></div>`;
  box.querySelectorAll("[data-xi]").forEach((c) => (c.onchange = () => { XI[+c.dataset.xi].on = c.checked; xiDraw(); }));
  box.querySelectorAll("[data-xin]").forEach((c) => (c.onchange = () => { XI[+c.dataset.xin].name = c.value.trim() || XI[+c.dataset.xin].name; }));
  const all = $("xiAll"); if (all) all.onchange = () => { ok.forEach((x) => (x.on = all.checked)); xiDraw(); };
  $("xiGo").onclick = xiSave;
}
async function xiSave() {
  const todo = XI.filter((x) => !x.error && x.on); if (!todo.length) return;
  $("xiGo").disabled = true; const res = $("xiRes"); let ins = 0, upd = 0; const fails = [];
  const { data: mine } = await sb.from("armylists").select("id,name").eq("owner", session.user.id);
  const byName = new Map((mine || []).map((r) => [r.name, r.id]));
  const keep = army;
  for (const x of todo) {
    let summary = null; try { army = x.army; summary = summaryOf(); } finally { army = keep; }
    const keep = x.notes.filter((n) => ["xiApprox", "xiNoMatch", "xiNoSpecial", "xiAllyUnknown", "xiAllyGuess", "xiYearBad", "xiYearOut", "xiRenum", "xiTooMany", "xiNoIncl"].includes(n.k));
    const row = { name: x.name, list_id: x.list.id, points: x.points, total: x.total, valid: x.valid, data: { army: x.army, importNotes: keep, importFile: x.path, importedAt: new Date().toISOString() }, summary, tournament_id: null };
    const id = byName.get(x.name);
    const r = id ? await sb.from("armylists").update(row).eq("id", id).select("id").single() : await sb.from("armylists").insert(row).select("id").single();
    if (r.error) fails.push(`${x.name}: ${r.error.message}`); else { if (id) upd++; else ins++; byName.set(x.name, r.data.id); x.on = false; }
    res.innerHTML = `<p class="mut">${T("xiSaving", { n: ins + upd + fails.length, m: todo.length })}</p>`;
  }
  xiDraw();
  $("xiRes").innerHTML = `<div class="msg ${fails.length ? "warn" : "ok"}">${T("xiDone", { i: ins, u: upd })} <a href="#mine">${T("xiOpenMine")}</a>${fails.map((f) => `<div class="err">${esc(f)}</div>`).join("")}</div>`;
}
// Iscritti con ultimo accesso (solo admin)
// uso dell'assistente AI (solo admin): richieste e token al giorno, con una stima del costo
// ===== backup dei tornei su Dropbox: collegamento dell'account (admin) =====
const DBX_REDIRECT = () => location.origin + "/dropbox.html";
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// segnalazioni di assistenza: le più recenti in alto, aperte prima; numero con collegamento a WhatsApp
async function renderAdminSupport(box) {
  const { data, error } = await sb.from("adlg_support").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) { box.innerHTML = `<p class="msg err">${esc(error.message)}</p>`; return; }
  const rows = (data || []).sort((a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1));
  const open = rows.filter((r) => r.status === "open").length;
  const K = { bug: "🐞", help: "🙋", idea: "💡" };
  box.innerHTML = `<p class="mut">${T("supAdminHelp", { n: open })}</p>` + (rows.length ? `<div class="suplist">${rows.map((r) => `<div class="supitem ${r.status}">
    <div class="row"><b>${K[r.kind] || ""} ${esc(T("supK_" + r.kind))}</b><span class="mut small">${new Date(r.created_at).toLocaleString(LANG)}</span>${r.status === "open" ? `<span class="badge warn">${T("supOpen")}</span>` : `<span class="badge">${T("supDoneL")}</span>`}</div>
    <p class="supmsg">${esc(r.message)}</p>
    <div class="small"><b>${esc(r.name || T("supAnon"))}</b>${r.email ? ` · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ""}${r.phone ? ` · 📱 <a href="https://wa.me/${esc(String(r.phone).replace(/\D/g, ""))}" target="_blank" rel="noopener">${esc(r.phone)}</a>` : ` · <span class="mut">${T("supNoPhone")}</span>`}</div>
    <div class="small mut">📍 ${esc(r.section || "-")} — <code>${esc(r.page || "")}</code><br>💻 ${esc([r.device, r.os, r.browser, r.screen].filter(Boolean).join(" · "))} · ${esc(r.lang || "")} · ${esc(r.app_version || "")}${r.context ? `<br>🔎 ${esc(r.context)}` : ""}${r.notified ? `<br>🔔 ${esc(r.notified)}` : ""}</div>
    <label class="block small">${T("supAdminNoteL")}<textarea rows="2" maxlength="2000" data-supnote="${r.id}" placeholder="${esc(T("supAdminNotePh"))}">${esc(r.admin_note || "")}</textarea></label>
    <div class="row"><button type="button" data-supsave="${r.id}">💾 ${T("supSaveNote")}</button><button type="button" class="${r.status === "open" ? "pri" : ""}" data-supst="${r.id}" data-to="${r.status === "open" ? "done" : "open"}">${r.status === "open" ? "✓ " + T("supMarkDone") : T("supReopen")}</button><button type="button" data-supdel="${r.id}">${T("del")}</button></div></div>`).join("")}</div>` : `<p class="mut">${T("supNone")}</p>`);
  const noteOf = (id) => { const t = box.querySelector(`[data-supnote="${id}"]`); return t ? t.value.trim() || null : undefined; };
  box.querySelectorAll("[data-supsave]").forEach((b) => (b.onclick = async () => { const { error: e } = await sb.from("adlg_support").update({ admin_note: noteOf(b.dataset.supsave) }).eq("id", b.dataset.supsave); if (e) return toast(e.message); toast(T("supNoteSaved")); }));
  box.querySelectorAll("[data-supst]").forEach((b) => (b.onclick = async () => { const upd = { status: b.dataset.to }; const n = noteOf(b.dataset.supst); if (n !== undefined) upd.admin_note = n; // chiudendo si salva anche il commento
    const { error: e } = await sb.from("adlg_support").update(upd).eq("id", b.dataset.supst); if (e) return toast(e.message); renderAdminSupport(box); }));
  box.querySelectorAll("[data-supdel]").forEach((b) => (b.onclick = async () => { if (!confirm(T("supDelQ"))) return; const { error: e } = await sb.from("adlg_support").delete().eq("id", b.dataset.supdel); if (e) return toast(e.message); renderAdminSupport(box); }));
}
async function renderAdminDropbox(box) {
  if (!box) return;
  // ritorno da Dropbox con il codice di autorizzazione
  let ret = null; try { ret = JSON.parse(sessionStorage.getItem("adlg-dbx-return") || "null"); sessionStorage.removeItem("adlg-dbx-return"); } catch (e) {}
  if (ret) { let pend = null; try { pend = JSON.parse(sessionStorage.getItem("adlg-dbx-pkce") || "null"); sessionStorage.removeItem("adlg-dbx-pkce"); } catch (e) {}
    if (ret.error) toast(T("dbxErr", { e: ret.error }));
    else if (pend && ret.code && ret.state === pend.state) { box.textContent = T("dbxLinking");
      const { data, error } = await sb.functions.invoke("dropbox-backup", { body: { action: "link", app_key: pend.app_key, code: ret.code, verifier: pend.verifier, redirect_uri: DBX_REDIRECT() } });
      toast(error || !data || !data.ok ? T("dbxErr", { e: (data && data.error) || (error && error.message) || "?" }) : T("dbxLinked", { a: data.account || "Dropbox" })); } }
  const { data: st } = await sb.rpc("adlg_dropbox_status");
  box.innerHTML = st && st.linked ? `<p>✅ ${T("dbxOn", { a: esc(st.account || "Dropbox"), d: new Date(st.linked_at).toLocaleString("it-IT", DTNUM) })}</p>
      <p class="mut small">${T("dbxWhat")}</p><button id="dbxUnlink">${T("dbxUnlink")}</button>`
    : `<p>${T("dbxOff")}</p><details open><summary>${T("dbxHowT")}</summary><ol class="small">${T("dbxHow", { r: DBX_REDIRECT() })}</ol></details>
      <div class="row"><label>App key <input id="dbxKey" size="20" autocomplete="off" placeholder="es. a1b2c3d4e5f6g7h"></label><button class="pri" id="dbxLink">🔗 ${T("dbxLink")}</button></div>
      <p class="mut small">${T("dbxWhat")}</p>`;
  if (st && st.linked) { const L = document.createElement("div"); L.id = "dbxList"; box.appendChild(L); renderBackupList(L); }
  if ($("dbxUnlink")) $("dbxUnlink").onclick = async () => { await sb.functions.invoke("dropbox-backup", { body: { action: "unlink" } }); renderAdminDropbox(box); };
  if ($("dbxLink")) $("dbxLink").onclick = async () => {
    const key = $("dbxKey").value.trim(); if (!/^[a-z0-9]{8,30}$/i.test(key)) { toast(T("dbxKeyBad")); return; }
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48))), state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    try { sessionStorage.setItem("adlg-dbx-pkce", JSON.stringify({ verifier, state, app_key: key })); } catch (e) {}
    location.href = "https://www.dropbox.com/oauth2/authorize?" + new URLSearchParams({ client_id: key, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", token_access_type: "offline", redirect_uri: DBX_REDIRECT(), state });
  };
}
// elenco dei backup di tutti i tornei, con il ripristino (solo admin)
async function renderBackupList(box, tid) {
  box.innerHTML = `<h4>${T("bkListT")}</h4><p class="mut">${T("loading")}</p>`;
  let q = sb.from("adlg_backup_log").select("id,tournament_id,round,reason,path,ok,error,created_at,tournaments(name)").order("created_at", { ascending: false }).limit(300);
  if (tid) q = q.eq("tournament_id", tid);
  const { data, error } = await q;
  if (error) { box.innerHTML = `<p class="err">${esc(error.message)}</p>`; return; }
  const rows = data || []; const tours = {}; rows.forEach((r) => (tours[r.tournament_id] = (r.tournaments && r.tournaments.name) || "?"));
  const sel = `<label>${T("bkFilter")} <select id="bkTour"><option value="">${T("bkAll")}</option>${Object.entries(tours).map(([id, n]) => `<option value="${id}"${id === tid ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
  box.innerHTML = `<h4>${T("bkListT")}</h4><p class="mut small">${T("bkListLead")}</p>${rows.length || tid ? sel : ""}
    ${rows.length ? `<table class="st bklist"><thead><tr><th>${T("bkWhen")}</th><th>${T("tournament")}</th><th class="n">${T("tgR")}</th><th>${T("bkWhy")}</th><th></th></tr></thead><tbody>
    ${rows.map((r) => `<tr${r.ok ? "" : ' class="bkerr"'}><td>${new Date(r.created_at).toLocaleString("it-IT", DTNUM)}</td><td>${esc((r.tournaments && r.tournaments.name) || "?")}</td><td class="n">${r.round ?? ""}</td>
      <td>${esc(r.reason || "")}${r.ok ? "" : ` <span class="err small">⚠ ${esc(r.error || "?")}</span>`}${r.path ? `<br><small class="mut">${esc(r.path)}</small>` : ""}</td>
      <td>${r.ok && /\.json$/.test(r.path || "") ? `<button data-bkrestore="${r.id}">↩️ ${T("bkRestore")}</button>` : ""}</td></tr>`).join("")}</tbody></table>` : `<p class="mut">${T("dbxNone")}</p>`}`;
  if ($("bkTour")) $("bkTour").onchange = (e) => renderBackupList(box, e.target.value || null);
  box.querySelectorAll("[data-bkrestore]").forEach((b) => (b.onclick = async () => {
    const r = rows.find((x) => String(x.id) === b.dataset.bkrestore); if (!r) return;
    if (!confirm(T("bkRestoreAsk", { t: (r.tournaments && r.tournaments.name) || "?", d: new Date(r.created_at).toLocaleString("it-IT", DTNUM), n: r.round ?? "" }))) return;
    b.disabled = true; b.textContent = T("bkRestoring");
    const { data: d, error: e } = await sb.functions.invoke("dropbox-backup", { body: { action: "restore", log_id: r.id } });
    if (d && d.status === "ok") toast(T("bkRestored", { p: d.players, g: d.games })); else toast(T("dbxFail", { e: (d && d.error) || (e && e.message) || "?" }));
    renderBackupList(box, tid);
  }));
}
async function renderAdminAI(box) {
  const { data, error } = await sb.rpc("adlg_coach_usage", { p_days: 30 });
  if (error) { box.innerHTML = `<p class="err">${esc(error.message)}</p>`; return; }
  const R = data || []; const sum = (k) => R.reduce((a, r) => a + (+r[k] || 0), 0);
  // prezzo indicativo (Claude Sonnet: ~3 $ per milione di token in ingresso, ~15 $ in uscita); con Gemini gratuito è 0
  const usd = (sum("tokens_in") * 3 + sum("tokens_out") * 15) / 1e6;
  box.innerHTML = R.length ? `<div class="vwkpi"><div><b>${sum("requests")}</b><span>${T("aiReq")}</span></div><div><b>${(sum("tokens_in") / 1000).toFixed(0)}k</b><span>${T("aiTokIn")}</span></div>
      <div><b>${(sum("tokens_out") / 1000).toFixed(0)}k</b><span>${T("aiTokOut")}</span></div><div><b>≈ ${usd.toFixed(2)} $</b><span>${T("aiCost")}</span></div></div>
    <table class="st"><thead><tr><th>${T("aiDay")}</th><th class="n">${T("aiReq")}</th><th class="n">${T("aiUsers")}</th><th class="n">${T("aiTokIn")}</th><th class="n">${T("aiTokOut")}</th></tr></thead><tbody>
    ${R.map((r) => `<tr><td>${new Date(r.day).toLocaleDateString("it-IT", DNUM)}</td><td class="n">${r.requests}</td><td class="n">${r.users}</td><td class="n">${r.tokens_in}</td><td class="n">${r.tokens_out}</td></tr>`).join("")}</tbody></table>
    <p class="mut">${T("aiCostNote")}</p>` : `<p class="mut">${T("aiNone")}</p>`;
}
// liste importate da Excel con voci da controllare (abbinamenti approssimati, righe scartate, alleati non riconosciuti)
async function renderAdminImports(box) {
  const { data, error } = await sb.from("armylists").select("id,name,list_id,total,points,valid,data").eq("owner", session.user.id).not("data->importNotes", "is", null).order("updated_at", { ascending: false }).limit(300);
  if (error) { box.innerHTML = `<p class="err">${esc(error.message)}</p>`; return; }
  const rows = (data || []).filter((r) => (r.data.importNotes || []).length);
  box.innerHTML = rows.length ? `<p class="mut">${T("xiCheckHelp", { n: rows.length })}</p><div class="scrollbox"><table class="st"><thead><tr><th>${T("xiName")}</th><th>${T("listCol")}</th><th class="n">${T("points")}</th><th>${T("xiCheck")}</th><th></th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td><b>${esc(r.name)}</b><div class="mut small">${esc(r.data.importFile || "")}</div></td><td class="bancell">${bannerOf(r.list_id, 26)}#${r.list_id} ${esc(LISTS[r.list_id] ? listName(LISTS[r.list_id]) : "")}</td><td class="n">${r.total}/${r.points}</td>
      <td><ul class="small">${r.data.importNotes.map((n) => `<li>${esc(T(n.k, n.p))}</li>`).join("")}</ul></td><td class="acts"><div class="row"><button data-mopen="${r.id}">${T("open")}</button><button data-xiok="${r.id}">✓ ${T("xiChecked")}</button></div></td></tr>`).join("")}</tbody></table></div>`
    : `<p class="mut">${T("xiCheckNone")}</p>`;
  box.querySelectorAll("[data-xiok]").forEach((b) => (b.onclick = async () => { const r = rows.find((x) => x.id === b.dataset.xiok); const d = { ...r.data }; delete d.importNotes;
    const { error: e2 } = await sb.from("armylists").update({ data: d }).eq("id", r.id); if (e2) return toast(T("error", { e: e2.message })); renderAdminImports(box); }));
}
// Statistiche di visita (solo admin): pagine viste, visitatori, utenti, provenienza
const VW_ROUTES = { home: "navHome", builder: "navBuilder", mine: "navMine", tournaments: "navTour", stats: "navStats", checker: "navChecker", admin: "navAdmin", tgame: "tgManage", table: "vwTable", guida: "guideBtn" };
let VW_DAYS = 30;
async function renderAdminViews(box) {
  box.innerHTML = T("loading");
  const [{ data: V, error }, { data: X }] = await Promise.all([sb.rpc("adlg_admin_views", { p_days: VW_DAYS }), sb.rpc("adlg_admin_views_extra", { p_days: VW_DAYS })]);
  const XT = Object.assign({ countries: [], refUrls: [], recent: [] }, (X && !Array.isArray(X)) ? X : {});
  ["countries", "refUrls", "recent"].forEach((k) => { if (!Array.isArray(XT[k])) XT[k] = []; });
  let dn = null; try { dn = new Intl.DisplayNames([LANG], { type: "region" }); } catch (e) {}
  const ccName = (cc) => !cc || cc === "?" ? T("vwUnknown") : (dn && dn.of(cc)) || cc;
  const ccCell = (cc) => `${cc && cc !== "?" ? flagImg(cc) + " " : ""}${esc(ccName(cc))}`;
  if (error) { box.innerHTML = `<p class="err">${esc(T("error", { e: error.message }))}</p>`; return; }
  const n = (x) => (x || 0).toLocaleString(LANG);
  const rName = (r) => VW_ROUTES[r] ? T(VW_ROUTES[r]).replace(/^[^\p{L}]+/u, "") : r;
  const D = V.daily || [], max = Math.max(1, ...D.map((d) => d.views));
  const W = 720, H = 150, bw = W / Math.max(1, D.length);
  const bars = D.map((d, i) => { const h = Math.round((d.views / max) * (H - 20)), hv = Math.round((d.visitors / max) * (H - 20));
    return `<g><title>${new Date(d.day).toLocaleDateString(DLANG(), { weekday: "short", day: "numeric", month: "short" })}: ${T("vwViewsN", { n: d.views })}, ${T("vwVisitorsN", { n: d.visitors })}, ${T("vwUsersN", { n: d.users })}</title>
      <rect x="${(i * bw + 1).toFixed(1)}" y="${H - 16 - h}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h}" fill="var(--acc)" opacity=".35"/>
      <rect x="${(i * bw + bw * .25).toFixed(1)}" y="${H - 16 - hv}" width="${Math.max(1, bw * .5).toFixed(1)}" height="${hv}" fill="var(--acc)"/></g>`; }).join("");
  const step = Math.ceil(D.length / 8);
  const labels = D.map((d, i) => i % step ? "" : `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 3}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${new Date(d.day).toLocaleDateString(DLANG(), { day: "numeric", month: "numeric" })}</text>`).join("");
  const hmax = Math.max(1, ...(V.hours || []).map((h) => h.views)); const hrs = Array.from({ length: 24 }, (_, h) => ((V.hours || []).find((x) => x.h === h) || {}).views || 0);
  const tbl = (head, rows) => rows.length ? `<table class="st"><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="mut">${T("vwNone")}</p>`;
  box.innerHTML = `<div class="row vwbar">${[7, 30, 90, 365].map((d) => `<button data-vwd="${d}" class="${d === VW_DAYS ? "on" : ""}">${T("vwDays", { n: d })}</button>`).join("")}
      <span class="mut">${V.first ? T("vwSince", { d: new Date(V.first).toLocaleDateString("it-IT", DNUM) }) : ""}</span></div>
    <div class="vwkpi">
      <div><b>${n(V.views)}</b><span>${T("vwViews")}</span></div>
      <div><b>${n(V.visitors)}</b><span>${T("vwVisitors")}</span></div>
      <div><b>${n(V.users)}</b><span>${T("vwUsers")}</span></div>
      <div><b>${n(V.guestVisitors)}</b><span>${T("vwGuests")}</span></div>
      <div><b>${V.mobileShare ?? 0}%</b><span>${T("vwMobile")}</span></div></div>
    <figure class="vwchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("vwDaily"))}">${bars}${labels}</svg>
      <figcaption class="mut"><span class="sw" style="opacity:.35"></span> ${T("vwViews")} &nbsp; <span class="sw"></span> ${T("vwVisitors")}</figcaption></figure>
    <div class="vwgrid">
      <div><h4>${T("vwPages")}</h4>${tbl([T("vwPage"), T("vwViews"), T("vwVisitors")], (V.routes || []).map((r) => [esc(rName(r.route)), n(r.views), n(r.visitors)]))}</div>
      <div><h4>${T("vwTopUsers")}</h4>${tbl([T("player"), T("vwViews"), T("vwDaysActive"), T("vwLast")], (V.topUsers || []).map((u) => [`<b>${esc(u.name || "")}</b>${u.club ? `<div class="mut">${esc(u.club)}</div>` : ""}`, n(u.views), n(u.days), `<span class="mut">${new Date(u.last).toLocaleString(DLANG(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>`]))}</div>
      <div><h4>${T("vwTours")}</h4>${tbl([T("tournament"), T("vwViews"), T("vwVisitors")], (V.tournaments || []).map((t) => [esc(t.name), n(t.views), n(t.visitors)]))}</div>
      <div><h4>${T("vwArmies")}</h4>${tbl([T("listCol"), T("vwViews")], (V.armies || []).map((a) => [`#${a.list} ${esc(LISTS[a.list] ? listName(LISTS[a.list]) : "")}`, n(a.views)]))}</div>
      <div><h4>${T("vwCountries")}</h4>${tbl([T("vwCountry"), T("vwVisitors"), T("vwViews")], XT.countries.map((c) => [ccCell(c.cc), n(c.visitors), n(c.views)]))}</div>
      <div><h4>${T("vwRefs")}</h4>${tbl([T("vwRef"), T("vwViews"), T("vwVisitors")], (V.referrers || []).map((r) => [esc(r.site), n(r.views), n(r.visitors)]))}
        ${XT.refUrls.length ? `<h4>${T("vwRefPages")}</h4>${tbl([T("vwRefPage"), T("vwVisitors")], XT.refUrls.map((r) => [`<a href="https://${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.url)}</a>`, n(r.visitors)]))}` : ""}</div>
      <div><h4>${T("vwLangs")}</h4>${tbl([T("vwLang"), T("vwViews")], (V.langs || []).map((l) => [esc(I.LANGS[l.lang] || l.lang), n(l.views)]))}
        <h4>${T("vwHours")}</h4><div class="vwhours">${hrs.map((v, h) => `<span title="${h}:00 – ${n(v)}" style="height:${Math.round((v / hmax) * 40) + 2}px"></span>`).join("")}</div><div class="vwhl mut"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div></div>
    </div>
    <h4>${T("vwRecent")}</h4><div class="scrollbox"><table class="st vwrecent"><thead><tr><th>${T("vwLast")}</th><th>${T("vwVisitor")}</th><th>${T("vwCountry")}</th><th>${T("vwRef")}</th><th class="n">${T("vwViews")}</th><th>${T("vwPage")}</th><th>${T("vwFirst")}</th></tr></thead><tbody>
      ${XT.recent.map((r) => `<tr><td class="mut">${new Date(r.last).toLocaleString(DLANG(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
        <td>${r.user ? `<b>${esc(r.user)}</b>` : `<span class="mut">${T("vwGuest")} ${esc(r.visitor)}</span>`} ${r.mobile ? "📱" : "💻"} <span class="mut">${esc((r.lang || "").toUpperCase())}</span></td>
        <td>${ccCell(r.country)}</td>
        <td>${r.ref ? `<a href="https://${esc(r.ref)}" target="_blank" rel="noopener noreferrer">${esc(r.ref.length > 48 ? r.ref.slice(0, 47) + "…" : r.ref)}</a>` : `<span class="mut">${T("vwDirect")}</span>`}</td>
        <td class="n">${n(r.views)}</td><td class="mut">${esc((r.pages || "").split(",").map(rName).join(", "))}</td>
        <td class="mut">${new Date(r.first).toLocaleString(DLANG(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td></tr>`).join("") || `<tr><td colspan="7" class="mut">${T("vwNone")}</td></tr>`}
    </tbody></table></div>
    <p class="mut">${T("vwPrivacy")}</p>`;
  box.querySelectorAll("[data-vwd]").forEach((b) => (b.onclick = () => { VW_DAYS = +b.dataset.vwd; renderAdminViews(box); }));
}
// Paese del visitatore: chiesto al server una volta ogni 7 giorni e tenuto nel browser
let CC_P = null;
function visitorCountry() {
  if (CC_P) return CC_P;
  try { const c = JSON.parse(localStorage.getItem("adlg-cc") || "null"); if (c && Date.now() - c.t < 7 * 864e5) return (CC_P = Promise.resolve(c.cc)); } catch (e) {}
  CC_P = sb.functions.invoke("geo-visit").then((r) => { const cc = (r.data && r.data.country) || null; try { localStorage.setItem("adlg-cc", JSON.stringify({ cc, t: Date.now() })); } catch (e) {} return cc; }, () => null);
  return CC_P;
}
// Registra la pagina vista (id visitatore casuale nel browser, nessun IP)
function trackView(view, arg) {
  try {
    let vid = localStorage.getItem("adlg-vid"); if (!vid) { vid = crypto.randomUUID(); localStorage.setItem("adlg-vid", vid); }
    const ref = ["tournaments", "tgame", "stats"].includes(view) && arg ? String(arg).slice(0, 40) : null; // i token dei tavoli non si registrano
    const extRef = document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : null;
    const first = !trackView.done; trackView.done = true;
    visitorCountry().then((cc) => sb.rpc("adlg_track", { p_route: view, p_ref: ref, p_visitor: vid, p_lang: LANG, p_mobile: matchMedia("(max-width: 760px)").matches, p_referrer: first ? extRef : null, p_country: cc }).then(() => {}, () => {}));
  } catch (e) {}
}
async function renderAdminUsers(box) {
  const { data, error } = await sb.rpc("adlg_admin_users");
  if (error) { box.innerHTML = `<p class="msg err">${T("error", { e: error.message })}</p>`; return; }
  const U = data || [], now = Date.now();
  const last = (u) => Math.max(u.last_seen ? Date.parse(u.last_seen) : 0, u.last_sign_in ? Date.parse(u.last_sign_in) : 0);
  const within = (d) => U.filter((u) => last(u) && now - last(u) <= d * 864e5).length;
  const fmt = (t) => (t ? new Date(t).toLocaleString("it-IT", DTNUM) : "");
  const ago = (t) => { if (!t) return `<span class="mut">${T("adNever")}</span>`; const m = Math.round((now - t) / 6e4);
    const rel = m < 60 ? T("adAgoMin", { n: Math.max(1, m) }) : m < 1440 ? T("adAgoH", { n: Math.round(m / 60) }) : T("adAgoD", { n: Math.round(m / 1440) });
    return `${fmt(t)} <span class="mut">(${rel})</span>`; };
  box.innerHTML = `<div class="kpis"><div class="kpi"><b>${within(1)}</b>${T("adActive1")}</div><div class="kpi"><b>${within(7)}</b>${T("adActive7")}</div><div class="kpi"><b>${within(30)}</b>${T("adActive30")}</div></div>
    <div class="scrollbox"><table class="st sortable"><thead><tr><th data-s="t">${T("colPlayer")}</th><th data-s="t">Email</th><th data-s="t">${T("colCountry")}</th><th class="n" data-s="n">${T("colSavedLists")}</th><th class="n" data-s="n">${T("colJoined")}</th><th class="n" data-s="n" data-dir="desc">${T("adLastSeen")}</th><th class="n" data-s="n">${T("adLastLogin")}</th></tr></thead><tbody>` +
    U.map((u) => `<tr><td>${esc(u.player)}${u.is_admin ? ` <span class="badge">admin</span>` : ""}</td><td>${esc(u.email || "")}</td><td>${flagImg(u.country)}${u.country ? esc(regionName(u.country)) : ""}</td><td class="n">${u.n_lists}</td>
      <td class="n" data-v="${u.joined ? Date.parse(u.joined) : 0}">${u.joined ? new Date(u.joined).toLocaleDateString("it-IT", DNUM) : ""}</td>
      <td class="n" data-v="${last(u)}">${ago(last(u))}</td><td class="n" data-v="${u.last_sign_in ? Date.parse(u.last_sign_in) : 0}">${fmt(u.last_sign_in)}</td></tr>`).join("") +
    `</tbody></table></div><p class="mut">${T("adSeenHelp")}</p>`;
}
function loadXlsx() { return window.XLSX ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "js/vendor/xlsx.full.min.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
function previewNames(wb) {
  const ws = wb.Sheets[wb.SheetNames[0]]; const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const hi = rows.findIndex((r) => r.some((c) => /^(type_key|type|tipo)$/i.test(String(c).trim())));
  if (hi < 0) { $("adPrev").innerHTML = `<p class="msg err">type_key?</p>`; return; }
  const head = rows[hi].map((c) => String(c).trim().toLowerCase());
  const col = (n) => head.indexOf(n); const kc = head.findIndex((c) => /^(type_key|type|tipo)$/.test(c));
  const known = new Set(CATALOG.map((c) => c.key.trim())); const changes = []; const unknown = []; let n = 0;
  rows.slice(hi + 1).forEach((r) => {
    const k = String(r[kc] || "").trim(); if (!k) return; n++;
    if (!known.has(k)) { unknown.push(k); return; }
    const cur = NAMES[k] || {}; const rec = { type_key: k };
    let ch = false;
    ["en", "it", "fr", "es", "de"].forEach((L) => { const i = col(L); const v = i >= 0 ? String(r[i] || "").trim() : ""; rec[L] = v || cur[L] || null; if (v && v !== cur[L]) ch = true; });
    if (ch) changes.push(rec);
  });
  pendingNames = changes;
  $("adPrev").innerHTML = `<p><b>${T("preview")}:</b> ${T("rowsRead", { n, c: changes.length, u: unknown.length })}</p>` +
    (unknown.length ? `<p class="mut">${T("unknownTypes")}: ${esc(unknown.slice(0, 20).join(", "))}${unknown.length > 20 ? "…" : ""}</p>` : "") +
    (changes.length ? `<table class="st"><thead><tr><th>type_key</th><th>EN</th><th>IT</th><th>FR</th><th>ES</th><th>DE</th></tr></thead><tbody>${changes.slice(0, 200).map((r) => `<tr><td>${esc(r.type_key)}</td>${["en", "it", "fr", "es", "de"].map((L) => `<td${r[L] !== (NAMES[r.type_key] || {})[L] ? ' style="background:#fff4d6"' : ""}>${esc(r[L] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <div class="row"><button class="pri" id="adSave">${T("saveNames")}</button></div>` : "");
  if (changes.length) $("adSave").onclick = async () => {
    for (let i = 0; i < pendingNames.length; i += 100) {
      const { error } = await sb.from("unit_names").upsert(pendingNames.slice(i, i + 100).map((r) => ({ ...r, updated_at: new Date().toISOString() })));
      if (error) { toast(T("error", { e: error.message })); return; }
    }
    pendingNames.forEach((r) => { NAMES[r.type_key] = { ...(NAMES[r.type_key] || {}), ...r }; });
    toast(T("namesSaved", { n: pendingNames.length })); $("adPrev").innerHTML = ""; pendingNames = null;
  };
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tedit],[data-tsubs],[data-tdel]"); if (!b) return;
  if (b.dataset.tedit) return tourForm(TOURS.find((t) => t.id === b.dataset.tedit));
  if (b.dataset.tsubs) { TF_HOST = "adTourForm"; return showSubmissions(b.dataset.tsubs); }
  if (b.dataset.tdel) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "✓?"; setTimeout(() => { delete b.dataset.sure; b.textContent = T("del"); }, 4000); return; }
    const { error } = await sb.from("tournaments").delete().eq("id", b.dataset.tdel); if (error) return toast(T("error", { e: error.message }));
    toast(T("tDeleted")); await loadTours(); setupBuilder(); renderAdmin(); }
});

// =====================================================================
// NAVIGAZIONE
// =====================================================================
// ---------- pagina iniziale ----------
function renderHome() {
  const B = $("homeBody"); if (!B) return;
  const C = G.CORPS;
  // una linea di battaglia d'esempio: cavalleria sulle ali, leggeri, fanteria al centro, elefante
  const line = [["Light cavalry", C[2]], ["Cavalry", C[2]], ["Light infantry", C[0]], ["Heavy swordsmen", C[0]], ["Heavy swordsmen", C[0]], ["Heavy spearmen", C[0]], ["Elephant", C[1]], ["Bowmen", C[1]], ["Light infantry", C[1]], ["Knight", C[3]], ["Light cavalry", C[3]]]
    .map(([type, col]) => G.glyph({ type }, col, innerWidth < 600 ? 60 : 90, 0, "")).join("");
  const today = new Date().toISOString().slice(0, 10);
  const next = (TOURS || []).filter((t) => t.published !== false && (t.end_date || t.event_date || "9999") >= today).slice(0, 3);
  const steps = [1, 2, 3, 4].map((i) => `<li><h3>${T("hS" + i + "t")}</h3><p>${T("hS" + i)}</p></li>`).join("");
  const feats = [["F1", "Heavy swordsmen"], ["F2", "Knight"], ["F3", "Bowmen"], ["F4", "Light cavalry"]]
    .map(([k, type], i) => `<div class="hfeat">${G.glyph({ type }, C[i % C.length], 56, 0, "")}<div><h3>${T("h" + k + "t")}</h3><p>${T("h" + k)}</p></div></div>`).join("");
  B.innerHTML = `
  <div class="hhero"><div class="wrap">
    <h1>${T("hTitle")}</h1>
    <p class="hlead">${T("hLead")}</p>
    <div class="row hcta"><a class="btn pri" href="#builder">${T("hCtaBuild")}</a>${session ? "" : `<button type="button" class="btn alt" id="hSign">${T("hCtaSign")}</button>`}<a class="btn" href="#tournaments">${T("hCtaTour")}</a></div>
  </div>
  <div class="hline" aria-hidden="true"><div class="hlinein">${line}</div></div></div>
  <div class="wrap hbody">
    <section><h2>${T("hStepsTitle")}</h2><ol class="hsteps">${steps}</ol></section>
    <section><h2>${T("hFeatTitle")}</h2><div class="hfeats">${feats}</div></section>
    <section class="hcols">
      <div class="horg"><h2>${T("hOrgTitle")}</h2><p>${T("hOrg")}</p><p><a class="btn pri" href="#guida">${T("hOrgCta")}</a></p></div>
      <div class="hnext"><h2>${T("hNextTours")}</h2>${next.length ? `<ul>${next.map((t) => `<li><a href="#tournaments-${t.id}"><b>${esc(t.name)}</b></a><span>${esc(tourDates(t))} · ${esc(t.location || "")} · ${t.points} pt</span></li>`).join("")}</ul>` : `<p class="mut">${T("hNoTours")}</p>`}</div>
    </section>
    <footer class="hfoot"><img src="img/logo-fiw.png" alt="" width="44" height="44"><div><b>Federazione Italiana Wargame</b><p class="mut">${T("hCredit")}</p></div></footer>
  </div>`;
  const s = $("hSign"); if (s) s.onclick = () => openAuth("register");
}
document.addEventListener("click", (e) => { const a = e.target.closest("[data-tgo2]"); if (!a) return; const id = a.dataset.tgo2; setTimeout(() => { const c = $("tc-" + id); if (c) { c.scrollIntoView({ behavior: "smooth" }); c.classList.add("hl"); setTimeout(() => c.classList.remove("hl"), 1600); } }, 400); });
// =====================================================================
// TORNEO: GIOCATORI, ABBINAMENTI, RISULTATI E CLASSIFICA
// =====================================================================
var TG = { t: null, org: false, players: [], games: [], reports: [], tab: "rounds", round: 1, draft: null };
const TY = () => window.ADLG_TOURNEY;
function tgOpts(t) { const p = (t && t.pairing) || {}; return { mode: p.mode || "fixed", byePts: p.bye == null ? 60 : +p.bye, rounds: +p.rounds || tgDefaultRounds(t), club: p.club || "day1", clubUntil: +p.clubUntil || 4, clubTop: p.clubTop == null ? 20 : +p.clubTop, public: !!p.public }; }
function tgDefaultRounds(t) { const n = (t.schedule || []).reduce((a, d) => a + (d.games || []).length, 0); return n || 5; }
function tgDay1(t) { const d = (t.schedule || []).filter((x) => (x.games || []).length).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0]; return d ? d.games.length : 3; }
function tgAvoidClub(t, round) { const o = tgOpts(t); return o.club === "always" || o.club === "custom" || (o.club === "day1" && round <= tgDay1(t)); }
// regola "a turni": fino al turno N nessuno incontra il proprio club; dopo, solo i primi M della classifica sono esenti
function tgClubFreeTop(t, round) { const o = tgOpts(t); return o.club === "custom" && round > o.clubUntil ? o.clubTop : 0; }
// ---------- ELO (ranking ufficiale ADLG, tabella adlg_elo aggiornata dalla funzione elo-sync) ----------
let ELO = null, ELO_P = null;
function eloLoad() {
  if (ELO) return Promise.resolve(ELO);
  if (!ELO_P) ELO_P = (async () => {
    const all = [];
    for (let i = 0; i < 20000; i += 1000) {
      const { data, error } = await sb.from("adlg_elo").select("player_no,elo,rank,first_name,last_name,club,country,games,title,updated_at").order("player_no").range(i, i + 999);
      if (error || !data) break; all.push(...data); if (data.length < 1000) break;
    }
    ELO = new Map(all.map((r) => [r.player_no, r]));
    const upd = all.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), "");
    if (!upd || Date.now() - new Date(upd) > 7 * 864e5) sb.functions.invoke("elo-sync", { body: {} }).catch(() => {}); // ranking vecchio: lo aggiorna in sottofondo
    return ELO;
  })();
  return ELO_P;
}
// probabilità di vittoria secondo l'ELO (punteggio atteso: il pareggio vale mezza vittoria)
const eloP = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));
const eloVal = (p) => (!p ? null : p.elo != null ? p.elo : ELO && p.elo_no != null && ELO.get(p.elo_no) ? ELO.get(p.elo_no).elo : null);
const eloTag = (v) => (v ? `<span class="elo" title="ELO ADLG">${v}</span>` : "");
// accanto ai nomi: ID del giocatore nel ranking ufficiale ADLG (art de la guerre), con l'ELO nel suggerimento
// esercito principale del giocatore (mai alleati né unità)
const armyTag = (p) => p && p.list_id && LISTS[p.list_id] ? `<div class="armytag">${bannerOf(p.list_id, 18)}${esc(listName(LISTS[p.list_id]))}</div>` : "";
const idTag = (p) => { const no = p && (p.elo_no || p.player_no); if (!no) return ""; const e = p.elo || (ELO && ELO.get && ELO.get(no) && ELO.get(no).elo); return `<span class="elo adlgid" title="ID ADLG ${no}${e ? " · ELO " + e : ""}">ID ${no}</span>`; };
const eloOdds = (a, b) => { if (!a || !b) return ""; const p = Math.round(eloP(a, b) * 100); return `<small class="eloodds" title="${esc(T("eloOddsHelp"))}">${p}% – ${100 - p}%</small>`; };
const eloLabel = (r) => (r ? `#${r.player_no} ${r.last_name || ""} ${r.first_name || ""} (${r.elo}${r.club ? ", " + r.club : ""})` : "");
const titleCase = (w) => String(w || "").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const eloFullName = (r) => (r ? [r.first_name, titleCase(r.last_name)].filter(Boolean).join(" ") : "");
const eloParse = (v) => { const m = /^#?(\d+)/.exec(String(v || "").trim()); return m ? +m[1] : null; };
function eloDatalist() {
  if ($("eloDL") || !ELO) return;
  const d = document.createElement("datalist"); d.id = "eloDL";
  d.innerHTML = [...ELO.values()].sort((a, b) => (a.last_name || "").localeCompare(b.last_name || "")).map((r) => `<option value="${esc(eloLabel(r))}"></option>`).join("");
  document.body.appendChild(d);
}
// stima combinata: simulazione degli eserciti + ELO dei giocatori (somma dei logit)
const eloCombine = (pSim, pElo) => { const c = (x) => Math.min(0.99, Math.max(0.01, x)); const lg = (x) => Math.log(c(x) / (1 - c(x))); return 1 / (1 + Math.exp(-(lg(pSim) + lg(pElo)))); };

// stendardo tipico dell'esercito (js/banners.js)
const bannerOf = (listId, h = 40, cls = "") => (window.BANNERS && LISTS[listId] ? window.BANNERS.banner(LISTS[listId], h).replace('class="armyban"', `class="armyban ${cls}"`) : "");
const pName = (id) => { const p = TG.players.find((x) => x.id === id); return p ? p.name : "—"; };
const pById = (id) => TG.players.find((x) => x.id === id);
// pannello dell'organizzatore aperto su più telefoni: ogni 15 secondi prende i risultati inseriti dagli altri
let TG_SYNC = 0;
setInterval(async () => {
  if (!TG.org || !TG.t || !location.hash.startsWith("#tgame-") || document.hidden || TG.draft) return;
  const a = document.activeElement; if (a && a.closest && a.closest("#tgameBody") && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return; // non disturba chi sta scrivendo
  const { data, error } = await sb.from("tournament_games").select("*").eq("tournament_id", TG.t.id).order("round").order("table_no");
  if (error || !data) return; TG_SYNC = Date.now();
  const sig = (G) => G.map((g) => g.id + g.updated_at).join("|");
  if (sig(data) !== sig(TG.games)) { const sy = window.scrollY; TG.games = data; tgDraw(); window.scrollTo(0, sy); }
  const st = $("tgSync"); if (st) st.textContent = T("tgSynced", { h: new Date(TG_SYNC).toLocaleTimeString(DLANG(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }) });
}, 15000);
async function tgLoad(id) {
  // chi non organizza vede solo esiti e punti: unità e perdite restano riservate
  if (!TG.org) { const { data, error } = await sb.rpc("adlg_tournament_public", { p_tournament: id }); TG.players = (data && data.players) || []; TG.games = (data && data.games) || []; return error && !/non pubblicato/.test(error.message) ? error : null; }
  const [p, g, r] = await Promise.all([sb.from("tournament_players").select("*").eq("tournament_id", id).order("name"), sb.from("tournament_games").select("*").eq("tournament_id", id).order("round").order("table_no"),
    sb.from("tournament_reports").select("*").eq("tournament_id", id).eq("status", "pending").order("created_at")]);
  TG.players = p.data || []; TG.games = g.data || []; TG.reports = r.data || [];
  TG.ls = {}; sb.rpc("adlg_list_status", { p_tournament: id }).then(({ data }) => { TG.ls = data || {}; document.querySelectorAll(".tgp [data-light]").forEach((el) => { el.outerHTML = listLight(TG.ls[el.dataset.light]); }); const lg = $("tgLights"); if (lg) lg.innerHTML = lightsLegend(TG.players.filter((x) => !x.dropped).map((x) => TG.ls[x.id])); });
  if (TG.dbx == null) sb.rpc("adlg_dropbox_status").then(({ data }) => { TG.dbx = !!(data && data.linked); if (TG.dbx && TG.tab === "standings" && $("tgPane")) tgDraw(); });
  return p.error || g.error;
}
// ===== backup del torneo su Dropbox: a ogni turno completo, a ogni nuovo turno e a richiesta =====
async function tgBackup(reason, round, manual, final) {
  if (!TG.org || !TG.t || !TG.dbx) { if (manual) toast(T("dbxNotLinked")); return; }
  try {
    const o = tgOpts(TG.t); const rows = TY().standings(TG.players, TG.games, { mode: o.mode, byePts: o.byePts });
    const maxR = Math.max(0, ...TG.games.map((g) => g.round));
    const head = ["#", T("player"), "ID", "ELO", T("tgClubCol"), T("listCol"), T("tgPts"), T("tgOppScore"), "W", "D", "L", ...Array.from({ length: maxR }, (_, i) => T("tgR") + (i + 1))];
    const csv = [head].concat(rows.map((r) => [r.rank, r.p.name, r.p.elo_no || "", eloVal(r.p) || "", r.p.club || "", r.p.list_id ? `#${r.p.list_id} ${listName(LISTS[r.p.list_id])}` : "", r.total, r.oppScore, r.W, r.D, r.L,
      ...Array.from({ length: maxR }, (_, i) => { const x = r.rounds[i + 1]; return x ? (x.pending ? "" : x.pts) : ""; })])).map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const standings = rows.map((r) => ({ rank: r.rank, id: r.p.id, name: r.p.name, total: r.total, opp: r.oppScore, W: r.W, D: r.D, L: r.L }));
    // tutti i turni con i punteggi di ogni partita (punti calcolati dal database)
    let pts = {}; try { const { data: pub } = await sb.rpc("adlg_tournament_public", { p_tournament: TG.t.id }); (pub && pub.games || []).forEach((g) => (pts[g.id] = g)); } catch (e) {}
    const pn = (id) => { const p = TG.players.find((x) => x.id === id); return p ? p.name : ""; };
    const res = (r) => r === "W" ? "1-0" : r === "L" ? "0-1" : r === "D" ? "½-½" : "";
    const ghead = [T("tgR"), T("bkTable"), T("player") + " 1", "ID 1", T("player") + " 2", "ID 2", T("bkResult"), T("bkLoss") + " 1", T("bkLoss") + " 2", T("tgPts") + " 1", T("tgPts") + " 2"];
    const games_csv = [ghead].concat([...TG.games].sort((a, b) => a.round - b.round || (a.table_no || 99) - (b.table_no || 99)).map((g) => { const q = pts[g.id] || {};
      const p1 = TG.players.find((x) => x.id === g.p1), p2 = TG.players.find((x) => x.id === g.p2);
      return [g.round, g.table_no || "", pn(g.p1), (p1 && p1.elo_no) || "", g.p2 ? pn(g.p2) : "BYE", (p2 && p2.elo_no) || "", g.p2 ? res(g.r1) : "BYE", q.l1 ?? g.loss1 ?? "", q.l2 ?? g.loss2 ?? "", q.pts1 ?? "", q.pts2 ?? ""]; }))
      .map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    let xlsx_b64 = null;
    try { const load = (src) => new Promise((ok, ko) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = ko; document.head.appendChild(el); });
      if (!window.JSZip) await load("js/vendor/jszip.min.js"); if (!window.ADLG_TOURXLS) await load("js/tourxls.js");
      const { blob } = await window.ADLG_TOURXLS.exportStandings({ t: TG.t, players: rows.map((r) => r.p), games: TG.games, opts: o });
      const bytes = new Uint8Array(await blob.arrayBuffer()); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); xlsx_b64 = btoa(bin);
    } catch (e) { /* senza Excel il backup resta valido */ }
    const { data, error } = await sb.functions.invoke("dropbox-backup", { body: { action: "backup", tournament_id: TG.t.id, round, reason, standings, standings_csv: csv, games_csv, xlsx_b64, final: !!final, force: !!manual || !!final } });
    const st = (data && data.status) || "error";
    if (st === "ok") toast(final ? T("dbxSavedFinal") : T("dbxSaved", { n: round })); else if (st === "unchanged") { if (manual) toast(T("dbxSame")); }
    else if (st === "not_linked") { TG.dbx = false; if (manual) toast(T("dbxNotLinked")); } else toast(T("dbxFail", { e: (data && data.error) || (error && error.message) || "?" }));
    if ($("tgBkInfo")) tgBackupInfo();
  } catch (e) { if (manual) toast(T("dbxFail", { e: e.message || e })); }
}
// torneo chiuso: backup finale con tutti i turni, i punteggi, la classifica e i partecipanti
async function tgBackupFinal(t) {
  try {
    const { data: st } = await sb.rpc("adlg_dropbox_status"); if (!st || !st.linked) return;
    const keep = { t: TG.t, org: TG.org, players: TG.players, games: TG.games, reports: TG.reports, dbx: TG.dbx };
    TG.t = t; TG.org = true; TG.dbx = true; await tgLoad(t.id); TG.dbx = true;
    if (TG.games.length || TG.players.length) await tgBackup(T("dbxReasonFinal"), Math.max(0, ...TG.games.map((g) => g.round)), true, true);
    if (keep.t && keep.t.id !== t.id) Object.assign(TG, keep);
  } catch (e) { toast(T("dbxFail", { e: e.message || e })); }
}
async function tgBackupInfo() {
  const el = $("tgBkInfo"); if (!el || !TG.t) return;
  const { data } = await sb.from("adlg_backup_log").select("round,created_at,ok,error").eq("tournament_id", TG.t.id).order("created_at", { ascending: false }).limit(1);
  const b = data && data[0];
  el.textContent = !b ? T("dbxNone") : b.ok ? T("dbxLast", { n: b.round, d: new Date(b.created_at).toLocaleString("it-IT", DTNUM) }) : T("dbxLastErr", { e: b.error || "?" });
}
// link condivisibili: #tgame-<id> (torneo), #tgame-<id>/classifica, #tgame-<id>/turno-3, #tgame-<id>/abbinamenti
const TG_SUB = { info: "info", classifica: "standings", standings: "standings", turni: "rounds", rounds: "rounds", turno: "rounds", matchup: "matchup" };
function tgPath() { if (!TG.t) return ""; const sub = TG.tab === "info" ? "/info" : TG.tab === "standings" ? "/classifica" : TG.tab === "rounds" && TG.round ? "/turno-" + TG.round : TG.tab === "matchup" ? "/matchup" : ""; return "#tgame-" + TG.t.id + sub; }
function tgSyncHash() { const h = tgPath(); if (h && location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h); }
async function renderTGame(arg) {
  const B = $("tgameBody");
  const sp = String(arg || "").split("/"); arg = sp[0]; const sub = (sp[1] || "").toLowerCase();
  if (session && !(CHECKER_TOURS || []).some((x) => x.id === arg)) await loadCheckerTours();
  const t = (CHECKER_TOURS || []).find((x) => x.id === arg) || TOURS.find((x) => x.id === arg);
  if (!t) { B.innerHTML = `<p class="mut">${T("noTournaments")}</p>`; return; }
  if (!TG.t || TG.t.id !== t.id) { TG.tab = "rounds"; TG.round = null; TG.draft = null; TG.fresh = true; }
  TG.t = t; B.textContent = T("loading");
  TG.org = false; TG.contacts = null;
  if (session) { const r = await sb.rpc("adlg_is_organizer", { p_tournament: t.id }); TG.org = !!r.data; }
  if (TG.org) TG.contacts = await tourContacts(t.id); // null per list checker e arbitro: niente contatti
  const err = await tgLoad(t.id);
  if (err) { B.textContent = T("error", { e: err.message }); return; }
  if (!TG.org && !t.published) { B.innerHTML = `<p class="mut">${T("tgNotPublic")}</p>`; return; }
  const maxR = Math.max(0, ...TG.games.map((g) => g.round));
  if (TG.round == null) TG.round = Math.max(1, maxR);
  if (!sub && TG.fresh) TG.tab = TG.games.length ? "rounds" : "info"; // torneo non ancora iniziato: si apre sulle informazioni
  TG.fresh = false;
  if (sub) { const m = /^turno-(\d+)$/.exec(sub); if (m) { TG.tab = "rounds"; TG.round = Math.min(Math.max(1, +m[1]), Math.max(1, maxR)); } else if (TG_SUB[sub]) TG.tab = TG_SUB[sub]; }
  await eloLoad(); eloDatalist();
  tgDraw();
}
function tgDraw() {
  const t = TG.t, o = tgOpts(t), B = $("tgameBody");
  const tabs = (TG.org ? ["info", "players", "rounds", "standings", "matchup", "settings"] : ["info", "rounds", "standings", "matchup"]);
  if (!tabs.includes(TG.tab)) TG.tab = tabs[0];
  B.innerHTML = `<h2 class="tgtitle">${esc(t.name)}</h2><div class="row tgtools"><a href="#tournaments">← ${T("tg_allTours")}</a><button id="tgFollow" class="${follows()[t.id] ? "on" : ""}">🔔 ${T(follows()[t.id] ? "ntFollowing" : "ntFollow")}</button><a class="btnlink" href="#podio-${t.id}">🥇 ${T("pdOpen")}</a><button id="tgShare">🔗 ${T("shShare")}</button></div>
    ${t.closed ? `<div class="msg tclosed">🏁 ${T("tourClosedInfo")}</div>` : ""}
    ${session && (t.created_by === session.user.id || (profile && profile.is_admin)) ? `<div class="row tgclose">${tourCloseBtns(t)}</div>` : ""}
    <div class="tabs" role="tablist">${tabs.map((k) => `<button role="tab" aria-selected="${TG.tab === k}" class="${TG.tab === k ? "on" : ""}" data-tgtab="${k}">${T("tg_" + k)}</button>`).join("")}</div>
    ${TG.org ? `<p class="mut small tgsync" id="tgSync" aria-live="polite">${T("tgSyncOn")}</p>` : ""}<div id="tgPane"></div>`;
  const P = $("tgPane");
  if (TG.tab === "info") Promise.resolve(renderTournaments(t.id, P)).then(() => tgListsBox(P, t));
  if (TG.tab === "players") tgPlayers(P);
  if (TG.tab === "rounds") tgRounds(P);
  if (TG.tab === "standings") tgStandings(P);
  if (TG.tab === "settings") tgSettings(P);
  if (TG.tab === "matchup") tgMatchup(P);
  $("tgFollow").onclick = async () => { await followToggle(t); tgDraw(); };
  tgSyncHash();
  $("tgShare").onclick = () => shareMenu($("tgShare"), [
    { label: TG.tab === "standings" ? T("shThisStand") : TG.tab === "rounds" ? T("shThisRound", { n: TG.round }) : T("shThisPage"), url: location.origin + location.pathname + tgPath(),
      text: `${t.name} – ${TG.tab === "standings" ? T("tg_standings") : TG.tab === "rounds" ? T("tgRoundN", { n: TG.round }) : T("tg_" + TG.tab)}` },
    { label: T("shStand"), url: location.origin + location.pathname + "#tgame-" + t.id + "/classifica", text: `${t.name} – ${T("tg_standings")}` },
    { label: T("shRounds"), url: location.origin + location.pathname + "#tgame-" + t.id + "/turno-" + TG.round, text: `${t.name} – ${T("tgRoundN", { n: TG.round })}` },
    { label: T("shTour"), url: location.origin + location.pathname + "#tournaments-" + t.id, text: t.name },
  ]);
}
// aggiungi al calendario: Google Calendar o file .ics (Outlook, Apple, qualsiasi calendario)
function tourIcs(t) {
  const d = (x) => x.replace(/-/g, ""); const end = new Date((t.end_date || t.event_date) + "T00:00:00Z"); end.setUTCDate(end.getUTCDate() + 1);
  const e = (x) => String(x || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const url = location.origin + location.pathname + "#tournaments-" + t.id;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ADLG armylist//IT", "BEGIN:VEVENT", `UID:${t.id}@adlg-armylist`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(t.event_date)}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, "")}`, `SUMMARY:${e(t.name)}`, `LOCATION:${e([t.location, t.address].filter(Boolean).join(", "))}`,
    `DESCRIPTION:${e("L'Art de la Guerre – " + url)}`, `URL:${url}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
function tourGcal(t) {
  const end = new Date((t.end_date || t.event_date) + "T00:00:00Z"); end.setUTCDate(end.getUTCDate() + 1);
  const q = new URLSearchParams({ action: "TEMPLATE", text: t.name, dates: t.event_date.replace(/-/g, "") + "/" + end.toISOString().slice(0, 10).replace(/-/g, ""),
    location: [t.location, t.address].filter(Boolean).join(", "), details: location.origin + location.pathname + "#tournaments-" + t.id });
  return "https://calendar.google.com/calendar/render?" + q;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tcal]"); if (!b) return; const t = TOURS.find((x) => x.id === b.dataset.tcal); if (!t || !t.event_date) return;
  document.querySelectorAll(".shmenu, .shbg").forEach((x) => x.remove());
  const m = document.createElement("div"); m.className = "shmenu card"; m.setAttribute("role", "dialog");
  m.innerHTML = `<div class="shitem"><b>📅 ${esc(t.name)}</b><small class="mut">${esc(tourDates(t))}</small><div class="row">
    <a class="btnlink" target="_blank" rel="noopener" href="${esc(tourGcal(t))}">Google Calendar</a><button data-icsdl>📥 ${T("calIcs")}</button></div><p class="mut small">${T("calHelp")}</p></div><button class="shclose" aria-label="${esc(T("close"))}">✕</button>`;
  const bg = document.createElement("div"); bg.className = "shbg"; document.body.append(m, bg); const close = () => { m.remove(); bg.remove(); }; bg.onclick = close;
  m.querySelector(".shclose").onclick = close;
  m.querySelector("[data-icsdl]").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([tourIcs(t)], { type: "text/calendar" }));
    a.download = t.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") + ".ics"; document.body.appendChild(a); a.click(); a.remove(); close(); };
});
// pulsante generico di condivisione (scheda giocatore, club…): data-share="#pagina", data-share-text="testo"
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-share]"); if (!b) return;
  shareMenu(b, [{ label: b.dataset.shareText, url: location.origin + location.pathname + b.dataset.share, text: b.dataset.shareText }]);
});
// social: ogni pulsante apre la pagina di pubblicazione del social con testo e link già compilati.
// Instagram e TikTok non accettano link da fuori: dal telefono si usa "Invia" (condivisione del sistema) o si copia il link.
function socialLinks(it) {
  const u = encodeURIComponent(it.url), t = encodeURIComponent(it.text), tu = encodeURIComponent(it.text + " " + it.url);
  return [["Facebook", "fb", "https://www.facebook.com/sharer/sharer.php?u=" + u],
    ["X", "x", "https://x.com/intent/post?text=" + t + "&url=" + u],
    ["Telegram", "tg", "https://t.me/share/url?url=" + u + "&text=" + t],
    ["LinkedIn", "li", "https://www.linkedin.com/sharing/share-offsite/?url=" + u],
    ["Bluesky", "bs", "https://bsky.app/intent/compose?text=" + tu],
    ["Threads", "th", "https://www.threads.net/intent/post?text=" + tu],
    ["Reddit", "rd", "https://www.reddit.com/submit?url=" + u + "&title=" + t]]
    .map(([n, c, h]) => `<a class="btnlink so so-${c}" target="_blank" rel="noopener" href="${esc(h)}">${n}</a>`).join("");
}
// menu di condivisione: condivisione del telefono, copia del link, WhatsApp, email, social
function shareMenu(anchor, items) {
  document.querySelectorAll(".shmenu, .shbg").forEach((x) => x.remove());
  const m = document.createElement("div"); m.className = "shmenu card";
  m.innerHTML = items.map((it, i) => `<div class="shitem"><b>${esc(LBL(it))}</b><small class="mut">${esc(it.url.replace(/^https?:\/\//, ""))}</small>
    <div class="row">${navigator.share ? `<button data-shnat="${i}">📤 ${T("shSend")}</button>` : ""}<button data-shcopy="${i}">📋 ${T("shCopy")}</button>
    <a class="btnlink wa" target="_blank" rel="noopener" href="${esc("https://wa.me/?text=" + encodeURIComponent(it.text + "\n" + it.url))}">WhatsApp</a>
    <a class="btnlink" href="${esc("mailto:?subject=" + encodeURIComponent(it.text) + "&body=" + encodeURIComponent(it.url))}">✉️ Email</a></div>
    <div class="row social">${socialLinks(it)}</div></div>`).join("") + `<button class="shclose" aria-label="${esc(T("close"))}">✕</button>`;
  m.setAttribute("role", "dialog"); document.body.appendChild(m);
  const bg = document.createElement("div"); bg.className = "shbg"; document.body.appendChild(bg); bg.onclick = () => { m.remove(); bg.remove(); };
  const close = () => { m.remove(); bg.remove(); };
  m.onclick = async (e) => {
    const n = e.target.closest("[data-shnat]"), c = e.target.closest("[data-shcopy]");
    if (e.target.closest(".shclose")) { close(); return; }
    if (n) { const it = items[+n.dataset.shnat]; try { await navigator.share({ title: it.text, text: it.text, url: it.url }); } catch (err) {} }
    if (c) { const it = items[+c.dataset.shcopy]; try { await navigator.clipboard.writeText(it.url); toast(T("shCopied")); } catch (err) { prompt(T("shCopy"), it.url); } }
  };
  document.addEventListener("keydown", function esc1(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc1); } });
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-tgtab]"); if (!b) return; TG.tab = b.dataset.tgtab; tgDraw(); });

// ---- impostazioni ----
function tgSettings(P) {
  const t = TG.t, o = tgOpts(t);
  P.innerHTML = `<form id="tgSet" class="tgform">
    <label>${T("tgMode")}<select name="mode"><option value="fixed" ${o.mode === "fixed" ? "selected" : ""}>${T("tgFixed")}</option><option value="variable" ${o.mode === "variable" ? "selected" : ""}>${T("tgVariable")}</option></select></label>
    <label>${T("tgRounds")}<input type="number" name="rounds" min="1" max="12" value="${o.rounds}"></label>
    <label>${T("tgClub")}<select name="club"><option value="never" ${o.club === "never" ? "selected" : ""}>${T("tgClubNever")}</option><option value="day1" ${o.club === "day1" ? "selected" : ""}>${T("tgClubDay1", { n: tgDay1(t) })}</option><option value="always" ${o.club === "always" ? "selected" : ""}>${T("tgClubAlways")}</option><option value="custom" ${o.club === "custom" ? "selected" : ""}>${T("tgClubCustom")}</option></select></label>
    <div class="row" id="tgClubCustom" ${o.club === "custom" ? "" : "hidden"}><label>${T("tgClubUntil")} <input type="number" name="clubUntil" min="1" max="12" value="${o.clubUntil}" style="width:5em"></label>
      <label>${T("tgClubTop")} <input type="number" name="clubTop" min="0" max="200" value="${o.clubTop}" style="width:5em"></label><small class="mut">${T("tgClubCustomHelp")}</small></div>
    <label>${T("tgBye")}<input type="number" name="bye" min="0" max="200" value="${o.byePts}"><small class="mut">${T("tgByeHelp")}</small></label>
    <p class="mut">${T("tgPublicNote")}</p>
    <p class="mut">${T("tgSetHelp")}</p>
    <div class="row"><button class="pri" type="submit">${T("saveProfile")}</button></div></form>`;
  $("tgSet").club.onchange = () => { $("tgClubCustom").hidden = $("tgSet").club.value !== "custom"; };
  $("tgSet").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    const pairing = { ...(t.pairing || {}), mode: f.mode.value, rounds: +f.rounds.value || 5, club: f.club.value, bye: +f.bye.value };
    if (f.club.value === "custom") { pairing.clubUntil = Math.max(1, +f.clubUntil.value || 4); pairing.clubTop = Math.max(0, +f.clubTop.value || 0); }
    const { error } = await sb.rpc("adlg_set_pairing", { p_tournament: t.id, p_pairing: pairing });
    if (error) return toast(T("error", { e: error.message }));
    t.pairing = pairing; toast(T("tgSaved")); tgDraw();
  };
}

// ---- controllo ID ADLG: l'ID deve appartenere proprio a quel giocatore ----
const nrm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]+/g, " ").trim();
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9; const d = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= n; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[n]; }
// "ok" | "unknown" (ID assente dal ranking) | "other" (ID di un'altra persona): confronta il cognome, con tolleranza per accenti e piccoli errori di battitura
function eloCheck(name, no) {
  if (!no || !ELO) return null; const r = ELO.get(no); if (!r) return "unknown";
  const pt = nrm(name).split(/\s+/).filter((w) => w.length >= 3), last = nrm(r.last_name).split(/\s+/).filter((w) => w.length >= 3), first = nrm(r.first_name).split(/\s+/).filter((w) => w.length >= 2);
  const near = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= (a.length >= 7 ? 2 : 1));
  const surname = last.some((l) => pt.some((w) => near(w, l)));
  const firstOk = !first.length || pt.some((w) => first.some((f) => near(w, f) || f.startsWith(w.slice(0, 3)) || w.startsWith(f.slice(0, 3)) || f.includes(w) || w.includes(f)));
  const glued = last.join("").length >= 4 && nrm(name).replace(/ /g, "").includes(last.join("")); // es. «D'Addino» = «D ADDINO»
  return (surname || glued) && firstOk ? "ok" : "other";
}
const eloWho = (no) => { const r = ELO && ELO.get(no); return r ? `${r.first_name || ""} ${titleCase(r.last_name || "")}`.trim() + (r.club ? ` (${r.club})` : "") : ""; };
// ---- giocatori ----
// semaforo della lista di un iscritto: rosso non ricevuta, giallo ricevuta da approvare (o da correggere), verde ok
function lightKind(st) { return st === "approved" || st === "offline" ? "green" : st === "pending" || st === "rejected" ? "yellow" : st === "missing" || st === "partial" ? "red" : ""; }
function listLight(st, pid) {
  const k = lightKind(st); if (!k) return `<span class="light" data-light="${pid || ""}" aria-hidden="true"></span>`;
  const tip = T("light_" + (st === "offline" ? "offline" : st === "rejected" ? "rejected" : st === "partial" ? "partial" : k));
  return `<span class="light ${k}" role="img" aria-label="${esc(tip)}" title="${esc(tip)}"></span>`;
}
function lightsLegend(list) {
  const n = { red: 0, yellow: 0, green: 0 }; list.forEach((st) => { const k = lightKind(st); if (k) n[k]++; });
  return ["red", "yellow", "green"].map((k) => `<span class="lgd"><span class="light ${k}" aria-hidden="true"></span> ${T("light_" + k)}: <b>${n[k]}</b></span>`).join("");
}
function tgPlayers(P) {
  const o = tgOpts(TG.t), hasGames = (id) => TG.games.some((g) => g.p1 === id || g.p2 === id);
  const bad = TG.players.map((p) => ({ p, c: eloCheck(p.name, p.elo_no) })).filter((x) => x.c === "other" || x.c === "unknown");
  P.innerHTML = `${bad.length ? `<div class="msg err" role="alert"><b>⚠️ ${T("eloBadN", { n: bad.length })}</b><ul>${bad.map(({ p, c }) => `<li>${esc(p.name)}: ${c === "unknown" ? T("eloNotFound", { n: p.elo_no }) : T("eloOther", { n: p.elo_no, w: esc(eloWho(p.elo_no)) })}</li>`).join("")}</ul></div>` : ""}<div class="row"><button class="pri" id="tgImport">${T("tgImport")}</button><button id="tgAdd">${T("tgAdd")}</button><button id="tgEloAuto">🏅 ${T("eloAuto")}</button><span class="mut">${T("tgPlayersN", { n: TG.players.filter((p) => !p.dropped).length })}</span>${TG.contacts ? `<button id="tgCsv">⬇ ${T("contactsCsv")}</button>` : ""}</div>
    <form id="tgAddF" class="card tgaddf" hidden>
      <p class="mut">${T("tgAddHelp")}</p>
      <div class="row"><label>🏅 ${T("eloPick")}<input name="elo" list="eloDL" class="eloin" autocomplete="off"></label></div>
      <div class="row"><label>${T("firstName")}<input name="first" required maxlength="60"></label><label>${T("lastName")}<input name="last" required maxlength="60"></label>
        <label>${T("tgClubCol")}<input name="club" maxlength="80"></label></div>
      <div class="row"><button class="pri" type="submit">${T("tgAdd")}</button><button type="button" id="tgAddX">${T("close")}</button></div>
    </form>
    ${TG.players.some((p) => p.withdraw_req && !p.dropped) ? `<div class="card wdreqs"><b>⏳ ${T("wdReqTitle")}</b><ul>${TG.players.filter((p) => p.withdraw_req && !p.dropped).map((p) => `<li>${esc(p.name)} <span class="mut small">${new Date(p.withdraw_req).toLocaleString("it-IT", DTNUM)}</span>
      <button class="pri small" data-wdok="${p.id}">✓ ${T("wdApprove")}</button><button class="small" data-wdno="${p.id}">✕ ${T("wdReject")}</button></li>`).join("")}</ul><p class="mut small">${T("wdReqHelp")}</p></div>` : ""}
    <p class="mut">${T("tgPlayersHelp")}</p>
    <div class="row lights" id="tgLights">${lightsLegend(TG.players.filter((x) => !x.dropped).map((x) => (TG.ls || {})[x.id]))}</div>
    <div class="wideonly"><table class="st tgp"><thead><tr><th>${T("firstName")} / ${T("lastName")}</th>${TG.contacts ? `<th>${T("contactsCol")}</th>` : ""}<th>${T("tgClubCol")}</th>${TG.t.team_size ? `<th>${T("teamCol")}</th>` : ""}${TG.t.fee != null ? `<th>${T("paidCol")}</th>` : ""}<th>ELO</th><th>${T("listCol")}</th><th class="n">${T("tgUnits")}</th><th class="n">${T("tgAdjust")}</th><th class="n">${T("tgTie")}</th><th>${T("tgDropped")}</th><th></th></tr></thead><tbody>` +
    TG.players.map((p) => `<tr data-pid="${p.id}" class="${p.withdraw_req && !p.dropped ? "wdrow" : ""}"><td class="tgname">${p.dropped ? `<span class="light"></span>` : (TG.ls || {})[p.id] ? listLight(TG.ls[p.id]) : listLight(null, p.id)}<input name="first_name" value="${esc(p.first_name || "")}" maxlength="60" placeholder="${esc(T("firstName"))}" class="${p.first_name ? "" : "warnin"}" title="${p.first_name ? "" : esc(T("tgNameFull"))}"><input name="last_name" value="${esc(p.last_name || "")}" maxlength="60" placeholder="${esc(T("lastName"))}"></td>${TG.contacts ? `<td class="contact">${contactCell(TG.contacts.get(p.user_id))}</td>` : ""}<td><input name="club" value="${esc(p.club || "")}" maxlength="80"></td>
      ${TG.t.team_size ? `<td><input name="team" value="${esc(p.team || "")}" maxlength="60" style="width:9em"></td>` : ""}${TG.t.fee != null ? `<td class="n paidcell"><input type="checkbox" name="paid" ${p.paid ? "checked" : ""} aria-label="${esc(T("paidCol"))}"><input name="paid_amount" type="number" min="0" step="0.5" class="num" value="${p.paid_amount ?? ""}" placeholder="${feeNow(TG.t) ?? ""}" aria-label="${esc(T("paidAmt"))}" title="${esc(T("paidAmt"))}"></td>` : ""}
      <td class="elocell${["other", "unknown"].includes(eloCheck(p.name, p.elo_no)) ? " elobad" : ""}" ${eloCheck(p.name, p.elo_no) === "other" ? `title="${esc(T("eloOther", { n: p.elo_no, w: eloWho(p.elo_no) }))}"` : ""}><input name="elo" list="eloDL" class="eloin" value="${esc(eloLabel(ELO && ELO.get(p.elo_no)))}" placeholder="${esc(T("eloPick"))}" title="${esc(T(p.elo_manual ? "eloManual" : "eloAutoHint"))}">${p.elo_no && !p.elo_manual ? `<small class="mut">${T("eloAutoTag")}</small>` : ""}</td>
      <td class="bancell">${p.list_id ? bannerOf(p.list_id, 24) : ""}<select name="list_id"><option value="">—</option>${ids.map((i) => `<option value="${i}" ${p.list_id === i ? "selected" : ""}>${i} – ${esc(listName(LISTS[i]))}</option>`).join("")}</select></td>
      <td class="n"><input name="units" type="number" min="1" max="99" value="${p.units ?? ""}" class="num"></td><td class="n"><input name="adjust" type="number" value="${p.adjust || 0}" class="num"></td>
      <td class="n"><input name="tiebreak" type="number" min="1" value="${p.tiebreak ?? ""}" class="num"></td><td><input type="checkbox" name="dropped" ${p.dropped ? "checked" : ""} aria-label="${T("tgDropped")}"></td>
      <td>${hasGames(p.id) ? (p.dropped ? "" : `<button class="lnk" data-tgdrop="${p.id}" title="${esc(T("tgDropHelp"))}">${T("tgDropBtn")}</button>`) : `<button class="lnk" data-tgdel="${p.id}" data-name="${esc(p.name)}">${T("del")}</button>`}
        ${profile && profile.is_admin && (p.user_id || p.submission_id) ? `<button class="lnk" data-tgresend="${p.id}" data-name="${esc(p.name)}" title="${esc(T("tgResendHelp"))}">📧 ${T("tgResend")}</button>` : ""}</td></tr>`).join("") + `</tbody></table></div>`;
  $("tgImport").onclick = tgImport;
  $("tgEloAuto").onclick = async () => { const { data, error } = await sb.rpc("adlg_elo_rematch_tournament", { p_tournament: TG.t.id }); if (error) return toast(T("error", { e: error.message })); toast(T("eloMatched", { n: data || 0, t: TG.players.length })); await tgLoad(TG.t.id); tgDraw(); };
  if ($("tgCsv")) $("tgCsv").onclick = () => contactsCsv(TG.players.filter((p) => !p.dropped).map((p) => { const c = TG.contacts.get(p.user_id) || {};
    return [c.first_name, c.last_name, c.email, c.club || p.club, p.name, p.list_id ? "#" + p.list_id + " " + (LISTS[p.list_id] ? listName(LISTS[p.list_id]) : "") : ""]; }), `contatti-${TG.t.name.replace(/[^\w-]+/g, "_")}.csv`);
  const F = $("tgAddF");
  $("tgAdd").onclick = () => { F.hidden = false; F.elo.focus(); F.scrollIntoView({ block: "nearest" }); };
  $("tgAddX").onclick = () => { F.reset(); F.hidden = true; };
  F.elo.onchange = () => { const r = ELO && ELO.get(eloParse(F.elo.value)); if (!r) return; F.first.value = r.first_name || ""; F.last.value = titleCase(r.last_name); if (!F.club.value) F.club.value = r.club || ""; };
  F.onsubmit = async (e) => {
    e.preventDefault();
    const name = (F.first.value.trim() + " " + F.last.value.trim()).trim(), no = eloParse(F.elo.value);
    if (!F.first.value.trim() || !F.last.value.trim()) return toast(T("tgNameFull"));
    if (F.elo.value.trim() && (!no || !ELO.get(no))) return toast(T("eloBad"));
    if (no && eloCheck(name, no) === "other" && F.dataset.okOther !== String(no)) { F.dataset.okOther = String(no); return toast(T("eloOtherConfirm", { n: no, w: eloWho(no), p: name })); }
    delete F.dataset.okOther;
    const row = { tournament_id: TG.t.id, name, first_name: F.first.value.trim(), last_name: F.last.value.trim(), club: F.club.value.trim() || null, units: null };
    if (no) Object.assign(row, { elo_no: no, elo_manual: true });
    const { data, error } = await sb.from("tournament_players").insert(row).select("id").maybeSingle();
    if (error) return toast(T("error", { e: error.message }));
    toast(T("tgAdded", { n: name })); await tgLoad(TG.t.id); tgDraw();
    const tr = data && document.querySelector(`tr[data-pid="${data.id}"]`); if (tr) { tr.classList.add("newrow"); tr.scrollIntoView({ block: "center" }); }
    if ($("tgAddF")) { $("tgAddF").hidden = false; $("tgAddF").elo.focus(); } // pronto per il prossimo
  };
  P.querySelectorAll("tr[data-pid] input, tr[data-pid] select").forEach((el) => (el.onchange = async () => {
    const tr = el.closest("tr"), id = tr.dataset.pid, k = el.name;
    let v = el.type === "checkbox" ? el.checked : el.value.trim();
    if (k === "elo") {
      const no = eloParse(v); if (v && (!no || !ELO.get(no))) return toast(T("eloBad"));
      const p0 = pById(id), upd = { elo_no: no, elo_manual: true };
      if (no && p0 && !p0.first_name) { const r = ELO.get(no); upd.first_name = r.first_name; upd.last_name = p0.last_name || titleCase(r.last_name); } // mancava il nome: lo prende dal ranking
      const { error } = await sb.from("tournament_players").update(upd).eq("id", id);
      if (error) return toast(T("error", { e: error.message }));
      const p = pById(id); if (p) Object.assign(p, upd);
      if (upd.first_name) { const ni = tr.querySelector("[name=first_name]"); ni.value = upd.first_name; ni.classList.remove("warnin"); ni.title = ""; tr.querySelector("[name=last_name]").value = upd.last_name || ""; if (p) p.name = (upd.first_name + " " + (upd.last_name || "")).trim(); } el.value = eloLabel(ELO.get(no)); el.classList.add("saved"); setTimeout(() => el.classList.remove("saved"), 800); return;
    }
    if (["units", "adjust", "tiebreak", "list_id"].includes(k)) v = v === "" ? (k === "adjust" ? 0 : null) : +v;
    if (k === "team") v = v || null;
    if (k === "paid") { const p = pById(id); const amtIn = tr.querySelector("[name=paid_amount]");
      const amt = v ? (p && p.paid_amount != null ? p.paid_amount : feeNow(TG.t)) : null; // spuntato: importo del giorno, se l'organizzatore non l'ha già scritto
      const { error } = await sb.from("tournament_players").update({ paid: v, paid_at: v ? new Date().toISOString() : null, paid_amount: amt }).eq("id", id); if (error) return toast(T("error", { e: error.message }));
      if (p) { p.paid = v; p.paid_amount = amt; } if (amtIn) amtIn.value = amt ?? ""; el.classList.add("saved"); setTimeout(() => el.classList.remove("saved"), 800); return; }
    if (k === "paid_amount") v = v === "" ? null : Math.max(0, +v);
    if (k === "last_name" && !v) { el.value = (pById(id) || {}).last_name || ""; return toast(T("tgNameReq")); }
    const { data: up, error } = await sb.from("tournament_players").update({ [k]: v }).eq("id", id).select("name,first_name,last_name,elo_no,elo_manual").maybeSingle();
    if (error) return toast(T("error", { e: error.message }));
    const p = pById(id); if (p) { p[k] = v; if (up) Object.assign(p, up); }
    if (k === "first_name") el.classList.toggle("warnin", !v);
    if ((k === "first_name" || k === "last_name" || k === "club") && up) { const ei = tr.querySelector("[name=elo]"); if (ei) ei.value = eloLabel(ELO && ELO.get(up.elo_no)); }
    el.classList.add("saved"); setTimeout(() => el.classList.remove("saved"), 800);
  }));
  P.querySelectorAll("[data-wdok],[data-wdno]").forEach((b) => (b.onclick = async () => { b.disabled = true;
    const { error } = await sb.rpc("adlg_withdraw_decide", { p_player: b.dataset.wdok || b.dataset.wdno, p_ok: !!b.dataset.wdok });
    if (error) { b.disabled = false; return toast(T("error", { e: error.message })); } toast(T(b.dataset.wdok ? "wdApproved" : "wdRejected")); await tgLoad(TG.t.id); tgDraw(); }));
  // admin: rimanda al list checker l'ultima lista dell'iscritto, con il foglio Excel (l'admin non ne vede il contenuto)
  P.querySelectorAll("[data-tgdrop]").forEach((b) => (b.onclick = async () => { if (!confirm(T("tgDropAsk"))) return;
    const { error } = await sb.from("tournament_players").update({ dropped: true, withdraw_req: null }).eq("id", b.dataset.tgdrop); if (error) return toast(T("error", { e: error.message })); await tgLoad(TG.t.id); tgDraw(); }));
  P.querySelectorAll("[data-tgdel]").forEach((b) => (b.onclick = async () => { if (!confirm(T("tgDelAsk", { n: b.dataset.name || "" }))) return; const { error } = await sb.from("tournament_players").delete().eq("id", b.dataset.tgdel); if (error) return toast(T("error", { e: error.message })); await tgLoad(TG.t.id); tgDraw(); }));
}
async function tgImport() {
  const { data, error } = await sb.rpc("adlg_tournament_roster", { p_tournament: TG.t.id });
  if (error) return toast(T("error", { e: error.message }));
  const have = new Set(TG.players.map((p) => p.user_id).filter(Boolean));
  const rows = (data || []).filter((x) => !have.has(x.user_id)).map((x) => {
    let units = x.units ?? null; try { if (units == null && x.data && x.data.army) units = A.cohesion(x.data.army, LISTS).breakPoint; } catch (e) {}
    return { tournament_id: TG.t.id, user_id: x.user_id, submission_id: x.submission_id, name: x.player_name || "—", club: x.club || null, list_id: x.list_id, units };
  });
  if (!rows.length) return toast(T("tgImportNone"));
  const r = await sb.from("tournament_players").insert(rows);
  if (r.error) return toast(T("error", { e: r.error.message }));
  toast(T("tgImported", { n: rows.length })); await tgLoad(TG.t.id); tgDraw();
}

// ---- turni: abbinamenti e risultati ----
function tgRounds(P) {
  const t = TG.t, o = tgOpts(t); const R = TG.round;
  const rg = TG.games.filter((g) => g.round === R);
  const maxR = Math.max(0, ...TG.games.map((g) => g.round));
  const roundBtns = Array.from({ length: Math.max(o.rounds, maxR) }, (_, i) => i + 1).map((n) => `<button class="${n === R ? "on" : ""}" data-tground="${n}" ${!TG.org && !TG.games.some((g) => g.round === n) ? "disabled" : ""}>${T("tgRoundN", { n })}</button>`).join("");
  let h = `<div class="tabs sub">${roundBtns}</div>`;
  if (!rg.length) {
    if (!TG.org) { P.innerHTML = h + `<p class="mut">${T("tgNoPairings")}</p>`; return; }
    const prevDone = R === 1 || TG.games.filter((g) => g.round === R - 1 && g.p2).every((g) => g.r1);
    const canPair = R === 1 || TG.games.some((g) => g.round === R - 1);
    h += canPair ? `<p>${tgAvoidClub(t, R) ? (tgClubFreeTop(t, R) ? T("tgAvoidTop", { n: tgClubFreeTop(t, R) }) : T("tgAvoidOn")) : T("tgAvoidOff")}</p>${prevDone ? "" : `<p class="msg warn">${T("tgPrevOpen")}</p>`}
      <div class="row"><button class="pri" id="tgPair">${T("tgPairBtn", { n: R })}</button></div><div id="tgDraft"></div>` : `<p class="mut">${T("tgPairPrev")}</p>`;
    P.innerHTML = h;
    if ($("tgPair")) $("tgPair").onclick = async () => {
      await tgLoad(t.id); // dati aggiornati: risultati inseriti dall'altro arbitro
      if (TG.games.some((g) => g.round === R)) { toast(T("tgRoundExists", { n: R })); tgDraw(); return; }
      if (R > 1 && TG.games.some((g) => g.round === R - 1 && g.p2 && !g.r1)) { toast(T("tgPrevOpenNow", { n: R - 1 })); tgDraw(); return; }
      const active = TG.players.filter((p) => !p.dropped);
      if (active.length < 2) return toast(T("tgFewPlayers"));
      const r = TY().pair(TG.players, TG.games, R, { avoidClub: tgAvoidClub(t, R), clubFreeTop: tgClubFreeTop(t, R), byePts: o.byePts, mode: o.mode });
      TG.draft = r.games.map((g) => ({ ...g })); TG.draftRelaxed = r.relaxed; tgDraftDraw();
    };
    if (TG.draft && TG.draft.round === R) tgDraftDraw();
    return;
  }
  // risultati
  const S = {}; TG.players.forEach((p) => (S[p.id] = p));
  const opts = { mode: o.mode, byePts: o.byePts };
  const pts = (g, sd) => { if (!g.p2) return g.bye_pts != null ? g.bye_pts : o.byePts; if (!g.r1) return ""; const pre = sd === 1 ? g.pts1 : g.pts2; if (pre != null) return pre; const v = TY().view(g, sd, S, opts); return TY().points(v.res, v.ownU, v.ownL, v.oppU, v.oppL); };
  const org = TG.org, nCols = (o.mode === "variable" && org ? 2 : 0) + 2 + 4;
  const chk = TY().checkPairs(rg, TG.players, TG.games, R);
  const num = (g, k, dis) => dis ? `<span class="tgv">${g[k] ?? ""}</span>` : `<input type="number" class="num" min="0" max="99" data-gk="${k}" value="${g[k] ?? ""}">`;
  // perdite in sola lettura: perse / unità dell'esercito (a risultato non ancora inserito, quelle segnate durante la partita)
  const lossTxt = (g, sd) => { const l = g.r1 ? g["l" + sd] : g.live && g.live["loss" + sd]; const u = TG.org ? g["u" + sd] : null; return l == null ? "" : `<span class="tgv">${l}${u ? `<small class="mut">/${u}</small>` : ""}</span>${!g.r1 ? ` <small class="mut">${T("lvLive")}</small>` : ""}`; };
  const resTxt = (g) => !g.r1 ? `<span class="mut">—</span>` : `<b>${g.r1 === "W" ? T("tgWin1") : g.r1 === "L" ? T("tgWin2") : T("oddsDraw")}</b><div class="tgsc">${pts(g, 1)} – ${pts(g, 2)}</div>`;
  const pend = TG.org ? TG.reports.filter((x) => rg.some((g) => g.id === x.game_id)) : [];
  h += `<div class="row tgtools">${timerHtml(t, R)}${TG.org ? `<label>${T("tmMinutes")} <input type="number" id="tmMin" min="10" max="300" step="5" value="${(t.pairing && t.pairing.timer && t.pairing.timer.minutes) || 150}" style="width:5em"></label>
    <label class="chk tmvar" title="${esc(T("tmVarHelp"))}"><input type="checkbox" id="tmVar" ${t.pairing && t.pairing.timer && t.pairing.timer.variable ? "checked" : ""}> 🎲 ${T("tmVar")}</label>
    <button id="tmStart">⏱ ${T("tmStart")}</button>${t.pairing && t.pairing.timer ? `<button id="tmStop">${T("tmStop")}</button>` : ""}<button id="tgNotify">✉ ${T("ntBtn")}</button>` : ""}</div>`;
  h += `<div class="row">${TG.org ? `<button id="tgQr">▦ ${T("tbQrBtn")}</button>${pend.length ? `<span class="badge warn">📩 ${T("tbPending", { n: pend.length })}</span>` : ""}<button id="tgPrint">${T("tgPrint")}</button>${rg.every((g) => !g.r1) ? `<button id="tgUnpair">${T("tgUnpair")}</button>` : ""}` : ""}<span class="mut">${org ? T("tgResHelp") : ""}</span></div>
    <div class="wideonly"><table class="st tgr"><thead><tr><th class="n">${T("bkTable")}</th><th>${T("player")} 1</th><th>${T("bkResult")}</th><th>${T("player")} 2</th>
      ${o.mode === "variable" && org ? `<th class="n">${T("tgUnits")} 1</th><th class="n">${T("tgUnits")} 2</th>` : ""}<th class="n">${T("tgLoss")} 1</th><th class="n">${T("tgLoss")} 2</th>
      <th class="n">${T("tgGenLost")} 1</th><th class="n">${T("tgGenLost")} 2</th><th>${T("tgCampLost")} 1</th><th>${T("tgCampLost")} 2</th><th class="n">${T("tgPts")} 1</th><th class="n">${T("tgPts")} 2</th></tr></thead><tbody>` +
    rg.map((g, i) => { const dis = !TG.org; const c = chk[i]; const iss = TY().issues(g, S, opts);
      const warn = org ? [c.rematch ? T("tgRematch") : "", c.sameClub ? T("tgSameClub") : "", c.dup ? T("tgDup") : ""].filter(Boolean).join(" · ") : "";
      if (!g.p2) return `<tr data-gid="${g.id}"><td class="n">–</td><td>${esc(pName(g.p1))}${armyTag(pById(g.p1))}</td><td colspan="${nCols + 2}" class="mut">${T("tgByeRow")}</td>
        <td class="n">${org ? `<input type="number" class="num" min="0" max="200" data-gk="bye_pts" value="${g.bye_pts ?? o.byePts}" aria-label="${T("tgByePts")}" title="${T("tgByePts")}">` : `<b>${pts(g, 1)}</b>`}</td><td></td></tr>`;
      return `<tr data-gid="${g.id}" class="${org && iss.length && g.r1 ? "warnrow" : ""}"><td class="n">${g.table_no ?? ""}</td><td>${playerLink(pById(g.p1), esc(pName(g.p1)))} ${idTag(pById(g.p1))}${armyTag(pById(g.p1))}${pById(g.p1) && pById(g.p1).club ? `<br><small class="mut">${esc(pById(g.p1).club)}</small>` : ""}</td>
        <td>${dis ? resTxt(g) : `<select data-gk="r1" ><option value="">—</option><option value="W" ${g.r1 === "W" ? "selected" : ""}>${T("tgWin1")}</option><option value="D" ${g.r1 === "D" ? "selected" : ""}>${T("oddsDraw")}</option><option value="L" ${g.r1 === "L" ? "selected" : ""}>${T("tgWin2")}</option></select>`}<br>${eloOdds(eloVal(pById(g.p1)), eloVal(pById(g.p2)))}${org && g.p2 && !g.r1 ? `<div class="lvref">${[1, 2].map((k) => `<span>${esc((pById(k === 1 ? g.p1 : g.p2) || {}).name || "")}: <button type="button" data-lvg="${g.id}|${k}|-1">−</button><b>${(g.live && g.live["loss" + k]) || 0}</b><button type="button" data-lvg="${g.id}|${k}|1">+</button></span>`).join("")}${g.live ? `<small class="mut">${T("coTurnN")} ${g.live.turn || 1}</small>` : ""}</div>` : ""}${warn ? `<br><small class="bad">${warn}</small>` : ""}</td>
        <td>${playerLink(pById(g.p2), esc(pName(g.p2)))} ${idTag(pById(g.p2))}${armyTag(pById(g.p2))}${pById(g.p2) && pById(g.p2).club ? `<br><small class="mut">${esc(pById(g.p2).club)}</small>` : ""}</td>
        ${o.mode === "variable" && org ? `<td class="n">${num(g, "units1", dis)}</td><td class="n">${num(g, "units2", dis)}</td>` : ""}
        ${org ? `<td class="n">${num(g, "loss1", dis)}</td><td class="n">${num(g, "loss2", dis)}</td>` : `<td class="n">${lossTxt(g, 1)}</td><td class="n">${lossTxt(g, 2)}</td>`}<td class="n">${num(g, "gen1", dis)}</td><td class="n">${num(g, "gen2", dis)}</td>
        <td>${dis ? (g.camp1 ? "✓" : "") : `<input type="checkbox" data-gk="camp1" ${g.camp1 ? "checked" : ""} aria-label="${T("tgCampLost")} 1">`}</td><td>${dis ? (g.camp2 ? "✓" : "") : `<input type="checkbox" data-gk="camp2" ${g.camp2 ? "checked" : ""} aria-label="${T("tgCampLost")} 2">`}</td>
        <td class="n"><b>${pts(g, 1)}</b></td><td class="n"><b>${pts(g, 2)}</b></td></tr>
        ${org ? tgReportRows(g, nCols) : ""}
        ${org && iss.length && g.r1 ? `<tr class="warnrow"><td></td><td colspan="20"><small class="bad">${iss.map((k) => T("tgIss_" + k)).join(" · ")}</small></td></tr>` : ""}`; }).join("") + `</tbody></table></div>`;
  if (TG.org) h += waFreeButtons(R) + `<div id="waBox"></div>`;
  P.innerHTML = h;
  if (!TG.org) return;
  waPanel($("waBox"), R);
  P.querySelectorAll("tr[data-gid] [data-gk]").forEach((el) => (el.onchange = async () => {
    const id = el.closest("tr").dataset.gid, k = el.dataset.gk;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (k !== "r1" && el.type !== "checkbox") v = v === "" ? (k.startsWith("gen") ? 0 : null) : Math.max(0, +v);
    if (k === "bye_pts" && v != null) v = Math.min(200, v);
    if (k === "r1" && v === "") v = null;
    // due arbitri insieme: si salva solo se nessun altro ha cambiato questo tavolo nel frattempo
    const g = TG.games.find((x) => x.id === id);
    let q = sb.from("tournament_games").update({ [k]: v, updated_at: new Date().toISOString() }).eq("id", id);
    q = g && g.updated_at ? q.eq("updated_at", g.updated_at) : q;
    const { data: row, error } = await q.select("*").maybeSingle();
    if (error) return toast(T("error", { e: error.message }));
    if (!row) { const { data: fresh } = await sb.from("tournament_games").select("*").eq("id", id).maybeSingle();
      if (fresh && g) Object.assign(g, fresh); toast(T("tgConflict", { t: (g && g.table_no) || "?" })); tgRounds(P); return; }
    if (g) Object.assign(g, row); tgRounds(P);
    // turno completo: il backup su Dropbox lo fa da solo il server (anche per i risultati inseriti dai tavoli)
    if (g && TG.dbx) { const rg = TG.games.filter((x) => x.round === g.round && x.p2); if (rg.length && rg.every((x) => x.r1)) { toast(T("dbxAutoOn", { n: g.round })); setTimeout(() => { if ($("tgBkInfo")) tgBackupInfo(); }, 6000); } }
    if (k === "r1" && v && TG.games.filter((x) => x.round === R && x.p2).every((x) => x.r1)) waAuto("standings", R); // turno completo: classifica
  }));
  if ($("tgUnpair")) $("tgUnpair").onclick = async () => {
    if (!confirm(T("tgUnpairQ", { n: R }))) return;
    const { error } = await sb.from("tournament_games").delete().eq("tournament_id", TG.t.id).eq("round", R);
    if (error) return toast(T("error", { e: error.message })); await tgLoad(TG.t.id); tgDraw();
  };
  if ($("tgPrint")) $("tgPrint").onclick = () => tgPrint(R);
  if ($("tgQr")) $("tgQr").onclick = tgQrSheet;
  const saveTimer = async (timer) => { const pairing = { ...(t.pairing || {}) }; if (timer) pairing.timer = timer; else delete pairing.timer;
    const { error } = await sb.from("tournaments").update({ pairing }).eq("id", t.id); if (error) return toast(T("error", { e: error.message })); t.pairing = pairing; tgRounds(P); };
  if ($("tmStart")) $("tmStart").onclick = () => {
    const m = Math.max(10, Math.min(300, +$("tmMin").value || 150)); const tm = { round: R, minutes: m, ends_at: new Date(Date.now() + m * 60000).toISOString() };
    // durata variabile: ogni partita ha un extra time casuale da 5 a 15 minuti, svelato allo scadere del tempo base
    if ($("tmVar") && $("tmVar").checked) { tm.variable = true; tm.extra = {}; TG.games.filter((g) => g.round === R && g.p2).forEach((g) => { tm.extra[g.table_no] = 5 + Math.floor(Math.random() * 11); }); }
    saveTimer(tm);
  };
  if ($("tmStop")) $("tmStop").onclick = () => saveTimer(null);
  if ($("tgNotify")) $("tgNotify").onclick = async () => {
    const b = $("tgNotify"); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "✓? " + T("ntConfirm", { n: R }); return; }
    b.disabled = true; b.textContent = T("loading");
    const armies = {}; TG.players.forEach((p) => { if (p.list_id && LISTS[p.list_id]) armies[p.list_id] = `#${p.list_id} ${listName(LISTS[p.list_id])}`; });
    const r = await sb.functions.invoke("send-pairings", { body: { tournament_id: t.id, round: R, site: location.origin + location.pathname, armies } });
    const d = r.data || {};
    if (d.status === "done") toast(T("ntDone", { s: d.sent, k: d.skipped }) + (d.failed && d.failed.length ? " · " + d.failed.join("; ") : ""));
    else if (d.status === "not_configured") toast(T("ntNoSmtp"));
    else toast(T("error", { e: d.error || (r.error && r.error.message) || "?" }));
    b.disabled = false; delete b.dataset.sure; b.textContent = "✉ " + T("ntBtn");
  };
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-tground]"); if (!b) return; TG.round = +b.dataset.tground; TG.draft = null; tgDraw(); });

// bozza di abbinamento modificabile prima di salvarla
function tgDraftDraw() {
  const R = TG.round, box = $("tgDraft"); if (!box || !TG.draft) return;
  const active = TG.players.filter((p) => !p.dropped);
  const opt = (sel) => `<option value="">${T("tgByeOpt")}</option>` + active.map((p) => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}${p.club ? " (" + esc(p.club) + ")" : ""}</option>`).join("");
  const chk = TY().checkPairs(TG.draft, TG.players, TG.games, R);
  const st = R > 1 ? TY().standings(TG.players, TG.games.filter((g) => g.round < R), tgOpts(TG.t)) : [];
  const ptsOf = (id) => { const s = st.find((x) => x.id === id); return (s ? ` <small class="mut">${s.total}</small>` : "") + " " + idTag(pById(id)); };
  box.innerHTML = `${(TG.draftRelaxed || []).length ? `<p class="msg warn">${TG.draftRelaxed.map((k) => T("tgRelaxed_" + k)).join(" ")}</p>` : ""}
    <p class="mut">${T("tgDraftHelp")}</p>
    <table class="st"><thead><tr><th class="n">${T("bkTable")}</th><th>${T("player")} 1</th><th>${T("player")} 2</th><th></th></tr></thead><tbody>` +
    TG.draft.map((g, i) => { const c = chk[i]; const w = [c.rematch ? T("tgRematch") : "", c.sameClub ? T("tgSameClub") : "", c.dup ? T("tgDup") : "", c.self ? T("tgDup") : ""].filter(Boolean).join(" · ");
      return `<tr><td class="n">${g.p2 ? g.table_no : "–"}</td><td><select data-dr="${i}" data-side="p1">${active.map((p) => `<option value="${p.id}" ${p.id === g.p1 ? "selected" : ""}>${esc(p.name)}${p.club ? " (" + esc(p.club) + ")" : ""}</option>`).join("")}</select>${ptsOf(g.p1)}</td>
        <td><select data-dr="${i}" data-side="p2">${opt(g.p2)}</select>${g.p2 ? ptsOf(g.p2) : ""}</td><td>${w ? `<small class="bad">${w}</small>` : `<small class="good">OK</small>`} ${g.p2 ? eloOdds(eloVal(pById(g.p1)), eloVal(pById(g.p2))) : ""}</td></tr>`; }).join("") +
    `</tbody></table><div class="row"><button class="pri" id="tgSavePair">${T("tgSavePair")}</button><button id="tgRedo">${T("tgRedo")}</button></div>`;
  TG.draft.round = R;
  box.querySelectorAll("[data-dr]").forEach((s) => (s.onchange = () => { const g = TG.draft[+s.dataset.dr]; g[s.dataset.side] = s.value || null; tgDraftDraw(); }));
  $("tgRedo").onclick = () => $("tgPair").click();
  $("tgSavePair").onclick = async () => {
    const c = TY().checkPairs(TG.draft, TG.players, TG.games, R);
    if (c.some((x) => x.dup || x.self)) return toast(T("tgDupErr"));
    const seen = new Set(TG.draft.flatMap((g) => [g.p1, g.p2]).filter(Boolean));
    const missing = active.filter((p) => !seen.has(p.id));
    if (missing.length) return toast(T("tgMissing", { n: missing.map((p) => p.name).join(", ") }));
    let k = 0; const rows = TG.draft.map((g) => ({ tournament_id: TG.t.id, round: R, table_no: g.p2 ? ++k : null, p1: g.p1, p2: g.p2 || null }));
    const { error } = await sb.from("tournament_games").insert(rows);
    if (error && (error.code === "23505" || /duplicate|unique/i.test(error.message))) { TG.draft = null; toast(T("tgRoundExists", { n: R })); await tgLoad(TG.t.id); tgDraw(); return; }
    if (error) return toast(T("error", { e: error.message }));
    TG.draft = null; toast(T("tgPairSaved"));
    await tgLoad(TG.t.id); tgDraw(); waAuto("pairings", R);
  };
}
// segnalazioni dei giocatori per una partita, con convalida
function tgReportRows(g, nCols) {
  const reps = TG.reports.filter((x) => x.game_id === g.id); if (!reps.length) return "";
  const resTxt = (r) => (r.r1 === "W" ? T("tbWins", { n: esc(pName(g.p1)) }) : r.r1 === "L" ? T("tbWins", { n: esc(pName(g.p2)) }) : T("oddsDraw"));
  const key = (r) => [r.r1, r.loss1, r.loss2, r.gen1, r.gen2, r.camp1, r.camp2].join("|");
  const agree = reps.length > 1 && reps.every((r) => key(r) === key(reps[0]));
  return reps.map((r) => `<tr class="reprow"><td></td><td colspan="${nCols + 3}">📩 <b>${esc(r.reporter_name || "—")}</b> <small class="mut">${new Date(r.created_at).toLocaleTimeString(DLANG(), { hour: "2-digit", minute: "2-digit" })}</small>: ${resTxt(r)}
      · ${T("tgLoss")} ${r.loss1 ?? "–"}/${r.loss2 ?? "–"}${r.units1 || r.units2 ? ` · ${T("tgUnits")} ${r.units1 ?? "–"}/${r.units2 ?? "–"}` : ""} · ${T("tgGenLost")} ${r.gen1}/${r.gen2} · ${T("tgCampLost")} ${r.camp1 ? "✓" : "–"}/${r.camp2 ? "✓" : "–"}${r.note ? ` · <i>${esc(r.note)}</i>` : ""}
      ${agree ? ` <span class="badge ok">${T("tbAgree")}</span>` : reps.length > 1 ? ` <span class="badge ko">${T("tbDisagree")}</span>` : ""}</td>
      <td colspan="2"><div class="row"><button class="pri" data-repok="${r.id}">${T("tbValidate")}</button><button data-repko="${r.id}">${T("tbReject")}</button></div></td></tr>`).join("");
}
function tgPrint(R) {
  const rg = TG.games.filter((g) => g.round === R);
  const w = window.open("", "_blank"); if (!w) return;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(TG.t.name)} – ${T("tgRoundN", { n: R })}</title><style>body{font-family:sans-serif}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px 8px;text-align:left}</style>
    <h2>${esc(TG.t.name)} – ${T("tgRoundN", { n: R })}</h2><table><tr><th>${T("bkTable")}</th><th>${T("player")} 1</th><th>${T("player")} 2</th></tr>${rg.map((g) => `<tr><td>${g.table_no ?? "–"}</td><td>${esc(pName(g.p1))}</td><td>${g.p2 ? esc(pName(g.p2)) : T("tgByeRow")}</td></tr>`).join("")}</table>`);
  w.document.close(); w.focus(); w.print();
}

// classifica a squadre: somma dei punti dei componenti (giocatori ritirati compresi)
function teamRows(rows) {
  const m = new Map(); rows.forEach((r) => { const k = (r.p.team || "").trim(); if (!k) return; const x = m.get(k) || { team: k, tot: 0, W: 0, D: 0, L: 0, n: [] };
    x.tot += r.total || 0; x.W += r.W || 0; x.D += r.D || 0; x.L += r.L || 0; x.n.push(r.p.name); m.set(k, x); });
  return [...m.values()].sort((a, b) => b.tot - a.tot || b.W - a.W).map((x, i) => ({ ...x, rank: i + 1 }));
}
function teamTable(rows) {
  const tr = teamRows(rows); if (!tr.length) return "";
  return `<h3>👥 ${T("teamStand")}</h3><table class="st"><thead><tr><th class="n">#</th><th>${T("teamCol")}</th><th class="n">${T("tgPts")}</th><th class="n">${T("oddsWin")[0]}</th><th class="n">${T("oddsDraw")[0]}</th><th class="n">${T("oddsLoss")[0]}</th><th>${T("teamMembers")}</th></tr></thead><tbody>${tr.map((x) =>
    `<tr><td class="n">${x.rank}</td><td><b>${esc(x.team)}</b></td><td class="n"><b>${x.tot}</b></td><td class="n">${x.W}</td><td class="n">${x.D}</td><td class="n">${x.L}</td><td class="mut small">${esc(x.n.join(", "))}</td></tr>`).join("")}</tbody></table>`;
}
// ---- classifica ----
// l'esercito di ciascuno si mostra in classifica a tutti solo quando il list checker pubblica le liste;
// prima lo vedono solo chi gestisce il torneo (organizzatore, list checker, arbitri, admin).
const armiesPublic = (t) => !!(t && t.entries_public);
// info del torneo: per list checker, organizzatore e arbitri, gli iscritti con la lista inviata e il pulsante per scaricarla
async function tgListsBox(P, t) {
  if (!session) return; const { data, error } = await sb.rpc("adlg_tournament_lists", { p_tournament: t.id }); if (error || !data) return;
  const box = document.createElement("div"); box.className = "card tglists"; P.appendChild(box);
  const rows = data; const nSent = rows.filter((r) => r.lists.length).length;
  box.innerHTML = `<h3>📋 ${T("tlTitle")}</h3><p class="mut small">${T("tlHelp", { a: nSent, n: rows.length })}</p>
    <table class="st"><thead><tr><th>${T("player")}</th><th>${T("listCol")}</th><th>${T("myReview")}</th><th></th></tr></thead><tbody>${rows.map((r) => {
      const ls = r.lists; if (!ls.length) return `<tr class="${r.dropped ? "dropped" : ""}"><td>${esc(r.name)}${r.club ? ` <span class="mut small">${esc(r.club)}</span>` : ""}</td><td class="mut" colspan="3">${r.offline ? T("tlOffline") : T("tlNone")}</td></tr>`;
      return ls.map((x, i) => `<tr class="${r.dropped ? "dropped" : ""}"><td>${i ? "" : esc(r.name) + (r.club ? ` <span class="mut small">${esc(r.club)}</span>` : "")}${t.dual_lists ? ` <span class="badge">${x.list_no === 2 ? "B" : "A"}</span>` : ""}</td>
        <td class="bancell">${LISTS[x.list_id] ? `${bannerOf(x.list_id, 20)}#${x.list_id} ${esc(listName(LISTS[x.list_id]))}` : "#" + x.list_id} <span class="mut small">${x.total} pt · ${new Date(x.created_at).toLocaleDateString()}</span></td>
        <td><span class="badge ${x.review_status === "approved" ? "ok" : x.review_status === "rejected" ? "ko" : ""}">${T("rv_" + x.review_status)}</span></td>
        <td><button type="button" data-tldl="${x.id}" data-name="${esc(r.name)}">⬇ ${T("tlDownload")}</button> <button type="button" class="lnk" data-tltxt="${x.id}">${T("tlText")}</button></td></tr>`).join(""); }).join("")}</tbody></table>`;
  const byId = {}; rows.forEach((r) => r.lists.forEach((x) => { byId[x.id] = x; }));
  box.querySelectorAll("[data-tldl]").forEach((b) => (b.onclick = async () => { const x = byId[b.dataset.tldl]; const a = x && x.data && (x.data.army || x.data); if (!a) return toast(T("tlNoData"));
    b.disabled = true; try { const { blob, fname } = await makeXlsxFor(a, b.dataset.name); const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = fname; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 4000); }
    catch (e) { toast(T("error", { e: e.message })); } finally { b.disabled = false; } }));
  box.querySelectorAll("[data-tltxt]").forEach((b) => (b.onclick = () => { const x = byId[b.dataset.tltxt]; const l = document.createElement("a");
    l.href = URL.createObjectURL(new Blob([x.text || ""], { type: "text/plain;charset=utf-8" })); l.download = `ADLG ${x.list_id} ${(b.closest("tr").cells[0].textContent || "").trim()}.txt`; l.click(); }));
}
function tgStandings(P) {
  const o = tgOpts(TG.t); const AP_ = armiesPublic(TG.t) || TG.org; const LID = (p) => (AP_ ? p.list_id : null); const rows = TY().standings(TG.players, TG.games, { mode: o.mode, byePts: o.byePts });
  const maxR = Math.max(0, ...TG.games.map((g) => g.round));
  P.innerHTML = `<div class="row"><button id="tgCsv">${T("tgCsv")}</button>${TG.org ? `<button id="tgXls">📗 ${T("tgXls")}</button>` : ""}${TG.org && TG.dbx ? `<button id="tgBk">💾 ${T("dbxBtn")}</button>` : ""}<a class="btnlink" href="#proiettore-${TG.t.id}" target="_blank" rel="noopener">📺 ${T("pjOpen")}</a><span class="mut">${T("tgStandHelp")}</span></div>
    <div class="wideonly"><table class="st sortable tgs"><thead><tr><th class="n" data-s="n">#</th><th data-s="t">${T("player")}</th><th class="n" data-s="n">ID</th><th class="n" data-s="n">ELO</th><th data-s="t">${T("tgClubCol")}</th><th data-s="t">${T("listCol")}</th>
      <th class="n" data-s="n">${T("tgPts")}</th><th class="n" data-s="n">${T("tgOppScore")}</th><th class="n" data-s="n">${T("oddsWin")[0]}</th><th class="n" data-s="n">${T("oddsDraw")[0]}</th><th class="n" data-s="n">${T("oddsLoss")[0]}</th>
      <th class="n" data-s="n">${T("tgGenKilled")}</th><th class="n" data-s="n">${T("tgCampsTaken")}</th>${Array.from({ length: maxR }, (_, i) => `<th class="n" data-s="n">${T("tgR")}${i + 1}</th>`).join("")}<th class="n" data-s="n">${T("tgAdjust")}</th></tr></thead><tbody>` +
    rows.map((r) => `<tr class="${r.p.dropped ? "dropped" : ""}"><td class="n">${r.rank}</td><td>${playerLink(r.p, esc(r.p.name))}${r.p.dropped ? ` <small class="mut">(${T("tgDropped").toLowerCase()})</small>` : ""}</td><td class="n" data-v="${r.p.elo_no || 0}">${r.p.elo_no || ""}</td><td class="n" data-v="${eloVal(r.p) || 0}">${eloVal(r.p) || ""}</td><td>${esc(r.p.club || "")}</td><td data-v="${LID(r.p) || ""}" class="bancell">${LID(r.p) ? `${bannerOf(LID(r.p), 24)}#${LID(r.p)} ${esc(listName(LISTS[LID(r.p)]))}` : ""}</td>
      <td class="n"><b>${r.total}</b></td><td class="n">${r.oppScore}</td><td class="n">${r.W}</td><td class="n">${r.D}</td><td class="n">${r.L}</td><td class="n">${r.genKilled}</td><td class="n">${r.campsTaken}</td>
      ${Array.from({ length: maxR }, (_, i) => { const x = r.rounds[i + 1]; return `<td class="n" data-v="${x && x.pts != null ? x.pts : ""}" title="${x && x.op ? esc(pName(x.op)) : x && x.bye ? T("tgByeRow") : ""}">${x ? (x.bye ? `${x.pts}*` : x.pending ? "…" : x.pts) : ""}</td>`; }).join("")}
      <td class="n">${r.p.adjust ? (r.p.adjust > 0 ? "+" : "") + r.p.adjust : ""}</td></tr>`).join("") + `</tbody></table></div>
    <p class="mut">${T("tgStandNote", { b: o.byePts })}</p>${teamTable(rows)}`;
  if ($("tgBk")) { $("tgBk").insertAdjacentHTML("afterend", `<span class="mut small" id="tgBkInfo"></span>`); tgBackupInfo();
    $("tgBk").onclick = () => tgBackup(T("dbxReasonManual"), Math.max(0, ...TG.games.map((g) => g.round)), true); }
  if ($("tgXls")) $("tgXls").onclick = async () => {
    const load = (src) => new Promise((ok, ko) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    try {
      if (!window.JSZip) await load("js/vendor/jszip.min.js");
      if (!window.ADLG_TOURXLS) await load("js/tourxls.js");
      const { blob, warn } = await window.ADLG_TOURXLS.exportStandings({ t: TG.t, players: rows.map((r) => r.p), games: TG.games, opts: o });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ADLG ${(TG.t.name || "torneo").replace(/[^\p{L}\p{N} _.-]+/gu, "").trim()} risultati.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      if (warn.length) toast(T("tgXlsWarn", { w: warn.join(", ") }));
    } catch (e) { toast(T("error", { e: e.message || e })); }
  };
  $("tgCsv").onclick = () => {
    const head = ["#", T("player"), "ID", "ELO", T("tgClubCol"), T("listCol"), T("tgPts"), T("tgOppScore"), "W", "D", "L", T("tgGenKilled"), T("tgCampsTaken"), ...Array.from({ length: maxR }, (_, i) => T("tgR") + (i + 1))];
    const lines = [head].concat(rows.map((r) => [r.rank, r.p.name, r.p.elo_no || "", eloVal(r.p) || "", r.p.club || "", LID(r.p) ? `#${LID(r.p)} ${listName(LISTS[LID(r.p)])}` : "", r.total, r.oppScore, r.W, r.D, r.L, r.genKilled, r.campsTaken, ...Array.from({ length: maxR }, (_, i) => (r.rounds[i + 1] && r.rounds[i + 1].pts != null ? r.rounds[i + 1].pts : ""))]));
    const csv = "﻿" + lines.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = (TG.t.name || "torneo").replace(/[^\w\- ]+/g, "") + " classifica.csv"; a.click();
  };
}

// ---------- timer del turno (tournaments.pairing.timer = { round, minutes, ends_at }) ----------
function timerHtml(t, round) {
  const tm = t && t.pairing && t.pairing.timer; if (!tm || !tm.ends_at || (round && tm.round !== round)) return "";
  return timerFrom(tm);
}
// tb: numero del tavolo (pagina del tavolo) → mostra solo il suo extra time; senza tb → tutti i tavoli
const timerFrom = (tm, tb) => {
  if (!tm || !tm.ends_at) return "";
  const ex = tm.variable && tm.extra ? (tb != null ? (tm.extra[tb] != null ? { [tb]: tm.extra[tb] } : {}) : tm.extra) : null;
  return `<span class="tmbox${ex ? " tmv" : ""}" data-tmend="${esc(tm.ends_at)}"${ex ? ` data-tmx="${esc(JSON.stringify(ex))}"` : ""}>⏱ ${T("tmRound", { n: tm.round })}: <b class="tmleft">--:--</b>${ex ? ` <small class="tmvnote">🎲 ${T("tmVarNote")}</small><span class="tmext"></span>` : ""}</span>`;
};
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(ss).padStart(2, "0"); };
setInterval(() => {
  document.querySelectorAll("[data-tmend]").forEach((el) => {
    const end = new Date(el.dataset.tmend), ms = end - Date.now(); const b = el.querySelector(".tmleft"); if (!b) return;
    let ex = null; try { ex = el.dataset.tmx ? JSON.parse(el.dataset.tmx) : null; } catch (e) {}
    if (ms > 0) { b.textContent = mmss(ms); el.classList.toggle("warn", ms < 15 * 60000); el.classList.remove("over", "extra"); return; }
    const keys = ex ? Object.keys(ex) : [];
    if (!keys.length) { b.textContent = T("tmOver"); el.classList.add("over"); return; }
    // tempo base finito: extra time di ogni tavolo
    const left = keys.map((k) => ({ k, m: ex[k], ms: end.getTime() + ex[k] * 60000 - Date.now() }));
    const allOver = left.every((x) => x.ms <= 0);
    el.classList.toggle("over", allOver); el.classList.toggle("extra", !allOver); el.classList.remove("warn");
    const ext = el.querySelector(".tmext"), note = el.querySelector(".tmvnote"); if (note) note.hidden = true;
    if (keys.length === 1) { const x = left[0]; b.textContent = x.ms > 0 ? `${T("tmExtra", { n: x.m })} ${mmss(x.ms)}` : T("tmOver"); if (ext) ext.textContent = ""; return; }
    b.textContent = allOver ? T("tmOver") : T("tmBaseOver");
    if (ext) ext.innerHTML = left.sort((p, q) => +p.k - +q.k).map((x) => `<span class="tmx ${x.ms <= 0 ? "done" : ""}">${T("bkTable")} ${esc(x.k)}: +${x.m}′ ${x.ms > 0 ? mmss(x.ms) : "✓"}</span>`).join("");
  });
}, 1000);

// ---------- pagina "proiettore" (#proiettore-<id>): abbinamenti e classifica a schermo intero ----------
let PJ_TIMER = null;
// schermo per la sala: tutto deve stare nello schermo, senza scorrere
const pjView = () => { try { return localStorage.getItem("adlg-pjview") || "both"; } catch (e) { return "both"; } };
let PJ_ALT = null;
function pjAltStart(view) {
  clearInterval(PJ_ALT); const G = document.querySelector(".pjgrid"); if (!G) return;
  if (view !== "alt") return;
  let k = 0; G.classList.add("pjv-pairings");
  PJ_ALT = setInterval(() => { const g = document.querySelector(".pjgrid"); if (!g || !location.hash.startsWith("#proiettore-")) return clearInterval(PJ_ALT);
    k ^= 1; g.classList.toggle("pjv-pairings", !k); g.classList.toggle("pjv-standings", !!k); pjFit(); }, 20000);
}
function pjFit() {
  const B = $("projBody"); if (!B || !B.querySelector(".pjgrid")) return;
  const root = document.documentElement, H = window.innerHeight;
  const apply = (cols, sc) => { B.style.setProperty("--pjcols", cols); B.style.setProperty("--pjs", sc.toFixed(2)); };
  const cells = [...B.querySelectorAll(".pjrow > span")];
  // nessuna parola deve uscire dalla sua cella (altrimenti i nomi si sovrappongono) e la pagina non deve scorrere
  const wideOk = () => cells.every((c) => c.scrollWidth <= c.clientWidth + 1);
  const fits = () => root.scrollHeight <= H + 1 && wideOk();
  let best = null;
  for (let cols = 1; cols <= 5; cols++) {
    let found = null;
    for (let sc = 1.6; sc >= 0.4; sc -= 0.04) { apply(cols, sc); if (fits()) { found = sc; break; } }
    if (found != null && (!best || found > best.sc + 0.1)) best = { cols, sc: found }; // una colonna in più solo se il testo diventa davvero più grande
  }
  if (best) return apply(best.cols, best.sc);
  // non c'è modo di far stare tutto: meglio scorrere la pagina che sovrapporre i nomi
  for (let cols = 2; cols >= 1; cols--) for (let sc = 1; sc >= 0.5; sc -= 0.05) { apply(cols, sc); if (wideOk()) return; }
  apply(1, 0.5);
}
window.addEventListener("resize", () => { if (location.hash.startsWith("#proiettore-")) pjFit(); });
document.addEventListener("fullscreenchange", () => { if (location.hash.startsWith("#proiettore-")) setTimeout(pjFit, 150); });
// QR per seguire la diretta dal telefono
function pjQr() { try { const q = qrcode(0, "M"); q.addData(location.origin + location.pathname + location.hash); q.make();
  return `<span class="pjqr" title="${esc(T("pjQrHelp"))}">${q.createSvgTag({ cellSize: 2, margin: 1 })}<small>${T("pjQrHelp")}</small></span>`; } catch (e) { return ""; } }
async function renderProjector(id) {
  const B = $("projBody"); if (!B) return;
  clearTimeout(PJ_TIMER);
  const draw = async () => {
    if (!location.hash.startsWith("#proiettore-")) return;
    let t = TOURS.find((x) => x.id === id);
    const { data: tr } = await sb.from("tournaments").select("*").eq("id", id).maybeSingle(); if (tr) t = tr;
    if (!t) { B.innerHTML = `<p class="mut">${T("noTournaments")}</p>`; return; }
    const { data, error } = await sb.rpc("adlg_tournament_public", { p_tournament: id });
    if (error || !data) { B.innerHTML = `<p class="mut">${T("tgNotPublic")}</p>`; return; }
    const players = data.players || [], games = data.games || [];
    const o = tgOpts(t); const rows = TY().standings(players, games, { mode: o.mode, byePts: o.byePts });
    const R = Math.max(0, ...games.map((g) => g.round)); const rg = games.filter((g) => g.round === R).sort((a, b) => (a.table_no || 99) - (b.table_no || 99));
    const nm = (pid) => { const p = players.find((x) => x.id === pid); return p ? esc(p.name) + " " + idTag(p) + armyTag(p) : "—"; };
    const eo = (g) => { const a = players.find((x) => x.id === g.p1), b = players.find((x) => x.id === g.p2); return a && b && !g.r1 ? "<br>" + eloOdds(a.elo, b.elo) : ""; };
    const army = (pid) => { const p = players.find((x) => x.id === pid); return p && p.list_id && LISTS[p.list_id] ? `<small class="pjarmy">${bannerOf(p.list_id, 18)}#${p.list_id} ${esc(listName(LISTS[p.list_id]))}</small>` : ""; };
    const res = (g) => (!g.p2 ? T("tgByeRow") : g.r1 === "W" ? "1 – 0" : g.r1 === "L" ? "0 – 1" : g.r1 === "D" ? "½ – ½" : "");
    const view = pjView();
    const pRows = rg.map((g) => `<div class="pjrow pjg${g.r1 ? " done" : ""}"><span class="n">${g.table_no || ""}</span><span>${nm(g.p1)}<br>${army(g.p1)}</span><span class="pjvs">${res(g) || "vs"}${eo(g)}${liveTxt(g, () => null)}</span><span>${g.p2 ? nm(g.p2) + "<br>" + army(g.p2) : ""}</span></div>`).join("");
    const sRows = rows.filter((r) => !r.p.dropped).map((r) => `<div class="pjrow pjs"><span class="n">${r.rank}</span><span>${esc(r.p.name)} ${idTag(r.p)}${r.p.club ? ` <small>${esc(r.p.club)}</small>` : ""}${armyTag(r.p)}</span><span class="n"><b>${r.total}</b></span></div>`).join("");
    const vb = (k, lbl) => `<button data-pjv="${k}" class="${view === k ? "on" : ""}">${lbl}</button>`;
    B.innerHTML = `<div class="pjhead"><h1>${esc(t.name)}</h1>${timerFrom(t.pairing && t.pairing.timer)}
        <span class="pjviews">${vb("both", T("pjBoth"))}${vb("pairings", T("pjPairings"))}${vb("standings", T("tg_standings"))}${vb("alt", T("pjAlt"))}</span>
        <button id="pjFull" title="${esc(T("pjFull"))}">⛶</button></div>
      <div class="pjgrid pjv-${view}">
        <section class="pjsec pjsec-p"><h2>${R ? T("tgRoundN", { n: R }) : T("tgNoPairings")}</h2><div class="pjlist">${pRows}</div></section>
        <section class="pjsec pjsec-s"><h2>${T("tg_standings")}</h2><div class="pjlist">${sRows}</div></section>
      </div>${teamRows(rows).length ? `<section class="pjsec pjteams"><h2>👥 ${T("teamStand")}</h2><div class="pjlist">${teamRows(rows).slice(0, 10).map((x) => `<div class="pjrow pjs"><span class="n">${x.rank}</span><span>${esc(x.team)}</span><span class="n"><b>${x.tot}</b></span></div>`).join("")}</div></section>` : ""}
      <p class="mut pjfoot">${pjQr()}${T("pjAuto")} · ${new Date().toLocaleTimeString(DLANG(), { hour: "2-digit", minute: "2-digit" })}</p>`;
    $("pjFull").onclick = () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen(); };
    B.querySelectorAll("[data-pjv]").forEach((b) => (b.onclick = () => { try { localStorage.setItem("adlg-pjview", b.dataset.pjv); } catch (e) {} clearTimeout(PJ_TIMER); draw(); }));
    pjAltStart(view);
    pjFit();
    PJ_TIMER = setTimeout(draw, 30000);
  };
  B.textContent = T("loading");
  await draw();
}

// ---------- pagina del tavolo (QR code): i giocatori inviano il risultato della propria partita ----------
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-lvg]"); if (!b) return;
  const [gid, k, d] = b.dataset.lvg.split("|"); const g = TG && TG.games.find((x) => x.id === gid); if (!g) return;
  const cur = (g.live && g.live["loss" + k]) || 0; const nv = Math.max(0, cur + Number(d)); if (nv === cur) return;
  b.disabled = true; const { data: v, error } = await sb.rpc("adlg_game_live", { p_game: gid, p_side: Number(k), p_turn: (g.live && g.live.turn) || 1, p_loss: nv });
  b.disabled = false; if (error) return toast(T("error", { e: error.message }));
  g.live = v; tgDraw();
});
// ---- perdite durante la partita, turno per turno (solo il titolare della lista o l'arbitro) ----
let LIVE_POLL = null;
function liveBox(data, g) {
  const L = g.live || {}; const turn = L.turn || 1;
  const can = () => !!session && (!!data.referee || !!g.p1.me || !!g.p2.me); // uno dei due giocatori segna le perdite di entrambi
  const card = (k, p) => { const loss = (L["loss" + k] || 0), bp = p.units || 0; const left = bp ? bp - loss : null;
    const cls = left == null ? "" : left <= 0 ? "bad" : left <= 2 ? "warn" : "";
    return `<div class="lvcard ${cls}" data-lvside="${k}"><div class="lvhead">${p.list_id ? bannerOf(p.list_id, 44) : ""}<div><b>${esc(p.name)}</b>${p.me ? ` <span class="lvme">${T("lvYou")}</span>` : ""}<br><small class="mut">${p.list_id ? `#${p.list_id} ${esc(listName(LISTS[p.list_id]))}` : ""}</small></div></div>
      <div class="lvnum"><b>${loss}</b>${bp ? `<span>/ ${bp}</span>` : ""}</div><div class="lvlabel">${T("lvLosses")}${left != null ? ` · ${left <= 0 ? `<b>${T("cntBroken")}</b>` : left <= 2 ? `<b>${T("cntNear", { n: left })}</b>` : T("cntLeft", { n: left })}` : ""}</div>
      ${bp ? `<div class="cntbar lvbar"><span style="width:${Math.min(100, loss / bp * 100)}%"></span></div>` : ""}
      ${can(p) ? `<div class="lvbtns"><button type="button" class="lvminus" data-lv="${k}|-1" aria-label="${esc(T("lvMinus"))}">−1</button><button type="button" class="lvplus" data-lv="${k}|1">+1<small>${T("lvDis")}</small></button><button type="button" class="lvplus2" data-lv="${k}|2">+2<small>${T("lvRout")}</small></button></div>`
        : `<p class="lvlock">🔒 ${session ? T("lvOnlyOwner") : T("lvLogin")}</p>`}</div>`; };
  const anyCan = can(g.p1) || can(g.p2);
  return `<section class="card lvbox" id="lvBox"><h3>⚔ ${T("lvTitle")}</h3><p class="mut">${T("lvHelp")}</p>
    <div class="lvturn">${anyCan ? `<button type="button" id="lvTm" aria-label="−">−</button>` : ""}<span>${T("coTurnN")} <b id="lvTn">${turn}</b></span>${anyCan ? `<button type="button" id="lvTp" aria-label="+">+</button>` : ""}<span id="lvSaved" class="mut"></span></div>
    <div class="lvgrid">${card(1, g.p1)}${card(2, g.p2)}</div>
    ${(L.hist || []).length ? `<details class="lvhist"><summary>${T("lvHist")}</summary><table class="st"><thead><tr><th class="n">${T("coTurnN")}</th><th class="n">${esc(g.p1.name)}</th><th class="n">${esc(g.p2.name)}</th></tr></thead><tbody>${L.hist.map((x) => `<tr><td class="n">${x.turn}</td><td class="n">${x.l1}</td><td class="n">${x.l2}</td></tr>`).join("")}</tbody></table></details>` : ""}
    ${session ? "" : `<button class="pri" type="button" id="lvLogin">${T("login")}</button>`}</section>`;
}
function liveWire(data, g, token) {
  clearInterval(LIVE_POLL); if (!$("lvBox")) return;
  let turn = (g.live && g.live.turn) || 1;
  const save = async (side, loss) => {
    $("lvSaved").textContent = T("loading");
    const { data: v, error } = await sb.rpc("adlg_game_live", { p_game: g.id, p_side: side, p_turn: turn, p_loss: loss });
    if (error) { $("lvSaved").textContent = ""; return toast(T("error", { e: error.message })); }
    g.live = v; redraw(); $("lvSaved").textContent = "✓ " + T("lvSavedOk");
    const f = $("tbForm"); if (f) { if (f.loss1 && v.loss1 != null) f.loss1.value = v.loss1; if (f.loss2 && v.loss2 != null) f.loss2.value = v.loss2; }
    if (navigator.vibrate) navigator.vibrate(30);
  };
  const redraw = () => { const old = $("lvBox"); old.outerHTML = liveBox(data, g); bind(); };
  const bind = () => {
    if ($("lvLogin")) $("lvLogin").onclick = () => openAuth("login");
    if ($("lvTm")) $("lvTm").onclick = () => { turn = Math.max(1, turn - 1); $("lvTn").textContent = turn; };
    if ($("lvTp")) $("lvTp").onclick = () => { turn = Math.min(40, turn + 1); $("lvTn").textContent = turn; };
    $("lvTn").textContent = turn;
    document.querySelectorAll("[data-lv]").forEach((b) => (b.onclick = () => { const [k, d] = b.dataset.lv.split("|").map(Number); const cur = (g.live && g.live["loss" + k]) || 0; const nv = Math.max(0, Math.min(99, cur + d)); if (nv === cur) return; save(k, nv); }));
  };
  bind();
  const f = $("tbForm"); if (f && g.live) { if (f.loss1 && g.live.loss1 != null && f.loss1.value === "") f.loss1.value = g.live.loss1; if (f.loss2 && g.live.loss2 != null && f.loss2.value === "") f.loss2.value = g.live.loss2; }
  // l'altro giocatore (o l'arbitro) aggiorna dal suo telefono: si rilegge ogni 15 secondi
  LIVE_POLL = setInterval(async () => {
    if (!location.hash.startsWith("#table-") || !$("lvBox")) return clearInterval(LIVE_POLL);
    const { data: d2 } = await sb.rpc("adlg_table_info", { p_token: token }); if (!d2 || !d2.game || d2.game.id !== g.id) return;
    const nl = d2.game.live; if (JSON.stringify(nl) !== JSON.stringify(g.live)) { g.live = nl; if (nl && nl.turn > turn) turn = nl.turn; redraw(); }
  }, 15000);
}
const liveTxt = (g, P) => { const L = g && g.live; if (!L || g.r1) return ""; const a = P(g.p1), b = P(g.p2);
  return `<small class="lvmini">⚔ ${T("coTurnN")} ${L.turn || 1}: ${L.loss1 || 0}${a && a.units ? "/" + a.units : ""} – ${L.loss2 || 0}${b && b.units ? "/" + b.units : ""}</small>`; };
async function renderTable(token) {
  const B = $("tableBody"); B.textContent = T("loading");
  const { data, error } = await sb.rpc("adlg_table_info", { p_token: token || "" });
  if (error) { B.innerHTML = `<p class="msg err">${esc(/non valido/.test(error.message) ? T("tbBadCode") : error.message)}</p>`; return; }
  const g = data.game;
  let h = `<p class="mut">${esc(data.tournament)}</p><h3>${T("bkTable")} ${data.table_no}${g ? " · " + T("tgRoundN", { n: g.round }) : ""}</h3>`;
  if (!g) { B.innerHTML = h + `<p>${T("tbNoGame")}</p>`; return; }
  const pl = (p) => `<b>${esc(p.name)}</b> ${idTag(p)}${p.club ? ` <span class="mut">(${esc(p.club)})</span>` : ""}${p.list_id ? `<br><small class="mut">#${p.list_id} ${esc(listName(LISTS[p.list_id]))}</small>` : ""}`;
  h += `<div class="tbvs"><div>${pl(g.p1)}</div><div class="mut">${T("vs")}${!g.validated && g.p1.elo && g.p2.elo ? "<br>" + eloOdds(g.p1.elo, g.p2.elo) : ""}</div><div>${pl(g.p2)}</div></div>`;
  if (g.validated) {
    const res = g.r1 === "W" ? T("tbWins", { n: esc(g.p1.name) }) : g.r1 === "L" ? T("tbWins", { n: esc(g.p2.name) }) : T("oddsDraw");
    B.innerHTML = h + `<p class="msg ok">${T("tbValidated")}: <b>${res}</b></p>`; return;
  }
  // il risultato lo inviano solo i due giocatori del tavolo (con il loro account), l'organizzatore o il list checker
  const isMe = g.p1.me || g.p2.me;
  if (!isMe && !data.referee) {
    B.innerHTML = h + `<p class="msg warn">${session ? T("tbNotYours") : T("tbLogin")}</p>${session ? "" : `<button class="pri" id="tbLogin">${T("login")}</button>`}`;
    if ($("tbLogin")) $("tbLogin").onclick = () => openAuth("login");
    return;
  }
  const side = (k, p) => `<fieldset><legend>${esc(p.name)}</legend>
      ${data.mode === "variable" ? `<label>${T("tgUnits")}<input type="number" min="1" max="99" name="units${k}" inputmode="numeric"></label>` : ""}
      <label>${T("tbLosses")}<input type="number" min="0" max="99" name="loss${k}" inputmode="numeric"></label>
      <label>${T("tgGenLost")}<input type="number" min="0" max="9" value="0" name="gen${k}" inputmode="numeric"></label>
      <label class="chk"><input type="checkbox" name="camp${k}"> ${T("tbCampLost")}</label></fieldset>`;
  const oppL = isMe ? (g.p1.me ? g.p2 : g.p1).list_id : null;
  h += liveBox(data, g);
  h += `${data.timer && (!data.timer.round || data.timer.round === (g && g.round)) ? `<p>${timerFrom(data.timer, data.table_no)}</p>` : data.timer ? `<p>${timerFrom(data.timer)}</p>` : ""}${oppL && LISTS[oppL] ? `<p><button type="button" id="tbCoach">🎯 ${T("coVsBtn", { a: esc(listName(LISTS[oppL])) })}</button></p>` : ""}${data.reports ? `<p class="mut">${T("tbAlready", { n: data.reports })}</p>` : ""}
    <form id="tbForm" class="tbform">
      <fieldset><legend>${T("bkResult")}</legend>
        <label class="chk"><input type="radio" name="r1" value="W" required> ${T("tbWins", { n: esc(g.p1.name) })}</label>
        <label class="chk"><input type="radio" name="r1" value="D"> ${T("oddsDraw")}</label>
        <label class="chk"><input type="radio" name="r1" value="L"> ${T("tbWins", { n: esc(g.p2.name) })}</label></fieldset>
      ${side(1, g.p1)}${side(2, g.p2)}
      <label>${T("recNote")}<input type="text" name="note" maxlength="300"></label>
      <p class="mut">${T("tbHelp")}</p>
      <button class="pri" type="submit">${T("tbSend")}</button></form>`;
  B.innerHTML = h;
  liveWire(data, g, token);
  if ($("tbCoach")) $("tbCoach").onclick = () => { const st = coState(); st.opp = { list: oppL, mode: "typ", hand: null, gq: null }; coSave(); location.hash = "#partita"; };
  $("tbForm").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; const fd = new FormData(f); const rep = {};
    for (const [k, v] of fd.entries()) rep[k] = v;
    ["camp1", "camp2"].forEach((k) => (rep[k] = !!f[k].checked));
    if (rep.r1 === "W" && rep.loss1 === "") return toast(T("tbNeedWinnerLoss"));
    if (rep.r1 === "L" && rep.loss2 === "") return toast(T("tbNeedWinnerLoss"));
    if (rep.r1 === "D" && (rep.loss1 === "" || rep.loss2 === "")) return toast(T("tbNeedDrawLoss"));
    const { error } = await sb.rpc("adlg_table_report", { p_token: token, p_report: rep });
    if (error) return toast(T("error", { e: error.message }));
    B.innerHTML = h.split('<form id="tbForm"')[0] + `<p class="msg ok">${T("tbSent")}</p>`;
  };
}

// QR code dei tavoli da stampare (uno per tavolo, valido per tutti i turni)
async function tgQrSheet() {
  const nT = Math.max(Math.ceil(TG.players.filter((p) => !p.dropped).length / 2), ...TG.games.map((g) => g.table_no || 0));
  if (!nT) return toast(T("tgFewPlayers"));
  let { data, error } = await sb.from("tournament_tables").select("table_no,token").eq("tournament_id", TG.t.id);
  if (error) return toast(T("error", { e: error.message }));
  const have = new Set((data || []).map((x) => x.table_no));
  const add = []; for (let i = 1; i <= nT; i++) if (!have.has(i)) add.push({ tournament_id: TG.t.id, table_no: i });
  if (add.length) { const r = await sb.from("tournament_tables").insert(add).select("table_no,token"); if (r.error) return toast(T("error", { e: r.error.message })); data = (data || []).concat(r.data || []); }
  data.sort((a, b) => a.table_no - b.table_no);
  const base = location.origin + location.pathname;
  const w = window.open("", "_blank"); if (!w) return;
  // 8 QR per foglio A4 (2 colonne × 4 righe), da ritagliare lungo le linee tratteggiate
  const cells = data.filter((x) => x.table_no <= nT).map((x) => { const url = `${base}#table-${x.token}`; const q = qrcode(0, "M"); q.addData(url); q.make();
    return `<div class="q"><p class="tn">${esc(TG.t.name)}</p><h2>${T("bkTable")} ${x.table_no}</h2>${q.createSvgTag({ cellSize: 4, margin: 1, scalable: true })}<p><b>${T("tbScan")}</b></p><p class="u">${esc(url)}</p></div>`; });
  const pages = []; for (let i = 0; i < cells.length; i += 8) pages.push(`<section class="pg">${cells.slice(i, i + 8).join("")}</section>`);
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(TG.t.name)} – QR</title><style>
    @page{size:A4 portrait;margin:8mm}*{box-sizing:border-box}body{font-family:sans-serif;margin:0}
    .pg{width:194mm;height:280mm;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(4,1fr);break-after:page;page-break-after:always}
    .pg:last-child{break-after:auto;page-break-after:auto}
    .q{border:1px dashed #999;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:2mm;overflow:hidden}
    .q h2{margin:0 0 1mm;font-size:20pt}.q svg{width:40mm;height:40mm}.q p{margin:.6mm 0;font-size:9pt}.q .tn{font-size:8pt;color:#444}.q .u{font-size:6pt;word-break:break-all;color:#666;max-width:88mm}
    @media screen{body{background:#ddd}.pg{background:#fff;margin:6mm auto;box-shadow:0 1px 4px rgba(0,0,0,.3)}}
  </style>` + pages.join(""));
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
// convalida di un risultato segnalato da un giocatore
async function tgValidate(repId) {
  const r = TG.reports.find((x) => x.id === repId); if (!r) return;
  const upd = { r1: r.r1, loss1: r.loss1, loss2: r.loss2, gen1: r.gen1, gen2: r.gen2, camp1: r.camp1, camp2: r.camp2, updated_at: new Date().toISOString() };
  if (tgOpts(TG.t).mode === "variable") { if (r.units1) upd.units1 = r.units1; if (r.units2) upd.units2 = r.units2; }
  const e1 = await sb.from("tournament_games").update(upd).eq("id", r.game_id); if (e1.error) return toast(T("error", { e: e1.error.message }));
  await sb.from("tournament_reports").update({ status: "rejected" }).eq("game_id", r.game_id).eq("status", "pending").neq("id", r.id);
  const e2 = await sb.from("tournament_reports").update({ status: "validated" }).eq("id", r.id); if (e2.error) return toast(T("error", { e: e2.error.message }));
  toast(T("tbValidatedToast")); await tgLoad(TG.t.id); tgDraw();
}
async function tgReject(repId) {
  const { error } = await sb.from("tournament_reports").update({ status: "rejected" }).eq("id", repId); if (error) return toast(T("error", { e: error.message }));
  await tgLoad(TG.t.id); tgDraw();
}
document.addEventListener("click", (e) => { const v = e.target.closest("[data-repok]"); if (v) return tgValidate(v.dataset.repok); const x = e.target.closest("[data-repko]"); if (x) return tgReject(x.dataset.repko); });

// =====================================================================
// COMUNITÀ: iscrizioni, scheda del giocatore, podio e attestati, confronto liste,
// "contro chi giocherò", stampa per il torneo, contapunti, analisi condivisa, meta, avvisi, stendardi
// =====================================================================

// ---------- 1. iscrizione online ai tornei ----------
let MYREG = null; // { tournament_id: { dropped, list_id } }
async function loadMyReg(force) {
  if (!session) { MYREG = {}; return MYREG; }
  if (MYREG && !force) return MYREG;
  const { data } = await sb.rpc("adlg_my_registrations"); MYREG = {};
  (data || []).forEach((r) => (MYREG[r.tournament_id] = r)); return MYREG;
}
const tourEnded = (t) => { const d = t.end_date || t.event_date; return d && d < new Date().toISOString().slice(0, 10); };
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tcancelwd]"); if (!b) return; b.disabled = true;
  const { error } = await sb.rpc("adlg_cancel_withdraw", { p_tournament: b.dataset.tcancelwd }); if (error) { b.disabled = false; return toast(T("error", { e: error.message })); }
  toast(T("wdCancelled")); await loadMyReg(true); tourRegPaint(TOURS.filter((t) => t.id === b.dataset.tcancelwd));
});
async function tourRegPaint(list) {
  await loadMyReg();
  list.forEach((t) => {
    const el = $("reg-" + t.id); if (!el) return;
    if (tourEnded(t) || t.closed) { el.innerHTML = `<a class="btnlink" href="#podio-${t.id}">🥇 ${T("pdOpen")}</a>${t.closed && !tourEnded(t) ? ` <span class="mut">${T("regClosed")}</span>` : ""}`; return; }
    const r = MYREG[t.id];
    if (!session) el.innerHTML = `<button data-treg="${t.id}">✍ ${T("regBtn")}</button> <span class="mut">${T("regLogin")}</span>`;
    else if (r && !r.dropped && r.withdraw_req) el.innerHTML = `<span class="msg warn regok">⏳ ${T("wdPending")}</span> <button class="lnk" data-tcancelwd="${t.id}">${T("wdCancel")}</button>`;
    else if (r && !r.dropped) el.innerHTML = `<span class="msg ok regok">✓ ${T("regDone")}${r.list_id && LISTS[r.list_id] ? ` · ${bannerOf(r.list_id, 20)} #${r.list_id} ${esc(listName(LISTS[r.list_id]))}` : ` · <span class="mut">${T("regNoList")}</span>`}</span> <button class="lnk" data-tunreg="${t.id}">${T("regWithdraw")}</button>`;
    else el.innerHTML = `<button class="pri" data-treg="${t.id}">✍ ${T("regBtn")}</button>${t.reg_invite ? ` <span class="badge">✉ ${T("regInviteBadge")}</span>` : t.reg_has_pass ? ` <span class="badge">🔑 ${T("regPassBadge")}</span>` : ""}${deadlinePassed(t) ? "" : ` <span class="mut">${T("regHelp")}</span>`}`;
    if (r && !r.dropped && !r.withdraw_req) el.insertAdjacentHTML("beforeend", regExtras(t, r));
  });
}
// ===== quota d'iscrizione: prezzo del giorno (early bird o normale) e link di pagamento con l'importo già inserito =====
const romeToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }); // AAAA-MM-GG
const isEarly = (t) => t.fee_early != null && t.fee_early_until && romeToday() <= t.fee_early_until;
const feeNow = (t) => t.fee == null ? null : isEarly(t) ? +t.fee_early : +t.fee;
// link scritto anche senza https:// (es. www.paypal.com/…): lo si completa
const fixUrl = (u) => { u = (u || "").trim(); return u && !/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? "https://" + u : u; };
function payKind(u) { try { const x = new URL(fixUrl(u)); const h = x.hostname.toLowerCase();
  if (h === "paypal.me" || h === "www.paypal.me" || ((h === "paypal.com" || h === "www.paypal.com") && /^\/paypalme\//i.test(x.pathname))) return "paypal";
  if (/(^|\.)paypal\.com$/.test(h)) return "paypallink"; // link PayPal normale (pulsante, link di pagamento, donazione…)
  if (h === "buy.stripe.com") return "stripe"; } catch (e) {} return null; }
function payUrl(t) {
  const amt = feeNow(t); if (amt == null) return null;
  const link = isEarly(t) && t.fee_link_early ? t.fee_link_early : t.fee_link; if (!link) return null;
  const k = payKind(link); let u; try { u = new URL(fixUrl(link)); } catch (e) { return null; }
  if (k === "paypal") { // PayPal.me: nome/importo con la valuta (es. paypal.me/club/25EUR)
    const parts = u.pathname.split("/").filter(Boolean); const base = /paypalme/i.test(parts[0]) ? parts.slice(0, 2) : parts.slice(0, 1);
    return `${u.origin}/${base.join("/")}/${(Math.round(amt * 100) / 100).toFixed(2).replace(/\.00$/, "")}EUR`; }
  if (k === "paypallink") { // link PayPal normale: nei vecchi pulsanti «Paga adesso» o «Dona» si può inserire l'importo, negli altri resta quello del link
    if (/\/cgi-bin\/webscr/i.test(u.pathname) && /^_(xclick|donations)$/i.test(u.searchParams.get("cmd") || "")) { u.searchParams.set("amount", (Math.round(amt * 100) / 100).toFixed(2)); u.searchParams.set("currency_code", "EUR"); }
    return u.toString(); }
  if (k === "stripe") { // link di pagamento Stripe: il prezzo è fissato nel link creato dall'organizzatore
    if (session && session.user && session.user.email) u.searchParams.set("prefilled_email", session.user.email);
    return u.toString(); }
  return null;
}
function feeInfoTxt(t) {
  if (t.fee == null) return "";
  const early = t.fee_early != null && t.fee_early_until;
  return `💶 ${T("feeInfo", { f: feeTxt(isEarly(t) ? t.fee_early : t.fee) })}${isEarly(t) ? ` <span class="badge ok">${T("feeEarlyTag")}</span> <span class="mut">${T("feeEarlyUntilTxt", { d: dFmt(t.fee_early_until), f: feeTxt(t.fee) })}</span>`
    : early ? ` <span class="mut">${T("feeEarlyOver", { d: dFmt(t.fee_early_until) })}</span>` : ""}${t.fee_note ? ` · <span class="mut">${esc(t.fee_note)}</span>` : ""}`;
}
// quota d'iscrizione (link di pagamento dell'organizzatore) e squadra del giocatore
function regExtras(t, r) {
  let h = "";
  if (t.fee != null) { const pu = payUrl(t), amt = feeNow(t);
    h += `<div class="regfee">${r.paid ? `<span class="badge ok">✓ ${T("feePaid")}${r.paid_amount != null ? " · " + feeTxt(r.paid_amount) : ""}</span>` : `<span class="badge ko">${T("feeDue", { f: feeTxt(amt) })}</span>${isEarly(t) ? ` <span class="badge ok">${T("feeEarlyTag")}</span>` : ""}
      ${pu ? ` <a class="btnlink pri" href="${esc(pu)}" target="_blank" rel="noopener">💳 ${T("feePayAmt", { f: feeTxt(amt) })}</a>` : ""}`}${t.fee_note ? ` <span class="mut small">${esc(t.fee_note)}</span>` : ""}
      ${r.paid ? "" : `<span class="mut small">${isEarly(t) ? T("feeEarlyUntilTxt", { d: dFmt(t.fee_early_until), f: feeTxt(t.fee) }) + " " : ""}${T("feeHelp")}</span>`}</div>`; }
  if (t.team_size) h += `<div class="regteam"><label>${T("teamMine", { n: t.team_size })} <input type="text" maxlength="60" value="${esc(r.team || "")}" data-myteam="${t.id}" placeholder="${esc(T("teamPh"))}"></label></div>`;
  return h;
}
const feeTxt = (f) => Number(f).toLocaleString(DLANG(), { style: "currency", currency: "EUR" });
document.addEventListener("change", async (e) => {
  const i = e.target.closest && e.target.closest("[data-myteam]"); if (!i) return;
  const { error } = await sb.rpc("adlg_set_my_team", { p_tournament: i.dataset.myteam, p_team: i.value }); if (error) return toast(T("error", { e: error.message }));
  if (MYREG && MYREG[i.dataset.myteam]) MYREG[i.dataset.myteam].team = i.value.trim() || null; toast(T("teamSaved"));
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-treg]"), u = e.target.closest("[data-tunreg]"); if (!b && !u) return;
  if (!session) return openAuth("login");
  if (b) {
    if (profile && !profile.last_name) { toast(T("regNeedName")); return openProfile(); }
    const tt = TOURS.find((x) => x.id === b.dataset.treg) || {}; const reg = MYREG && MYREG[tt.id];
    let pass = null; if (tt.reg_has_pass && !reg) { pass = prompt(T("regPassAsk")); if (pass === null) return; }
    b.disabled = true; const { data: regId, error } = await sb.rpc("adlg_register_self", { p_tournament: b.dataset.treg, ...(pass != null ? { p_pass: pass } : {}) });
    if (!error && !regId) { b.disabled = false; return toast(T("regPassBad")); }
    if (error) { b.disabled = false; const m = error.message;
      return toast(/adlg_tour_closed/.test(m) ? T("regClosed") : /adlg_reg_invite/.test(m) ? T("regInviteOnly") : /adlg_reg_pass/.test(m) ? T("regPassBad") : /adlg_reg_tries/.test(m) ? T("regPassMany") : T("error", { e: m })); }
    toast(T("regDoneToast")); await loadMyReg(true); tourRegPaint(TOURS.filter((t) => t.id === b.dataset.treg));
  } else {
    if (!u.dataset.sure) { u.dataset.sure = 1; u.textContent = "✓? " + T("wdAsk"); return; }
    const { error } = await sb.rpc("adlg_unregister_self", { p_tournament: u.dataset.tunreg });
    if (error) return toast(T("error", { e: error.message }));
    toast(T("wdSent")); await loadMyReg(true); tourRegPaint(TOURS.filter((t) => t.id === u.dataset.tunreg));
  }
});

// ---------- 3. scheda del giocatore (#giocatore-e760 dal numero ADLG, #giocatore-p<id> dal giocatore del torneo) ----------
const playerLink = (p, txt) => (p && (p.elo_no || p.id) ? `<a class="plink" href="#giocatore-${p.elo_no ? "e" + p.elo_no : "p" + p.id}">${txt}</a>` : txt);
// "prepara la partita": l'avversario è solo il numero della lista (non la sua lista vera); le unità si aggiungono a mano come sempre
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-coopp]"); if (!b) return;
  const st = coState(); const id = +b.dataset.coopp; if (!LISTS[id]) return;
  st.opp = { list: id, mode: "typ", hand: null, gq: null }; st.tab = "plan"; coSave();
  location.hash = "#partita"; toast(T("pcPrepToast", { a: `#${id} ${listName(LISTS[id])}` }));
});
// ---------- 4. avvisi: nuovi abbinamenti e fine turno (con la pagina aperta o l'app installata) ----------
const FOLLOW_KEY = "adlg-follow";
const follows = () => { try { return JSON.parse(localStorage.getItem(FOLLOW_KEY) || "{}"); } catch (e) { return {}; } };
const setFollows = (f) => { try { localStorage.setItem(FOLLOW_KEY, JSON.stringify(f)); } catch (e) {} };
async function notify(title, body, tag) {
  if (!("Notification" in window) || Notification.permission !== "granted") { toast(title + " – " + body); return; }
  try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg) return reg.showNotification(title, { body, tag, icon: "img/icon-192.png", badge: "img/icon-192.png" }); } catch (e) {}
  try { new Notification(title, { body, tag, icon: "img/icon-192.png" }); } catch (e) {}
}
async function followToggle(t) {
  const f = follows();
  if (f[t.id]) { delete f[t.id]; setFollows(f); toast(T("ntOff")); return false; }
  if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
  f[t.id] = { round: 0, timerNote: "", name: t.name }; setFollows(f);
  if (session && window.ADLG_PUSH && !window.ADLG_PUSH.active() && "Notification" in window && Notification.permission === "granted") window.ADLG_PUSH.on();
  toast("Notification" in window && Notification.permission === "granted" ? T("ntOn") : T("ntOnNoPerm")); followPoll(); return true;
}
let FOLLOW_TIMER = null;
async function followPoll() {
  clearTimeout(FOLLOW_TIMER); const f = follows(); const ids = Object.keys(f); if (!ids.length) return;
  for (const id of ids) {
    try {
      const { data: t } = await sb.from("tournaments").select("id,name,pairing").eq("id", id).maybeSingle(); if (!t) continue;
      const { data } = await sb.rpc("adlg_tournament_public", { p_tournament: id }); if (!data) continue;
      const games = data.games || [], players = data.players || []; const R = Math.max(0, ...games.map((g) => g.round));
      const st = f[id];
      if (R > (st.round || 0)) {
        if (st.round) { // al primo controllo non si avvisa di turni già noti
          const me = profile ? players.find((p) => p.elo_no && profile.elo_no && p.elo_no === profile.elo_no) || players.find((p) => profile.last_name && p.name.toLowerCase().includes(profile.last_name.toLowerCase()) && (!profile.first_name || p.name.toLowerCase().includes(profile.first_name.toLowerCase()))) : null;
          const g = me && games.find((x) => x.round === R && (x.p1 === me.id || x.p2 === me.id));
          const opp = g && players.find((p) => p.id === (g.p1 === me.id ? g.p2 : g.p1));
          if (!(g && window.ADLG_PUSH && window.ADLG_PUSH.active())) notify(`${t.name}: ${T("tgRoundN", { n: R })}`, g ? (opp ? T("ntYourGame", { t: g.table_no || "?", o: opp.name }) : T("tgByeRow")) : T("ntPairings"), "r" + id);
        }
        st.round = R;
      }
      const tm = t.pairing && t.pairing.timer;
      if (tm && tm.ends_at) {
        const left = (new Date(tm.ends_at).getTime() - Date.now()) / 60000;
        const key = tm.round + "|" + tm.ends_at;
        if (left > 0 && left <= 15 && st.timerNote !== key + "|15") { st.timerNote = key + "|15"; notify(t.name, T("ntTimer15", { n: tm.round || R }), "t" + id); }
        else if (left <= 0 && left > -10 && st.timerNote !== key + "|0") { st.timerNote = key + "|0"; notify(t.name, T(tm.variable ? "ntTimerExtra" : "ntTimerEnd", { n: tm.round || R }), "t" + id); }
      }
    } catch (e) {}
  }
  setFollows(f); FOLLOW_TIMER = setTimeout(followPoll, 60000);
}

// ---------- 5. podio, classifica finale stampabile e attestati (#podio-<torneo>) ----------
let PD_PRINTING = false;
async function renderPodium(id) {
  const B = $("podioBody"); B.textContent = T("loading");
  let t = TOURS.find((x) => x.id === id);
  const { data: tr } = await sb.from("tournaments").select("*").eq("id", id).maybeSingle(); if (tr) t = tr;
  if (!t) { B.innerHTML = `<p class="mut">${T("noTournaments")}</p>`; return; }
  const { data, error } = await sb.rpc("adlg_tournament_public", { p_tournament: id });
  if (error || !data) { B.innerHTML = `<p class="mut">${T("tgNotPublic")}</p>`; return; }
  const players = data.players || [], games = data.games || [];
  const o = tgOpts(t); const rows = TY().standings(players, games, { mode: o.mode, byePts: o.byePts }).filter((r) => !r.p.dropped);
  const top = rows.slice(0, 3); const when = tourDates(t, true);
  B.innerHTML = `<div class="row noprint"><a href="#tgame-${t.id}">← ${esc(t.name)}</a><button id="pdPrint">🖨 ${T("pdPrint")}</button><button id="pdPng">🖼 ${T("pdPng")}</button><button id="pdCerts">📜 ${T("pdCerts")}</button>
      <label class="mut"><input type="checkbox" id="pdAll"> ${T("pdAllCerts")}</label></div>
    <div class="pdpage"><div id="pdSvg">${podiumSvg(t, top, when)}</div>
    <h2>${T("pdFinal")}</h2><table class="st pdtable"><thead><tr><th class="n">#</th><th>${T("player")}</th><th>${T("tgClubCol")}</th><th>${T("listCol")}</th><th class="n">${T("tgPts")}</th><th class="n">${T("pcWDL")}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td class="n">${r.rank}</td><td>${playerLink(r.p, esc(r.p.name))} ${idTag(r.p)}</td><td>${esc(r.p.club || "")}</td><td class="bancell">${r.p.list_id ? `${bannerOf(r.p.list_id, 20)}#${r.p.list_id} ${esc(listName(LISTS[r.p.list_id]))}` : ""}</td><td class="n"><b>${r.total}</b></td><td class="n">${r.W}/${r.D}/${r.L}</td></tr>`).join("")}</tbody></table></div>
    <div id="pdCertBox"></div>`;
  $("pdPrint").onclick = () => { $("pdCertBox").innerHTML = ""; window.print(); };
  $("pdPng").onclick = () => svgToPng($("pdSvg").querySelector("svg"), `podio-${t.name}`.replace(/[^\p{L}\p{N} ._-]+/gu, " ").trim() + ".png");
  $("pdCerts").onclick = () => {
    const list = $("pdAll").checked ? rows : top;
    $("pdCertBox").innerHTML = list.map((r) => `<div class="cert"><div class="certin">
      <div class="certban">${r.p.list_id ? bannerOf(r.p.list_id, 140) : ""}</div>
      <p class="certk">${T("pdCertTitle")}</p><h1>${esc(r.p.name)}</h1>
      <p class="certrank">${T("pdCertRank", { n: r.rank, t: rows.length })}</p>
      <p>${esc(t.name)}<br><span class="mut">${esc(when)}${t.location ? " · " + esc(t.location) : ""}</span></p>
      ${r.p.list_id ? `<p>${T("pdCertArmy")}: <b>#${r.p.list_id} ${esc(listName(LISTS[r.p.list_id]))}</b></p>` : ""}
      <p class="mut">${T("tgPts")}: ${r.total} · ${T("pcWDL")}: ${r.W}/${r.D}/${r.L}</p>
      <div class="certsign"><span>${esc(t.organizer_name || "")}</span><span>${esc(t.referee_name || "")}</span></div></div></div>`).join("");
    if (PD_PRINTING) return; PD_PRINTING = true;
    document.body.classList.add("printcerts"); setTimeout(() => { try { window.print(); } finally { document.body.classList.remove("printcerts"); PD_PRINTING = false; } }, 300);
  };
}
function podiumSvg(t, top, when) {
  const W = 900, H = 520, steps = [{ i: 1, x: 120, h: 150, c: "#c9c6bc" }, { i: 0, x: 345, h: 210, c: "#d9b13a" }, { i: 2, x: 570, h: 110, c: "#b9824a" }];
  const ban = (id, x, y, h) => (id && window.BANNERS ? window.BANNERS.banner(LISTS[id], h).replace("<svg ", `<svg x="${x}" y="${y}" `) : "");
  const tx = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${tx(t.name)}" style="max-width:${W}px;font-family:Georgia,serif">
    <defs><linearGradient id="pdbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6ecd2"/><stop offset="1" stop-color="#e6cf9a"/></linearGradient></defs>
    <rect width="${W}" height="${H}" rx="18" fill="url(#pdbg)"/><rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="12" fill="none" stroke="#8a2a2a" stroke-width="3"/>
    <text x="${W / 2}" y="58" text-anchor="middle" font-size="34" fill="#6b1f1f">${tx(t.name)}</text><text x="${W / 2}" y="88" text-anchor="middle" font-size="18" fill="#5a3e2e">${tx(when)}${t.location ? " · " + tx(t.location) : ""}</text>`;
  steps.forEach((st) => { const r = top[st.i]; if (!r) return; const y = H - 40 - st.h;
    s += `<rect x="${st.x}" y="${y}" width="210" height="${st.h}" rx="6" fill="${st.c}" stroke="#5a3e2e" stroke-width="2"/><text x="${st.x + 105}" y="${y + 62}" text-anchor="middle" font-size="54" font-weight="700" fill="#fff" stroke="#5a3e2e" stroke-width="1">${st.i + 1}</text>`;
    s += ban(r.p.list_id, st.x + 60, y - 170, 100);
    s += `<text x="${st.x + 105}" y="${y - 44}" text-anchor="middle" font-size="22" font-weight="700" fill="#2a1d14">${tx(r.p.name)}</text><text x="${st.x + 105}" y="${y - 20}" text-anchor="middle" font-size="15" fill="#5a3e2e">${tx(r.p.list_id ? listName(LISTS[r.p.list_id]) : "")} · ${r.total} pt</text>`; });
  return s + `<text x="${W - 24}" y="${H - 16}" text-anchor="end" font-size="12" fill="#8a6a4a">adlg-armylist.vercel.app</text></svg>`;
}
function svgToPng(svg, name) {
  if (!svg) return; const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image(); const W = 1800, H = Math.round(W * svg.viewBox.baseVal.height / svg.viewBox.baseVal.width);
  img.onload = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(img, 0, 0, W, H);
    c.toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/png"); };
  img.onerror = () => toast(T("error", { e: "PNG" }));
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
}

// ---------- 6 e 7. probabilità di una lista contro altri eserciti (simulazione a pezzi, senza bloccare la pagina) ----------
function oddsVs(armyA, listIds, onRow, n = 300) {
  const SA = SIM.armyUnits(armyA, LISTS, A); let k = 0; let stop = false;
  const next = () => {
    if (stop || k >= listIds.length) return; const id = listIds[k++];
    try { const b = SIM.typicalArmy(id, armyA.points || 200, LISTS, A); const SB = SIM.armyUnits(b, LISTS, A);
      onRow(id, SIM.estimate(SA, SB, LISTS[armyA.list], LISTS[id], { n, seed: 11 + armyA.list * 1000 + id })); } catch (e) { onRow(id, null); }
    setTimeout(next, 0);
  };
  setTimeout(next, 0); return () => (stop = true);
}
const wdlBar = (e) => (e ? `<div class="oddsBar mini"><span class="w" style="flex:${e.W}"></span><span class="d" style="flex:${e.D}"></span><span class="l" style="flex:${e.L}"></span></div><small>${Math.round(e.W * 100)}% / ${Math.round(e.D * 100)}% / ${Math.round(e.L * 100)}%</small>` : "—");
let META_TOP = null;
async function metaTop() { if (META_TOP) return META_TOP; const { data } = await sb.rpc("adlg_meta", { p_months: 24 }); const ids = (data || []).map((r) => r.list_id).filter((i) => LISTS[i]);
  META_TOP = ids.length >= 6 ? ids.slice(0, 8) : [...new Set(ids.concat([53, 105, 55, 42, 109, 261, 182, 89]))].filter((i) => LISTS[i]).slice(0, 8); return META_TOP; }

// 6. confronto tra due liste salvate
// differenze truppa per truppa tra due liste salvate
function cmpUnitDiff(x, y) {
  const tally = (a) => { const m = new Map(); a.corps.forEach((c) => { const CL = LISTS[c.ally ? c.ally.list : a.list]; (c.units || []).forEach((u) => { const k = A.unitLabel(CL, u); m.set(k, (m.get(k) || 0) + u.qty); }); }); return m; };
  const A1 = tally(x.data.army), B1 = tally(y.data.army); const keys = [...new Set([...A1.keys(), ...B1.keys()])].sort();
  const rows = keys.map((k) => { const a = A1.get(k) || 0, b = B1.get(k) || 0; return { k, a, b, d: b - a }; });
  const diff = rows.filter((r) => r.d), same = rows.filter((r) => !r.d);
  return `<h3>${T("cmpDiffT")}</h3>${diff.length ? `<table class="st cmpdiff"><thead><tr><th>${T("colTroop")}</th><th class="n">${esc(x.name)}</th><th class="n">${esc(y.name)}</th><th class="n">Δ</th></tr></thead><tbody>${diff.map((r) =>
    `<tr><td>${esc(r.k)}</td><td class="n">${r.a}</td><td class="n">${r.b}</td><td class="n ${r.d > 0 ? "dplus" : "dmin"}">${r.d > 0 ? "+" : ""}${r.d}</td></tr>`).join("")}</tbody></table>` : `<p class="mut">${T("cmpDiffNone")}</p>`}
    ${same.length ? `<details><summary class="mut">${T("cmpSame", { n: same.length })}</summary><p class="mut small">${same.map((r) => `${r.a}× ${esc(r.k)}`).join(" · ")}</p></details>` : ""}`;
}
async function mineCompare(ids) {
  const box = $("mCompare"); box.hidden = false; box.innerHTML = `<p class="mut">${T("loading")}</p>`; box.scrollIntoView({ block: "start", behavior: "smooth" });
  const { data, error } = await sb.from("armylists").select("id,name,list_id,points,data").in("id", ids);
  if (error || !data || data.length < 2) { box.innerHTML = `<p class="msg err">${esc(error ? error.message : "?")}</p>`; return; }
  const L2 = ids.map((id) => data.find((x) => x.id === id)).filter((x) => x && x.data && x.data.army);
  const info = (x) => { const a = x.data.army; const c = A.armyCost(a, LISTS), k = A.cohesion(a, LISTS), m = A.commandInfo(a, LISTS);
    return { a, rows: [[T("tgPts"), `${c.total}/${a.points}`], [T("unitsWord"), k.units], [T("armyBreak"), k.breakPoint], [T("initiative"), A.initiative(a, LISTS).total], [T("cmdValue"), `+${m.used}/+${m.max}`], [T("pcCorps"), a.corps.length]] }; };
  const I = L2.map(info); const opp = await metaTop();
  box.innerHTML = `<div class="row"><h2 style="margin:0">⚖ ${T("lcTitle")}</h2><button id="mCmpX">${T("close")}</button></div>
    <div class="cmpgrid">${L2.map((x, i) => `<div class="card"><div class="cosumhead">${bannerOf(x.list_id, 48)}<div><b>${esc(x.name)}</b><br><span class="mut">#${x.list_id} ${esc(listName(LISTS[x.list_id]))}</span></div></div>
      <table class="st"><tbody>${I[i].rows.map(([k, v], j) => { const o = I[1 - i].rows[j][1]; const better = typeof v === "number" && typeof o === "number" && v !== o ? (j === 2 ? v > o : v > o) : false; return `<tr><td>${k}</td><td class="n ${better ? "good" : ""}"><b>${v}</b></td></tr>`; }).join("")}</tbody></table>
      <div id="cmpSum${i}" class="cosum"></div></div>`).join("")}</div>
    ${cmpUnitDiff(L2[0], L2[1])}
    <h3>${T("cmpVs")}</h3><p class="mut">${T("cmpVsHelp")}</p>
    <table class="st cmpodds"><thead><tr><th>${T("cmpOpp")}</th><th>${esc(L2[0].name)}</th><th>${esc(L2[1].name)}</th></tr></thead><tbody>${opp.map((id) => `<tr><td class="bancell">${bannerOf(id, 22)}#${id} ${esc(listName(LISTS[id]))}</td><td id="co0-${id}">…</td><td id="co1-${id}">…</td></tr>`).join("")}</tbody></table>`;
  L2.forEach((x, i) => coSum($("cmpSum" + i), x.data.army));
  $("mCmpX").onclick = () => { box.hidden = true; box.innerHTML = ""; };
  L2.forEach((x, i) => oddsVs(x.data.army, opp, (id, e) => { const td = $(`co${i}-${id}`); if (td) td.innerHTML = wdlBar(e); }));
}

// 7. la mia lista contro gli iscritti del torneo
function tgMatchup(P) {
  const t = TG.t; const ids = [...new Set(TG.players.filter((p) => !p.dropped && p.list_id && LISTS[p.list_id]).map((p) => p.list_id))];
  const mine = (CO && CO.saved) || []; const hasB = army && army.list;
  P.innerHTML = `<p class="mut">${T("muHelp")}</p>
    <div class="row"><label>${T("muMine")} <select id="muSel">${hasB ? `<option value="builder">${T("coFromBuilder")}: #${army.list} ${esc(listName(LISTS[army.list]))}</option>` : ""}</select></label><button class="pri" id="muGo">${T("muGo")}</button></div>
    <div id="muOut">${ids.length ? "" : `<p class="mut">${T("muNone")}</p>`}</div>`;
  if (session) sb.from("armylists").select("id,name,list_id,points,data").eq("owner", session.user.id).order("updated_at", { ascending: false }).then(({ data }) => {
    const s = $("muSel"); if (!s) return; (data || []).filter((x) => x.data && x.data.army).forEach((x) => { const o = document.createElement("option"); o.value = x.id; o.textContent = `${x.name} (#${x.list_id} ${listName(LISTS[x.list_id])})`; o._army = x.data.army; s.appendChild(o); });
    if (!hasB && !s.options.length) $("muGo").disabled = true;
  });
  else if (!hasB) $("muOut").innerHTML = `<p class="mut">${T("muNoList")}</p>`;
  let stop = null;
  $("muGo").onclick = () => {
    const s = $("muSel"); const o = s.options[s.selectedIndex]; const a = o && o.value === "builder" ? army : o && o._army; if (!a || !ids.length) return;
    if (stop) stop();
    const cnt = {}; TG.players.forEach((p) => { if (!p.dropped && p.list_id) cnt[p.list_id] = (cnt[p.list_id] || 0) + 1; });
    $("muOut").innerHTML = `<table class="st"><thead><tr><th>${T("muArmy")}</th><th class="n">${T("muPlayers")}</th><th>${T("oddsWin")} / ${T("oddsDraw")} / ${T("oddsLoss")}</th></tr></thead><tbody id="muRows"></tbody></table><p class="mut" id="muAvg"></p>`;
    const res = [];
    stop = oddsVs({ ...a, points: a.points || t.points }, ids, (id, e) => {
      if (e) res.push({ id, e, n: cnt[id] });
      res.sort((x, y) => x.e.W + x.e.D / 2 - (y.e.W + y.e.D / 2));
      $("muRows").innerHTML = res.map((r) => `<tr><td class="bancell">${bannerOf(r.id, 22)}#${r.id} ${esc(listName(LISTS[r.id]))}<br><small class="mut">${esc(TG.players.filter((p) => p.list_id === r.id && !p.dropped).map((p) => p.name).join(", "))}</small></td><td class="n">${r.n}</td><td>${wdlBar(r.e)}</td></tr>`).join("");
      const tot = res.reduce((s, r) => s + r.n, 0); if (tot) $("muAvg").textContent = T("muAvg", { p: Math.round(res.reduce((s, r) => s + (r.e.W + r.e.D / 2) * r.n, 0) / tot * 100) });
    });
  };
}

// ---------- 8. stampa della lista per il torneo (A4) ----------
function printArmy() {
  if (!army.list) return toast(T("emptyTitle"));
  const L = LISTS[army.list]; const cost = A.armyCost(army, LISTS), k = A.cohesion(army, LISTS), m = A.commandInfo(army, LISTS);
  const errs = A.tournamentCheck(army, LISTS, tourOf(), typeName).concat(A.validate(army, LISTS)).filter((x) => x.level === "err");
  const who = profile ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") : "";
  const corps = army.corps.map((c, ci) => { const CL = listOf(c); const g = c.general; const ck = k.perCorps && k.perCorps[ci];
    return `<section class="pc"><h3><span class="sw" style="background:${corpsColor(c, ci)}"></span>${ci === 0 ? T("exportTitle") : T("corps", { n: ci + 1 })}${c.ally ? " – " + T("exportAlly") + " " + esc(listName(CL)) : ""}</h3>
      <p>${T("exportGen")}: <b>${T(g.quality)}</b>${g.unreliable ? " · " + T("unreliable") : ""} · ${cost.perCorps[ci]} pt${ck ? ` · ${ck.units} ${T("unitsWord")}` : ""}</p>
      <table><thead><tr><th>${T("qtyShort")}</th><th>${T("colTroop")}</th><th class="n">pt</th></tr></thead><tbody>${c.units.map((u, ui) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item];
        return `<tr><td class="n">${u.qty}</td><td>${it ? glyphHtml(it, CL) : ""} ${esc(A.unitLabel(CL, u))}${g.included && g.includedIn === ui ? ` <b>[${T("exportGen")}]</b>` : ""}</td><td class="n">${A.unitCost(CL, u, army.points) * u.qty}</td></tr>`; }).join("")}</tbody></table></section>`; }).join("");
  const opts = army.options.map((si) => L.sections[si].title).filter(Boolean);
  const html = `<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>${esc(armyName || listName(L))}</title>
    <style>@page{size:A4;margin:12mm}body{font:11pt/1.35 Georgia,serif;color:#222;margin:0}header{display:flex;gap:14px;align-items:center;border-bottom:2px solid #8a2a2a;padding-bottom:8px}
    h1{margin:0;font-size:22pt;color:#6b1f1f}h3{margin:10px 0 2px;font-size:12pt;display:flex;align-items:center;gap:6px}.sw{display:inline-block;width:12px;height:12px;border-radius:2px}
    table{width:100%;border-collapse:collapse;font-size:10pt}td:first-child,th:first-child{width:3em}td:last-child,th:last-child{width:3.5em}td,th{border-bottom:1px solid #ccc;padding:2px 4px;text-align:left;vertical-align:middle}.n{text-align:right}th{font-size:9pt;color:#555}
    .kp{display:flex;gap:10px;margin:8px 0;flex-wrap:wrap}.kp div{border:1px solid #c9b48a;border-radius:6px;padding:4px 10px;text-align:center}.kp b{display:block;font-size:16pt}
    .pc{break-inside:avoid}.ok{color:#2f6b3a}.err{color:#b3261e}svg.glyph{vertical-align:middle}.foot{margin-top:12px;font-size:9pt;color:#666;display:flex;justify-content:space-between}
    .sig{margin-top:20px;display:flex;gap:40px}.sig div{flex:1;border-top:1px solid #999;padding-top:2px;font-size:9pt;color:#666}</style></head><body>${G.defs()}${window.BANNERS ? window.BANNERS.defs() : ""}
    <header>${bannerOf(army.list, 110)}<div><h1>${esc(armyName || listName(L))}</h1><div>ADLG V4 · #${L.id} ${esc(listName(L))}${L.name_en && L.name_en !== listName(L) ? ` (${esc(L.name_en)})` : ""} · ${esc(TD(L.dates))}</div>
      <div>${tourOf() ? `${T("tournament")}: <b>${esc(tourOf().name)}</b> · ` : ""}${who ? `${T("player")}: <b>${esc(who)}</b>` : ""}</div>${opts.length ? `<div>${T("exportOpts")}: ${esc(opts.join(", "))}</div>` : ""}</div></header>
    <div class="kp"><div><b>${cost.total}/${army.points}</b>pt</div><div><b>${k.units}</b>${T("unitsWord")}</div><div><b>${k.breakPoint}</b>${T("armyBreak")}</div><div><b>${A.initiative(army, LISTS).total}</b>${T("initiative")}</div><div><b>+${m.used}/+${m.max}</b>${T("cmdValue")}</div><div><b>${esc(listTerr(L))}</b>${T("colTerr")}</div></div>
    ${corps}
    <p class="${errs.length ? "err" : "ok"}">${errs.length ? T("exportWarn", { n: errs.length }) + "<br>" + errs.map((x) => "– " + esc(x.text)).join("<br>") : "✓ " + T("exportOk")}</p>
    <div class="sig"><div>${T("prSigPlayer")}</div><div>${T("prSigChecker")}</div></div>
    <div class="foot"><span>adlg-armylist.vercel.app</span><span>${new Date().toLocaleString("it-IT", DTNUM)}</span></div>
    <script>setTimeout(function(){window.print()},400)<\/script></body></html>`;
  const w = window.open("", "_blank"); if (!w) return toast(T("prPopup"));
  w.document.open(); w.document.write(html); w.document.close();
}
const glyphHtml = (it, L) => G.glyph(it, "#9a3b2b", 30, 0, "", L);
// regole CSS del tavolo di schieramento, copiate nelle pagine da stampare
function deployCss() { const out = [];
  const keep = (sel) => /\.(dtable|dline|dcorps|dl|dlabel|dzone|dcamp|dbanner|dbase|fempty|dfront|dterr|d1|d2|flag)\b|:root/.test(sel);
  [...document.styleSheets].forEach((sh) => { let rules; try { rules = sh.cssRules; } catch (_) { return; }
    [...(rules || [])].forEach((r) => { if (r.selectorText && keep(r.selectorText)) out.push(r.cssText); }); });
  return out.join("\n"); }
// scheda da tavolo: schieramento disegnato, schede delle unità e caselle per segnare le perdite di ogni comando
function printTableSheet() {
  if (!army.list) return toast(T("emptyTitle"));
  const L = LISTS[army.list]; const cost = A.armyCost(army, LISTS), k = A.cohesion(army, LISTS); const S = window.ADLG_SIM;
  const dep = $("deploy") && $("deploy").querySelector(".dtable") ? $("deploy").querySelector(".dtable").outerHTML : "";
  const boxes = (n) => `<span class="bx">${Array.from({ length: n }, () => "☐").join(" ")}</span>`;
  const corps = army.corps.map((c, ci) => { const CL = listOf(c); const ck = k.perCorps[ci] || { units: 0, cohesion: 0 };
    const rows = c.units.map((u, ui) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item]; if (!it) return ""; const p = unitProf(it, u);
      const skills = p ? ["impact", "imp", "a2m", "polearm", "support", "pavise", "stakes", "expendable"].filter((q) => p[q]).map((q) => T("sk_" + q)).join(", ") : "";
      const cfF = p && S ? S.cf(p, S.profile("Medium swordsmen", "O", []), true) : "", cfM = p && S ? S.cf(p, S.profile("Medium cavalry", "O", []), true) : "";
      return `<tr><td class="n"><b>${u.qty}</b></td><td>${G.glyph(it, corpsColor(c, ci), 44, 0, "", CL, p ? { q: p.q, arm: p.armour } : null)}</td>
        <td><b>${esc(troopName(it))}</b>${it.label ? `<br><span class="m">${esc(LBL(it))}</span>` : ""}${u.upgrades.length ? `<br><span class="m">${esc(u.upgrades.map(upName).join(", "))}</span>` : ""}${c.general.included && c.general.includedIn === ui ? ` <b>★ ${T("tipGen")}</b>` : ""}</td>
        <td>${p ? T("tipQ_" + p.q) + (p.armour ? " · " + T("tipArm" + p.armour) : "") : ""}</td><td class="n">${p ? p.coh : ""}</td><td>${p && p.shoot ? T("sh_" + p.shoot) : ""}</td>
        <td class="n">${p ? `+${cfF} / +${cfM}` : ""}</td><td>${esc(skills)}</td><td>${boxes(u.qty)}</td></tr>`; }).join("");
    return `<section class="pc"><h3><span class="sw" style="background:${corpsColor(c, ci)}"></span>${ci === 0 ? T("corpsCiC") : T("corps", { n: ci + 1 })}${c.ally ? " – " + esc(listName(CL)) : ""}
      <span class="m">· ${T("exportGen")} ${T(c.general.quality)} · ${cost.perCorps[ci]} pt</span></h3>
      <p class="brk">${T("tsCorpsBreak", { n: ck.cohesion })} ${boxes(ck.cohesion)}</p>
      <table><thead><tr><th>${T("qtyShort")}</th><th></th><th>${T("colTroop")}</th><th>${T("tsQual")}</th><th>${T("tipCoh")}</th><th>${T("tipShoot")}</th><th>${T("tsCf")}</th><th>${T("tipSkills")}</th><th>${T("tsLost")}</th></tr></thead><tbody>${rows}</tbody></table></section>`; }).join("");
  const html = `<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>${esc(T("tsTitle"))} – ${esc(armyName || listName(L))}</title>
    <style>${deployCss()}</style>
    <style>@page{size:A4 landscape;margin:9mm}body{font:10pt/1.3 Georgia,serif;color:#222;margin:0;background:#fff}
    .hd{display:flex;gap:12px;align-items:center;border-bottom:2px solid #8a2a2a;padding-bottom:6px;margin-bottom:8px}.hd h1{margin:0;font-size:18pt;color:#6b1f1f}
    .kp{display:flex;gap:8px;flex-wrap:wrap}.kp div{border:1px solid #c9b48a;border-radius:6px;padding:2px 8px;text-align:center}.kp b{display:block;font-size:14pt}
    h3{margin:10px 0 2px;font-size:12pt;display:flex;align-items:center;gap:6px}.sw{display:inline-block;width:12px;height:12px;border-radius:2px}.m{color:#666;font-weight:normal;font-size:9pt}
    table{width:100%;border-collapse:collapse;font-size:9pt}th,td{border-bottom:1px solid #ccc;padding:2px 4px;text-align:left;vertical-align:middle}th{background:#efe7d3}.n{text-align:center}
    .bx{letter-spacing:1px;font-size:11pt}.brk{margin:2px 0 4px}.pc{break-inside:avoid}.dep{break-inside:avoid;margin-bottom:6px}.dep .dtable{max-width:100%}
    .dhint,.darr{display:none!important}svg.glyph{vertical-align:middle}</style></head><body>${G.defs()}${window.BANNERS ? window.BANNERS.defs() : ""}
    <div class="hd">${bannerOf(army.list, 70)}<div><h1>${esc(armyName || listName(L))}</h1><div>#${L.id} ${esc(listName(L))} · ${cost.total}/${army.points} pt</div></div>
      <div class="kp" style="margin-left:auto"><div><b>${k.units}</b>${T("unitsWord")}</div><div><b>${k.breakPoint}</b>${T("armyBreak")}</div><div><b>${A.initiative(army, LISTS).total}</b>${T("initiative")}</div></div></div>
    <p class="brk"><b>${T("tsArmyBreak", { n: k.breakPoint })}</b> ${boxes(k.breakPoint)}</p>
    ${dep ? `<div class="dep">${dep}</div>` : ""}${corps}
    <p class="m">${T("tsCfNote")}</p>
    <script>setTimeout(function(){window.print()},700)<\/script></body></html>`;
  const w = window.open("", "_blank"); if (!w) return toast(T("prPopup"));
  w.document.open(); w.document.write(html); w.document.close();
}

// ---------- 9. contapunti durante la partita ----------
// Ogni unità ha i suoi punti di coesione (PC) secondo il tipo (tabella dei tipi di truppa, pag. 22):
// LI, LH e artiglieria 2 · LMI, MI, leve, cavalleria, catafratti, cavalieri ed elefanti 3 · fanteria pesante e carri da guerra 4 · carri falcati 1.
// Arrivata a 0 PC l'unità va in rotta. Perdite dell'esercito: unità in rotta 2, unità che ha perso PC o uscita dal tavolo 1 (le sacrificabili non contano).
const cntOf = (C, k, i, u) => { let v = C[k][i]; if (typeof v === "string") v = v === "dis" ? { l: 1 } : v === "out" ? { o: true } : v === "rout" ? { l: u.p.coh } : {}; return v || {}; };
const cntLoss = (u, v) => (u.p.expendable ? 0 : (v.l || 0) >= u.p.coh ? 2 : v.o || (v.l || 0) > 0 ? 1 : 0);
const cntState = (u, v) => ((v.l || 0) >= u.p.coh ? "rout" : v.o ? "out" : (v.l || 0) > 0 ? "dis" : "ok");
// recuperare punti di coesione (pag. 55): non elefanti né sacrificabili.
// lontano più di 4 UD da tutti i nemici: 3+ senza PC · entro 4 UD: 4+ per 1 PC · in mischia o supporto: 5+ per 2 PC;
// +1 al dado col generale incluso o aggregato, +1 PC se fuori dal raggio di comando. Si recupera 1 punto di coesione.
function coRally(u, ok) {
  let d = $("rallyDlg"); if (!d) { d = document.createElement("dialog"); d.id = "rallyDlg"; d.className = "rallydlg"; document.body.appendChild(d); }
  const st = coState(); const R = (st.rally = st.rally || { sit: "near", gen: false, out: false });
  const SIT = { far: { need: 3, pc: 0 }, near: { need: 4, pc: 1 }, melee: { need: 5, pc: 2 } };
  const draw = (msg) => {
    const s0 = SIT[R.sit]; const need = Math.max(2, s0.need - (R.gen ? 1 : 0)), cost = s0.pc + (R.out ? 1 : 0);
    d.innerHTML = `<form method="dialog" class="rallyf"><h3>🩹 ${T("rlTitle")}</h3><p><b>${esc(u.label)}</b></p>
      ${["far", "near", "melee"].map((k) => `<label class="block"><input type="radio" name="sit" value="${k}" ${R.sit === k ? "checked" : ""}> ${T("rlSit_" + k)}</label>`).join("")}
      <label class="block"><input type="checkbox" name="gen" ${R.gen ? "checked" : ""}> ${T("rlGen")}</label>
      <label class="block"><input type="checkbox" name="out" ${R.out ? "checked" : ""}> ${T("rlOut")}</label>
      <p class="rlneed">${T("rlNeed", { n: need, c: cost })}</p>${msg || ""}
      <div class="row"><button type="button" class="pri" id="rlRoll">🎲 ${T("rlRoll")}</button><button type="button" id="rlYes">✓ ${T("rlYes")}</button><button value="x">${T("close")}</button></div>
      <p class="mut small">${T("rlRule")}</p></form>`;
    d.querySelectorAll("input").forEach((x) => (x.onchange = () => { const f = d.querySelector("form"); R.sit = f.sit.value; R.gen = f.gen.checked; R.out = f.out.checked; coSave(); draw(); }));
    $("rlYes").onclick = () => { d.close(); ok(); };
    $("rlRoll").onclick = () => { const r = 1 + Math.floor(Math.random() * 6); const good = r >= need;
      draw(`<p class="msg ${good ? "ok" : "warn"}">🎲 <b>${r}</b> – ${good ? T("rlOk") : T("rlKo")}</p>`); if (good) setTimeout(() => { d.close(); ok(); }, 900); };
  };
  draw(); d.showModal();
}
function coCount(box) {
  const st = coState(); const key = COX.armyA.list + "|" + COX.armyB.list;
  if (!st.count || st.count.key !== key) st.count = { a: {}, b: {}, turn: 1, key };
  const C = st.count; const brkA = A.cohesion(COX.armyA, LISTS).breakPoint, brkB = A.cohesion(COX.armyB, LISTS).breakPoint;
  const tot = (k, S) => S.units.reduce((t, u, i) => t + cntLoss(u, cntOf(C, k, i, u)), 0);
  const side = (k, S, brk, title, army0) => {
    const loss = tot(k, S); const left = brk - loss; const cls = left <= 0 ? "bad" : left <= 2 ? "warn" : "";
    const byCorps = {}; S.units.forEach((u, i) => (byCorps[u.corps] = byCorps[u.corps] || []).push(i));
    return `<div class="cntside"><div class="cnthead ${cls}">${bannerOf(army0.list, 40)}<div><b>${title}</b><div class="cntbar"><span style="width:${Math.min(100, loss / brk * 100)}%"></span></div>
        <small>${T("cntLoss", { l: loss, b: brk })} · ${left <= 0 ? `<b>${T("cntBroken")}</b>` : left <= 2 ? `<b>${T("cntNear", { n: left })}</b>` : T("cntLeft", { n: left })}</small></div></div>
      ${Object.entries(byCorps).map(([ci, idx]) => `<div class="cntcorps"><div class="mut small"><span class="cflag" style="background:${corpsColor(army0.corps[ci] || {}, +ci)}"></span> ${+ci === 0 ? T("corpsCiC") : T("corps", { n: +ci + 1 })}</div>
        <div class="cntunits">${idx.map((i) => { const u = S.units[i]; const v = cntOf(C, k, i, u); const stt = cntState(u, v); const lost = Math.min(v.l || 0, u.p.coh);
          const pips = Array.from({ length: u.p.coh }, (_, j) => `<i class="${j < u.p.coh - lost ? "on" : ""}"></i>`).join("");
          return `<div class="cntu cnt-${stt}"><button class="cnthit" data-cnt="${k}|${i}" title="${esc(u.label)}: ${esc(T("cntHit"))}">${G.glyph(u.it, "#9a3b2b", 34, 0, "", LISTS[u.list])}<span>${esc(u.label)}</span></button>
            <div class="cntpips" title="${esc(T("cntPC", { n: u.p.coh - lost, t: u.p.coh }))}">${pips}</div><em>${T("cnt_" + stt)}${u.p.expendable ? " · " + T("cntExp") : ""}</em>
            <div class="cntbtns"><button class="cntminus" data-cnt="${k}|${i}" title="${esc(T("cntHit"))}" ${stt === "rout" ? "disabled" : ""}>−1</button><button data-cntup="${k}|${i}" title="${esc(u.p.cat === "El" || u.p.expendable ? T("rlNo") : T("cntRally"))}" ${lost && lost < u.p.coh && u.p.cat !== "El" && !u.p.expendable ? "" : "disabled"} class="cntrally">+1</button><button data-cntout="${k}|${i}" class="${v.o ? "on" : ""}" title="${esc(T("cntOut"))}">⤴</button></div></div>`; }).join("")}</div></div>`).join("")}
    </div>`;
  };
  const kinds = {}; [...COX.SA.units, ...COX.SB.units].forEach((u) => (kinds[u.p.coh] = kinds[u.p.coh] || new Set()).add(u.p.cat));
  box.innerHTML = `<p class="mut">${T("cntHelp2")}</p>
    <p class="small mut">${T("cntLegend")}: ${Object.entries(kinds).sort((a, b) => b[0] - a[0]).map(([n, c]) => `<b>${n}</b> ${[...c].join(", ")}`).join(" · ")}</p>
    <div class="row"><label>${T("coTurnN")} <input type="number" id="cntTurn" min="1" max="30" value="${C.turn}" style="width:5em"></label>
      <button class="pri" id="cntLog">📜 ${T("cntLog")}</button><button id="cntReset">↺ ${T("cntReset")}</button></div>
    <div class="cntgrid">${side("a", COX.SA, brkA, T("cntMe"), COX.armyA)}${side("b", COX.SB, brkB, T("cntThem"), COX.armyB)}</div><div id="coDiaryC"></div>`;
  const S = (k) => (k === "a" ? COX.SA : COX.SB);
  const upd = (ds, f) => { const [k, i] = ds.split("|"); const u = S(k).units[i]; const v = { ...cntOf(C, k, i, u) }; f(v, u); C[k][i] = v; coSave(); coCount(box);
    if (["a", "b"].some((x) => (x === "a" ? brkA : brkB) - tot(x, S(x)) <= 0) && navigator.vibrate) navigator.vibrate(150); };
  box.querySelectorAll("[data-cnt]").forEach((b) => (b.onclick = () => upd(b.dataset.cnt, (v, u) => { v.l = Math.min(u.p.coh, (v.l || 0) + 1); })));
  box.querySelectorAll("[data-cntup]").forEach((b) => (b.onclick = () => { const [k, i] = b.dataset.cntup.split("|"); coRally(S(k).units[i], () => upd(b.dataset.cntup, (v) => { v.l = Math.max(0, (v.l || 0) - 1); })); }));
  box.querySelectorAll("[data-cntout]").forEach((b) => (b.onclick = () => upd(b.dataset.cntout, (v) => { v.o = !v.o; })));
  $("cntTurn").onchange = () => { C.turn = +$("cntTurn").value || 1; coSave(); };
  // azzeramento in un passo solo, con una finestra chiara: solo le perdite oppure tutto (anche turno e diario)
  $("cntReset").onclick = () => {
    let d = $("cntResetDlg"); if (!d) { d = document.createElement("dialog"); d.id = "cntResetDlg"; d.className = "rallydlg"; document.body.appendChild(d); }
    d.innerHTML = `<form method="dialog" class="rallyf"><h3>↺ ${T("cntResetTitle")}</h3><p>${T("cntResetHelp")}</p>
      <div class="rsbtns"><button type="button" class="pri" id="rsLoss">${T("cntResetLoss")}</button><button type="button" class="danger" id="rsAll">${T("cntResetAll")}</button><button value="x">${T("close")}</button></div></form>`;
    $("rsLoss").onclick = () => { C.a = {}; C.b = {}; coSave(); d.close(); coCount(box); toast(T("cntResetDone")); };
    $("rsAll").onclick = () => { C.a = {}; C.b = {}; C.turn = 1; st.diary = []; st.turn = { turn: 1, pip: "", myLoss: 0, theirLoss: 0, fights: [] }; coSave(); d.close(); coCount(box); toast(T("cntResetDone")); };
    d.showModal();
  };
  $("cntLog").onclick = () => {
    const cnt = (k) => { let rout = 0, dis = 0, loss = 0; S(k).units.forEach((u, i) => { const v = cntOf(C, k, i, u); const s0 = cntState(u, v); if (s0 === "rout") rout++; else if (s0 !== "ok") dis++; loss += cntLoss(u, v); }); return { rout, dis, loss }; };
    const a = cnt("a"), b = cnt("b");
    coDiaryAdd({ turn: C.turn, pip: "", myLoss: a.loss, theirLoss: b.loss, myRout: a.rout, thRout: b.rout, note: T("cntAuto", { a: a.rout, b: a.dis, c: b.rout, d: b.dis }) }, { fights: [] });
    toast(T("cntLogged", { n: C.turn })); C.turn++; coSave(); coCount(box);
  };
  const keep = $("coDiary"); if (keep) keep.remove(); const d = document.createElement("div"); d.id = "coDiary"; $("coDiaryC").appendChild(d); coDiaryDraw();
}

// ---------- 10. analisi della partita condivisa (#analisi-<id>) ----------
const strip = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim(); };
async function coShare() {
  if (!session) return openAuth("login");
  const st = coState(); const r = st.rev || {};
  const R = ADLG_COACH.review(COX.SA, COX.SB, COX.est, { ...r, diary: st.diary || [] }, COX.P);
  const aiLast = (m) => { const th = (COX.ai[m] && COX.ai[m].thread) || []; const x = th.filter((y) => y.role === "assistant").slice(-1)[0]; return x ? x.text.slice(0, 12000) : ""; };
  const data = { v: 1, lang: LANG, a: { list: COX.armyA.list, name: COX.armyA === army ? armyName || "" : "", pts: A.armyCost(COX.armyA, LISTS).total, brk: A.cohesion(COX.armyA, LISTS).breakPoint },
    b: { list: COX.armyB.list, pts: A.armyCost(COX.armyB, LISTS).total, brk: A.cohesion(COX.armyB, LISTS).breakPoint },
    who: profile ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") : "", est: { W: COX.est.W, D: COX.est.D, L: COX.est.L },
    plan: COX.P.keys ? COX.P.keys.slice(0, 6).map((k) => strip(coTxt(k.k, k.p))) : [], review: R.tips.map((k) => strip(coTxt(k.k, k.p))),
    result: r.outcome || "", myLoss: r.myLoss || 0, theirLoss: r.theirLoss || 0, notes: (r.notes || "").slice(0, 1500),
    diary: (st.diary || []).map((d) => ({ turn: d.turn, myLoss: d.myLoss, theirLoss: d.theirLoss, note: d.note })), board: coState().board ? strip(coBoardText()) : "",
    ai: aiLast("review") || aiLast("turn") || aiLast("plan") };
  const { data: row, error } = await sb.from("coach_shares").insert({ data }).select("id").single();
  if (error) return toast(T("error", { e: error.message }));
  const url = location.origin + location.pathname + "#analisi-" + row.id;
  try { if (navigator.share) await navigator.share({ title: T("shTitle"), url }); else { await navigator.clipboard.writeText(url); toast(T("shCopied")); } } catch (e) { prompt(T("shCopy"), url); }
}
async function renderShared(id) {
  const B = $("analisiBody"); B.textContent = T("loading");
  const { data: row, error } = await sb.from("coach_shares").select("data,created_at").eq("id", id).maybeSingle();
  if (error || !row) { B.innerHTML = `<p class="mut">${T("shNone")}</p>`; return; }
  const d = row.data; const pc = (x) => Math.round(x * 100) + "%";
  const res = d.result === "W" ? T("oddsWin") : d.result === "D" ? T("oddsDraw") : d.result === "L" ? T("oddsLoss") : "";
  B.innerHTML = `<div class="card shhead"><div class="shside">${bannerOf(d.a.list, 72)}<div><b>${esc(d.who || T("cntMe"))}</b><br>#${d.a.list} ${esc(listName(LISTS[d.a.list]))}<br><small class="mut">${d.a.pts} pt · ${T("armyBreak")} ${d.a.brk}</small></div></div>
      <div class="shvs">${res ? `<b>${esc(res)}</b><br>` : ""}<span class="mut">${T("vs")}</span>${res ? `<br><small>${T("coDiaryMe")}: ${d.myLoss} · ${T("coDiaryThem")}: ${d.theirLoss}</small>` : ""}</div>
      <div class="shside">${bannerOf(d.b.list, 72)}<div><b>${T("cntThem")}</b><br>#${d.b.list} ${esc(listName(LISTS[d.b.list]))}<br><small class="mut">${d.b.pts} pt · ${T("armyBreak")} ${d.b.brk}</small></div></div></div>
    <div class="card"><h3>${T("shOdds")}</h3><div class="oddsBar"><span class="w" style="flex:${d.est.W}"></span><span class="d" style="flex:${d.est.D}"></span><span class="l" style="flex:${d.est.L}"></span></div>
      <div class="oddsNums"><div class="w"><b>${pc(d.est.W)}</b>${T("oddsWin")}</div><div class="d"><b>${pc(d.est.D)}</b>${T("oddsDraw")}</div><div class="l"><b>${pc(d.est.L)}</b>${T("oddsLoss")}</div></div></div>
    ${d.plan && d.plan.length ? `<div class="card"><h3>${T("coKeys")}</h3><ul>${d.plan.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${d.board ? `<div class="card"><h3>${T("coBdTitle")}</h3><p>${esc(d.board)}</p></div>` : ""}
    ${d.diary && d.diary.length ? `<div class="card"><h3>📜 ${T("coDiary")}</h3><table class="st"><thead><tr><th class="n">${T("coTurnN")}</th><th class="n">${T("coDiaryMe")}</th><th class="n">${T("coDiaryThem")}</th><th>${T("coDiaryNote")}</th></tr></thead><tbody>${d.diary.map((x) => `<tr><td class="n">${x.turn}</td><td class="n">${x.myLoss}</td><td class="n">${x.theirLoss}</td><td>${esc(x.note || "")}</td></tr>`).join("")}</tbody></table></div>` : ""}
    ${d.review && d.review.length ? `<div class="card"><h3>${T("shReview")}</h3><ul>${d.review.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${d.notes ? `<p><i>${esc(d.notes)}</i></p>` : ""}</div>` : ""}
    ${d.ai ? `<div class="card"><h3>🤖 ${T("coAiTitle")}</h3><div class="coanswer">${coMd(d.ai)}</div></div>` : ""}
    <p class="mut">${T("shFoot", { d: new Date(row.created_at).toLocaleString("it-IT", DTNUM) })} · <a href="#partita">${T("shTry")}</a></p>`;
}

// ---------- 11. meta dei tornei: gli eserciti che vincono ----------
const ERA = (L) => { const y = (L.years || [0])[0]; return y < 476 ? "ant" : y < 1066 ? "alto" : "med"; };
async function renderMeta(box) {
  if (!box) return;
  const months = +(localStorage.getItem("adlg-meta-m") || 24), era = localStorage.getItem("adlg-meta-e") || "";
  box.innerHTML = `<div class="card"><div class="row"><h2 style="margin:0">🏆 ${T("metaTitle")}</h2>
      <select id="metaM">${[6, 12, 24, 60].map((m) => `<option value="${m}" ${m === months ? "selected" : ""}>${T("metaMonths", { n: m })}</option>`).join("")}</select>
      <select id="metaE"><option value="">${T("metaAll")}</option>${["ant", "alto", "med"].map((e) => `<option value="${e}" ${e === era ? "selected" : ""}>${T("metaEra_" + e)}</option>`).join("")}</select></div>
      <p class="mut">${T("metaHelp")}</p><div id="metaOut">${T("loading")}</div></div>`;
  $("metaM").onchange = (e) => { localStorage.setItem("adlg-meta-m", e.target.value); renderMeta(box); };
  $("metaE").onchange = (e) => { localStorage.setItem("adlg-meta-e", e.target.value); renderMeta(box); };
  const { data, error } = await sb.rpc("adlg_meta", { p_months: months });
  if (error) { $("metaOut").innerHTML = `<p class="msg err">${esc(error.message)}</p>`; return; }
  const rows = (data || []).filter((r) => LISTS[r.list_id] && (!era || ERA(LISTS[r.list_id]) === era)).map((r) => ({ ...r, sc: (r.w + r.d / 2) / r.games }));
  if (!rows.length) { $("metaOut").innerHTML = `<p class="mut">${T("metaNone")}</p>`; return; }
  rows.sort((a, b) => b.games - a.games);
  $("metaOut").innerHTML = `<table class="st sortable"><thead><tr><th data-s="t">${T("listCol")}</th><th class="n" data-s="n">${T("pcGames")}</th><th class="n" data-s="n">${T("muPlayers")}</th><th class="n" data-s="n">${T("pcWDL")}</th><th class="n" data-s="n">${T("pcScore")}</th><th></th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td class="bancell"><a href="#stats-${r.list_id}">${bannerOf(r.list_id, 22)}#${r.list_id} ${esc(listName(LISTS[r.list_id]))}</a></td><td class="n">${r.games}</td><td class="n">${r.players}</td><td class="n" data-v="${r.w}">${r.w}/${r.d}/${r.l}</td><td class="n" data-v="${r.sc}"><b>${Math.round(r.sc * 100)}%</b></td>
      <td style="min-width:120px"><div class="oddsBar mini"><span class="w" style="flex:${r.w}"></span><span class="d" style="flex:${r.d}"></span><span class="l" style="flex:${r.l}"></span></div></td></tr>`).join("")}</tbody></table>
    ${rows.some((r) => r.games < 5) ? `<p class="mut">${T("metaFew")}</p>` : ""}`;
  if (typeof wireSortable === "function") wireSortable($("metaOut"));
}

// ---------- 13. revisione degli stendardi (admin) ----------
async function renderAdminBanners(box) {
  if (!box || !window.BANNERS) return;
  const { data } = await sb.from("adlg_banner_review").select("list_id,note"); const N = {}; (data || []).forEach((r) => (N[r.list_id] = r.note || ""));
  const all = ids.map((i) => LISTS[i]).filter(Boolean);
  box.innerHTML = `<p class="mut">${T("bnHelp")}</p><div class="row"><span id="bnCount" class="mut"></span><label><input type="checkbox" id="bnOnly"> ${T("bnOnly")}</label></div>
    <div class="bngrid">${all.map((L) => `<div class="bncell ${N[L.id] != null ? "flag" : ""}" data-bn="${L.id}">${window.BANNERS.banner(L, 64)}<small>#${L.id} ${esc(listName(L))}</small>
      <input type="text" maxlength="500" placeholder="${esc(T("bnNotePh"))}" value="${esc(N[L.id] || "")}" ${N[L.id] == null ? "hidden" : ""}></div>`).join("")}</div>`;
  const count = () => ($("bnCount").textContent = T("bnCount", { n: box.querySelectorAll(".bncell.flag").length }));
  count();
  $("bnOnly").onchange = (e) => box.querySelectorAll(".bncell").forEach((c) => (c.hidden = e.target.checked && !c.classList.contains("flag")));
  box.querySelectorAll(".bncell").forEach((c) => {
    const id = +c.dataset.bn, inp = c.querySelector("input");
    c.querySelector("svg").onclick = async () => {
      if (c.classList.contains("flag")) { await sb.from("adlg_banner_review").delete().eq("list_id", id); c.classList.remove("flag"); inp.hidden = true; inp.value = ""; }
      else { const { error } = await sb.from("adlg_banner_review").upsert({ list_id: id, note: "" }); if (error) return toast(T("error", { e: error.message })); c.classList.add("flag"); inp.hidden = false; inp.focus(); }
      count();
    };
    inp.onchange = async () => { const { error } = await sb.from("adlg_banner_review").upsert({ list_id: id, note: inp.value.trim() }); if (!error) { inp.classList.add("saved"); setTimeout(() => inp.classList.remove("saved"), 800); } };
  });
}

// ---------- 12. app installabile (PWA) ----------
// aggiornamenti: il telefono o l'app installata controllano la nuova versione quando tornano in primo piano
// e mostrano «Nuova versione disponibile · Aggiorna» (le liste aperte restano salvate in automatico)
if ("serviceWorker" in navigator && location.protocol === "https:") window.addEventListener("load", () => {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || document.getElementById("updBar")) return;
    if (/^#sfida-camp/.test(location.hash)) return location.reload(); // la campagna si salva a ogni mossa: si passa subito alla versione nuova
    const T0 = window.ADLG_T || ((k) => ({ updNew: "Nuova versione disponibile", updBtn: "Aggiorna" })[k]);
    const bar = document.createElement("div"); bar.id = "updBar"; bar.className = "updbar noprint"; bar.setAttribute("role", "status");
    bar.innerHTML = `<span>${T0("updNew")}</span><button type="button">${T0("updBtn")}</button>`;
    bar.querySelector("button").onclick = () => location.reload(); document.body.appendChild(bar); });
});
let INSTALL_EVT = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); INSTALL_EVT = e; const b = $("bInstall"); if (b) b.hidden = false; });
async function installApp() {
  if (INSTALL_EVT) { INSTALL_EVT.prompt(); await INSTALL_EVT.userChoice; INSTALL_EVT = null; return; }
  toast(/iphone|ipad|ipod/i.test(navigator.userAgent) ? T("pwaIos") : T("pwaOther"));
}

// =====================================================================
// STATISTICHE DEI GIOCATORI E DEI CLUB (#giocatore-…, #giocatori, #club-…)
// Tutto dai tornei pubblicati del sito (classifiche ricalcolate come nella pagina del torneo),
// più le liste personali per chi guarda le proprie statistiche e lo storico ufficiale ADLG nel mondo.
// =====================================================================
const KD = () => window.ADLG_KIND;
const pnorm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const pkey = (p) => (p && p.elo_no ? "e" + p.elo_no : "n" + pnorm(p && p.name));
const ckey = (c) => pnorm(c);
let SW = null, SW_AT = 0, SW_P = null;
async function swLoad() {
  if (SW && Date.now() - SW_AT < 300000) return SW;
  if (SW_P) return SW_P;
  SW_P = (async () => {
    const { data: ts } = await sb.from("tournaments").select("id,name,location,address,event_date,end_date,lat,lng,pairing,points,published,country,national_ranking").eq("published", true);
    const tours = (ts || []).filter((t) => !/^test/i.test(t.name || ""));
    const out = { tours: [], entries: [] };
    await Promise.all(tours.map(async (t) => {
      const { data, error } = await sb.rpc("adlg_tournament_public", { p_tournament: t.id });
      if (error || !data || !(data.games || []).length) return;
      const players = data.players || [], games = data.games || []; const o = tgOpts(t);
      const st = TY().standings(players, games, { mode: o.mode, byePts: o.byePts });
      const done = games.filter((g) => g.p2).every((g) => g.r1);
      const P = {}; players.forEach((p) => (P[p.id] = p));
      const T0 = { t, players, games, st, done, N: players.filter((p) => !p.dropped).length, rounds: Math.max(0, ...games.map((g) => g.round)) };
      out.tours.push(T0);
      st.forEach((s) => {
        const p = s.p; const gs = [];
        games.filter((g) => g.p1 === p.id || g.p2 === p.id).sort((a, b) => a.round - b.round).forEach((g) => {
          if (!g.p2) { gs.push({ round: g.round, bye: true, pts: s.rounds[g.round] && s.rounds[g.round].pts }); return; }
          const me1 = g.p1 === p.id; const op = P[me1 ? g.p2 : g.p1] || {};
          const res = !g.r1 ? null : me1 ? g.r1 : ({ W: "L", L: "W", D: "D" })[g.r1];
          gs.push({ round: g.round, res, opp: op.name, oppKey: pkey(op), oppList: op.list_id, oppElo: op.elo, myElo: p.elo,
            pts: me1 ? g.pts1 : g.pts2, ptsA: me1 ? g.pts2 : g.pts1, lossF: me1 ? g.l2 : g.l1, lossA: me1 ? g.l1 : g.l2,
            genK: me1 ? g.gen2 : g.gen1, campT: me1 ? g.camp2 : g.camp1 });
        });
        out.entries.push({ key: pkey(p), pid: p.id, name: p.name, club: p.club, elo_no: p.elo_no, elo: p.elo, list: p.list_id, tour: T0, rank: s.rank, N: T0.N, total: s.total, games: gs, dropped: p.dropped });
      });
    }));
    out.tours.sort((a, b) => String(b.t.event_date || "").localeCompare(String(a.t.event_date || "")));
    out.entries.sort((a, b) => String(b.tour.t.event_date || "").localeCompare(String(a.tour.t.event_date || "")));
    SW = out; SW_AT = Date.now(); SW_P = null; return out;
  })();
  return SW_P;
}
const kindOf = (id) => (LISTS[id] ? KD().armyKind(LISTS[id]) : null);
function swAgg(E) {
  const G = E.flatMap((e) => e.games.filter((g) => g.res).map((g) => ({ ...g, list: e.list, e })));
  const cnt = (arr) => ({ n: arr.length, w: arr.filter((g) => g.res === "W").length, d: arr.filter((g) => g.res === "D").length, l: arr.filter((g) => g.res === "L").length,
    pf: arr.reduce((a, g) => a + (+g.pts || 0), 0), pa: arr.reduce((a, g) => a + (+g.ptsA || 0), 0) });
  const by = (f) => { const m = {}; G.forEach((g) => { const k = f(g); if (k == null) return; (m[k] = m[k] || []).push(g); }); const r = {}; Object.keys(m).forEach((k) => (r[k] = cnt(m[k]))); return r; };
  const fin = E.filter((e) => e.tour.done && !e.dropped && e.N > 1);
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const withElo = G.filter((g) => g.myElo && g.oppElo);
  const plays = {}; E.forEach((e) => { if (e.list) plays[e.list] = plays[e.list] || { t: 0 }; if (e.list) plays[e.list].t++; });
  const playedBy = by((g) => g.list); Object.keys(plays).forEach((k) => (plays[k] = { ...(playedBy[k] || { n: 0, w: 0, d: 0, l: 0 }), t: plays[k].t }));
  const kindsPlayed = {}; E.forEach((e) => { const k = kindOf(e.list); if (k) kindsPlayed[k] = (kindsPlayed[k] || 0) + 1; });
  return {
    tours: new Set(E.map((e) => e.tour.t.id)).size, entries: E.length, all: cnt(G), games: G,
    avgRank: mean(fin.map((e) => e.rank)), avgPct: mean(fin.map((e) => (e.rank - 1) / (e.N - 1))), best: fin.length ? Math.min(...fin.map((e) => e.rank)) : null,
    podiums: fin.filter((e) => e.rank <= 3).length, wins: fin.filter((e) => e.rank === 1).length, finished: fin.length,
    ptsAvg: mean(G.map((g) => +g.pts).filter((x) => !isNaN(x))),
    lossF: mean(G.filter((g) => g.lossF != null).map((g) => +g.lossF)), lossA: mean(G.filter((g) => g.lossA != null).map((g) => +g.lossA)), // in unità: la dimensione dell'esercito non è pubblica
    genK: G.reduce((a, g) => a + (+g.genK || 0), 0), campT: G.filter((g) => g.campT).length,
    plays, kindsPlayed, faced: by((g) => g.oppList), kindsFaced: by((g) => kindOf(g.oppList)), eraFaced: by((g) => (LISTS[g.oppList] ? ERA(LISTS[g.oppList]) : null)),
    eraPlayed: by((g) => (LISTS[g.list] ? ERA(LISTS[g.list]) : null)),
    eloUp: cnt(withElo.filter((g) => g.oppElo > g.myElo)), eloDown: cnt(withElo.filter((g) => g.oppElo <= g.myElo)),
    eloExp: withElo.length ? withElo.reduce((a, g) => a + eloP(g.myElo, g.oppElo), 0) / withElo.length : null,
    eloAct: withElo.length ? withElo.reduce((a, g) => a + (g.res === "W" ? 1 : g.res === "D" ? 0.5 : 0), 0) / withElo.length : null,
    opps: by((g) => g.oppKey), places: [...new Set(E.map((e) => e.tour.t.location).filter(Boolean))],
  };
}
const psPct = (x) => (x == null ? "—" : Math.round(x * 100) + "%");
const psWdl = (c) => (c && c.n ? `<div class="oddsBar mini"><span class="w" style="flex:${c.w}"></span><span class="d" style="flex:${c.d}"></span><span class="l" style="flex:${c.l}"></span></div><small>${c.w}/${c.d}/${c.l} · ${psPct((c.w + c.d / 2) / c.n)}</small>` : "—");
const KIND_IC = { steppe: "🏹", shock: "🐎", elephants: "🐘", chariots: "🛞", mounted: "🐴", heavyfoot: "🛡", warband: "⚔", shooters: "🎯", skirmish: "🪶", combined: "⚖", foot: "👣" };
const kindName = (k) => `${KIND_IC[k] || ""} ${T("kind_" + k)}`;
function swBars(obj, label, sortN) {
  const rows = Object.entries(obj).sort((a, b) => (sortN ? b[1] - a[1] : b[1].n - a[1].n));
  const max = Math.max(1, ...rows.map((r) => (sortN ? r[1] : r[1].n)));
  return `<table class="st psbars"><tbody>${rows.map(([k, v]) => `<tr><td>${label(k)}</td><td class="barcell"><div class="psbar" style="width:${Math.round((sortN ? v : v.n) / max * 100)}%"></div></td><td class="n">${sortN ? v : v.n}</td>${sortN ? "" : `<td class="pswdl">${psWdl(v)}</td>`}</tr>`).join("")}</tbody></table>`;
}
const armyLbl = (id) => (LISTS[id] ? `<a href="#stats-${id}" class="bancell">${bannerOf(+id, 20)}#${id} ${esc(listName(LISTS[id]))}</a>` : "?");
function swKpis(a) {
  const k = (v, l) => `<div class="kpi"><b>${v}</b>${l}</div>`;
  return `<div class="kpis">${k(a.tours, T("pcTours"))}${k(a.all.n, T("pcGames"))}${k(`${psPct(a.all.n ? a.all.w / a.all.n : null)} / ${psPct(a.all.n ? a.all.d / a.all.n : null)} / ${psPct(a.all.n ? a.all.l / a.all.n : null)}`, T("psWDLpct"))}
    ${k(a.avgRank == null ? "—" : a.avgRank.toFixed(1).replace(".", ","), T("psAvgRank"))}${k(a.avgPct == null ? "—" : T("psTopPct", { n: Math.max(1, Math.round(a.avgPct * 100)) }), T("psAvgPos"))}
    ${k(a.best == null ? "—" : a.best + "°", T("psBest"))}${k(a.podiums, T("psPodiums"))}${k(a.ptsAvg == null ? "—" : Math.round(a.ptsAvg), T("psPtsAvg"))}</div>`;
}
function swDetail(a, opts) {
  opts = opts || {};
  const card = (title, body, help) => `<div class="card"><h3>${title}</h3>${help ? `<p class="mut small">${help}</p>` : ""}${body}</div>`;
  let h = card(T("psResults"), `<div class="psbig">${psWdl(a.all)}</div>
    <div class="kpis small">${a.lossF != null ? `<div class="kpi"><b>${a.lossF.toFixed(1)}</b>${T("psLossF")}</div>` : ""}${a.lossA != null ? `<div class="kpi"><b>${a.lossA.toFixed(1)}</b>${T("psLossA")}</div>` : ""}<div class="kpi"><b>${a.genK}</b>${T("tgGenKilled")}</div><div class="kpi"><b>${a.campT}</b>${T("tgCampsTaken")}</div></div>
    ${a.eloExp != null ? `<p>${T("psEloPerf", { e: psPct(a.eloExp), r: psPct(a.eloAct) })} ${a.eloAct > a.eloExp + 0.03 ? "📈" : a.eloAct < a.eloExp - 0.03 ? "📉" : ""}</p>
    <table class="st"><tbody><tr><td>${T("psVsHigher")}</td><td class="n">${a.eloUp.n}</td><td class="pswdl">${psWdl(a.eloUp)}</td></tr><tr><td>${T("psVsLower")}</td><td class="n">${a.eloDown.n}</td><td class="pswdl">${psWdl(a.eloDown)}</td></tr></tbody></table>` : ""}`);
  if (Object.keys(a.plays).length) h += card(T("psPlayed"), swBars(Object.fromEntries(Object.entries(a.plays).map(([k, v]) => [k, v])), armyLbl), T("psPlayedHelp"));
  const kp = Object.assign({}, a.kindsPlayed); Object.entries(opts.kindsCreated || {}).forEach(([k, v]) => (kp[k] = (kp[k] || 0) + v));
  if (Object.keys(kp).length) h += card(T("psKindsPlayed"), swBars(kp, kindName, true), opts.kindsCreated ? T("psKindsHelpMe") : T("psKindsHelp"));
  if (Object.keys(a.faced).length) h += card(T("psFaced"), swBars(a.faced, armyLbl));
  if (Object.keys(a.kindsFaced).length) h += card(T("psKindsFaced"), swBars(a.kindsFaced, kindName), T("psKindsFacedHelp"));
  if (Object.keys(a.eraFaced).length) h += card(T("psEras"), `<div class="grid2"><div><h4>${T("psEraPlayed")}</h4>${swBars(a.eraPlayed, (k) => T("metaEra_" + k))}</div><div><h4>${T("psEraFaced")}</h4>${swBars(a.eraFaced, (k) => T("metaEra_" + k))}</div></div>`);
  return h;
}
// mappa interattiva dei tornei: quelli del sito (posizione esatta) e quelli ufficiali nel mondo (città o paese)
function swTourMap(boxId, E, keep) {
  const box = $(boxId); if (!box || typeof L === "undefined") return null;
  const seen = {}; const pts = E.filter((e) => e.tour.t.lat != null && e.tour.t.lng != null && !seen[e.tour.t.id] && (seen[e.tour.t.id] = 1));
  if (!pts.length && !keep) { box.remove(); return null; }
  const m = L.map(box, { scrollWheelZoom: false, worldCopyJump: true }).setView([46, 8], 4); OSM().addTo(m);
  const M = { m, site: L.layerGroup().addTo(m), off: L.layerGroup().addTo(m), all: [] };
  pts.forEach((e) => { M.all.push([e.tour.t.lat, e.tour.t.lng]); L.marker([e.tour.t.lat, e.tour.t.lng], { icon: PIN(false), title: e.tour.t.name }).addTo(M.site)
    .bindPopup(`<b><a href="#tgame-${e.tour.t.id}">${esc(e.tour.t.name)}</a></b><br>${esc(e.tour.t.location || "")}${e.tour.t.event_date ? " · " + esc(new Date(e.tour.t.event_date).toLocaleDateString("it-IT", DNUM)) : ""}<br>${e.tour.done && e.rank ? `<b>${e.rank}° / ${e.N}</b>` : ""}${e.list && LISTS[e.list] ? `<br>#${e.list} ${esc(listName(LISTS[e.list]))}` : ""}`); });
  M.fit = () => { if (!M.all.length) return; if (M.all.length === 1) m.setView(M.all[0], 7, { animate: false }); else m.fitBounds(L.latLngBounds(M.all), { padding: [30, 30], maxZoom: 7, animate: false }); };
  M.fit(); setTimeout(() => m.invalidateSize({ animate: false }), 80);
  return M;
}
let PSMAP = null;
// composizione delle proprie liste (solo per chi guarda le sue statistiche)
async function swMyLists() {
  if (!session) return null;
  const { data } = await sb.from("armylists").select("list_id,points,data").eq("owner", session.user.id);
  const rows = (data || []).filter((r) => r.data && r.data.army && LISTS[r.list_id]);
  if (!rows.length) return null;
  const grp = {}, lists = {}, kinds = {}; let units = 0;
  rows.forEach((r) => {
    lists[r.list_id] = (lists[r.list_id] || 0) + 1; const k = kindOf(r.list_id); if (k) kinds[k] = (kinds[k] || 0) + 1;
    (r.data.army.corps || []).forEach((c) => { const Lx = LISTS[c.ally || r.list_id] || LISTS[r.list_id]; (c.units || []).forEach((u) => { const x = A.slotById(Lx, u.slot); const I = x && x.slot.items[u.item]; if (!I || !I.type) return; const g = KD().unitGroup(I.type) || "oth"; grp[g] = (grp[g] || 0) + (+u.qty || 0); units += +u.qty || 0; }); });
  });
  return { n: rows.length, grp, units, lists, kinds };
}
function swMyListsHtml(M) {
  if (!M) return "";
  const segs = Object.entries(M.grp).sort((a, b) => b[1] - a[1]);
  const COL = { lh: "#d9a441", cv: "#b5702e", kn: "#7d3c1d", ch: "#a0522d", el: "#6b5b3e", hi: "#3f5f8a", mi: "#6c8fb8", lv: "#9aa7b4", sh: "#4f8a5b", li: "#93b874", art: "#555", oth: "#bbb" };
  return `<div class="card"><h3>${T(M.lists ? "psMyUnits" : "psHisUnits")}</h3><p class="mut small">${T(M.lists ? "psMyUnitsHelp" : "psHisUnitsHelp", { n: M.n, u: M.units })}</p>
    <div class="psstack">${segs.map(([g, v]) => `<span style="flex:${v};background:${COL[g] || "#999"}" title="${esc(T("ug_" + g))} ${psPct(v / M.units)}"></span>`).join("")}</div>
    <table class="st psbars"><tbody>${segs.map(([g, v]) => `<tr><td><i class="psdot" style="background:${COL[g] || "#999"}"></i>${T("ug_" + g)}</td><td class="n">${v}</td><td class="n"><b>${psPct(v / M.units)}</b></td></tr>`).join("")}</tbody></table>
    ${M.lists ? `<h4>${T("psMyArmies")}</h4>${swBars(M.lists, armyLbl, true)}` : ""}</div>`;
}
// storico ufficiale ADLG (tornei nel mondo) letto dalla pagina del giocatore sul sito ufficiale
async function swOfficial(box, no) {
  if (!box) return;
  const r = await sb.functions.invoke("elo-player", { body: { player_no: no } }); const d = r.data || {};
  if (d.status !== "ok" || !(d.tables || []).length) { box.innerHTML = `<p class="mut small">${T("psOffNone")} <a href="${esc(d.url || `https://www.artdelaguerre.fr/adlg/v3/?/en/statistics/player/${no}`)}" target="_blank" rel="noopener">${T("pcOfficial")} ↗</a></p>`; return; }
  const t0 = d.tables.find((t) => t.head.includes("Tournament") && t.head.includes("Ranking"));
  if (t0) { // pagina ufficiale riconosciuta: tornei con piazzamento, giocatori ed esercito
    const ix = (n) => t0.head.indexOf(n); const iT = ix("Tournament"), iD = ix("Date"), iR = ix("Ranking"), iP = ix("Players"), iA = ix("Army N°"), iN = ix("Army/Armies"), iS = ix("Score");
    const iI = ix("TRN_ID"); const R = t0.rows.map((r) => ({ id: iI >= 0 ? +r[iI] || null : null, name: r[iT], date: r[iD], rank: +r[iR] || null, n: +r[iP] || null, army: +r[iA] || null, armyName: r[iN], score: r[iS] })).filter((r) => r.name);
    const fin = R.filter((r) => r.rank && r.n > 1); const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const avgR = mean(fin.map((r) => r.rank)), avgP = mean(fin.map((r) => (r.rank - 1) / (r.n - 1)));
    const armies = {}, kinds = {}, years = {}; R.forEach((r) => { if (r.army && LISTS[r.army]) { armies[r.army] = (armies[r.army] || 0) + 1; const k = kindOf(r.army); if (k) kinds[k] = (kinds[k] || 0) + 1; } const y = (r.date || "").slice(0, 4); if (y) years[y] = (years[y] || 0) + 1; });
    const k = (v, l) => `<div class="kpi"><b>${v}</b>${l}</div>`;
    box.innerHTML = `<div class="kpis">${k(R.length, T("pcTours"))}${k(avgR == null ? "—" : avgR.toFixed(1).replace(".", ","), T("psAvgRank"))}${k(avgP == null ? "—" : T("psTopPct", { n: Math.max(1, Math.round(avgP * 100)) }), T("psAvgPos"))}${k(fin.filter((r) => r.rank === 1).length, T("psWinsT"))}${k(fin.filter((r) => r.rank <= 3).length, T("psPodiums"))}${k(Object.keys(armies).length, T("psArmiesN"))}</div>
      <div class="grid2"><div><h4>${T("psPlayed")}</h4>${swBars(armies, armyLbl, true)}</div><div><h4>${T("psKindsPlayed")}</h4>${swBars(kinds, kindName, true)}<h4>${T("psPerYear")}</h4>${swBars(Object.fromEntries(Object.entries(years).sort((a, b) => b[0].localeCompare(a[0]))), (y) => y, true)}</div></div>
      <details><summary>${T("psOffList", { n: R.length })}</summary><div class="wideonly"><table class="st"><thead><tr><th>${T("psDate")}</th><th>${T("psTours")}</th><th class="n">${T("psRank")}</th><th>${T("psArmy")}</th><th class="n">${T("tgPts")}</th></tr></thead><tbody>${R.map((r) => `<tr><td>${esc(r.date || "")}</td><td>${esc(r.name)}</td><td class="n">${r.rank ? `${r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : ""}${r.rank}°${r.n ? ` / ${r.n}` : ""}` : ""}</td><td class="bancell">${r.army && LISTS[r.army] ? `${bannerOf(r.army, 18)}#${r.army} ${esc(listName(LISTS[r.army]))}` : esc(r.armyName || "")}</td><td class="n">${esc(r.score || "")}</td></tr>`).join("")}</tbody></table></div></details>
      <p class="mut small">${T("psOffSrc")} <a href="${esc(d.url)}" target="_blank" rel="noopener">artdelaguerre.fr ↗</a></p>`;
    return;
  }
  box.innerHTML = d.tables.map((t) => `${t.title ? `<h4>${esc(t.title)}</h4>` : ""}<div class="wideonly"><table class="st"><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.slice(0, 200).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`).join("") +
    `<p class="mut small">${T("psOffSrc")} <a href="${esc(d.url)}" target="_blank" rel="noopener">artdelaguerre.fr ↗</a></p>`;
}
// andamento: piazzamento in percentuale (100 = primo) torneo dopo torneo
function trendCard(E) {
  const xs = E.filter((e) => e.tour.done && !e.dropped && e.rank && e.N).sort((a, b) => String(a.tour.t.event_date).localeCompare(String(b.tour.t.event_date)));
  if (xs.length < 2) return "";
  const W = 560, H = 120, pad = 22; const v = xs.map((e) => Math.round(100 * (e.N - e.rank + 1) / e.N));
  const X = (i) => pad + i * (W - 2 * pad) / (xs.length - 1), Yp = (p) => H - pad - p * (H - 2 * pad) / 100;
  const pts = v.map((p, i) => `${X(i).toFixed(1)},${Yp(p).toFixed(1)}`).join(" ");
  return `<div class="card"><h3>📈 ${T("trendT")}</h3><svg viewBox="0 0 ${W} ${H}" class="trend" role="img" aria-label="${esc(T("trendT"))}">
    <line x1="${pad}" x2="${W - pad}" y1="${Yp(50)}" y2="${Yp(50)}" class="tmid"/><polyline points="${pts}" fill="none" stroke="#8a2a2a" stroke-width="2.5"/>
    ${xs.map((e, i) => `<circle cx="${X(i)}" cy="${Yp(v[i])}" r="4.5" fill="#8a2a2a"><title>${esc(e.tour.t.name)}: ${e.rank}°/${e.N}</title></circle>`).join("")}
    <text x="4" y="${Yp(100) + 4}" class="tl">1°</text><text x="4" y="${Yp(0) + 4}" class="tl">${T("trendLast")}</text></svg>
    <p class="mut small">${T("trendHelp")}</p></div>`;
}
async function renderPlayerCard(arg) {
  const B = $("playerBody"); B.textContent = T("loading");
  let me = arg === "me";
  if (me && !session) { B.innerHTML = `<p>${T("statsLogin")}</p>`; return; }
  const m = /^(e|p)(.+)$/.exec(arg || "");
  if (!me && !m) { B.innerHTML = `<p class="mut">${T("pcNone")}</p>`; return; }
  const W = await swLoad();
  let key = null;
  if (me) {
    if (profile && profile.elo_no) key = "e" + profile.elo_no;
    else if (profile && (profile.first_name || profile.last_name)) { const nm = pnorm(`${profile.first_name || ""} ${profile.last_name || ""}`), nm2 = pnorm(`${profile.last_name || ""} ${profile.first_name || ""}`); const e = W.entries.find((x) => pnorm(x.name) === nm || pnorm(x.name) === nm2); key = e ? e.key : null; }
  } else if (m[1] === "e") key = "e" + m[2];
  else { const e = W.entries.find((x) => x.pid === m[2]); key = e ? e.key : null; }
  if (key && !me && session && profile && profile.elo_no && key === "e" + profile.elo_no) me = true;
  const E = key ? W.entries.filter((x) => x.key === key) : [];
  const no = key && key[0] === "e" ? +key.slice(1) : null;
  const { data: Er } = no ? await sb.from("adlg_elo").select("*").eq("player_no", no).maybeSingle() : { data: null };
  const name = Er ? `${Er.first_name || ""} ${titleCase(Er.last_name)}`.trim() : E[0] ? E[0].name : me && profile ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() : "—";
  const a = swAgg(E);
  const M = me ? await swMyLists() : null; // composizione delle liste: solo le proprie, mai quelle degli altri
  const club = E.find((e) => e.club) ? E.find((e) => e.club).club : Er && Er.club;
  const res = (r) => (r === "W" ? `<b class="good">${T("pcW")}</b>` : r === "L" ? `<b class="bad">${T("pcL")}</b>` : r === "D" ? T("pcD") : "—");
  const cur = E.find((x) => x.list && LISTS[x.list]);
  const oppsTop = Object.entries(a.opps).sort((x, y) => y[1].n - x[1].n).slice(0, 12);
  const oppName = (k) => { const g = a.games.find((x) => x.oppKey === k); return g ? (k[0] === "e" ? `<a href="#giocatore-${k}">${esc(g.opp)}</a>` : esc(g.opp)) : k; };
  B.innerHTML = `<div class="card pchead"><div><h2>${esc(name)} ${Er ? idTag(Er) : ""}${Er ? ` <span class="mut small">ELO ${Er.elo}</span>` : ""}</h2>
      <p class="mut">${[Er && Er.title, club ? `<a href="#club-${encodeURIComponent(club)}">${esc(club)}</a>` : "", Er && esc(Er.country), Er && Er.games ? T("pcRanked", { n: Er.games }) : ""].filter(Boolean).join(" · ")}</p>
      <div class="row"><a class="btnlink" href="#giocatori">👥 ${T("psAll")}</a>${me ? "" : session ? `<a class="btnlink" href="#giocatore-me">📊 ${T("psMine")}</a>` : ""}${(() => { const sk = me ? (profile && profile.elo_no ? "e" + profile.elo_no : (E[0] && E[0].pid ? "p" + E[0].pid : "")) : arg; return sk ? `<button data-share="${esc("#giocatore-" + sk)}" data-share-text="${esc(name + " – " + T("psStatsOf"))}">🔗 ${T("shShare")}</button>` : ""; })()}</div></div>
      ${swKpis(a)}</div>
    ${!me && cur ? `<div class="card pcprep"><button class="pri big" data-coopp="${cur.list}">🎯 ${T("pcPrep")}</button><p class="mut">${T("pcPrepHelp", { t: esc(cur.tour.t.name), a: `#${cur.list} ${esc(listName(LISTS[cur.list]))}` })}</p></div>` : ""}
    ${me && !E.length ? `<div class="card"><p class="mut">${profile && profile.elo_no ? T("pcNoTours") : T("psMeHow")}</p></div>` : ""}
    ${trendCard(E)}
    ${swMyListsHtml(M)}
    ${swDetail(a, { kindsCreated: M ? M.kinds : null })}
    ${oppsTop.length ? `<div class="card"><h3>${T("pcOpps")}</h3><div class="wideonly"><table class="st"><thead><tr><th>${T("player")}</th><th class="n">${T("pcGames")}</th><th>${T("pcWDL")}</th><th class="n">${T("psPtsFor")}</th><th class="n">${T("psPtsAg")}</th><th class="n">${T("psPtsAvgG")}</th></tr></thead><tbody>${oppsTop.map(([k, o]) => `<tr><td>${oppName(k)}</td><td class="n">${o.n}</td><td class="pswdl">${psWdl(o)}</td><td class="n"><b>${o.pf}</b></td><td class="n">${o.pa}</td><td class="n">${o.n ? `${Math.round(o.pf / o.n)} – ${Math.round(o.pa / o.n)}` : ""}</td></tr>`).join("")}</tbody></table></div></div>` : ""}
    <div class="card psmapcard"><h3>🗺 ${T("psMapT")}</h3><p class="mut small">${T("psMapHelpSite")}</p>
      <div id="psMap" class="psmap psmapbig"></div></div>
    <div class="card"><h3>${T("psTours")}</h3>${a.places.length ? `<p class="mut">${T("psPlaces", { n: a.places.length })}: ${a.places.map(esc).join(", ")}</p>` : ""}
      ${E.length ? E.map((x) => `<div class="pctour"><h4><a href="#tgame-${x.tour.t.id}">${esc(x.tour.t.name)}</a> <span class="mut">${x.tour.t.event_date ? esc(new Date(x.tour.t.event_date).toLocaleDateString("it-IT", DNUM)) : ""}${x.tour.t.location ? " · " + esc(x.tour.t.location) : ""}</span>
          ${x.tour.done && !x.dropped ? `<span class="badge ${x.rank <= 3 ? "good" : ""}">${x.rank === 1 ? "🥇" : x.rank === 2 ? "🥈" : x.rank === 3 ? "🥉" : ""} ${x.rank}° / ${x.N}</span>` : `<span class="badge">${T("psRunning")}</span>`} <small class="mut">${x.total} ${T("tgPts").toLowerCase()}</small></h4>
        <p>${x.list && LISTS[x.list] ? `${bannerOf(x.list, 22)} #${x.list} ${esc(listName(LISTS[x.list]))}${me ? "" : ` <button class="lnk" data-coopp="${x.list}">🎯 ${T("pcPrepShort")}</button>`}` : ""}</p>
        <table class="st"><tbody>${x.games.map((g) => `<tr><td class="n">${T("tgRoundN", { n: g.round })}</td>${g.bye ? `<td colspan="3" class="mut">${T("tgByeRow")}</td>` : `<td>${g.oppKey && g.oppKey[0] === "e" ? `<a href="#giocatore-${g.oppKey}">${esc(g.opp || "")}</a>` : esc(g.opp || "")}</td><td class="bancell">${g.oppList && LISTS[g.oppList] ? `${bannerOf(g.oppList, 18)}#${g.oppList} ${esc(listName(LISTS[g.oppList]))}` : ""}</td><td>${res(g.res)}</td>`}<td class="n psscore">${g.bye ? (g.pts ?? "") : g.pts != null ? `<b>${g.pts}</b> – ${g.ptsA ?? ""}` : ""}</td></tr>`).join("")}</tbody></table></div>`).join("") : `<p class="mut">${T("pcNoTours")}</p>`}</div>
    ${no ? `<div class="card"><h3>🌍 ${T("psWorld")}</h3><p class="mut small">${T("psWorldHelp")}</p><div id="psOff">${T("loading")}</div></div>` : ""}`;
  PSMAP = swTourMap("psMap", E);
  if (!PSMAP) { const c = document.querySelector(".psmapcard"); if (c) c.remove(); }
  if (no) swOfficial($("psOff"), no);
}
// classifica dei giocatori e dei club/città di tutti i tornei del sito
async function renderPlayersIndex() {
  const B = $("giocatoriBody"); B.textContent = T("loading");
  const W = await swLoad();
  const P = {}; W.entries.forEach((e) => { (P[e.key] = P[e.key] || []).push(e); });
  const rows = Object.entries(P).map(([k, E]) => ({ k, E, a: swAgg(E), name: E[0].name, club: (E.find((e) => e.club) || {}).club, elo: (E.find((e) => e.elo) || {}).elo }));
  const C = {}; W.entries.forEach((e) => { if (!e.club) return; const k = ckey(e.club); (C[k] = C[k] || { name: e.club, E: [] }).E.push(e); });
  const crows = Object.values(C).map((c) => ({ ...c, a: swAgg(c.E), players: new Set(c.E.map((e) => e.key)).size }));
  const sc = (a) => (a.all.n ? (a.all.w + a.all.d / 2) / a.all.n : -1);
  B.innerHTML = `<div class="card"><h2>👥 ${T("psAll")}</h2><p class="mut">${T("psAllHelp", { t: W.tours.length })}</p>${session ? `<a class="btnlink" href="#giocatore-me">📊 ${T("psMine")}</a>` : ""}
    <div class="wideonly"><table class="st sortable"><thead><tr><th data-s="t">${T("player")}</th><th data-s="t">${T("tgClubCol")}</th><th class="n" data-s="n">ELO</th><th class="n" data-s="n">${T("pcTours")}</th><th class="n" data-s="n">${T("pcGames")}</th><th data-s="n">${T("psWDLpct")}</th><th class="n" data-s="n">${T("psAvgRank")}</th><th class="n" data-s="n">${T("psPodiums")}</th></tr></thead><tbody>` +
    rows.sort((x, y) => y.a.all.n - x.a.all.n || sc(y.a) - sc(x.a)).map((r) => `<tr><td data-v="${esc(r.name)}"><a href="#giocatore-${r.k[0] === "e" ? r.k : "p" + r.E[0].pid}">${esc(r.name)}</a></td><td data-v="${esc(r.club || "")}">${r.club ? `<a href="#club-${encodeURIComponent(r.club)}">${esc(r.club)}</a>` : ""}</td><td class="n">${r.elo || ""}</td><td class="n">${r.a.tours}</td><td class="n">${r.a.all.n}</td><td data-v="${sc(r.a)}" class="pswdl">${psWdl(r.a.all)}</td><td class="n" data-v="${r.a.avgRank ?? 999}">${r.a.avgRank == null ? "—" : r.a.avgRank.toFixed(1).replace(".", ",")}</td><td class="n">${r.a.podiums}</td></tr>`).join("") + `</tbody></table></div></div>
    <div class="card"><h2>🏰 ${T("psClubs")}</h2><p class="mut">${T("psClubsHelp")}</p><div class="wideonly"><table class="st sortable"><thead><tr><th data-s="t">${T("tgClubCol")}</th><th class="n" data-s="n">${T("psPlayers")}</th><th class="n" data-s="n">${T("psEntries")}</th><th class="n" data-s="n">${T("pcGames")}</th><th data-s="n">${T("psWDLpct")}</th><th class="n" data-s="n">${T("psAvgRank")}</th><th class="n" data-s="n">${T("psPodiums")}</th></tr></thead><tbody>` +
    crows.sort((x, y) => y.players - x.players || sc(y.a) - sc(x.a)).map((c) => `<tr><td data-v="${esc(c.name)}"><a href="#club-${encodeURIComponent(c.name)}">${esc(c.name)}</a></td><td class="n">${c.players}</td><td class="n">${c.a.tours}</td><td class="n">${c.a.all.n}</td><td data-v="${sc(c.a)}" class="pswdl">${psWdl(c.a.all)}</td><td class="n" data-v="${c.a.avgRank ?? 999}">${c.a.avgRank == null ? "—" : c.a.avgRank.toFixed(1).replace(".", ",")}</td><td class="n">${c.a.podiums}</td></tr>`).join("") + `</tbody></table></div></div>`;
  if (typeof wireSortable === "function") wireSortable(B);
}
async function renderClub(arg) {
  const B = $("clubBody"); B.textContent = T("loading");
  const name = decodeURIComponent(arg || ""); const W = await swLoad();
  const E = W.entries.filter((e) => e.club && ckey(e.club) === ckey(name));
  if (!E.length) { B.innerHTML = `<div class="card"><p class="mut">${T("psClubNone")}</p><a href="#giocatori">${T("psAll")}</a></div>`; return; }
  const a = swAgg(E); const P = {}; E.forEach((e) => (P[e.key] = P[e.key] || []).push(e));
  const pl = Object.entries(P).map(([k, x]) => ({ k, x, a: swAgg(x) })).sort((p, q) => q.a.all.n - p.a.all.n);
  B.innerHTML = `<div class="card pchead"><div><h2>🏰 ${esc(E[0].club)}</h2><p class="mut">${T("psClubSub", { p: pl.length })}</p><div class="row"><a class="btnlink" href="#giocatori">👥 ${T("psAll")}</a><button data-share="${esc("#club-" + encodeURIComponent(E[0].club))}" data-share-text="${esc(E[0].club + " – " + T("psStatsOf"))}">🔗 ${T("shShare")}</button></div></div>${swKpis(a)}</div>
    <div class="card"><h3>${T("psPlayers")}</h3><div class="wideonly"><table class="st"><thead><tr><th>${T("player")}</th><th class="n">${T("pcTours")}</th><th class="n">${T("pcGames")}</th><th>${T("psWDLpct")}</th><th class="n">${T("psAvgRank")}</th></tr></thead><tbody>${pl.map((p) => `<tr><td><a href="#giocatore-${p.k[0] === "e" ? p.k : "p" + p.x[0].pid}">${esc(p.x[0].name)}</a></td><td class="n">${p.a.tours}</td><td class="n">${p.a.all.n}</td><td class="pswdl">${psWdl(p.a.all)}</td><td class="n">${p.a.avgRank == null ? "—" : p.a.avgRank.toFixed(1).replace(".", ",")}</td></tr>`).join("")}</tbody></table></div></div>
    ${swDetail(a)}
    <div class="card"><h3>${T("psTours")}</h3><div id="clMap" class="psmap"></div>${[...new Map(E.map((e) => [e.tour.t.id, e.tour])).values()].map((t) => `<p><a href="#tgame-${t.t.id}">${esc(t.t.name)}</a> <span class="mut">${t.t.event_date ? esc(new Date(t.t.event_date).toLocaleDateString("it-IT", DNUM)) : ""}${t.t.location ? " · " + esc(t.t.location) : ""}</span> — ${E.filter((e) => e.tour === t).map((e) => `${esc(e.name)} ${t.done && !e.dropped ? `<b>${e.rank}°</b>` : ""}`).join(", ")}</p>`).join("")}</div>`;
  swTourMap("clMap", E);
}

// =====================================================================
// WHATSAPP: (1) gratis, l'organizzatore invia con un tocco nel gruppo del torneo (wa.me);
// (2) automatico a pagamento (WhatsApp Business di Meta) a ogni giocatore che ha dato numero e consenso,
//     solo per i tornei autorizzati dall'admin info@fiw.it (funzione wa-send).
// =====================================================================
const waLink = (text) => "https://wa.me/?text=" + encodeURIComponent(text);
const waSite = (t) => location.origin + location.pathname + "#tgame-" + t.id;
const waArmy = (id) => (id && LISTS[id] ? `#${id} ${listName(LISTS[id])}` : "");
function waStandRows() { const o = tgOpts(TG.t); return TY().standings(TG.players, TG.games, { mode: o.mode, byePts: o.byePts }); }
function waTexts(kind, R, sub) {
  const t = TG.t;
  if (kind === "pairings") {
    const rg = TG.games.filter((g) => g.round === R).sort((a, b) => (a.table_no || 999) - (b.table_no || 999));
    return `🏆 ${t.name} – ${T("tgRoundN", { n: R })}\n` + rg.map((g) => g.p2 ? `${T("bkTable")} ${g.table_no}: ${pName(g.p1)}${waArmy((pById(g.p1) || {}).list_id) ? ` (${waArmy(pById(g.p1).list_id)})` : ""} – ${pName(g.p2)}${waArmy((pById(g.p2) || {}).list_id) ? ` (${waArmy(pById(g.p2).list_id)})` : ""}` : `${T("tgByeRow")}: ${pName(g.p1)}`).join("\n") + `\n\n${waSite(t)}`;
  }
  if (kind === "standings") {
    const rows = waStandRows();
    return `🏆 ${t.name} – ${T("waStandAfter", { n: R })}\n` + rows.filter((r) => !r.p.dropped).slice(0, 40).map((r) => `${r.rank}. ${r.p.name} – ${r.total} ${T("tgPts").toLowerCase()}`).join("\n") + `\n\n${waSite(t)}`;
  }
  const vr = t.pairing && t.pairing.timer && t.pairing.timer.variable;
  return `⏱ ${t.name} – ${T("tgRoundN", { n: R })}: ${sub === "0" ? (vr ? T("waExtraStart") : T("waTimeUp")) : T("wa15")}. ${T("waDefender")}`;
}
// parametri dei modelli Meta per ogni giocatore
function waMessages(kind, R, sub) {
  const t = TG.t, link = waSite(t);
  if (kind === "pairings") return TG.games.filter((g) => g.round === R).flatMap((g) => [g.p1, g.p2].filter(Boolean).map((pid) => {
    const op = g.p2 ? (pid === g.p1 ? g.p2 : g.p1) : null; const P = pById(op) || {};
    return { player_id: pid, params: [t.name, String(R), g.p2 ? String(g.table_no || "-") : "-", op ? pName(op) : T("tgByeRow"), op ? waArmy(P.list_id) || "-" : "-", link] };
  }));
  if (kind === "standings") return waStandRows().filter((r) => !r.p.dropped).map((r) => ({ player_id: r.p.id, params: [t.name, String(R), String(r.rank), String(r.total), link] }));
  const tmr = t.pairing && t.pairing.timer, gOf = (pid) => TG.games.find((g) => g.round === R && (g.p1 === pid || g.p2 === pid));
  return TG.players.filter((p) => !p.dropped).map((p) => { const g = gOf(p.id); const x = tmr && tmr.variable && tmr.extra && g ? tmr.extra[g.table_no] : null;
    return { player_id: p.id, params: [t.name, String(R), sub === "0" ? (x ? T("waExtraN", { n: x }) : T("waTimeUp")) : T("wa15")] }; });
}
const waOn = (kind) => { const w = (TG.t && TG.t.pairing && TG.t.pairing.wa) || {}; return TG.t && TG.t.wa_status === "approved" && w[kind] !== false; };
async function waSend(kind, R, sub, manual) {
  if (!TG.t || TG.t.wa_status !== "approved") return;
  const r = await sb.functions.invoke("wa-send", { body: { tournament_id: TG.t.id, kind, round: R, sub: sub || "", messages: waMessages(kind, R, sub) } });
  const d = r.data || {};
  if (d.status === "done") { if (manual || d.sent) toast(T("waDone", { s: d.sent, k: d.skipped, d: d.dup }) + (d.failed && d.failed.length ? " · " + d.failed.join("; ") : "")); }
  else if (manual) toast(d.status === "not_configured" ? T("waNotConf") : d.status === "not_approved" ? T("waNotAppr") : T("error", { e: d.error || (r.error && r.error.message) || "?" }));
}
const waAuto = (kind, R, sub) => { if (TG.org && waOn(kind)) waSend(kind, R, sub, false); };
// pulsanti gratuiti (gruppo WhatsApp) e pannello del servizio automatico, nella pagina dei turni
function waFreeButtons(R) {
  const tm = TG.t.pairing && TG.t.pairing.timer && TG.t.pairing.timer.round === R;
  return `<div class="row wafree"><span class="mut small">🟢 ${T("waFree")}:</span><a class="btnlink wa" target="_blank" rel="noopener" href="${esc(waLink(waTexts("pairings", R)))}">${T("waPairings")}</a>
    <a class="btnlink wa" target="_blank" rel="noopener" href="${esc(waLink(waTexts("standings", R)))}">${T("waStandings")}</a>
    ${tm ? `<a class="btnlink wa" target="_blank" rel="noopener" href="${esc(waLink(waTexts("timer", R, "15")))}">⏱ ${T("wa15")}</a><a class="btnlink wa" target="_blank" rel="noopener" href="${esc(waLink(waTexts("timer", R, "0")))}">⏱ ${T("waTimeUp")}</a>` : ""}</div>`;
}
async function waPanel(box, R) {
  if (!box || !TG.org) return;
  const { data: t } = await sb.from("tournaments").select("id,wa_status,pairing").eq("id", TG.t.id).maybeSingle();
  if (t) { TG.t.wa_status = t.wa_status; TG.t.pairing = t.pairing || TG.t.pairing; }
  const st = TG.t.wa_status, w = (TG.t.pairing && TG.t.pairing.wa) || {};
  const reach = st === "approved" || st === "requested" ? (await sb.rpc("adlg_wa_reach", { p_tournament: TG.t.id })).data || {} : null;
  box.innerHTML = `<details class="wapaid" ${st === "approved" ? "open" : ""}><summary>💬 ${T("waPaidT")} — <b>${T("waSt_" + (st || "none"))}</b></summary>
    <p class="mut small">${T("waPaidHelp")}</p>
    ${reach ? `<p>${T("waReach", { r: reach.reach || 0, n: reach.players || 0 })}${reach.sent ? ` · ${T("waSentN", { n: reach.sent })}` : ""}</p>` : ""}
    ${!st ? `<button class="pri" data-wareq="1">${T("waRequest")}</button>` : st === "requested" ? `<button data-wareq="0">${T("waWithdraw")}</button>` : ""}
    ${st === "approved" ? `<div class="row">${["pairings", "standings", "timer"].map((k) => `<label class="chk"><input type="checkbox" data-waauto="${k}" ${w[k] !== false ? "checked" : ""}> ${T("waAuto_" + k)}</label>`).join("")}</div>
      <div class="row"><button data-wanow="pairings">📤 ${T("waPairings")}</button><button data-wanow="standings">📤 ${T("waStandings")}</button></div>` : ""}</details>`;
  box.querySelectorAll("[data-wareq]").forEach((b) => (b.onclick = async () => {
    const { error } = await sb.rpc("adlg_wa_request", { p_tournament: TG.t.id, p_on: b.dataset.wareq === "1" });
    if (error) return toast(T("error", { e: error.message })); toast(T(b.dataset.wareq === "1" ? "waRequested" : "waWithdrawn")); waPanel(box, R);
  }));
  box.querySelectorAll("[data-waauto]").forEach((c) => (c.onchange = async () => {
    const pairing = { ...(TG.t.pairing || {}) }; pairing.wa = { ...(pairing.wa || {}), [c.dataset.waauto]: c.checked };
    const { error } = await sb.from("tournaments").update({ pairing }).eq("id", TG.t.id); if (error) return toast(T("error", { e: error.message })); TG.t.pairing = pairing;
  }));
  box.querySelectorAll("[data-wanow]").forEach((b) => (b.onclick = async () => { b.disabled = true; await waSend(b.dataset.wanow, R, "", true); b.disabled = false; waPanel(box, R); }));
}
// fine turno: con la pagina dei turni aperta dall'organizzatore gli avvisi partono a 15 minuti e allo scadere
const WA_TM = {};
setInterval(() => {
  if (!TG.org || !TG.t || TG.t.wa_status !== "approved" || location.hash.indexOf("#tgame-") !== 0) return;
  const tm = TG.t.pairing && TG.t.pairing.timer; if (!tm || !tm.ends_at) return;
  const ms = new Date(tm.ends_at) - Date.now(), key = TG.t.id + tm.ends_at;
  if (ms <= 15 * 60000 && ms > 10 * 60000 && !WA_TM[key + "15"]) { WA_TM[key + "15"] = 1; waAuto("timer", tm.round, "15"); }
  if (ms <= 0 && ms > -5 * 60000 && !WA_TM[key + "0"]) { WA_TM[key + "0"] = 1; waAuto("timer", tm.round, "0"); }
}, 20000);
// numero e consenso nel profilo del giocatore
async function waProfileLoad() {
  if (!session || !$("pPhone")) return;
  const { data } = await sb.from("adlg_wa_contacts").select("phone,optin").eq("user_id", session.user.id).maybeSingle();
  $("pPhone").value = (data && data.phone) || ""; $("pWa").checked = !!(data && data.optin);
}
async function waProfileSave() {
  if (!session || !$("pPhone")) return true;
  let ph = $("pPhone").value.replace(/[\s.()-]/g, "");
  if (ph && !ph.startsWith("+")) ph = (ph.startsWith("00") ? "+" + ph.slice(2) : "+39" + ph);
  if (ph && !/^\+[1-9][0-9]{6,14}$/.test(ph)) { toast(T("waPhoneBad")); return false; }
  const optin = !!ph && $("pWa").checked;
  const { error } = await sb.from("adlg_wa_contacts").upsert({ user_id: session.user.id, phone: ph || null, optin, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) { toast(T("error", { e: error.message })); return false; }
  return true;
}
// pannello dell'admin: autorizzazioni per torneo, messaggi inviati e costo stimato
const WA_PRICE = 0.0248; // € per messaggio "utility" in Italia (tariffa Meta da ottobre 2026)
async function renderAdminWa(box) {
  if (!box) return;
  const [a, c] = await Promise.all([sb.rpc("adlg_wa_admin"), sb.functions.invoke("wa-send", { body: { check: true } })]);
  if (a.error) { box.innerHTML = `<p class="msg err">${esc(a.error.message)}</p>`; return; }
  const d = a.data || {}, conf = c.data && c.data.status === "configured", ok = d.approver;
  box.innerHTML = `<p>${conf ? `✅ ${T("waConfOk")}` : `⚠️ ${T("waConfNo")}`} · ${T("waOptinN", { n: d.optin || 0 })}</p>
    ${ok ? "" : `<p class="msg warn">${T("waOnlyFiw")}</p>`}
    ${(d.tours || []).length ? `<table class="st"><thead><tr><th>${T("psTours")}</th><th>${T("waStatus")}</th><th class="n">${T("waSentCol")}</th><th></th></tr></thead><tbody>${d.tours.map((t) => `<tr><td><b>${esc(t.name)}</b><br><small class="mut">${t.date ? esc(new Date(t.date).toLocaleDateString("it-IT", DNUM)) : ""}${t.organizer ? " · " + esc(t.organizer) : ""}</small></td>
      <td>${T("waSt_" + t.status)}</td><td class="n">${t.sent} <small class="mut">(≈ € ${(t.sent * WA_PRICE).toFixed(2)})</small></td>
      <td class="acts"><div class="row">${ok && t.status !== "approved" ? `<button class="pri" data-wadec="${t.id}|approved">✅ ${T("waApprove")}</button>` : ""}${ok && t.status === "requested" ? `<button data-wadec="${t.id}|denied">${T("waDeny")}</button>` : ""}${ok && t.status === "approved" ? `<button data-wadec="${t.id}|denied">⛔ ${T("waRevoke")}</button>` : ""}</div></td></tr>`).join("")}</tbody></table>` : `<p class="mut">${T("waNoReq")}</p>`}
    ${(d.months || []).length ? `<h4>${T("waMonths")}</h4><table class="st"><tbody>${d.months.map((m) => `<tr><td>${esc(m.month)}</td><td class="n">${m.sent}</td><td class="n">≈ € ${(m.sent * WA_PRICE).toFixed(2)}</td><td class="n">${m.failed ? `<span class="bad">${T("waFailedN", { n: m.failed })}</span>` : ""}</td></tr>`).join("")}</tbody></table>` : ""}
    <details><summary>${T("waSetupT")}</summary><div class="wasetup">${T("waSetupHelp")}
      <pre>adlg_abbinamento
ADLG – {{1}}: turno {{2}}. Giochi al tavolo {{3}} contro {{4}} ({{5}}). Abbinamenti: {{6}} . Buona partita!

adlg_classifica
ADLG – {{1}}: classifica dopo il turno {{2}}. Sei {{3}}° con {{4}} punti. Classifica completa: {{5}} . Buon proseguimento!

adlg_fine_turno
ADLG – {{1}}: turno {{2}}, {{3}}. La partita si chiude alla fine del turno del difensore.</pre></div></details>`;
  box.querySelectorAll("[data-wadec]").forEach((b) => (b.onclick = async () => {
    const [id, s] = b.dataset.wadec.split("|"); if (s === "approved" && !confirm(T("waApproveQ"))) return;
    const { error } = await sb.rpc("adlg_wa_decide", { p_tournament: id, p_status: s }); if (error) return toast(T("error", { e: error.message }));
    toast(T("waDecided")); renderAdminWa(box);
  }));
}

function route() {
  const h = (location.hash || "#home").slice(1);
  const i = h.indexOf("-"); const view = i < 0 ? h : h.slice(0, i); const arg = i < 0 ? null : h.slice(i + 1);
  const v = ["home", "builder", "mine", "tournaments", "stats", "checker", "admin", "tgame", "table", "guida", "partita", "proiettore", "giocatore", "podio", "analisi", "giocatori", "club", "libreria", "ranking", "trova", "sfida"].includes(view) ? view : "home";
  document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== "view-" + v));
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === v));
  if (!/[?&]test=1/.test(location.search)) trackView(v, arg);
  if (v === "home") renderHome();
  if (v === "builder") render();
  if (v === "mine") renderMine();
  if (v === "stats") renderStats(arg);
  // la pagina di un torneo è una sola: #tournaments-<id> apre #tgame-<id> (info, turni, classifica…)
  if (v === "tournaments" && arg) { location.replace(location.pathname + location.search + "#tgame-" + arg + "/info"); return; }
  if (v === "tournaments") renderTournaments(arg);
  if (v === "checker") renderChecker();
  if (v === "admin") renderAdmin();
  if (v === "tgame") renderTGame(arg);
  if (v === "table") renderTable(arg);
  if (v === "guida") renderGuide();
  if (v === "partita") renderPartita();
  if (v === "proiettore") renderProjector(arg);
  if (v === "giocatore") renderPlayerCard(arg);
  if (v === "giocatori") renderPlayersIndex();
  if (v === "club") renderClub(arg);
  if (v === "podio") renderPodium(arg);
  if (v === "analisi") renderShared(arg);
  if (v === "libreria") renderLibrary(arg);
  if (v === "ranking") renderRanking(arg);
  if (v === "trova") renderFinder(arg);
  if (v === "sfida" && window.renderSfida) window.renderSfida();
  document.body.classList.toggle("projector", v === "proiettore");
}
window.addEventListener("hashchange", route);

// =====================================================================
// ASSISTENTE DI PARTITA (#partita)
// Il giocatore sceglie il suo esercito e quello dell'avversario (lista del libro con composizione
// tipica o fatta a mano). Il motore a regole (js/coach.js) dà piano di gioco, schieramento,
// consigli turno per turno e analisi finale; l'assistente AI (funzione coach) li spiega e risponde.
// Usa le funzioni e le variabili globali di app.js (LISTS, A, T, sb, session, army, ...).
// =====================================================================
const CO_KEY = "adlg-coach";
let CO = null; // stato della pagina
let COX = null; // calcoli correnti: { armyA, armyB, SA, SB, est, P, D }
const coSave = () => { try { localStorage.setItem(CO_KEY, JSON.stringify({ ...CO, saved: undefined })); } catch (e) {} };
function coState() {
  if (CO) return CO;
  try { CO = JSON.parse(localStorage.getItem(CO_KEY) || "null"); } catch (e) { CO = null; }
  CO = Object.assign({ mine: "builder", opp: { list: null, mode: "typ", hand: null, gq: null }, tab: "plan", turn: { turn: 1, pip: "", myLoss: 0, theirLoss: 0, fights: [] }, rev: {}, diary: [], board: null }, CO || {});
  return CO;
}
const coNice = (g) => (g.labels || []).find((l) => !/\b\d{2,4}\b/.test(l) && !/^(solo|dal|fino|prima|dopo|da |only|from|until|before|after)/i.test(l));
const coName = (g) => coNice(g) || (g.it ? troopName(g.it) : g.label);
// la qualità si aggiunge solo ai nomi propri della lista (il nome del tipo di truppa la contiene già)
const coQual = (g) => (!coNice(g) ? "" : g.q === "E" ? " " + T("elite") : g.q === "M" ? " " + T("mediocre") : "");
const coGlyph = (g, col, w) => (g.it ? G.glyph(g.it, col || "#b9b2a0", w || 30, 0, esc(coName(g)), LISTS[g.list]) : "");
const coSec = (s) => T("coSec" + s);
const coTxt = (k, p) => {
  const q = { ...(p || {}) };
  if (q.s) q.s = coSec(q.s);
  if (q.t) q.t = T("ter" + q.t);
  return T(k, q);
};

// esercito avversario fatto a mano: per ogni corpo l'eventuale alleato e le quantità per voce della lista
// hand = { v: 2, corps: [{ ally: listId|null, gq: "Ordinario", units: { "slot|item": qty } }] }
function coHandArmy(listId, points, hand) {
  const a = A.newArmy(listId, points, LISTS); a.tournament = null;
  const secs = new Set();
  (hand.corps || []).forEach((hc, ci) => {
    const c = a.corps[ci]; if (!c) return;
    const allyL = hc.ally && LISTS[hc.ally] ? LISTS[hc.ally] : null;
    c.ally = allyL ? { list: allyL.id, options: [] } : null;
    if (hc.gq) c.general.quality = hc.gq;
    if (c.ally && c.general.quality === "Stratega") c.general.quality = "Brillante";
    c.general.unreliable = ci > 0 && !c.ally && !!hc.unr; // gli alleati sono già inaffidabili per regola
    const L = allyL || LISTS[listId]; const own = new Set();
    Object.entries(hc.units || {}).forEach(([key, q]) => {
      q = Math.max(0, Math.min(40, Math.round(+q || 0))); if (!q) return;
      const [slot, item, ...up] = key.split("|"); const x = A.slotById(L, slot); if (!x || !x.slot.items[+item]) return;
      // aggiornamenti della variante (es. "Agg. armatura", "Promuovi ad élite")
      if (up.some((n) => !A.upgradesFor(x.slot, +item).some((u) => u.name === n))) return;
      if (x.section && x.section.optional) (allyL ? own : secs).add(x.si);
      c.units.push({ slot, item: +item, qty: q, upgrades: up });
    });
    if (c.ally) c.ally.options = [...own];
    // generale incluso in un'unità (solo voci della lista marcate come possibile generale)
    if (hc.inc) { const idx = c.units.findIndex((u) => [u.slot, u.item].concat(u.upgrades).join("|") === hc.inc); if (idx >= 0) { c.general.included = true; c.general.includedIn = idx; } }
  });
  a.options = [...secs];
  return a;
}
// voci della lista che si possono mettere a mano (no campi e fortificazioni per gli alleati)
function coHandRows(L, ally) {
  const rows = [];
  (L.sections || []).forEach((S, si) => (S.slots || []).forEach((sl) => sl.items.forEach((it, ii) => {
    if (!it.type && !/^(campo|accampamento)/i.test(it.troop || "")) return;
    if (/^(fortificaz|ostacol)/i.test(it.troop || "")) return;
    if (ally && /^(campo|accampamento)/i.test(it.troop || "")) return;
    rows.push({ key: sl.id + "|" + ii, it, opt: !!S.optional, sec: S.title || "", slot: sl, ii });
    // varianti permesse dalla lista: qualità (élite, mediocre…) e altri aggiornamenti (armatura…), anche combinati a due a due
    if (it.type) {
      const qOf = (n) => /élite|elite/i.test(n) ? "E" : /mediocre/i.test(n) ? "M" : /ordinari/i.test(n) ? "O" : null;
      const ups = A.upgradesFor(sl, ii).filter((u) => { const q = qOf(u.name); return !q || q !== (it.quality || "O"); });
      const combos = ups.map((u) => [u]);
      ups.forEach((u, j) => ups.slice(j + 1).forEach((v) => { if (!(qOf(u.name) && qOf(v.name))) combos.push([u, v]); }));
      combos.forEach((cb) => {
        const qu = cb.find((u) => qOf(u.name)); const q = qu ? qOf(qu.name) : null;
        const extra = cb.filter((u) => !qOf(u.name)).map((u) => upName(u.name) + (u.cost ? ` (+${u.cost})` : ""));
        const cond = cb.map((u) => (/\(([^)]+)\)/.exec(u.name) || [])[1] || (/ (prima|dopo|dal|fino|se) .*/i.exec(u.name) || [""])[0].trim()).filter(Boolean).join("; ");
        rows.push({ key: sl.id + "|" + ii + "|" + cb.map((u) => u.name).join("|"), it, opt: !!S.optional, sec: S.title || "", slot: sl, ii, q, extra, cond, variant: true });
      });
    }
  })));
  return rows;
}
// minimi obbligatori di una lista (prima voce di ogni blocco non opzionale)
function coMins(L, points, ally) {
  const out = [];
  A.allSlots(L).forEach((x) => {
    if (x.section.optional || x.slot.replaces) return;
    const it = x.slot.items[0]; if (!it || A.isFort(it.troop)) return;
    const mn = ally ? (A.scaleAlly(x.slot.min, x.slot.max).optionalOne ? 0 : A.scaleAlly(x.slot.min, x.slot.max).min) : A.scaleMain(x.slot.min, points, it.troop);
    if (typeof mn === "number" && mn > 0) out.push({ key: x.slot.id + "|0", qty: mn });
  });
  return out;
}
// composizione iniziale: i minimi della lista distribuiti a giro tra i corpi
function coHandDefault(listId, points) {
  const L = LISTS[listId]; const n = A.newArmy(listId, points, LISTS).corps.length;
  const corps = Array.from({ length: n }, (_, i) => ({ ally: null, gq: i === 0 ? "Competente" : "Ordinario", units: {} }));
  let k = 0;
  coMins(L, points, false).forEach((m) => { for (let j = 0; j < m.qty; j++) { const c = corps[k++ % n]; c.units[m.key] = (c.units[m.key] || 0) + 1; } });
  return { v: 2, corps };
}
function coCountsOf(a) { const h = {}; a.corps.forEach((c) => c.units.forEach((u) => { const k = u.slot + "|" + u.item + ((u.upgrades || []).length ? "|" + u.upgrades.join("|") : ""); h[k] = (h[k] || 0) + u.qty; })); return h; }

async function renderPartita() {
  const st = coState(); const box = $("partitaBody"); if (!box) return;
  await eloLoad(); eloDatalist();
  if (st.eloMe === undefined && profile && profile.elo_no) st.eloMe = profile.elo_no;
  // eserciti disponibili per il giocatore
  let mine = [];
  if (session) { const { data } = await sb.from("armylists").select("id,name,list_id,points,data").eq("owner", session.user.id).order("updated_at", { ascending: false }); mine = (data || []).filter((x) => x.data && x.data.army); }
  CO.saved = mine;
  const hasBuilder = army && army.list && army.corps.some((c) => c.units.length);
  if (st.mine !== "builder" && !mine.some((m) => m.id === st.mine)) st.mine = hasBuilder ? "builder" : (mine[0] && mine[0].id) || "builder";
  const myArmy = coMyArmy();
  const ids = Object.keys(LISTS).map(Number).sort((a, b) => a - b);
  if (!st.opp.list || !LISTS[st.opp.list]) st.opp.list = ids.find((i) => !myArmy || i !== myArmy.list) || ids[0];
  box.innerHTML = `<div class="cohead"><h2>🎯 ${T("coTitle")}</h2><p class="mut">${T("coIntro")}</p></div>
    <div class="card cosetup">
      <div class="cosides">
        <div><h3>${T("coMine")}</h3>
          <select id="coMine">${hasBuilder ? `<option value="builder">${T("coFromBuilder")}: #${army.list} ${esc(listName(LISTS[army.list]))}${armyName ? " – " + esc(armyName) : ""}</option>` : ""}
            ${mine.map((m) => `<option value="${m.id}" ${st.mine === m.id ? "selected" : ""}>${esc(m.name || "")} (#${m.list_id}, ${m.points} pt)</option>`).join("")}</select>
          ${!hasBuilder && !mine.length ? `<p class="msg warn">${T("coNoArmy")}</p>` : ""}
          ${!session ? `<p class="mut">${T("coLoginLists")}</p>` : ""}
          ${myArmy ? `<h4 class="codeptitle">${T("coMyCorps")}</h4><section class="deploy codeploy" id="coMyDeploy" aria-label="${esc(T("coMyCorps"))}"></section>` : ""}
          <div id="coMineSum" class="cosum"></div></div>
        <div><h3>${T("coOpp")}</h3>
          <select id="coOppList">${ids.map((i) => `<option value="${i}" ${i === st.opp.list ? "selected" : ""}>#${i} ${esc(listName(LISTS[i]))}</option>`).join("")}</select>
          <div class="row coModes"><label><input type="radio" name="coMode" value="typ" ${st.opp.mode !== "hand" ? "checked" : ""}> ${T("coTypical")}</label>
            <label><input type="radio" name="coMode" value="hand" ${st.opp.mode === "hand" ? "checked" : ""}> ${T("coHand")}</label></div>
          <div id="coHand"></div>
          <div id="coOppSum" class="cosum"></div></div>
      </div>
      <div class="row coelo"><label>🏅 ${T("eloMe")} <input id="coEloMe" list="eloDL" class="eloin" value="${esc(eloLabel(ELO.get(st.eloMe)))}" placeholder="${esc(T("eloPick"))}"></label>
        <label>${T("eloOpp")} <input id="coEloOpp" list="eloDL" class="eloin" value="${esc(eloLabel(ELO.get(st.eloOpp)))}" placeholder="${esc(T("eloPick"))}"></label><span class="mut">${T("eloCoHelp")}</span></div>
      <div class="row"><button class="pri" id="coGo">${T("coAnalyse")}</button><span class="mut" id="coWait"></span></div>
    </div>
    <div id="coOut"></div>`;
  $("coMine").value = st.mine;
  $("coMine").onchange = () => { st.mine = $("coMine").value; st.opp.hand = null; coSave(); renderPartita(); };
  $("coOppList").onchange = () => { st.opp.list = +$("coOppList").value; st.opp.hand = null; st.opp.gq = null; coSave(); coDrawHand(); };
  box.querySelectorAll("[name=coMode]").forEach((r) => (r.onchange = () => { st.opp.mode = r.value; coSave(); coDrawHand(); }));
  $("coGo").onclick = coAnalyse;
  [["coEloMe", "eloMe"], ["coEloOpp", "eloOpp"]].forEach(([id, k]) => ($(id).onchange = () => {
    const v = $(id).value.trim(), no = eloParse(v);
    if (v && (!no || !ELO.get(no))) { toast(T("eloBad")); return; }
    st[k] = v ? no : null; $(id).value = eloLabel(ELO.get(st[k])); coSave();
    if (COX && $("coEloBox")) coEloDraw();
  }));
  await coDrawHand();
  coSum($("coMineSum"), myArmy);
  if (myArmy) renderDeploy(A.armyCost(myArmy, LISTS), 1, 0, myArmy, $("coMyDeploy")); // il proprio esercito schierato, come quello avversario
  if (COX && myArmy && COX.armyA.list === myArmy.list) coDrawOut();
}
function coMyArmy() {
  const st = coState();
  if (st.mine === "builder") return army && army.list ? JSON.parse(JSON.stringify(army)) : null;
  const m = (CO.saved || []).find((x) => x.id === st.mine); return m ? m.data.army : null;
}
// riepilogo compatto di un esercito (figure per tipo)
function coSum(box, a) {
  if (!box) return; if (!a) { box.innerHTML = ""; return; }
  const SX = SIM.armyUnits(a, LISTS, A); const GX = ADLG_COACH.groups(SX);
  box.innerHTML = `<div class="cosumhead">${bannerOf(a.list, 48)}<b>#${a.list} ${esc(listName(LISTS[a.list]))}</b></div><div class="cochips">${GX.map((g) => `<span class="cochip" title="${esc(typeName(g.type))}${esc(coQual(g))}">${coGlyph(g, "#b9b2a0", 26)}<b>${g.n}×</b> ${esc(coName(g))}${g.q === "E" || g.q === "M" ? ` <span class="coq coq${g.q}">${T(g.q === "E" ? "elite" : "mediocre")}</span>` : ""}</span>`).join("")}</div>
    <p class="mut">${T("coSumLine", { u: SX.units.length, g: SX.gens.map((x) => T(["Ordinario", "Competente", "Brillante", "Stratega"][x.value] || "Ordinario")).join(", ") })}</p>`;
}
async function coOppArmy() {
  const st = coState(); const my = coMyArmy(); const points = (my && my.points) || 200;
  if (st.opp.mode === "hand" && st.opp.hand && st.opp.hand.v === 2) return coHandArmy(st.opp.list, points, st.opp.hand);
  const t = await typicalOf(st.opp.list, points); COX_SRC = t; return t.army;
}
let COX_SRC = null;
async function coDrawHand() {
  const st = coState(); const box = $("coHand"); if (!box) return;
  const L = LISTS[st.opp.list]; const my = coMyArmy(); const points = (my && my.points) || 200;
  if (st.opp.mode !== "hand") {
    const oa = await coOppArmy(); coSum($("coOppSum"), oa); $("coOppSum").insertAdjacentHTML("beforeend", COX_SRC ? `<p class="mut">${srcNote(st.opp.list, COX_SRC)}</p>` : "");
    box.innerHTML = `<h4 class="codeptitle">${T("coOppCorps")}</h4><section class="deploy codeploy" id="coOppDeploy"></section>`;
    if (oa) renderDeploy(A.armyCost(oa, LISTS), 1, 0, oa, $("coOppDeploy"));
    return;
  }
  if (!st.opp.hand || st.opp.hand.v !== 2 || st.opp.hand.list !== L.id || st.opp.hand.points !== points) { st.opp.hand = { ...coHandDefault(L.id, points), list: L.id, points }; coSave(); }
  const H = st.opp.hand; const QN = ["Ordinario", "Competente", "Brillante", "Stratega"];
  const allowed = (L.allies || []).filter((x) => x.list && LISTS[x.list]);
  const maxAllies = points === 300 ? 2 : 1;
  const mainCorps = H.corps.map((c, i) => ({ c, i })).filter((x) => !x.c.ally);
  const allyCorps = H.corps.map((c, i) => ({ c, i })).filter((x) => x.c.ally);
  const cName = (i) => (i === 0 ? T("corpsCiC") : T("corps", { n: i + 1 }));
  const qtyIn = (ci, key) => `<input type="number" min="0" max="40" value="${H.corps[ci].units[key] || ""}" placeholder="0" data-coq="${ci}" data-cok="${esc(key)}" aria-label="${esc(cName(ci))}">`;
  const rowsHtml = (Lx, ally, cols) => coHandRows(Lx, ally).map((r) => { const tot = cols.reduce((a, ci) => a + (+H.corps[ci].units[r.key] || 0), 0);
    if (r.variant) return `<tr class="covar${tot ? " cohas" : ""}"><td></td><td>↳ ${r.q ? `<span class="coq coq${r.q}">${T(r.q === "E" ? "elite" : r.q === "M" ? "mediocre" : "Ordinario")}</span>` : ""}${r.extra && r.extra.length ? `${r.q ? " + " : ""}<span class="coup">${esc(r.extra.join(" + "))}</span>` : ""}${r.cond ? ` <span class="mut">(${esc(r.cond)})</span>` : ""}</td>
      ${cols.map((ci) => `<td class="n">${qtyIn(ci, r.key)}</td>`).join("")}${cols.length > 1 ? `<td class="n"><b>${tot || ""}</b></td>` : ""}</tr>`;
    return `<tr class="${r.opt ? "coopt" : ""}${tot ? " cohas" : ""}"><td>${r.it.type ? G.glyph(r.it, "#b9b2a0", 26, 0, "", Lx) : ""}</td><td>${esc(labelName(r.it))}${r.it.general ? ` <span class="costar" title="${esc(T("included"))}">*</span>` : ""}${r.it.quality && r.it.quality !== "O" ? ` <span class="coq coq${r.it.quality}">${T(r.it.quality === "E" ? "elite" : "mediocre")}</span>` : ""}${r.it.label ? `<div class="mut">${esc(troopName(r.it))}</div>` : ""}${r.opt ? `<div class="mut">${esc(r.sec)}</div>` : ""}</td>
      ${cols.map((ci) => `<td class="n">${qtyIn(ci, r.key)}</td>`).join("")}${cols.length > 1 ? `<td class="n"><b>${tot || ""}</b></td>` : ""}</tr>`; }).join("");
  box.innerHTML = `<p class="mut">${T("coHandHelp")} ${T("coHandQual")}</p>
    <div class="cogens">${H.corps.map((c, i) => `<div class="cogen"><b>${cName(i)}</b>
      <label>${T("coGen")} <select data-cogq="${i}">${QN.filter((q) => !c.ally || q !== "Stratega").map((q) => `<option value="${q}" ${(c.gq || "Ordinario") === q ? "selected" : ""}>${T(q)}</option>`).join("")}</select></label>
      ${i > 0 ? (c.ally ? `<span class="mut small">${T("unreliable")} (${T("coAllyAuto")})</span>` : `<label class="chk"><input type="checkbox" data-counr="${i}" ${c.unr ? "checked" : ""}> ${T("unreliable")}</label>`) : ""}
      ${(() => { const Lx = c.ally ? LISTS[c.ally] : L; const have = Object.keys(c.units).filter((k) => c.units[k] > 0);
        const nm = (k) => { const [sl, it] = k.split("|"); const x = A.slotById(Lx, sl); const I = x && x.slot.items[+it]; return I && I.general ? labelName(I) + (k.split("|").length > 2 ? " (" + k.split("|").slice(2).join(", ") + ")" : "") : null; };
        const opts = have.map((k) => ({ k, n: nm(k) })).filter((o) => o.n);
        // anche le voci con * non ancora inserite: scegliendole si aggiunge 1 unità
        const more = []; A.allSlots(Lx).forEach((x) => x.slot.items.forEach((I, ii) => { const k = x.slot.id + "|" + ii; if (I.general && !opts.some((o) => o.k.split("|").slice(0, 2).join("|") === k) && !more.some((m) => m.k === k)) more.push({ k, n: labelName(I), t: troopName(I) }); }));
        const dup = new Set(more.filter((m, j) => more.some((z, jj) => jj !== j && z.n === m.n)).map((m) => m.n)); more.forEach((m) => { if (dup.has(m.n)) m.n += " – " + m.t; });
        return `<label>${T("included")} <select data-coinc="${i}"><option value="">${T("coNotIncl")}</option>${opts.map((o) => `<option value="${esc(o.k)}" ${c.inc === o.k ? "selected" : ""}>★ ${esc(o.n)}</option>`).join("")}${more.length ? `<optgroup label="${esc(T("coInclAdd"))}">${more.map((o) => `<option value="${esc(o.k)}">${esc(o.n)}</option>`).join("")}</optgroup>` : ""}</select></label>${!opts.length && !more.length ? `<span class="mut small">${T("coInclNone")}</span>` : ""}`; })()}
      ${i > 0 && allowed.length ? `<label>${T("coAllyOf")} <select data-coally="${i}"><option value="">${T("coNoAlly")}</option>${allowed.map((x) => `<option value="${x.list}" ${c.ally === x.list ? "selected" : ""} ${!c.ally && allyCorps.length >= maxAllies ? "disabled" : ""}>#${x.list} ${esc(listName(LISTS[x.list]))}${x.condition ? " (" + esc(TD(x.condition)) + ")" : ""}</option>`).join("")}</select></label>` : ""}</div>`).join("")}</div>
    <div id="coHandPts" class="copts"></div>
    <div class="scrollbox cohand"><table class="st"><thead><tr><th></th><th>${esc(listName(L))}</th>${mainCorps.map((x) => `<th class="n">${cName(x.i)}</th>`).join("")}${mainCorps.length > 1 ? `<th class="n">${T("coTot")}</th>` : ""}</tr></thead>
      <tbody>${rowsHtml(L, false, mainCorps.map((x) => x.i))}</tbody></table>
    ${allyCorps.map((x) => `<table class="st coallyt"><thead><tr><th></th><th>${T("coAllyCorps", { c: cName(x.i), a: esc(listName(LISTS[x.c.ally])) })}</th><th class="n">${cName(x.i)}</th></tr></thead>
      <tbody>${rowsHtml(LISTS[x.c.ally], true, [x.i])}</tbody></table>`).join("")}</div>
    <div class="row"><button id="coHandReset">${T("coHandReset")}</button></div>
    <h4 class="codeptitle">${T("coOppCorps")}</h4><section class="deploy codeploy" id="coOppDeploy" aria-label="${esc(T("coOppCorps"))}"></section>`;
  const refresh = () => coHandInfo(L, points);
  box.querySelectorAll("[data-coq]").forEach((i) => (i.oninput = () => { const v = Math.max(0, Math.min(40, Math.round(+i.value || 0))); const u = H.corps[+i.dataset.coq].units; if (v) u[i.dataset.cok] = v; else delete u[i.dataset.cok];
    i.closest("tr").classList.toggle("cohas", [...i.closest("tr").querySelectorAll("[data-coq]")].some((x) => +x.value > 0)); coSave(); refresh(); }));
  box.querySelectorAll("[data-coq]").forEach((i) => (i.onchange = () => { const c = H.corps[+i.dataset.coq]; const Lx = c.ally ? LISTS[c.ally] : L; const [sl, it] = i.dataset.cok.split("|"); const x = A.slotById(Lx, sl);
    if (!(x && x.slot.items[+it] && x.slot.items[+it].general)) return; // la scelta del generale incluso cambia solo per le voci che possono averlo
    if (c.inc && !c.units[c.inc]) c.inc = null; const y = window.scrollY; coSave(); coDrawHand().then(() => window.scrollTo(0, y)); }));
  box.querySelectorAll("[data-cogq]").forEach((s) => (s.onchange = () => { H.corps[+s.dataset.cogq].gq = s.value; coSave(); refresh(); }));
  box.querySelectorAll("[data-counr]").forEach((x) => (x.onchange = () => { H.corps[+x.dataset.counr].unr = x.checked; coSave(); refresh(); }));
  box.querySelectorAll("[data-coinc]").forEach((x) => (x.onchange = () => { const c = H.corps[+x.dataset.coinc]; c.inc = x.value || null; if (c.inc && !(c.units[c.inc] > 0)) c.units[c.inc] = 1; coSave(); refresh(); }));
  box.querySelectorAll("[data-coally]").forEach((s) => (s.onchange = () => { const c = H.corps[+s.dataset.coally];
    // le unità dell'esercito principale di quel corpo passano al corpo del generale in capo
    if (!c.ally) { const to = H.corps.find((x, i) => i !== +s.dataset.coally && !x.ally); if (to) Object.entries(c.units).forEach(([k, q]) => (to.units[k] = (to.units[k] || 0) + q)); }
    c.ally = s.value ? +s.value : null; c.units = {};
    if (c.ally) coMins(LISTS[c.ally], points, true).forEach((m) => (c.units[m.key] = m.qty));
    if (c.ally && c.gq === "Stratega") c.gq = "Brillante"; coSave(); coDrawHand(); }));
  $("coHandReset").onclick = () => { st.opp.hand = null; coSave(); coDrawHand(); };
  refresh();
}
// punti totali e controllo della composizione fatta a mano, aggiornati a ogni modifica
function coHandInfo(L, points) {
  const st = coState(); const a = coHandArmy(L.id, points, st.opp.hand);
  const cost = A.armyCost(a, LISTS); const errs = A.validate(a, LISTS).filter((m) => m.level === "err");
  const box = $("coHandPts");
  const coh = A.cohesion(a, LISTS); const nU = (i) => coh.perCorps[i] ? coh.perCorps[i].units : 0;
  const totU = cost.perCorps.reduce((t, _, i) => t + nU(i), 0);
  if (box) box.innerHTML = `<div class="copt ${cost.total > points ? "bad" : cost.total >= points - 5 ? "good" : ""}"><b>${cost.total}</b> / ${points} pt</div>
    <div class="copt"><b>${totU}</b> ${T("unitsWord")}</div>
    <table class="st cocorpst"><thead><tr><th></th><th class="n">pt</th><th class="n">${T("unitsWord")}</th></tr></thead><tbody>
      ${cost.perCorps.map((p, i) => `<tr><td><span class="cflag" style="background:${corpsColor(a.corps[i], i)}"></span> ${i === 0 ? T("corpsCiC") : T("corps", { n: i + 1 })}${a.corps[i].ally ? ` <span class="mut">(${esc(listName(LISTS[a.corps[i].ally.list]))})</span>` : ""}</td><td class="n">${p}</td><td class="n">${nU(i)}</td></tr>`).join("")}
      <tr class="cotot"><td>${T("coTot")}</td><td class="n"><b>${cost.total}</b></td><td class="n"><b>${totU}</b></td></tr></tbody></table>
    ${errs.length ? `<details class="coerrs"><summary class="warn">${T("problems", { n: errs.length })}</summary><ul>${errs.slice(0, 12).map((m) => `<li>${esc(m.text)}</li>`).join("")}</ul></details>` : `<div class="ok">${T("valid")}</div>`}`;
  coSum($("coOppSum"), a);
  renderDeploy(cost, 1, 0, a, $("coOppDeploy"));
}

async function coAnalyse() {
  const armyA = coMyArmy(); if (!armyA) return toast(T("coNoArmy"));
  $("coGo").disabled = true; $("coWait").textContent = T("oddsRunning");
  await new Promise((r) => setTimeout(r, 30));
  try {
    const armyB = await coOppArmy();
    const SA = SIM.armyUnits(armyA, LISTS, A), SB = SIM.armyUnits(armyB, LISTS, A);
    if (!SA.units.length || !SB.units.length) { toast(T("oddsEmpty")); return; }
    const est = SIM.estimate(SA, SB, LISTS[armyA.list], LISTS[armyB.list], { n: 1500, seed: 7 + armyA.list * 1000 + armyB.list });
    const P = ADLG_COACH.plan(SA, SB, est), D = ADLG_COACH.deploy(SA, SB);
    COX = { armyA, armyB, SA, SB, est, P, D, GA: ADLG_COACH.groups(SA), GB: ADLG_COACH.groups(SB), ai: {} };
    coDrawOut();
    $("coOut").scrollIntoView({ behavior: "smooth", block: "start" });
  } finally { $("coGo").disabled = false; $("coWait").textContent = ""; }
}

const CO_TABS = ["plan", "deploy", "turn", "count", "review"];
function coDrawOut() {
  const st = coState(); const box = $("coOut"); if (!box || !COX) return;
  if (!CO_TABS.includes(st.tab)) st.tab = "plan";
  box.innerHTML = `<div class="tabs cotabs" role="tablist">${CO_TABS.map((t) => `<button role="tab" data-cotab="${t}" class="${st.tab === t ? "on" : ""}" aria-selected="${st.tab === t}">${T("coTab_" + t)}</button>`).join("")}</div>
    <div id="coTab" class="card"></div>`;
  box.querySelectorAll("[data-cotab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.cotab; coSave(); coDrawOut(); }));
  const t = $("coTab");
  if (st.tab === "plan") coPlan(t);
  if (st.tab === "deploy") coDeploy(t);
  if (st.tab === "turn") coTurn(t);
  if (st.tab === "review") coReview(t);
  if (st.tab === "count") coCount(t);
}
const coDesc = () => ({ a: `#${COX.armyA.list} ${listName(LISTS[COX.armyA.list])}`, b: `#${COX.armyB.list} ${listName(LISTS[COX.armyB.list])}` });
const coVs = (a, b, extra) => `<span class="covs">${coGlyph(a, G.CORPS[0], 26)} <b>${esc(coName(a))}</b>${esc(coQual(a))} <span class="mut">${T("vs")}</span> ${coGlyph(b, "#8a8f84", 26)} <b>${esc(coName(b))}</b>${esc(coQual(b))}${extra || ""}</span>`;
const coEdge = (e) => `<span class="${e > 0 ? "good" : "bad"}">${e > 0 ? "+" : ""}${e.toFixed(1)}</span>`;

function coPlan(box) {
  const { P } = COX;
  box.innerHTML = `<div id="coOdds"></div><div id="coEloBox"></div>
    <h3>${T("coKeys")}</h3><ul class="cokeys">${P.keys.map((k) => `<li>${coTxt(k.k, k.p)}</li>`).join("") || `<li class="mut">${T("coNothing")}</li>`}</ul>
    <div class="cogrid">
      <div><h3>✅ ${T("coSeek")}</h3>${P.seek.length ? `<ul class="copairs">${P.seek.map((x) => `<li>${coVs(x.a, x.b)} ${coEdge(x.e)}</li>`).join("")}</ul>` : `<p class="mut">${T("coNothing")}</p>`}</div>
      <div><h3>⛔ ${T("coAvoid")}</h3>${P.avoid.length ? `<ul class="copairs">${P.avoid.map((x) => `<li>${coVs(x.a, x.b)} ${coEdge(x.e)}</li>`).join("")}</ul>` : `<p class="mut">${T("coNothing")}</p>`}</div>
    </div>
    <details><summary>${T("coPerUnit")}</summary><table class="st"><thead><tr><th>${T("coYourUnit")}</th><th>${T("coBestTarget")}</th><th>${T("coWorstTarget")}</th></tr></thead><tbody>
      ${P.best.map((r) => `<tr><td>${coGlyph(r.a, G.CORPS[0], 26)} ${r.a.n}× ${esc(coName(r.a))}${esc(coQual(r.a))}</td><td>${r.top ? `${esc(coName(r.top.b))}${esc(coQual(r.top.b))} ${coEdge(r.top.e)}` : "—"}</td><td>${r.worst ? `${esc(coName(r.worst.b))}${esc(coQual(r.worst.b))} ${coEdge(r.worst.e)}` : "—"}</td></tr>`).join("")}
    </tbody></table><p class="mut">${T("coEdgeHelp")}</p></details>
    ${coAiBox("plan")}`;
  runOdds($("coOdds"), COX.armyA, COX.armyB, { ...coDesc(), elo: { get: () => ({ me: coState().eloMe, opp: coState().eloOpp }), set: (o) => { const st = coState(); st.eloMe = o.me; st.eloOpp = o.opp; coSave(); coEloDraw(); ["coEloMe", "coEloOpp"].forEach((id, i) => { if ($(id)) $(id).value = eloLabel(ELO.get(i ? o.opp : o.me)); }); } }, note: COX_SRC && coState().opp.mode !== "hand" ? srcNote(COX.armyB.list, COX_SRC) : "" });
  coEloDraw();
  coWireAi(box, "plan");
}
// ELO dei due giocatori accanto al pronostico degli eserciti
function coEloInfo() {
  const st = coState(); const a = ELO && ELO.get(st.eloMe), b = ELO && ELO.get(st.eloOpp);
  if (!a || !b || !COX) return null;
  const pe = eloP(a.elo, b.elo), ps = COX.est.W + COX.est.D / 2;
  return { a, b, pe, ps, pc: eloCombine(ps, pe) };
}
function coEloDraw() {
  const box = $("coEloBox"); if (!box) return; const x = coEloInfo();
  if (!x) { box.innerHTML = `<p class="mut">🏅 ${T("eloCoNone")}</p>`; return; }
  const pc = (v) => Math.round(v * 100) + "%";
  box.innerHTML = `<div class="card coelobox"><b>🏅 ELO</b> ${T("eloCoLine", { a: x.a.elo, b: x.b.elo, n: esc(x.b.last_name || "") })}
    <div class="cokpi"><div><b>${pc(x.pe)}</b><span>${T("eloCoElo")}</span></div><div><b>${pc(x.ps)}</b><span>${T("eloCoSim")}</span></div><div><b>${pc(x.pc)}</b><span>${T("eloCoBoth")}</span></div></div>
    <p class="mut">${T("eloOddsHelp")}</p></div>`;
}

function coDeploy(box) {
  const { D } = COX;
  const cell = (u, col) => coGlyph({ it: u.it, list: u.list, labels: [u.label], label: u.troop }, col, 46);
  box.innerHTML = `<p class="mut">${T("coDepHelp")}</p>
    <div class="coboard">
      <div class="coenemy">${D.sectors.map((s) => `<div><span class="mut">${T("coExpect")}</span><div>${s.vs.map((g) => `${coGlyph(g, "#8a8f84", 34)}`).join("")}</div><div class="mut small">${s.vs.map((g) => `${g.n}× ${esc(coName(g))}`).join(", ")}</div></div>`).join("")}</div>
      <div class="cocenter mut">↕ ${T("coNoMansLand")}</div>
      <div class="comine">${D.sectors.map((s) => { const col = G.CORPS[s.ci % G.CORPS.length];
        return `<div class="cosector" style="--cc:${col}"><div class="cosechead"><b>${coSec(s.sec)}</b> · ${s.ci === 0 ? T("corpsCiC") : T("corps", { n: s.ci + 1 })} <span class="mut">(${T(["Ordinario", "Competente", "Brillante", "Stratega"][s.gen.value || 0])})</span> ${coEdge(s.score)}</div>
          ${s.light.length ? `<div class="corow colight" title="${esc(T("coScreen"))}">${s.light.map((u) => cell(u, col)).join("")}</div>` : ""}
          <div class="corow cofront">${s.front.map((u) => cell(u, col)).join("") || `<span class="mut">—</span>`}</div>
          ${s.reserve.length ? `<div class="corow cores" title="${esc(T("coReserve"))}">${s.reserve.map((u) => cell(u, col)).join("")}</div>` : ""}</div>`; }).join("")}</div>
      <div class="colegend mut"><span>▲ ${T("coScreen")}</span><span>■ ${T("coLine")}</span><span>▼ ${T("coReserve")}</span></div>
    </div>
    <h3>${T("coDepTips")}</h3><ul class="cokeys">${D.tips.map((k) => `<li>${coTxt(k.k, k.p)}</li>`).join("")}</ul>
    <div id="coBoard"></div>
    ${coAiBox("deploy")}`;
  coBoardDraw();
  coWireAi(box, "deploy");
}

// ---------- schema del tavolo interattivo: le unità vere nei settori e il terreno ----------
const CO_TERR = ["wood", "marsh", "village", "steep", "gentle", "fields", "rough", "river"];
const CO_TICON = { wood: "🌲", marsh: "🌾", village: "🏘", steep: "⛰", gentle: "🟫", fields: "🌱", rough: "🪨", river: "🌊" };
let CO_SEL = null; // { side, key, from } oppure { terr }
function coBoardInit(force) {
  const st = coState(); const ids = COX.armyA.list + "-" + COX.armyB.list;
  if (st.board && st.board.ids === ids && !force) return st.board;
  const units = {};
  COX.D.sectors.forEach((s) => { const z = s.sec === "C2" ? "C" : s.sec;
    [...s.front, ...s.light, ...s.reserve].forEach((u) => { const g = COX.GA.find((x) => x.key === (u.troop || u.label) + "|" + u.p.q + "|" + u.p.type); if (!g) return; const k = "A|" + g.key; units[k] = units[k] || {}; units[k][z] = (units[k][z] || 0) + 1; }); });
  st.board = { ids, units, terr: { L: [], C: [], R: [] } }; coSave(); return st.board;
}
function coBoardDraw() {
  const box = $("coBoard"); if (!box || !COX) return;
  const B = coBoardInit(false); const Z = ["L", "C", "R"];
  const left = (side, g) => g.n - Z.reduce((t, z) => t + (+((B.units[side + "|" + g.key] || {})[z] || 0)), 0);
  const chip = (side, g, n, from) => `<button type="button" class="cobchip ${side === "A" ? "me" : "op"} ${CO_SEL && CO_SEL.key === g.key && CO_SEL.side === side && CO_SEL.from === from ? "sel" : ""}" draggable="true" data-bside="${side}" data-bkey="${esc(g.key)}" data-bfrom="${from}" title="${esc(coName(g))}">
      ${coGlyph(g, side === "A" ? G.CORPS[0] : "#8a8f84", 30)}<b>${n}</b><span>${esc(coName(g))}</span></button>`;
  const zone = (side, z) => { const G2 = side === "A" ? COX.GA : COX.GB; return `<div class="cobzone ${side === "A" ? "me" : "op"}" data-bzone="${z}" data-bzside="${side}">${G2.map((g) => { const n = +((B.units[side + "|" + g.key] || {})[z] || 0); return n ? chip(side, g, n, z) : ""; }).join("") || `<span class="mut small">${T("coBdDrop")}</span>`}</div>`; };
  const EV = ADLG_COACH.boardEval(COX.SA, COX.SB, B);
  box.innerHTML = `<h3>🗺 ${T("coBdTitle")}</h3><p class="mut">${T("coBdHelp")}</p>
    <div class="cobterr">${CO_TERR.map((k) => `<button type="button" class="${CO_SEL && CO_SEL.terr === k ? "sel" : ""}" data-bterr="${k}">${CO_TICON[k]} ${T("coT_" + k)}</button>`).join("")}</div>
    <div class="cobgrid">
      ${Z.map((z) => `<div class="cobcol"><div class="cobsec">${coSec(z)}</div>${zone("B", z)}
        <div class="cobterrz" data-bterrz="${z}">${(B.terr[z] || []).map((k, i) => `<button type="button" data-bterrdel="${z}|${i}" title="${esc(T("del"))}">${CO_TICON[k]} ${T("coT_" + k)} ✕</button>`).join("") || `<span class="mut small">${T("coBdTerrHere")}</span>`}</div>
        ${zone("A", z)}
        ${(() => { const e = EV.find((x) => x.z === z); return `<div class="cobev">${e.nA && e.nB ? `${T("coBdEdge")} ${coEdge(e.e)} · ` : ""}${e.nA}/${e.nB}<ul>${e.tips.map((k) => `<li>${T(k)}</li>`).join("")}</ul></div>`; })()}</div>`).join("")}
    </div>
    <div class="cobpool"><div><b>${T("coBdPoolMe")}</b> ${COX.GA.map((g) => { const n = left("A", g); return n > 0 ? chip("A", g, n, "P") : ""; }).join("") || `<span class="mut small">${T("coBdAllPlaced")}</span>`}</div>
      <div class="cobpoolz" data-bzone="P" data-bzside="B"><b>${T("coBdPoolOpp")}</b> ${COX.GB.map((g) => { const n = left("B", g); return n > 0 ? chip("B", g, n, "P") : ""; }).join("") || `<span class="mut small">${T("coBdAllPlaced")}</span>`}</div></div>
    <div class="row"><button type="button" id="coBdReset">${T("coBdReset")}</button></div>`;
  const move = (side, key, from, to) => {
    if (from === to) return; const u = (B.units[side + "|" + key] = B.units[side + "|" + key] || {});
    if (from !== "P") { if (!(u[from] > 0)) return; u[from]--; }
    else { const g = (side === "A" ? COX.GA : COX.GB).find((x) => x.key === key); if (!g || left(side, g) <= 0) return; }
    if (to !== "P") u[to] = (u[to] || 0) + 1;
    coSave(); CO_SEL = null; coBoardDraw();
  };
  box.querySelectorAll(".cobchip").forEach((c) => {
    c.onclick = () => { const sel = { side: c.dataset.bside, key: c.dataset.bkey, from: c.dataset.bfrom }; CO_SEL = CO_SEL && CO_SEL.key === sel.key && CO_SEL.side === sel.side && CO_SEL.from === sel.from ? null : sel; coBoardDraw(); };
    c.ondragstart = (e) => { e.dataTransfer.setData("text/plain", JSON.stringify({ side: c.dataset.bside, key: c.dataset.bkey, from: c.dataset.bfrom })); };
  });
  const zoneEls = [...box.querySelectorAll("[data-bzone]")];
  // le mie unità tornano nella riserva da posizionare toccando la riga "da posizionare"
  const poolMe = box.querySelector(".cobpool > div"); if (poolMe) { poolMe.dataset.bzone = "P"; poolMe.dataset.bzside = "A"; zoneEls.push(poolMe); }
  zoneEls.forEach((zEl) => {
    zEl.onclick = (e) => { if (e.target.closest(".cobchip")) return; if (CO_SEL && CO_SEL.side === zEl.dataset.bzside) move(CO_SEL.side, CO_SEL.key, CO_SEL.from, zEl.dataset.bzone); };
    zEl.ondragover = (e) => e.preventDefault();
    zEl.ondrop = (e) => { e.preventDefault(); try { const d = JSON.parse(e.dataTransfer.getData("text/plain")); if (d.side === zEl.dataset.bzside) move(d.side, d.key, d.from, zEl.dataset.bzone); } catch (x) {} };
  });
  box.querySelectorAll("[data-bterr]").forEach((b) => (b.onclick = () => { CO_SEL = CO_SEL && CO_SEL.terr === b.dataset.bterr ? null : { terr: b.dataset.bterr }; coBoardDraw(); }));
  box.querySelectorAll("[data-bterrz]").forEach((zEl) => (zEl.onclick = (e) => { if (e.target.closest("[data-bterrdel]")) return; if (CO_SEL && CO_SEL.terr) { const z = zEl.dataset.bterrz; B.terr[z] = (B.terr[z] || []).concat(CO_SEL.terr).slice(0, 4); CO_SEL = null; coSave(); coBoardDraw(); } }));
  box.querySelectorAll("[data-bterrdel]").forEach((b) => (b.onclick = () => { const [z, i] = b.dataset.bterrdel.split("|"); B.terr[z].splice(+i, 1); coSave(); coBoardDraw(); }));
  $("coBdReset").onclick = () => { coBoardInit(true); CO_SEL = null; coBoardDraw(); };
}
// descrizione dello schema per l'assistente AI
function coBoardText() {
  const st = coState(); const B = st.board; if (!B || !COX) return "";
  const EV = ADLG_COACH.boardEval(COX.SA, COX.SB, B);
  return "TABLE AS SET BY THE PLAYER (sectors from my side): " + EV.map((e) => `${e.z}: mine ${e.mine.map((x) => x.n + "× " + coName(x.g)).join(", ") || "none"}; enemy ${e.theirs.map((x) => x.n + "× " + coName(x.g)).join(", ") || "none"}; terrain ${(B.terr[e.z] || []).join(", ") || "open"}${e.nA && e.nB ? "; expected edge " + e.e.toFixed(1) : ""}`).join(" || ");
}

function coTurn(box) {
  const st = coState(); const tn = st.turn; const { GA, GB } = COX;
  const opt = (arr, v) => arr.map((g) => `<option value="${esc(g.key)}" ${g.key === v ? "selected" : ""}>${esc(coName(g))}${esc(coQual(g))}</option>`).join("");
  tn.fights = (tn.fights || []).filter((f) => GA.some((g) => g.key === f.a) && GB.some((g) => g.key === f.b));
  box.innerHTML = `<form id="coTurnF" class="coturn">
      <div class="row"><label>${T("coTurnN")} <input type="number" name="turn" min="1" max="20" value="${tn.turn || 1}"></label>
      <label>${T("coPip")} <input type="number" name="pip" min="0" max="12" value="${tn.pip ?? ""}" placeholder="—"></label>
</div>
      <div class="cosides colosses"><div><b>${T("coMine")}</b>
        <label>${T("coRouted")} <input type="number" name="myRout" min="0" max="40" value="${tn.myRout || 0}"></label>
        <label>${T("coDisordered")} <input type="number" name="myDis" min="0" max="40" value="${tn.myDis || 0}"></label></div>
      <div><b>${T("coOpp")}</b>
        <label>${T("coRouted")} <input type="number" name="thRout" min="0" max="40" value="${tn.thRout || 0}"></label>
        <label>${T("coDisordered")} <input type="number" name="thDis" min="0" max="40" value="${tn.thDis || 0}"></label></div></div>
      <p class="mut small">${T("coLossHelp")}</p>
      <label class="block">${T("coTurnNote")}<textarea name="note" rows="2" maxlength="600">${esc(tn.note || "")}</textarea></label>
      <h3>${T("coFights")}</h3><p class="mut">${T("coFightsHelp")}</p>
      <div id="coFightRows">${tn.fights.map((f, i) => `<div class="row cofight" data-fi="${i}">
        <select name="a">${opt(GA, f.a)}</select> <span class="mut">${T("vs")}</span> <select name="b">${opt(GB, f.b)}</select>
        <label><input type="checkbox" name="first" ${f.first ? "checked" : ""}> ${T("coFirst")}</label>
        <select name="flank"><option value="">${T("coFront")}</option><option value="B" ${f.flankB ? "selected" : ""}>${T("coFlankThem")}</option><option value="A" ${f.flankA ? "selected" : ""}>${T("coFlankMe")}</option></select>
        <select name="terr"><option value="0">${T("coTerr0")}</option><option value="1" ${+f.terr === 1 ? "selected" : ""}>${T("coTerr1")}</option><option value="2" ${+f.terr === 2 ? "selected" : ""}>${T("coTerr2")}</option></select>
        <label>${T("coSupA")} <input type="number" name="supA" min="0" max="3" value="${f.supA || 0}"></label>
        <label>${T("coSupB")} <input type="number" name="supB" min="0" max="3" value="${f.supB || 0}"></label>
        <button type="button" data-fdel="${i}" aria-label="${esc(T("del"))}">✕</button></div>`).join("")}</div>
      <div class="row"><button type="button" id="coAddFight">+ ${T("coAddFight")}</button><button class="pri" type="submit">${T("coAdvise")}</button></div>
    </form><div id="coTurnOut"></div>${coAiBox("turn")}`;
  const read = () => { const f = $("coTurnF");
    tn.turn = +f.turn.value || 1; tn.pip = f.pip.value === "" ? "" : +f.pip.value;
    tn.myRout = +f.myRout.value || 0; tn.myDis = +f.myDis.value || 0; tn.thRout = +f.thRout.value || 0; tn.thDis = +f.thDis.value || 0; tn.note = f.note.value.trim();
    // punti di rottura persi: unità in rotta 2, disordinate o fuori tavolo 1
    tn.myLoss = tn.myRout * 2 + tn.myDis; tn.theirLoss = tn.thRout * 2 + tn.thDis;
    tn.fights = [...box.querySelectorAll(".cofight")].map((r) => ({ a: r.querySelector("[name=a]").value, b: r.querySelector("[name=b]").value, first: r.querySelector("[name=first]").checked,
      flankA: r.querySelector("[name=flank]").value === "A", flankB: r.querySelector("[name=flank]").value === "B", terr: +r.querySelector("[name=terr]").value, supA: +r.querySelector("[name=supA]").value || 0, supB: +r.querySelector("[name=supB]").value || 0 }));
    coSave(); };
  $("coAddFight").onclick = () => { read(); tn.fights.push({ a: GA.find((g) => !g.p.light)?.key || GA[0].key, b: GB.find((g) => !g.p.light)?.key || GB[0].key, first: true }); coTurn(box); };
  box.querySelectorAll("[data-fdel]").forEach((b) => (b.onclick = () => { read(); tn.fights.splice(+b.dataset.fdel, 1); coTurn(box); }));
  $("coTurnF").onsubmit = (e) => { e.preventDefault(); read(); coTurnOut(true); };
  coWireAi(box, "turn", read);
  if (tn.done) coTurnOut(false);
  coDiaryDraw();
}
// diario della partita: un'annotazione per turno (perdite, PIP, mischie, note), usato nell'analisi finale
function coDiaryAdd(tn, R) {
  const st = coState(); st.diary = (st.diary || []).filter((d) => d.turn !== tn.turn);
  st.diary.push({ turn: tn.turn, pip: tn.pip, myLoss: tn.myLoss, theirLoss: tn.theirLoss, myRout: tn.myRout || 0, thRout: tn.thRout || 0, note: tn.note || "",
    fights: R.fights.map((f) => `${coName(f.a)} vs ${coName(f.b)} (${Math.round(f.d.pDestroyB * 100)}/${Math.round(f.d.pDestroyA * 100)}%)`) });
  st.diary.sort((a, b) => a.turn - b.turn); coSave();
}
function coDiaryDraw() {
  const box = $("coDiary") || (() => { const d = document.createElement("div"); d.id = "coDiary"; const out = $("coTurnOut"); if (out) out.after(d); return d; })();
  const st = coState(); const D = st.diary || [];
  box.innerHTML = D.length ? `<h3>📜 ${T("coDiary")}</h3><table class="st codiary"><thead><tr><th class="n">${T("coTurnN")}</th><th class="n">PIP</th><th class="n">${T("coDiaryMe")}</th><th class="n">${T("coDiaryThem")}</th><th>${T("coFights")}</th><th>${T("coDiaryNote")}</th></tr></thead><tbody>
    ${D.map((d) => `<tr><td class="n">${d.turn}</td><td class="n">${d.pip === "" ? "—" : d.pip}</td><td class="n">${d.myLoss}</td><td class="n">${d.theirLoss}</td><td class="mut">${esc(d.fights.join("; "))}</td><td>${esc(d.note)}</td></tr>`).join("")}</tbody></table>
    <div class="row"><button type="button" id="coDiaryClear">${T("coDiaryClear")}</button></div>` : "";
  if ($("coDiaryClear")) $("coDiaryClear").onclick = () => { const b = $("coDiaryClear"); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "✓? " + T("coDiaryClear"); return; } st.diary = []; coSave(); coDiaryDraw(); };
}
function coTurnOut(log) {
  const st = coState(); const tn = st.turn; tn.done = true; coSave();
  const brkA = A.cohesion(COX.armyA, LISTS).breakPoint, brkB = A.cohesion(COX.armyB, LISTS).breakPoint;
  const R = ADLG_COACH.turn(COX.SA, COX.SB, COX.est, { ...tn, brkA, brkB }); COX.turn = R;
  if (log) { coDiaryAdd(tn, R); coDiaryDraw(); tn.note = ""; coSave(); const f = $("coTurnF"); if (f && f.note) f.note.value = ""; }
  const pc = (x) => Math.round(x * 100) + "%";
  $("coTurnOut").innerHTML = `<div class="cobreak"><div><b>${Math.max(0, R.leftA)}</b><span>${T("coLeftMe", { n: R.brkA })}</span></div><div><b>${Math.max(0, R.leftB)}</b><span>${T("coLeftThem", { n: R.brkB })}</span></div></div>
    <ul class="cokeys">${R.tips.map((k) => `<li>${coTxt(k.k, k.p)}</li>`).join("")}</ul>
    ${R.fights.length ? `<h3>${T("coFights")}</h3><ul class="copairs">${R.fights.map((f) => `<li>${coVs(f.a, f.b)}<div>${T(f.k)} <span class="mut">${T("coFightNums", { w: pc(f.d.pDestroyB), l: pc(f.d.pDestroyA), la: f.d.lossA.toFixed(1), lb: f.d.lossB.toFixed(1), f: pc(f.d.pFirstA) })}</span></div></li>`).join("")}</ul>` : ""}
    <div class="cogrid">
      <div><h3>⚔ ${T("coCharges")}</h3>${R.charges.length ? `<ul class="copairs">${R.charges.map((x) => `<li>${coVs(x.a, x.b)} ${coEdge(x.e)}</li>`).join("")}</ul>` : `<p class="mut">${T("coNothing")}</p>`}</div>
      <div><h3>🏹 ${T("coShots")}</h3>${R.shots.length ? `<ul class="copairs">${R.shots.map((x) => `<li>${coVs(x.a, x.b)} <span class="mut">${T("coHit", { p: pc(x.h) })}</span></li>`).join("")}</ul>` : `<p class="mut">${T("coNoShots")}</p>`}</div>
    </div>`;
}

function coReview(box) {
  const st = coState(); const r = st.rev;
  const last = (st.diary || []).slice(-1)[0];
  if (last && !r.outcome) { r.myLoss = r.myLoss || last.myLoss; r.theirLoss = r.theirLoss || last.theirLoss; }
  box.innerHTML = `<form id="coRevF" class="coturn"><div class="row">
      <label>${T("recResult")} <select name="outcome"><option value="W" ${r.outcome === "W" ? "selected" : ""}>${T("oddsWin")}</option><option value="D" ${r.outcome === "D" ? "selected" : ""}>${T("oddsDraw")}</option><option value="L" ${r.outcome === "L" ? "selected" : ""}>${T("oddsLoss")}</option></select></label>
      <label>${T("coMyLoss")} <input type="number" name="myLoss" min="0" max="60" value="${r.myLoss || 0}"></label>
      <label>${T("coTheirLoss")} <input type="number" name="theirLoss" min="0" max="60" value="${r.theirLoss || 0}"></label></div>
      <div class="row"><label><input type="checkbox" name="genKilled" ${r.genKilled ? "checked" : ""}> ${T("coGenKilled")}</label>
      <label><input type="checkbox" name="campLost" ${r.campLost ? "checked" : ""}> ${T("coCampLost")}</label>
      <label><input type="checkbox" name="enemyGenKilled" ${r.enemyGenKilled ? "checked" : ""}> ${T("coEnemyGenKilled")}</label>
      <label><input type="checkbox" name="enemyCampTaken" ${r.enemyCampTaken ? "checked" : ""}> ${T("coEnemyCampTaken")}</label></div>
      <label class="block">${T("coRevNotes")}<textarea name="notes" rows="3" maxlength="1500">${esc(r.notes || "")}</textarea></label>
      <div class="row"><button class="pri" type="submit">${T("coReviewGo")}</button>${session ? `<button type="button" id="coRec">💾 ${T("coRecord")}</button>` : ""}<button type="button" id="coShare">🔗 ${T("shBtn")}</button></div>
    </form><div id="coRevOut"></div>${coAiBox("review")}`;
  const read = () => { const f = $("coRevF"); Object.assign(r, { outcome: f.outcome.value, myLoss: +f.myLoss.value || 0, theirLoss: +f.theirLoss.value || 0, genKilled: f.genKilled.checked, campLost: f.campLost.checked, enemyGenKilled: f.enemyGenKilled.checked, enemyCampTaken: f.enemyCampTaken.checked, notes: f.notes.value.trim() }); coSave(); };
  const out = () => { const R = ADLG_COACH.review(COX.SA, COX.SB, COX.est, { ...r, diary: st.diary || [] }, COX.P);
    $("coRevOut").innerHTML = `<ul class="cokeys">${R.tips.map((k) => `<li>${coTxt(k.k, k.p)}</li>`).join("")}</ul>
      ${r.outcome !== "W" && COX.P.avoid.length ? `<ul class="copairs">${COX.P.avoid.slice(0, 3).map((x) => `<li>⛔ ${coVs(x.a, x.b)} ${coEdge(x.e)}</li>`).join("")}</ul>` : ""}
      ${r.outcome === "W" && COX.P.seek.length ? `<ul class="copairs">${COX.P.seek.slice(0, 3).map((x) => `<li>✅ ${coVs(x.a, x.b)} ${coEdge(x.e)}</li>`).join("")}</ul>` : ""}`; };
  $("coRevF").onsubmit = (e) => { e.preventDefault(); read(); out(); };
  if ($("coRec")) $("coRec").onclick = async () => { read();
    const row = { list_a: COX.armyA.list, list_b: COX.armyB.list, result: r.outcome || "W", points: COX.armyA.points || 200, tournament_id: null, note: r.notes || null };
    const { error } = await sb.from("match_results").insert(row);
    toast(error ? T("error", { e: error.message }) : T("recSaved")); };
  coWireAi(box, "review", read);
  $("coShare").onclick = () => { read(); coShare(); };
  if (r.outcome) out();
}

// ---------- assistente AI ----------
// conversazione con l'assistente AI (per scheda): domande, risposte e foto del tavolo
function coAiBox(mode) {
  const th = (COX.ai[mode] && COX.ai[mode].thread) || [];
  return `<div class="coai"><h3>🤖 ${T("coAiTitle")}</h3><p class="mut">${T("coAiHelp_" + mode)}</p>
    <div id="coAiThread" class="cothread">${th.map(coAiMsg).join("")}</div>
    <textarea id="coAiQ" rows="3" maxlength="1500" placeholder="${esc(th.length ? T("coAiFollow") : T("coAiPh_" + mode))}"></textarea>
    <div class="row coaibar"><label class="cophoto">📷 ${T("coPhoto")}<input type="file" id="coAiImg" accept="image/*" capture="environment" hidden></label><span id="coAiImgPrev"></span>
      <button class="pri" id="coAiGo">${T("coAiAsk")}</button>${th.length ? `<button id="coAiNew">${T("coAiNew")}</button>` : ""}${session ? "" : `<span class="mut">${T("coAiLogin")}</span>`}</div>
    <div id="coAiOut"></div></div>`;
}
const coAiMsg = (m) => m.role === "user"
  ? `<div class="comsg me">${m.img ? `<img src="${m.img}" alt="">` : ""}${m.text ? `<p>${esc(m.text)}</p>` : ""}</div>`
  : `<div class="comsg ai coanswer">${coMd(m.text || "")}${m.truncated ? `<p class="mut">${T("coAiCut")}</p>` : ""}${m.meta ? `<p class="mut small">${m.meta}</p>` : ""}</div>`;
// foto ridotta nel browser (lato lungo 1280 px, JPEG): leggera da inviare
function coShrink(file) {
  return new Promise((ok, ko) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("image")); }; img.src = url;
  });
}
function coWireAi(box, mode, before) {
  const b = $("coAiGo"); if (!b) return;
  if (!session) b.disabled = true;
  let photo = null;
  $("coAiImg").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { photo = await coShrink(f); $("coAiImgPrev").innerHTML = `<img src="${photo}" alt="" class="cothumb"> <button type="button" id="coAiImgDel" aria-label="${esc(T("del"))}">✕</button>`; $("coAiImgDel").onclick = () => { photo = null; $("coAiImgPrev").innerHTML = ""; $("coAiImg").value = ""; }; } catch (x) { toast(T("coPhotoBad")); } };
  if ($("coAiNew")) $("coAiNew").onclick = () => { COX.ai[mode] = { thread: [] }; coDrawOut(); };
  b.onclick = async () => {
    if (before) before();
    const q = $("coAiQ").value.trim(); const out = $("coAiOut");
    const st = (COX.ai[mode] = COX.ai[mode] || { thread: [] }); if (!st.thread) st.thread = [];
    const history = st.thread.filter((m) => m.text).slice(-8).map((m) => ({ role: m.role, text: m.text.slice(0, 2500) }));
    const userMsg = { role: "user", text: q, img: photo };
    $("coAiThread").insertAdjacentHTML("beforeend", coAiMsg(userMsg)); $("coAiQ").value = "";
    b.disabled = true; out.innerHTML = `<p class="mut">${T("coAiThinking")}</p>`;
    try {
      const image = photo ? { mime: "image/jpeg", data: photo.split(",")[1] } : null;
      const r = await sb.functions.invoke("coach", { body: { mode, lang: LANG, question: q, context: coContext(mode), history, image } });
      const d = r.data || {};
      if (d.status === "ok") {
        st.thread.push({ role: "user", text: q || (photo ? "[photo]" : ""), img: photo });
        const ans = { role: "assistant", text: d.text || "", truncated: d.truncated, meta: `${T("coAiLeft", { n: d.left ?? "?" })}${d.provider ? " · " + (d.provider === "gemini" ? "Google Gemini" : "Claude") : ""}` };
        st.thread.push(ans); out.innerHTML = ""; $("coAiThread").insertAdjacentHTML("beforeend", coAiMsg(ans));
        photo = null; $("coAiImgPrev").innerHTML = ""; $("coAiImg").value = "";
        $("coAiThread").lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else {
        $("coAiThread").lastElementChild.remove(); $("coAiQ").value = q;
        if (d.status === "not_configured") out.innerHTML = `<p class="msg warn">${T("coAiOff")}${d.similar && d.similar.length ? " " + T("coAiSimilar", { n: esc(d.similar.join(", ")) }) : ""}</p>`;
        else if (d.status === "busy") out.innerHTML = `<p class="msg warn">${T("coAiBusy")}</p>`;
        else if (d.status === "limit") out.innerHTML = `<p class="msg warn">${T("coAiLimit", { n: d.limit || "" })}</p>`;
        else out.innerHTML = `<p class="msg warn">${T("coAiFail", { e: esc(d.error || (r.error && r.error.message) || "?") })}</p>`;
      }
    } catch (e) { out.innerHTML = `<p class="msg warn">${T("coAiFail", { e: esc(e.message || e) })}</p>`; }
    finally { b.disabled = !session; }
  };
}
// markdown essenziale della risposta (testo sicuro: prima si escapa, poi titoli, grassetti ed elenchi)
function coMd(t) {
  const lines = esc(t).split(/\r?\n/); let h = "", list = false;
  lines.forEach((l) => {
    const li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (li) { if (!list) { h += "<ul>"; list = true; } h += `<li>${li[1]}</li>`; return; }
    if (list) { h += "</ul>"; list = false; }
    const hd = l.match(/^#{1,4}\s+(.*)$/);
    if (hd) h += `<h4>${hd[1]}</h4>`; else if (l.trim()) h += `<p>${l}</p>`;
  });
  if (list) h += "</ul>";
  return h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}
const coPlain = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.textContent.replace(/\s+/g, " ").trim(); };
// contesto per l'AI: i due eserciti, la stima del simulatore e ciò che ha calcolato il motore a regole
function coContext(mode) {
  const { SA, SB, est, P, D } = COX; const st = coState();
  const GN = ["Ordinary", "Competent", "Brilliant", "Strategist"];
  const g = (x) => `${coName(x)}${coQual(x)} [${x.type}]`;
  const lines = [
    `MY ARMY: #${COX.armyA.list} ${LISTS[COX.armyA.list].name_en || LISTS[COX.armyA.list].name}, ${COX.armyA.points} pts. ${ADLG_COACH.describe(SA, GN)}`,
    `OPPONENT: #${COX.armyB.list} ${LISTS[COX.armyB.list].name_en || LISTS[COX.armyB.list].name} (${st.opp.mode === "hand" ? "composition entered by the player" : "typical composition, the real one may differ"}). ${ADLG_COACH.describe(SB, GN)}`,
    `SIMULATOR (${est.n} games): win ${Math.round(est.W * 100)}%, draw ${Math.round(est.D * 100)}%, loss ${Math.round(est.L * 100)}%. My chance of winning initiative ${Math.round(est.pAinit * 100)}%. Terrain region I would choose: ${est.terrainA}; opponent: ${est.terrainB}. Average turns ${est.turns.toFixed(1)}. Army break points: mine ${est.factors.A.cohesion}, opponent ${est.factors.B.cohesion}.`,
    ...(() => { const x = coEloInfo(); return x ? [`PLAYERS' ELO (official ADLG ranking): me ${x.a.elo}, opponent ${x.b.elo}. Expected score by ELO ${Math.round(x.pe * 100)}%, by the army simulator ${Math.round(x.ps * 100)}%, combined ${Math.round(x.pc * 100)}%.`] : []; })(),
    `RULE ENGINE – key ideas: ${P.keys.map((k) => coPlain(coTxt(k.k, k.p))).join(" | ")}`,
    `Matchups to seek (my unit > enemy unit, expected cohesion edge over two melee rounds): ${P.seek.map((x) => `${g(x.a)} vs ${g(x.b)} ${x.e.toFixed(1)}`).join("; ") || "none"}`,
    `Matchups to avoid: ${P.avoid.map((x) => `${g(x.a)} vs ${g(x.b)} ${x.e.toFixed(1)}`).join("; ") || "none"}`,
  ];
  if (mode === "deploy" || mode === "plan") lines.push(`SUGGESTED DEPLOYMENT (sectors from my side, left to right): ${D.sectors.map((s) => `${s.sec} = corps ${s.ci + 1} (${GN[s.gen.value || 0]} general): front ${s.front.map((u) => u.troop).join(", ")}; light screen ${s.light.map((u) => u.troop).join(", ") || "none"}; reserve ${s.reserve.map((u) => u.troop).join(", ") || "none"}; expected opposite ${s.vs.map((x) => x.n + "× " + x.label).join(", ")}`).join(" || ")}. Tips: ${D.tips.map((k) => coPlain(coTxt(k.k, k.p))).join(" | ")}`);
  if (mode === "turn") { const tn = st.turn; const R = COX.turn || ADLG_COACH.turn(SA, SB, est, tn);
    lines.push(`CURRENT TURN ${tn.turn}, my PIP roll ${tn.pip === "" ? "unknown" : tn.pip}. Cohesion points lost: me ${tn.myLoss}/${R.brkA}, opponent ${tn.theirLoss}/${R.brkB}.`);
    lines.push(`Ongoing fights: ${R.fights.map((f) => `${g(f.a)} vs ${g(f.b)}: I destroy it ${Math.round(f.d.pDestroyB * 100)}%, it destroys me ${Math.round(f.d.pDestroyA * 100)}%`).join("; ") || "none entered"}`);
    lines.push(`Engine tips: ${R.tips.map((k) => coPlain(coTxt(k.k, k.p))).join(" | ")}`); }
  if ((st.diary || []).length) lines.push(`GAME DIARY (cohesion points lost so far; routed count 2, disordered 1): ${st.diary.map((d) => `turn ${d.turn}: PIP ${d.pip === "" ? "?" : d.pip}, lost me ${d.myLoss}/opp ${d.theirLoss}${d.fights.length ? ", fights " + d.fights.join("; ") : ""}${d.note ? ", note: " + d.note : ""}`).join(" | ")}`.slice(0, 2500));
  if (st.board && mode !== "review") lines.push(coBoardText());
  if (mode === "review") { const r = st.rev;
    lines.push(`RESULT: ${({ W: "win", D: "draw", L: "loss" })[r.outcome] || "?"}; cohesion lost me ${r.myLoss || 0}, opponent ${r.theirLoss || 0}; my general killed ${!!r.genKilled}, my camp lost ${!!r.campLost}, enemy general killed ${!!r.enemyGenKilled}, enemy camp taken ${!!r.enemyCampTaken}. Player notes: ${r.notes || "none"}`); }
  return lines.join("\n").slice(0, 9000);
}

// =====================================================================
// AVVIO
// =====================================================================
$("lang").innerHTML = Object.entries(I.LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
$("lang").onchange = async () => { LANG = $("lang").value; try { localStorage.setItem("adlg-lang", LANG); } catch (e) {}
  if (session) sb.from("profiles").update({ lang: LANG }).eq("id", session.user.id).then(() => {});
  applyI18n(); setupBuilder(); paintAuth(); onSession(); };
document.body.insertAdjacentHTML("afterbegin", G.defs() + (window.BANNERS ? window.BANNERS.defs() : ""));
applyI18n();
await loadData();
await loadTours();
setupBuilder(); wireBuilder(); wireAuth();
if (!loadLocal()) army = emptyArmy(200);
const tok = new URLSearchParams(location.search).get("share");
if (tok) await loadShared(tok);
route();
loadDbNames();
// file Excel della lista corrente (usato da "Esporta Excel" e dall'invio per email)
// foglio Excel di un esercito qualunque (lista ricevuta da un iscritto), con il nome del giocatore
async function makeXlsxFor(a, player) { const keep = [army, armyName, profile];
  try { army = JSON.parse(JSON.stringify(a)); armyName = ""; profile = { ...(profile || {}), display_name: player || "" }; const r = await makeXlsx();
    r.fname = `ADLG ${army.list} ${(player || "").replace(/[^\p{L}\p{N} _.-]+/gu, "").trim()} ${army.points}pt.xlsx`.replace(/\s+/g, " "); return r; }
  finally { [army, armyName, profile] = keep; } }
async function makeXlsx() {
  const load = (src) => new Promise((ok, ko) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  if (!window.JSZip) await load("js/vendor/jszip.min.js");
  if (!window.ADLG_XLSX) await load("js/xlsxexport.js");
  const { blob, warn } = await window.ADLG_XLSX.exportArmy({ army, LISTS, A, listOf, troopName, upName, listName, T, armyName, player: (profile && profile.display_name) || "" });
  const L = LISTS[army.list];
  const fname = `ADLG ${L.id} ${(armyName || listName(L)).replace(/[^\p{L}\p{N} _.-]+/gu, "").trim()} ${army.points}pt.xlsx`.replace(/\s+/g, " ");
  return { blob, warn, fname };
}
// invio della lista per email, con il file Excel facoltativo
// ---------- Probabilità di vittoria / pareggio / sconfitta ----------
var SIM = window.ADLG_SIM;
function pct(x) { return Math.round(x * 100) + "%"; }
function listOpts(sel) { return ids.map((i) => `<option value="${i}" ${+sel === i ? "selected" : ""}>${i} – ${esc(listName(LISTS[i]))}</option>`).join(""); }
async function typicalOf(id, points) {
  let avg = null, n = 0;
  if (session) { const { data } = await sb.rpc("adlg_stats_typical", { p_list: id }); if (data && data.length) { avg = {}; data.forEach((r) => (avg[r.unit_key] = +r.avg_qty)); n = +data[0].n_lists; } }
  return { army: SIM.typicalArmy(id, points, LISTS, A, avg), fromSaved: n };
}
// provenienza della composizione usata per un esercito generico
function srcNote(id, t) { return t.fromSaved ? T("oddsSrcSaved", { a: listName(LISTS[id]), n: t.fromSaved }) : session ? T("oddsSrcAuto", { a: listName(LISTS[id]) }) : T("oddsSrcLogin", { a: listName(LISTS[id]) }); }
async function realRecord(a, b) {
  if (!session) return null;
  const { data, error } = await sb.rpc("adlg_match_record", { p_a: a, p_b: b });
  if (error || !data || !data[0]) return null;
  return { W: +data[0].w, D: +data[0].d, L: +data[0].l };
}
// armyA/armyB: eserciti nel formato del costruttore; desc: etichette e provenienza
// secondo grafico: lo stesso pronostico corretto con l'ELO dei due giocatori
const ELO_SEL = {
  get() { let o = {}; try { o = JSON.parse(localStorage.getItem("adlg-elo-sel") || "{}"); } catch (e) {} if (o.me === undefined && profile && profile.elo_no) o.me = profile.elo_no; return o; },
  set(o) { try { localStorage.setItem("adlg-elo-sel", JSON.stringify(o)); } catch (e) {} },
};
function eloAdjust(fin, pe) {
  const pc = eloCombine(fin.W + fin.D / 2, pe);
  let D = fin.D, W = pc - D / 2, L = 1 - W - D;
  if (W < 0) { D = 2 * pc; W = 0; L = 1 - D; }
  if (L < 0) { D = 2 * (1 - pc); L = 0; W = 1 - D; }
  return { W, D, L, pc };
}
function oddsEloDraw(el, fin, desc) {
  if (!el || !ELO) return;
  const src = desc.elo || ELO_SEL; const sel = src.get();
  const a = ELO.get(sel.me), b = ELO.get(sel.opp);
  const inputs = `<div class="row coelo"><label>🏅 ${T("eloMe")} <input data-eloside="me" list="eloDL" class="eloin" value="${esc(eloLabel(a))}" placeholder="${esc(T("eloPick"))}"></label>
    <label>${T("eloOpp")} <input data-eloside="opp" list="eloDL" class="eloin" value="${esc(eloLabel(b))}" placeholder="${esc(T("eloPick"))}"></label></div>`;
  let chart = `<p class="mut">${T("eloCoNone")}</p>`;
  if (a && b) {
    const pe = eloP(a.elo, b.elo), x = eloAdjust(fin, pe);
    chart = `<div class="oddsBar" role="img" aria-label="ELO: ${T("oddsWin")} ${pct(x.W)}, ${T("oddsDraw")} ${pct(x.D)}, ${T("oddsLoss")} ${pct(x.L)}">
      <span class="w" style="flex:${x.W}"></span><span class="d" style="flex:${x.D}"></span><span class="l" style="flex:${x.L}"></span></div>
      <div class="oddsNums"><div class="w"><b>${pct(x.W)}</b>${T("oddsWin")}</div><div class="d"><b>${pct(x.D)}</b>${T("oddsDraw")}</div><div class="l"><b>${pct(x.L)}</b>${T("oddsLoss")}</div></div>
      <p class="mut">${T("eloOddsNote", { a: a.elo, b: b.elo, e: pct(pe), s: pct(fin.W + fin.D / 2), c: pct(x.pc) })}</p>`;
  }
  el.innerHTML = `<div class="oddsHead oddsEloHead"><b>🏅 ${T("eloChartTitle")}</b></div>${inputs}${chart}`;
  el.querySelectorAll("[data-eloside]").forEach((inp) => (inp.onchange = () => {
    const v = inp.value.trim(), no = eloParse(v);
    if (v && (!no || !ELO.get(no))) { toast(T("eloBad")); return; }
    const o = src.get(); o[inp.dataset.eloside] = v ? no : null; src.set(o); oddsEloDraw(el, fin, desc);
  }));
}
async function runOdds(box, armyA, armyB, desc) {
  box.innerHTML = `<p class="mut">${T("oddsRunning")}</p>`;
  await new Promise((r) => setTimeout(r, 30));
  const SA = SIM.armyUnits(armyA, LISTS, A), SB = SIM.armyUnits(armyB, LISTS, A);
  if (!SA.units.length || !SB.units.length) { box.innerHTML = `<p class="msg warn">${T("oddsEmpty")}</p>`; return; }
  const sim = SIM.estimate(SA, SB, LISTS[armyA.list], LISTS[armyB.list], { n: 2000, seed: 7 + armyA.list * 1000 + armyB.list });
  const real = await realRecord(armyA.list, armyB.list);
  const fin = real ? SIM.blend(sim, real, 10) : { ...sim, real: 0 };
  const F = sim.factors, fa = F.A, fb = F.B;
  const terr = (r) => T("ter" + r);
  const row = (k, a, b, better) => `<tr><td>${T(k)}</td><td class="n${better === 1 ? " good" : better === -1 ? " bad" : ""}">${a}</td><td class="n${better === -1 ? " good" : better === 1 ? " bad" : ""}">${b}</td></tr>`;
  const cmp = (a, b) => (a > b ? 1 : a < b ? -1 : 0);
  // frasi sui fattori, con segno (a favore / contro) e peso; le più importanti per prime
  const notes = []; const add = (sign, w, txt) => notes.push({ sign, w, txt });
  const tq = (t, q) => typeName(t) + (q === "E" ? " " + T("elite") : q === "M" ? " " + T("mediocre") : "");
  const mus = sim.matchups || [];
  mus.filter((m) => m.net <= -0.6).slice(0, 3).forEach((m) => add(-1, -m.net, T("oddsNoteMu-", { a: tq(m.a, m.qa), b: tq(m.b, m.qb), la: m.lossA.toFixed(1), lb: m.lossB.toFixed(1), n: m.perBattle.toFixed(0) })));
  mus.filter((m) => m.net >= 0.6).slice(0, 3).forEach((m) => add(1, m.net, T("oddsNoteMu+", { a: tq(m.a, m.qa), b: tq(m.b, m.qb), la: m.lossA.toFixed(1), lb: m.lossB.toFixed(1), n: m.perBattle.toFixed(0) })));
  if (F.lineEdge > 0.25) add(1, F.lineEdge * 3, T("oddsNoteLine+", { v: F.lineEdge.toFixed(1) })); else if (F.lineEdge < -0.25) add(-1, -F.lineEdge * 3, T("oddsNoteLine-", { v: (-F.lineEdge).toFixed(1) }));
  const dc = fa.cohesion - fb.cohesion; if (dc >= 3) add(1, dc / 2, T("oddsNoteCoh+", { a: fa.cohesion, b: fb.cohesion })); else if (dc <= -3) add(-1, -dc / 2, T("oddsNoteCoh-", { a: fa.cohesion, b: fb.cohesion }));
  if (sim.pAinit >= 0.6) add(1, (sim.pAinit - 0.5) * 4, T("oddsNoteIni+", { p: pct(sim.pAinit), t: terr(sim.terrainA) })); else if (sim.pAinit <= 0.4) add(-1, (0.5 - sim.pAinit) * 4, T("oddsNoteIni-", { p: pct(1 - sim.pAinit), t: terr(sim.terrainB) }));
  const ds = fa.shooters - fb.shooters; if (ds >= 4) add(1, ds / 3, T("oddsNoteShoot+")); else if (ds <= -4) add(-1, -ds / 3, T("oddsNoteShoot-"));
  const dm = fa.mounted - fb.mounted; if (dm >= 4) add(1, dm / 3, T("oddsNoteMount+")); else if (dm <= -4) add(-1, -dm / 3, T("oddsNoteMount-"));
  const dq = fa.elite + fb.mediocre - fb.elite - fa.mediocre; if (dq >= 3) add(1, dq / 2, T("oddsNoteQual+")); else if (dq <= -3) add(-1, -dq / 2, T("oddsNoteQual-"));
  notes.sort((x, y) => y.w - x.w);
  const verdict = fin.W - fin.L > 0.25 ? "oddsVerdictW" : fin.L - fin.W > 0.25 ? "oddsVerdictL" : "oddsVerdictE";
  const main = notes.find((n) => (verdict === "oddsVerdictW" ? n.sign > 0 : verdict === "oddsVerdictL" ? n.sign < 0 : true));
  box.innerHTML = `<div class="odds">
    <div class="oddsHead"><b>${esc(desc.a)}</b> <span class="mut">${T("vs")}</span> <b>${esc(desc.b)}</b></div>
    <div class="oddsBar" role="img" aria-label="${T("oddsWin")} ${pct(fin.W)}, ${T("oddsDraw")} ${pct(fin.D)}, ${T("oddsLoss")} ${pct(fin.L)}">
      <span class="w" style="flex:${fin.W}"></span><span class="d" style="flex:${fin.D}"></span><span class="l" style="flex:${fin.L}"></span></div>
    <div class="oddsNums"><div class="w"><b>${pct(fin.W)}</b>${T("oddsWin")}</div><div class="d"><b>${pct(fin.D)}</b>${T("oddsDraw")}</div><div class="l"><b>${pct(fin.L)}</b>${T("oddsLoss")}</div></div>
    <div class="oddsElo" id="${box.id || "odds"}Elo"></div>
    <p class="mut">${fin.real ? T("oddsBlended", { n: fin.real, w: real.W, d: real.D, l: real.L, sw: pct(sim.W), sd: pct(sim.D), sl: pct(sim.L) }) : T("oddsSimOnly", { n: sim.n })}${desc.note ? " " + desc.note : ""}</p>
    <p class="oddsVerdict"><b>${T(verdict)}</b>${main ? " " + T("oddsMain") + " " + main.txt : ""}</p>
    ${notes.length ? `<ul class="oddsNotes">${notes.map((n) => `<li class="${n.sign > 0 ? "pro" : "con"}"><span aria-hidden="true">${n.sign > 0 ? "▲" : "▼"}</span> <span class="sr">${n.sign > 0 ? T("oddsPro") : T("oddsCon")}:</span> ${n.txt}</li>`).join("")}</ul>` : ""}
    <details class="oddsDet"><summary>${T("oddsDetails")}</summary>
    <table class="st"><thead><tr><th></th><th class="n">${esc(desc.a)}</th><th class="n">${esc(desc.b)}</th></tr></thead><tbody>
      ${row("oddsUnits", fa.units, fb.units, 0)}${row("armyBreak", fa.cohesion, fb.cohesion, cmp(fa.cohesion, fb.cohesion))}
      ${row("initiative", fa.initiative, fb.initiative, cmp(fa.initiative, fb.initiative))}${row("oddsGens", fa.gens, fb.gens, cmp(fa.gens, fb.gens))}
      ${row("oddsMounted", fa.mounted, fb.mounted, 0)}${row("oddsHeavyFoot", fa.heavyFoot, fb.heavyFoot, 0)}${row("oddsMedFoot", fa.mediumFoot, fb.mediumFoot, 0)}${row("oddsLight", fa.light, fb.light, 0)}
      ${row("oddsShooters", fa.shooters, fb.shooters, cmp(fa.shooters, fb.shooters))}${row("oddsArmoured", fa.armoured, fb.armoured, cmp(fa.armoured, fb.armoured))}
      ${row("oddsElite", fa.elite, fb.elite, cmp(fa.elite, fb.elite))}${row("oddsMediocre", fa.mediocre, fb.mediocre, -cmp(fa.mediocre, fb.mediocre))}
      ${row("oddsTerrain", terr(sim.terrainA), terr(sim.terrainB), 0)}${row("oddsIniP", pct(sim.pAinit), pct(1 - sim.pAinit), cmp(sim.pAinit, 0.5))}
      ${row("oddsLossAvg", pct(sim.lossA), pct(sim.lossB), -cmp(sim.lossA, sim.lossB))}
    </tbody></table>
    <p class="mut">${T("oddsTurns", { t: sim.turns.toFixed(1) })} ${T("oddsHow")}</p></details>
    ${session ? `<details class="oddsRec"><summary>${T("recTitle")}</summary><form class="recForm">
      <p class="mut">${T("recHelp", { a: esc(listName(LISTS[armyA.list])), b: esc(listName(LISTS[armyB.list])) })}</p>
      <label>${T("recResult")}<select name="r"><option value="W">${T("oddsWin")}</option><option value="D">${T("oddsDraw")}</option><option value="L">${T("oddsLoss")}</option></select></label>
      <label>${T("recDate")}<input type="date" name="d" value="${new Date().toISOString().slice(0, 10)}" max="${new Date().toISOString().slice(0, 10)}"></label>
      <label>${T("recNote")}<input type="text" name="n" maxlength="300"></label>
      <button class="pri" type="submit">${T("recSave")}</button></form></details>` : `<p class="mut">${T("recLogin")}</p>`}
  </div>`;
  const f = box.querySelector(".recForm");
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    const row = { list_a: armyA.list, list_b: armyB.list, result: f.r.value, played_on: f.d.value || null, points: armyA.points || 200, tournament_id: armyA.tournament || null, note: f.n.value.trim() || null };
    const { error } = await sb.from("match_results").insert(row);
    if (error) return toast(T("error", { e: error.message }));
    toast(T("recSaved")); runOdds(box, armyA, armyB, desc);
  };
  await eloLoad(); eloDatalist();
  oddsEloDraw($((box.id || "odds") + "Elo"), fin, desc);
}
// finestra dal costruttore: la lista corrente contro un avversario
async function openOdds() {
  const L = LISTS[army.list]; if (!L) return;
  let mine = [];
  if (session) { const { data } = await sb.from("armylists").select("id,name,list_id,points,data").order("updated_at", { ascending: false }); mine = (data || []).filter((x) => x.data && x.data.army && x.id !== currentId); }
  $("oddsBody").innerHTML = `<p>${T("oddsIntro", { a: esc(armyName || listName(L)) })}</p>
    <div class="oddsPick">
      <label class="chk"><input type="radio" name="oSrc" value="gen" checked> ${T("oddsGeneric")}</label>
      <select id="oList">${listOpts(army.list)}</select>
      <label class="chk"><input type="radio" name="oSrc" value="mine" ${mine.length ? "" : "disabled"}> ${T("oddsMine")}</label>
      <select id="oMine" ${mine.length ? "" : "disabled"}>${mine.length ? mine.map((x) => `<option value="${x.id}">${esc(x.name)} (#${x.list_id}, ${x.points} pt)</option>`).join("") : `<option>${session ? T("oddsNoMine") : T("recLogin")}</option>`}</select>
      <button class="pri" id="oRun">${T("oddsRun")}</button></div>
    <div id="oddsOut"></div>`;
  $("oList").onchange = () => (document.querySelector('[name=oSrc][value=gen]').checked = true);
  $("oMine").onchange = () => (document.querySelector('[name=oSrc][value=mine]').checked = true);
  $("oRun").onclick = async () => {
    const src = document.querySelector("[name=oSrc]:checked").value; let B, desc;
    if (src === "mine") { const x = mine.find((m) => m.id === $("oMine").value); if (!x) return; B = x.data.army; desc = { a: armyName || listName(L), b: x.name }; }
    else { const id = +$("oList").value; const t = await typicalOf(id, army.points); B = t.army; desc = { a: armyName || listName(L), b: listName(LISTS[id]) + " (" + T("oddsTypical") + ")", note: srcNote(id, t) }; }
    const tot = A.armyCost(army, LISTS).total; if (tot < army.points * 0.9) desc.note = (desc.note ? desc.note + " " : "") + T("oddsIncomplete", { t: tot, p: army.points });
    runOdds($("oddsOut"), army, B, desc);
  };
  $("oddsDlg").showModal();
}
$("bOdds").onclick = openOdds;
$("bPrint").onclick = printArmy;
$("bTableSheet").onclick = printTableSheet;
// importa una lista dal classico file Excel di ADLG nel costruttore
$("bXlsIn").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    await loadXlsx(); if (!window.ADLG_XLSX_IMPORT) await new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "js/xlsximport.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    const r = window.ADLG_XLSX_IMPORT.parseWorkbook(XLSX.read(await f.arrayBuffer()), { LISTS, A });
    if (r.error) return toast(r.error === "noList" ? T("xiNoList", { n: r.id }) : T("xiNoSheet"));
    const keepT = army && army.tournament; army = r.army; if (keepT && A.tournamentAllows(LISTS[army.list], TOURS.find((t) => t.id === keepT))) army.tournament = keepT;
    armyName = f.name.replace(/\.(xlsx|xlsm|xls)$/i, "").replace(/_/g, " ").trim(); currentId = null;
    location.hash = "#builder"; setupBuilder(); render(); saveLocal();
    toast(T("xlsInDone", { n: r.imported, t: r.sheetUnits }) + (r.approx ? " " + T("xlsInApprox", { n: r.approx }) : ""));
  } catch (err) { toast(T("xiBad", { e: err.message || err })); }
};
$("bInstall").onclick = installApp;
// «Installa l'app» sempre visibile quando il sito non è già aperto come app: se il browser non offre l'installazione
// diretta (già installata, rifiutata in passato, Firefox, Safari…) il pulsante spiega come aggiungerla dal menu del browser
const IS_APP = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
if (!IS_APP) $("bInstall").hidden = false;
window.addEventListener("appinstalled", () => { $("bInstall").hidden = true; toast(T("pwaDone")); });
$("oddsClose").onclick = () => $("oddsDlg").close();

function openMail() {
  if (!army.list) { toast(T("emptyTitle")); return; }
  if (!session) { toast(T("mailLogin")); openAuth("login"); return; }
  const L = LISTS[army.list];
  $("mSubject").value = `ADLG V4 – ${armyName || "#" + L.id + " " + listName(L)} (${army.points} pt)`;
  $("mailMsg").textContent = ""; mailWarnPaint(); $("mailDlg").showModal(); $("mTo").focus();
}
// l'email NON iscrive la lista al torneo: se il giocatore è iscritto a tornei con l'invio liste aperto lo avvisiamo
// e gli offriamo «Invia al list checker» (che registra la lista e la manda al correttore)
async function mailWarnPaint() {
  const w = $("mailWarn"); if (!w) return; w.hidden = true; w.innerHTML = "";
  const reg = await loadMyReg().catch(() => ({})) || {};
  const open = TOURS.filter((t) => !t.closed && !deadlinePassed(t) && (t.id === army.tournament || (reg[t.id] && !reg[t.id].dropped)) && A.tournamentAllows(LISTS[army.list], t));
  if (!open.length) return;
  w.innerHTML = `<b>⚠️ ${T("mailWarnT")}</b><br>${T("mailWarnB")}<div class="row">${open.map((t) => `<button type="button" class="pri" data-mailsend="${t.id}">📨 ${T("mailWarnBtn", { t: esc(t.name) })}</button>`).join("")}</div>`;
  w.hidden = false;
  w.querySelectorAll("[data-mailsend]").forEach((b) => (b.onclick = () => { $("mailDlg").close(); army.tournament = b.dataset.mailsend; render(); sendToChecker(); }));
}
$("bMail").onclick = openMail;
$("mCancel").onclick = () => $("mailDlg").close();
$("mailForm").onsubmit = async (e) => {
  e.preventDefault();
  const to = $("mTo").value.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  const bad = to.filter((x) => !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(x));
  if (!to.length || to.length > 3 || bad.length) { $("mailMsg").textContent = bad.length ? T("mailBad", { e: bad.join(", ") }) : T("mailToHelp"); return; }
  const btn = $("mSend"); btn.disabled = true; $("mailMsg").textContent = T("loading");
  try {
    let xlsx = "", filename = "", warn = [];
    if ($("mXlsx").checked) {
      const r = await makeXlsx(); filename = r.fname; warn = r.warn;
      const buf = new Uint8Array(await r.blob.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      xlsx = btoa(bin);
    }
    const { data, error } = await sb.functions.invoke("send-army", { body: { to, subject: $("mSubject").value, message: $("mMsg").value, text: exportText(), copy: $("mCopy").checked, xlsx, filename } });
    let st = data && data.status, err = data && data.error;
    if (error) { try { const j = await error.context.json(); err = j.error; } catch (x) { err = error.message; } }
    if (st === "sent") { $("mailDlg").close(); toast(T("mailSent", { n: to.length }) + (warn.length ? " · " + warn.join(" · ") : "")); }
    else if (st === "not_configured") $("mailMsg").textContent = T("mailNotConf");
    else if (err === "rate_limited") $("mailMsg").textContent = T("mailRate");
    else $("mailMsg").textContent = T("error", { e: err || st || "?" });
  } catch (x) { $("mailMsg").textContent = T("error", { e: x.message || x }); }
  finally { btn.disabled = false; }
};
// area «Sfida» sbloccata (amministratore o password inserita)
function sfidaOn() { return !!(profile && profile.is_admin) || !!(window.ADLG_SFIDA_ON && window.ADLG_SFIDA_ON()); }
// profilo: nome e cognome
function openProfile() {
  if (!session) return;
  const dn = ((profile && profile.display_name) || "").trim().split(/\s+/);
  $("pFirst").value = (profile && profile.first_name) || (profile && !profile.last_name ? dn[0] || "" : "");
  $("pLast").value = (profile && profile.last_name) || (profile && !profile.first_name ? dn.slice(1).join(" ") : "");
  $("pClub").value = (profile && profile.club) || "";
  $("pElo").value = ""; eloLoad().then(() => { eloDatalist(); $("pElo").value = eloLabel(ELO.get(profile && profile.elo_no)); });
  waProfileLoad();
  $("profDlg").showModal();
}
$("who").onclick = openProfile;
$("pCancel").onclick = () => $("profDlg").close();
$("profForm").onsubmit = async (e) => {
  e.preventDefault();
  const first_name = $("pFirst").value.trim(), last_name = $("pLast").value.trim(), club = $("pClub").value.trim() || null;
  const ev = $("pElo").value.trim(), eno = eloParse(ev);
  if (ev && (!ELO || !eno || !ELO.get(eno))) { toast(T("eloBad")); return; }
  if (!(await waProfileSave())) return;
  const upd = { first_name, last_name, club };
  if ((eno || null) !== ((profile && profile.elo_no) || null)) Object.assign(upd, { elo_no: eno, elo_manual: !!ev }); // vuoto = torna all'abbinamento automatico
  const { data, error } = await sb.from("profiles").update(upd).eq("id", session.user.id).select().maybeSingle();
  if (error) { toast(T("error", { e: error.message })); return; }
  profile = data || { ...profile, first_name, last_name, club, display_name: first_name + " " + last_name };
  $("profDlg").close(); toast(T("profileSaved")); onSession();
};
if (AUTH_LINK) setTimeout(() => toast(T(AUTH_LINK === "confirmed" ? "emailConfirmed" : "linkInvalid")), 600);
if (/[?&]test=1/.test(location.search)) window.ADLG_TEST = { tourForm, renderPlayers, get TOURS() { return TOURS; }, setArmy: (id) => { army = SIM.typicalArmy(id, 200, LISTS, A); }, useArmy: (a) => { army = a; }, army: () => army, exportTextFor }; // solo per i test automatici
sb.auth.getSession().then(({ data }) => { session = data.session; onSession();
  // Link di invito (staff di un torneo): apre la registrazione con l'email già compilata.
  const invite = new URLSearchParams(location.search).get("invito");
  if (invite && !session) { openAuth("register"); $("aEmail").value = invite; $("authMsg").textContent = T("inviteWelcome"); }
});
})();
// salto al contenuto per chi usa la tastiera (senza cambiare la pagina aperta)
document.addEventListener("click", (e) => { const a = e.target.closest("[data-skip]"); if (!a) return; e.preventDefault();
  const v = document.querySelector(".view:not([hidden])"); if (v) { v.tabIndex = -1; v.focus(); } });
// ---------- menu compatto sul telefono: ☰ apre e chiude le voci, il pulsante mostra la pagina aperta ----------
(function mobileMenu() {
  const b = document.getElementById("bMenu"), hd = b && b.closest("header"); if (!b) return;
  const lbl = () => { const a = document.querySelector("#nav a.on"); document.getElementById("bMenuLbl").textContent = a ? a.textContent : "Menu"; };
  const set = (open) => { hd.classList.toggle("navopen", open); b.setAttribute("aria-expanded", open ? "true" : "false"); };
  b.onclick = () => set(!hd.classList.contains("navopen"));
  document.getElementById("nav").addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  new MutationObserver(lbl).observe(document.getElementById("nav"), { subtree: true, attributes: true, attributeFilter: ["class"], characterData: true, childList: true }); lbl();
})();

// ---------- assistenza e segnalazioni: modulo con pagina, dispositivo e contesto raccolti in automatico; avviso all'admin dal server ----------
(function supportDesk() {
  const $$ = (id) => document.getElementById(id); const dlg = $$("supDlg"), btn = $$("bSupport"); if (!dlg || !btn) return;
  const tip = () => { const f = window.ADLG_T; if (f) { btn.title = f("supBtnTitle"); btn.setAttribute("aria-label", f("supBtnTitle")); } };
  ["pointerenter", "focus"].forEach((ev) => btn.addEventListener(ev, tip)); setTimeout(tip, 1500);
  let lastErr = "";
  window.addEventListener("error", (e) => { lastErr = String((e && e.message) || "").slice(0, 160); });
  window.addEventListener("unhandledrejection", (e) => { lastErr = String((e && e.reason && (e.reason.message || e.reason)) || "").slice(0, 160); });
  const device = () => {
    const ua = navigator.userAgent || "", touch = navigator.maxTouchPoints > 1;
    let dev, os;
    if (/iPhone|iPod/.test(ua)) { dev = "Mobile"; os = "iPhone iOS " + ((ua.match(/OS (\d+[_\d]*)/) || [])[1] || "").replace(/_/g, "."); }
    else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) { dev = "Tablet"; os = "iPad"; }
    else if (/Android/.test(ua)) { dev = /Mobile/.test(ua) ? "Mobile" : "Tablet"; os = "Android " + ((ua.match(/Android ([\d.]+)/) || [])[1] || ""); }
    else if (/Macintosh|Mac OS X/.test(ua)) { dev = "Mac"; os = "macOS " + ((ua.match(/Mac OS X ([\d_]+)/) || [])[1] || "").replace(/_/g, "."); }
    else if (/Windows/.test(ua)) { dev = "PC"; os = "Windows"; }
    else if (/CrOS/.test(ua)) { dev = "PC"; os = "ChromeOS"; }
    else if (/Linux/.test(ua)) { dev = "PC"; os = "Linux"; }
    else { dev = touch ? "Mobile" : "PC"; os = "?"; }
    const m = (re) => (ua.match(re) || [])[1];
    const br = m(/Edg\/([\d]+)/) ? "Edge " + m(/Edg\/([\d]+)/) : m(/OPR\/([\d]+)/) ? "Opera " + m(/OPR\/([\d]+)/) : m(/SamsungBrowser\/([\d]+)/) ? "Samsung Internet " + m(/SamsungBrowser\/([\d]+)/)
      : m(/CriOS\/([\d]+)/) ? "Chrome " + m(/CriOS\/([\d]+)/) : m(/FxiOS\/([\d]+)/) ? "Firefox " + m(/FxiOS\/([\d]+)/) : m(/Firefox\/([\d]+)/) ? "Firefox " + m(/Firefox\/([\d]+)/)
      : m(/Chrome\/([\d]+)/) ? "Chrome " + m(/Chrome\/([\d]+)/) : m(/Version\/([\d.]+).*Safari/) ? "Safari " + m(/Version\/([\d.]+).*Safari/) : "?";
    const app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone ? " · app" : "";
    return { device: dev, os: os.trim(), browser: br + app, screen: `${screen.width}×${screen.height} (${innerWidth}×${innerHeight})` };
  };
  const where = () => {
    const v = [...document.querySelectorAll(".view")].find((x) => !x.hidden);
    const nav = document.querySelector("#nav a.on");
    const h2 = v && v.querySelector("h2, h3");
    const section = [nav ? nav.textContent.trim() : (v ? v.id.replace("view-", "") : "?"), h2 && (!nav || h2.textContent.trim() !== nav.textContent.trim()) ? h2.textContent.trim() : ""].filter(Boolean).join(" › ").slice(0, 200);
    let ctx = "";
    try {
      const a = JSON.parse(localStorage.getItem("adlg-army") || "null"); const ar = a && a.army;
      if (v && v.id === "view-builder" && ar && ar.list) ctx = `lista #${ar.list} · ${ar.points} pt${ar.tournament ? " · torneo " + ar.tournament : ""}${a.currentId ? " · salvata " + a.currentId : ""}`;
      const tg = (location.hash.match(/^#tgame-([0-9a-f-]{36})/) || [])[1]; if (tg) ctx = "torneo " + tg;
    } catch (e) {}
    if (lastErr) ctx = (ctx ? ctx + " · " : "") + "ultimo errore: " + lastErr;
    return { page: (location.pathname + location.hash).slice(0, 300), section, context: ctx.slice(0, 600) };
  };
  const t = (k, p) => (window.ADLG_T ? window.ADLG_T(k, p) : k);
  let info = null;
  btn.onclick = async () => {
    const w = where(), d = device(); info = { ...w, ...d };
    $$("supForm").hidden = false; $$("supDone").hidden = true; $$("supErr").hidden = true;
    $$("supInfo").innerHTML = t("supAuto", { p: w.section || "-", d: `${d.device} · ${d.os} · ${d.browser}` });
    const me = window.ADLG_ME ? window.ADLG_ME() : null;
    if (me) { if (!$$("supName").value) $$("supName").value = me.name || ""; if (!$$("supEmail").value) $$("supEmail").value = me.email || ""; if (!$$("supPhone").value && me.phone) $$("supPhone").value = me.phone; }
    if (me && me.loadPhone && !$$("supPhone").value) me.loadPhone().then((ph) => { if (ph && !$$("supPhone").value) { $$("supPhone").value = ph; okRow(); } });
    okRow(); dlg.showModal(); setTimeout(() => $$("supMsg").focus(), 50);
  };
  const close = () => dlg.close(); $$("supClose").onclick = close; $$("supDoneClose").onclick = close;
  const okRow = () => { $$("supOkRow").hidden = !$$("supPhone").value.trim(); }; $$("supPhone").addEventListener("input", okRow);
  $$("supForm").onsubmit = async (e) => {
    e.preventDefault(); const err = (m) => { $$("supErr").textContent = m; $$("supErr").hidden = false; };
    const msg = $$("supMsg").value.trim(), phone = $$("supPhone").value.trim(), email = $$("supEmail").value.trim();
    if (msg.length < 5) return err(t("supErrMsg"));
    // cellulare facoltativo (consigliato): se c'è dev'essere valido e serve il consenso; senza accesso serve almeno un recapito
    if (phone && !/^\+?[0-9 ]{6,22}$/.test(phone)) return err(t("supErrPhone"));
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(t("supErrEmail"));
    if (!phone && !email && !(window.ADLG_ME && window.ADLG_ME())) return err(t("supErrContact"));
    if (phone && !$$("supOk").checked) return err(t("supErrOk"));
    const kind = (document.querySelector("input[name=supKind]:checked") || {}).value || "bug";
    const b = $$("supSend"); b.disabled = true;
    try {
      const row = { kind, message: msg, phone: phone || null, name: $$("supName").value.trim() || null, email: email || null, lang: (document.documentElement.lang || "").slice(0, 10),
        app_version: (window.ADLG_VERSION || "").slice(0, 40), ...info };
      const r = await window.ADLG_SUPPORT_SEND(row);
      if (r && r.error) return err(/troppe|P0001/.test(r.error.message || "") ? t("supErrMany") : t("supErrSend", { e: r.error.message || "" }));
      $$("supMsg").value = ""; $$("supOk").checked = false; $$("supForm").hidden = true; $$("supDone").hidden = false;
    } catch (x) { err(t("supErrSend", { e: String(x.message || x) })); } finally { b.disabled = false; }
  };
})();
