// «Sfida di prova»: due eserciti, ordini ai comandi e atteggiamento; il sistema gioca la battaglia astratta (js/battle.js)
// e mostra punteggio, replay animato sul tavolo e resoconto fase per fase.
// Usa le funzioni del costruttore (app.js, stesso ambito globale): LISTS, A, G, T, esc, sb, session, army, freeBases, freeDefaults…
(function () {
  "use strict";
  const BT = () => window.ADLG_BATTLE, SIM = () => window.ADLG_SIM;
  // dati e funzioni del costruttore (app.js) tramite il ponte window.ADLG_APP
  const AP = () => window.ADLG_APP || {};
  const A = window.ADLG, G = window.GLYPHS;
  let LISTS = {}, session = null, sb = null;
  const sync = () => { const p = AP(); LISTS = p.LISTS || {}; session = p.session || null; sb = p.sb || null; };
  const T = (k, p) => AP().T(k, p), esc = (s) => AP().esc(s), listName = (L) => AP().listName(L), troopName = (it) => AP().troopName(it);
  const corpsColor = (c, ci) => AP().corpsColor(c, ci), freeKey = (...a) => AP().freeKey(...a), freeBases = (ar) => AP().freeBases(ar), freeDefaults = (...a) => AP().freeDefaults(...a);
  const SIDES = ["A", "B"];
  const COL = { A: "#2f5d8a", B: "#8b2e2e" };
  // stato della pagina (resta finché non si ricarica)
  const LANGLOW = (x) => (document.documentElement.lang === "de" ? x : x.charAt(0).toLowerCase() + x.slice(1));
  const ST = window.__SFIDA = window.__SFIDA || { A: { src: "cur" }, B: { src: "typ", list: null }, region: "auto", seed: null, res: null, play: null };
  try { ST.speed = ST.speed || +localStorage.getItem("adlg-sf-speed") || 1; } catch (e) { ST.speed = ST.speed || 1; }
  if (ST.whole === undefined) ST.whole = true; // nello schieramento si sposta di norma tutto il corpo
  let mine = null; // liste salvate dell'utente

  const armyOf = (s) => s.army || null;
  const whoS = (r, side) => (r && r.names ? r.names[side] : side === "A" ? T("sfSideAShort") : T("sfSideBShort"));
  const corpsName = (ar, ci) => { const c = ar.corps[ci]; return (ci === 0 ? T("corps", { n: 1 }) + " ★" : T("corps", { n: ci + 1 })) + (c.ally ? ` (${T("allyBadge")} #${c.ally.list})` : ""); };
  const nUnits = (c) => (c.units || []).reduce((a, u) => a + (u.qty || 1), 0);
  const listTitle = (ar) => { const L = LISTS[ar.list]; return L ? `#${L.id} ${listName(L)}` : "?"; };

  // carica l'esercito scelto per un lato
  async function loadSide(k) {
    const s = ST[k];
    if (s.src === "cur") { s.army = AP().army ? JSON.parse(JSON.stringify(AP().army)) : null; s.curSig = JSON.stringify(AP().army || null); }
    else if (s.src === "bot") {
      if (s.botList === "hist") { const h = histOpponents(armyOf(ST.A)); s.army = botArmy(null, h.ids, h.year); s.histFor = histSig(); }
      else s.army = botArmy(+s.botList || null);
      s.list = s.army && s.army.list; }
    else if (s.src === "typ") { const id = s.list || (k === "B" ? 87 : 130); s.list = id; s.army = SIM().typicalArmy(id, (ST.A.army && ST.A.army.points) || 200, LISTS, A); }
    else if (s.src === "mine" && s.mineId) {
      const { data, error } = await sb.from("armylists").select("id,name,data").eq("id", s.mineId).single();
      s.army = error || !data || !data.data ? null : JSON.parse(JSON.stringify(data.data.army || data.data)); s.name = data && data.name;
    }
    if (s.army) { s.orders = s.orders && s.ordersFor === s.army.list ? s.orders : {}; s.ordersFor = s.army.list; s.posture = s.posture || "balanced"; }
  }

  // dall'esercito del costruttore alle unità del motore, con la chiave della basetta e la profondità (cm)
  // zone di schieramento (dal proprio bordo, tavolo 80 cm): fronte delle truppe entro 5 UD (20 cm), truppe leggere entro 7 UD (28 cm)
  const ZMAIN = 60, ZLIGHT = 52, ZONE = ZLIGHT;
  const isLightIt = (it) => { const f = G.family(it); return f === "li" || f === "lh" || f === "lcamel"; };
  const zoneOf = (it) => (it && isLightIt(it) ? ZLIGHT : ZMAIN);
  let LAT = null; // durante il calcolo della battaglia tra giocatori: la regola dei bordi laterali vale per tutta la partita, non per la schermata
  function sideInput(ar, off, uoff, lat) { // lat: regola dei 4 UD dai bordi laterali (di norma: preparazione da regolamento)
    if (lat === undefined) lat = LAT != null ? LAT : !!(ST.prep && ST.prep.rules);
    const S = SIM().armyUnits(ar, LISTS, A); let i = 0;
    const CAMP = (tr) => /^(campo fortificato|accampamento fortificato|campo sacro)/i.test(tr || "");
    ar.corps.forEach((c, ci) => { const L = LISTS[c.ally ? c.ally.list : ar.list]; if (!L) return;
      (c.units || []).forEach((u, ui) => { const x = A.slotById(L, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
        if (CAMP(it.troop) || /^(fortificazion|fortificationi|ostacol|campo|accampamento)/i.test(it.troop || "") || !it.type) return;
        for (let k = 0; k < (u.qty || 1); k++) { const su = S.units[i++]; if (!su) return; su.key = freeKey(ci, u, k); su.d = Math.max(1, G.depthOf(G.family(it), it) / 10); su.ci = ci; su.au = u; su.ui = ui; } }); });
    // posizioni: quelle del tavolo libero del costruttore, se l'esercito è stato schierato; altrimenti quelle predefinite
    const W = 120, H = 80; const bases = freeBases(ar); const def = freeDefaults(ar, bases, W, H);
    const place = {}, clamped = new Set(); bases.forEach((b) => { const p0 = (ar.free && ar.place && ar.place[b.key]) || def[b.key]; const o = (off && off[b.ci]) || { dx: 0, dy: 0 }; const q = (uoff && uoff[b.key]) || { dx: 0, dy: 0 };
      const rx = p0.x + o.dx + q.dx, ry = p0.y + o.dy + q.dy; const side = isLightIt(b.it) || !lat ? 0 : 16; // le truppe non leggere a 4 UD o più dai bordi laterali (pag. 78)
      const x = Math.max(side, Math.min(W - 4 - side, rx)), y = Math.max(zoneOf(b.it), Math.min(H - b.d, ry));
      if (Math.abs(x - rx) > .05 || Math.abs(y - ry) > .05) clamped.add(b.key); place[b.key] = { x, y }; });
    const raw = {}; bases.forEach((b) => { raw[b.key] = (ar.free && ar.place && ar.place[b.key]) || def[b.key]; });
    return { S, place, clamped, raw, free: !!(ar.free && ar.place && Object.keys(ar.place).length) };
  }

  function regionsFor(arA, arB) { const r = new Set([...SIM().regionsOf(LISTS[arA.list] || {}), ...SIM().regionsOf(LISTS[arB.list] || {})]); return r.size ? [...r] : ["Pianura"]; }

  // elenco eserciti lungo: raggruppato per epoca e filtrabile scrivendo numero o nome
  const ERAS = [[-99999, -500, "eraAnc"], [-500, 476, "eraClass"], [476, 1100, "eraEarly"], [1100, 1500, "eraMed"], [1500, 99999, "eraRen"]];
  function listOptions(ids, selId, q) { const qq = (q || "").trim().toLowerCase();
    const hit = (id) => !qq || String(id) === qq || String(id).startsWith(qq) || listName(LISTS[id]).toLowerCase().includes(qq);
    const pick = ids.filter(hit); if (selId && !pick.includes(+selId) && ids.includes(+selId)) pick.unshift(+selId);
    return ERAS.map(([lo, hi, key]) => { const g = pick.filter((id) => { const y = (LISTS[id].years || [0])[0]; return y >= lo && y < hi; }); if (!g.length) return "";
      return `<optgroup label="${esc(T(key))}">${g.map((i) => `<option value="${i}"${+selId === i ? " selected" : ""}>#${i} ${esc(listName(LISTS[i]))}</option>`).join("")}</optgroup>`; }).join("")
      || `<option value="" disabled>${esc(T("sfListNone"))}</option>`; }
  function sidePanel(k) {
    const s = ST[k], ar = armyOf(s);
    const opts = [["cur", T("sfSrcCur")], ["typ", T("sfSrcTyp")]].concat(session ? [["mine", T("sfSrcMine")]] : []).concat(k === "B" ? [["bot", "🤖 " + T("sfSrcBot")]] : []);
    const ids = Object.keys(LISTS).filter((x) => /^\d+$/.test(x)).map(Number).sort((a, b) => a - b);
    const botIds = tourSel() ? ids.filter((id) => A.tournamentAllows(LISTS[id], tourSel())) : ids; // con un torneo, solo gli eserciti ammessi
    const src = `<label>${T("sfSrc")} <select data-sf="src" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}"${s.src === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      ${s.src === "typ" ? `<label class="sflistq">🔎 <input type="search" data-sfq="list" data-k="${k}" placeholder="${esc(T("sfListSearch"))}" autocomplete="off"></label><label><select data-sf="list" data-k="${k}">${listOptions(ids, s.list)}</select></label>` : ""}
      ${s.src === "bot" ? `<label class="sfbottour">🏆 ${T("sfBotTour")} <select data-sf="tour"><option value="">${T("sfRulesNone", { p: (ST.A.army && ST.A.army.points) || 200 })}</option>${(AP().TOURS || []).map((t) => `<option value="${t.id}"${String(ST.tour) === String(t.id) ? " selected" : ""}>${esc(t.name)} · ${t.points || 200} pt</option>`).join("")}</select></label>
      ${tourSel() ? `<p class="small mut sfbotinfo">🤖 ${T("sfBotTourInfo", { n: botIds.length, t: esc(tourSel().name), p: pointsOf() })}</p>` : ""}
      <label class="sflistq">🔎 <input type="search" data-sfq="botlist" data-k="${k}" placeholder="${esc(T("sfListSearch"))}" autocomplete="off"></label><label><select data-sf="botlist" data-k="${k}"><option value="">🎲 ${tourSel() ? esc(T("sfBotRandomTour", { t: tourSel().name })) : T("sfBotRandom")}</option><option value="hist"${s.botList === "hist" ? " selected" : ""}>📜 ${T("sfBotHist")}</option>${listOptions(botIds, s.botList)}</select></label>` : ""}
      ${s.src === "mine" ? `<label><select data-sf="mine" data-k="${k}"><option value="">—</option>${(mine || []).map((m) => `<option value="${m.id}"${s.mineId === m.id ? " selected" : ""}>${esc(m.name)} (#${m.list_id})</option>`).join("")}</select></label>` : ""}`;
    if (!ar && s.src === "bot") return `<div class="card sfside sf-${k}"><h3>${T("sfSideB")}</h3><div class="row wrapr">${src}</div><p class="err">${T("sfBotNone")}</p></div>`;
    if (!ar) return `<div class="card sfside sf-${k}"><h3>${k === "A" ? T("sfSideA") : T("sfSideB")}</h3><div class="row wrapr">${src}</div><p class="mut">${T("sfNoArmy")}</p></div>`;
    const cost = A.armyCost(ar, LISTS); const inp = sideInput(ar);
    const ords = BT().ORDERS, posts = BT().POSTURES;
    const corps = ar.corps.map((c, ci) => nUnits(c) ? `<label class="sford"><span><span class="sfdot" style="background:${corpsColor(c, ci)}"></span>${esc(corpsName(ar, ci))} <small class="mut">${T("sfUnits", { n: nUnits(c) })}</small></span>
      <select data-sf="ord" data-k="${k}" data-ci="${ci}">${ords.map((o) => `<option value="${o}"${(s.orders[ci] || "attack") === o ? " selected" : ""}>${T("ord_" + o)}</option>`).join("")}</select></label>` : "").join("");
    return `<div class="card sfside sf-${k}"><h3><span class="sfdot" style="background:${COL[k]}"></span>${k === "A" ? T("sfSideA") : T("sfSideB")}</h3>
      <div class="row wrapr">${src}</div>
      ${s.src === "bot" && !s.botList ? `<p class="small">${tourSel() ? `🏆 ${esc(T("sfBotTourWho", { t: tourSel().name }))}` : ""} <button type="button" class="btn small" data-sf-act="reroll" data-k="${k}">🎲 ${T("sfBotReroll")}</button></p>` : ""}
      <p><b>${esc(s.src === "mine" && s.name ? s.name : listTitle(ar))}</b> · ${cost.total}/${ar.points} pt · ${T("initiative")} ${A.initiative(ar, LISTS).total}</p>
      ${(() => { const e = errsOf(ar, tourSel()); return e.length ? `<p class="err small">⚠ ${T("sfInvalid", { n: e.length })}: ${esc(e[0].text)}</p>` : `<p class="ok small">✓ ${tourSel() ? T("sfValidTour", { t: tourSel().name }) : T("sfValid")}</p>`; })()}
      ${s.src === "bot" ? `<p class="mut">🤖 ${T("sfBotNote")}</p></div>` : `<p class="mut small">${T("sfDeploy")}: ${inp.free ? T("sfDeployFree") : T("sfDeployAuto")}</p></div>`}`;
  }
  // strategia di ogni corpo, con la spiegazione di quella scelta
  function stratHtml(k, ar, orders, title) {
    const WHENS = ["ph:3", "ph:5", "ph:7", "foe:25", "foe:50", "own:34", "own:50"];
    const terr = (ST.prep && ST.prep.terrain) || []; const ORDS = BT().ORDERS.filter((x) => x !== "defend" || terr.length);
    const rows = ar.corps.map((c, ci) => { if (!nUnits(c)) return ""; const o = orders[ci] || "attack"; const th = (orders.then || {})[ci] || null; const wv = th ? th.when + ":" + th.n : "ph:5";
      const tg = (orders.tgt || {})[ci]; const pick = o === "defend" || (th && th.o === "defend") ? `<label class="sftgt">${T("sfDefPiece")} <select data-sf="tgt" data-k="${k}" data-ci="${ci}">${terr.map((t, i) => `<option value="${i}"${+tg === i ? " selected" : ""}>${esc(pieceName(t, i))}</option>`).join("")}</select></label>` : "";
      return `<div class="sford"><label><span><span class="sfdot" style="background:${corpsColor(c, ci)}"></span>${esc(corpsName(ar, ci))} <small class="mut">${T("sfUnits", { n: nUnits(c) })}</small></span>
        <select data-sf="ord" data-k="${k}" data-ci="${ci}">${ORDS.map((x) => `<option value="${x}"${o === x ? " selected" : ""}>${T("ord_" + x)}</option>`).join("")}</select></label>
        <small class="mut sfordh">${T("ordh_" + o)}</small>${pick}
        <div class="sfthen row wrapr"><label>${T("sfThen")} <select data-sf="then" data-k="${k}" data-ci="${ci}"><option value="">${T("sfThenNone")}</option>${ORDS.filter((x) => x !== o).map((x) => `<option value="${x}"${th && th.o === x ? " selected" : ""}>${T("ord_" + x)}</option>`).join("")}</select></label>
        ${th ? `<label>${T("sfWhen")} <select data-sf="when" data-k="${k}" data-ci="${ci}">${WHENS.map((w) => `<option value="${w}"${wv === w ? " selected" : ""}>${T("when_" + w.replace(":", "_"))}</option>`).join("")}</select></label>` : ""}</div></div>`; }).join("");
    return `<div class="card sfside sf-${k}"><h3>${title}</h3><p class="mut small">${T("vmStratHelp")}</p><div class="sfords">${rows}</div></div>`;
  }
  // passi della partita: eserciti → iniziativa e regione → schieramento → strategia → battaglia
  const STEPS = ["army", "region", "deploy", "strategy", "battle"];
  const stepsHtml = (stage) => { const i = STEPS.indexOf(stage); return `<ol class="vmsteps">${["vmStepArmy", "vmStepRegion", "vmStep1", "vmStep2", "vmStepBattle"].map((k, j) => `<li class="${j === i ? "on" : j < i ? "done" : ""}">${T(k)}</li>`).join("")}</ol>`; };
  // iniziativa: chi la vince è l'attaccante e sceglie in quale regione del difensore giocare
  const defRegions = (ar) => { if (ST.camp) return [ST.camp.region]; const r = SIM().regionsOf(LISTS[ar.list] || {}); return r.length ? r : ["Pianura"]; };
  function regionHtml(o) { // o = { att, def, ra, rb, opp, regs, region, canPick, waitFor, botPicked }
    return `<div class="card sfregion"><h3>🎲 ${T("vmStepRegion")}</h3>
      <p>${T("sfAttDef", { a: `<b>${esc(o.att.charAt(0).toUpperCase() + o.att.slice(1))}</b>`, d: `<b>${esc(o.def)}</b>`, ra: o.ra, rb: o.rb })}</p>
      <p>${T("sfOppArmy", { n: `<b>${esc(o.opp)}</b>` })}</p>
      ${o.region ? `<p>${o.botPicked ? T("sfBotPicked", { r: esc(T("reg_" + o.region) || o.region) }) : T("sfRegionIs", { r: `<b>${esc(T("reg_" + o.region) || o.region)}</b>` })}</p>`
        : o.canPick ? `<p>${T("sfPickRegion")}</p><p class="row wrapr"><select id="sfRegionSel">${o.regs.map((r) => `<option value="${esc(r)}">${esc(T("reg_" + r) || r)}</option>`).join("")}</select>
          <button type="button" class="pri" id="sfRegionGo">${T("sfPickGo")}</button></p>`
        : `<p class="mut">⏳ ${T("sfWaitRegion", { n: esc(o.waitFor) })}</p>`}</div>`;
  }

  // ---------- il bot: lista valida secondo le regole della lista e del torneo ----------
  const tourSel = () => (ST.tour ? (AP().TOURS || []).find((t) => String(t.id) === String(ST.tour)) || null : null);
  const pointsOf = () => { const t = tourSel(); return (t && +t.points) || (ST.A.army && ST.A.army.points) || 200; };
  const errsOf = (ar, t) => A.validate(ar, LISTS).filter((m) => m.level === "err").concat(t ? A.tournamentCheck(ar, LISTS, t, troopName).filter((m) => m.level === "err") : []);
  function botBuild(L, points, rnd) {
    const ar = A.newArmy(L.id, points, LISTS); const n = ar.corps.length;
    // generali: tutti i punti di comando disponibili, il comandante in capo per primo
    const maxCmd = A.commandFor(L.command, points); const vals = Array(n).fill(0); let left = maxCmd, i = 0;
    while (left > 0 && i < 50) { const k = i % n; if (vals[k] < (k === 0 ? 2 : 1) + (left > n * 2 ? 1 : 0)) { vals[k]++; left--; } i++; }
    const QN = ["Ordinario", "Competente", "Brillante", "Brillante"]; ar.corps.forEach((c, k) => (c.general.quality = QN[Math.min(3, vals[k])]));
    // un'opzione della lista a caso (o nessuna) e un anno compreso nel periodo della lista
    const opts = (L.sections || []).map((sec, si) => (sec.optional ? si : -1)).filter((x) => x >= 0);
    if (opts.length && rnd() < 0.6) ar.options = [opts[Math.floor(rnd() * opts.length)]];
    // anno dell'esercito: nel periodo della lista e, se il torneo ne ha uno, anche nel periodo del torneo
    if (L.years && L.years.length === 2) { const t = tourSel(); const lo = Math.max(L.years[0], t && t.period_from != null ? +t.period_from : -99999), hi = Math.min(L.years[1], t && t.period_to != null ? +t.period_to : 99999);
      ar.year = lo <= hi ? Math.round(lo + rnd() * (hi - lo)) : L.years[0];
      if (botYear) { const a = Math.max(lo, botYear[0]), b = Math.min(hi, botYear[1]); if (a <= b) ar.year = Math.round(a + rnd() * (b - a)); } }
    const en = ar.options; const units = []; const costOf = (sl, ii) => A.baseCost(sl.items[ii], points) || 0;
    let spent = ar.corps.reduce((a, c) => a + A.generalCost(c.general, points, false), 0);
    const add = (sl, ii) => { if (A.canAdd(L, units, en, "main", points, sl.id, ii)) return false; const c = costOf(sl, ii); if (spent + c > points) return false;
      const ex = units.find((u) => u.slot === sl.id && u.item === ii); if (ex) ex.qty++; else units.push({ slot: sl.id, item: ii, qty: 1, upgrades: [] }); spent += c; return true; };
    const slots = A.allSlots(L).filter((x) => !x.section.optional || en.includes(x.si)).map((x) => x.slot);
    const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
    // sostituzioni «tutti»: il sostituto prende il minimo delle voci che sostituisce (anche più voci insieme), poi queste restano vuote
    const repMin = (sl) => [sl.replaces, ...(sl.alsoReplaces || [])].map((id) => A.slotById(L, id)).filter(Boolean).reduce((a, x) => a + (A.scaleMain(x.slot.min, points, x.slot.items[0] && x.slot.items[0].troop) || 0), 0);
    const forced = (sl) => /tutt|all/i.test((sl.items[0] && sl.items[0].label) || "") && sl.min === "all";
    slots.filter((sl) => sl.replaces && sl.min === "all" && (forced(sl) || rnd() < 0.4)).forEach((sl) => { const mn = Math.max(1, repMin(sl));
      for (let g = 0; g < 60 && units.filter((u) => u.slot === sl.id).reduce((a, u) => a + u.qty, 0) < mn; g++) { const ii = shuffle(sl.items.map((_, k) => k)).find((k) => !A.canAdd(L, units, en, "main", points, sl.id, k)); if (ii == null || !add(sl, ii)) break; } });
    // poi i minimi obbligatori
    slots.forEach((sl) => { const mn = A.scaleMain(sl.min, points, sl.items[0] && sl.items[0].troop); if (!(mn > 0)) return;
      for (let g = 0; g < 40 && units.filter((u) => u.slot === sl.id).reduce((a, u) => a + u.qty, 0) < mn; g++) { const ii = shuffle(sl.items.map((_, k) => k)).find((k) => !A.canAdd(L, units, en, "main", points, sl.id, k)); if (ii == null || !add(sl, ii)) break; } });
    // poi unità a caso finché ci sono punti (preferendo le truppe di linea della lista, non i campi e le fortificazioni)
    for (let g = 0; g < 400 && slots.length && points - spent >= 2; g++) { const sl = slots[Math.floor(rnd() * slots.length)]; if (!sl || !sl.items.length) continue; const ii = Math.floor(rnd() * sl.items.length); const it = sl.items[ii];
      if (!it || /^(campo|accampamento|fortific|ostacol)/i.test(it.troop || "")) continue; add(sl, ii); }
    // le unità nei comandi, a giro
    let k = 0; units.forEach((u) => { for (let j = 0; j < u.qty; j++) { const c = ar.corps[k++ % n]; const ex = c.units.find((v) => v.slot === u.slot && v.item === u.item); if (ex) ex.qty++; else c.units.push({ slot: u.slot, item: u.item, qty: 1, upgrades: [] }); } });
    return ar;
  }
  // lista del bot: tra quelle ammesse dal torneo (o quella scelta), la prima valida e con i punti quasi tutti spesi
  // avversari storici: liste contemporanee (nell'anno dell'esercito, o nel suo periodo) della stessa area geografica o di un'area vicina
  // aree: ME vicino oriente, EG Egitto e Nordafrica, GR Grecia e Balcani, IT Italia, WE Europa occidentale, NE Europa del nord e dell'est,
  // STW steppa occidentale, STE steppa orientale, IN India, CN Cina ed Estremo Oriente, AF Africa, AM Americhe, OC Oceania
  const NEAR = { ME: ["ME", "EG", "GR", "STW", "STE", "IN"], EG: ["EG", "ME", "GR", "IT", "AF"], GR: ["GR", "ME", "EG", "IT", "NE", "STW"], IT: ["IT", "GR", "EG", "WE", "STW"],
    WE: ["WE", "IT", "NE"], NE: ["NE", "WE", "GR", "STW"], STW: ["STW", "ME", "GR", "NE", "IT", "STE"], STE: ["STE", "STW", "CN", "IN", "ME"], IN: ["IN", "ME", "STE", "CN"],
    CN: ["CN", "STE", "IN"], AF: ["AF", "EG"], AM: ["AM"], OC: ["OC", "CN"] };
  function histOpponents(ar) {
    const me = ar && LISTS[ar.list]; if (!me) return { ids: [], year: null }; const t = tourSel();
    const y0 = ar.year != null ? +ar.year : null, my = me.years || [-99999, 99999];
    const ok = (L) => { const ys = L.years || [-99999, 99999]; return y0 != null ? ys[0] <= y0 && y0 <= ys[1] : ys[0] <= my[1] && my[0] <= ys[1]; };
    const near = NEAR[me.area] || [me.area];
    const all = Object.keys(LISTS).filter((x) => /^\d+$/.test(x)).map(Number).filter((id) => ok(LISTS[id]) && (!t || A.tournamentAllows(LISTS[id], t)));
    const same = all.filter((id) => id !== me.id && LISTS[id].area === me.area), close = all.filter((id) => id !== me.id && near.includes(LISTS[id].area));
    // stessa area pesa il doppio; se non c'è nessuno, i contemporanei di qualunque area (al limite la stessa lista: guerra civile)
    const ids = close.length ? close.concat(same) : all.filter((id) => id !== me.id).length ? all.filter((id) => id !== me.id) : [me.id];
    return { ids, year: y0 != null ? [y0, y0] : my };
  }
  let botYear = null;
  const histSig = () => { const a = armyOf(ST.A); return a ? a.list + "|" + (a.year != null ? a.year : "") : ""; };
  function botArmy(fixed, pool, year) {
    const t = tourSel(), points = pointsOf(); const rnd = Math.random; botYear = year || null;
    const ids = (pool && pool.length ? pool : Object.keys(LISTS).filter((x) => /^\d+$/.test(x)).map(Number)).filter((id) => !t || A.tournamentAllows(LISTS[id], t));
    let best = null;
    for (let tries = 0; tries < 80; tries++) {
      const id = fixed || ids[Math.floor(rnd() * ids.length)]; const L = LISTS[id]; if (!L) continue;
      const ar = botBuild(L, points, rnd); const tot = A.armyCost(ar, LISTS).total;
      if (errsOf(ar, t).length || tot > points) continue;
      if (!best || tot > best.tot) best = { ar, tot }; if (tot >= points - 6) break;
    }
    return best ? best.ar : null;
  }
  if (/[?&]test=1/.test(location.search)) window.__SFIDA_BOT = (id) => { sync(); return botArmy(id); }; // solo per i test automatici


  // ---------- il bot: ordini e atteggiamento dalla composizione dei corpi e dal confronto con l'avversario ----------
  function botPlan(ar, foe) {
    const S = SIM().armyUnits(ar, LISTS, A), F = SIM().armyUnits(foe, LISTS, A);
    const line = (arr) => arr.filter((u) => !u.p.light);
    const edgeOf = (us) => { const fl = line(F.units); if (!us.length || !fl.length) return 0; let e = 0; us.forEach((x) => fl.forEach((y) => { e += SIM().cf(x.p, y.p, true) - SIM().cf(y.p, x.p, true) + (SIM().firstTurn(x.p, y.p, 0) - SIM().firstTurn(y.p, x.p, 0)) * .5; })); return e / (us.length * fl.length); };
    const posture = "balanced";
    const orders = { then: {} }; const order = ar.corps.length >= 2 ? [1, 0, ...ar.corps.map((_, i) => i).slice(2)] : [0]; // posizione dei corpi da sinistra a destra
    ar.corps.forEach((c, ci) => { const us = S.units.filter((u) => u.corps === ci); if (!us.length) return;
      const light = us.filter((u) => u.p.light).length / us.length, mounted = us.filter((u) => u.p.mounted && !u.p.light).length / us.length, pos = order.indexOf(ci);
      const horseArch = us.filter((u) => u.p.mounted && u.p.shoot && u.p.shoot !== "javelin").length / us.length;
      const foeImp = F.units.filter((u) => u.p.imp).length / Math.max(1, F.units.length); const R = Math.random();
      if (horseArch >= .5) { orders[ci] = foeImp >= .3 ? "feint" : "shootback"; orders.then[ci] = { o: "weak", when: "foe", n: 25 }; } // arcieri a cavallo: logorano, poi colpiscono i deboli
      else if (light >= .6) orders[ci] = foeImp >= .3 && R < .5 ? "feint" : "skirmish";
      else if (mounted >= .5 && pos !== Math.floor(order.length / 2) && order.length > 1) orders[ci] = R < .2 ? "camp" : pos === 0 ? "flankL" : "flankR"; // cavalleria sulle ali: aggira (a volte punta al campo)
      else { const e = edgeOf(line(us));
        if (e >= .4) orders[ci] = R < .5 ? (pos <= order.length / 2 ? "obliqueL" : "obliqueR") : "attack"; // nettamente più forte: ordine obliquo o attacco
        else if (e >= .1) orders[ci] = R < .5 ? "weak" : "attack";
        else if (e <= -.3) { orders[ci] = "cautious"; orders.then[ci] = { o: "weak", when: "foe", n: 34 }; } // più debole: terreno, poi colpisce i deboli
        else if (e <= -.1) { orders[ci] = "hold"; orders.then[ci] = { o: "attack", when: "foe", n: 34 }; }
        else { orders[ci] = "pin"; orders.then[ci] = { o: "attack", when: "ph", n: 5 }; } }
    });
    if (!Object.keys(orders.then).length) delete orders.then;
    return { orders, posture };
  }

  // tiro d'iniziativa (pag. 73): 1D6 + differenza d'iniziativa (al massimo +4), i pareggi si ritirano
  function rollInitiative(arA, arB, rnd) {
    const dI = Math.max(-4, Math.min(4, A.initiative(arA, LISTS).total - A.initiative(arB, LISTS).total));
    for (let k = 0; k < 20; k++) { const a = 1 + Math.floor(rnd() * 6) + Math.max(0, dI), b = 1 + Math.floor(rnd() * 6) + Math.max(0, -dI); if (a !== b) return { win: a > b ? "A" : "B", a, b }; }
    return { win: "A", a: 1, b: 0 };
  }
  // chi vince l'iniziativa sceglie la regione più adatta al suo esercito: aperta se ha molti montati, chiusa se ha molta fanteria
  function chooseRegion(ar, regs) {
    const S = SIM().armyUnits(ar, LISTS, A); const m = S.units.filter((u) => u.p.mounted).length / Math.max(1, S.units.length);
    const pref = m > 0.4 ? ["Steppa", "Pianura", "Deserto", "Montagna", "Foresta"] : m < 0.2 ? ["Foresta", "Montagna", "Pianura", "Deserto", "Steppa"] : ["Pianura", "Deserto", "Montagna", "Steppa", "Foresta"];
    return pref.find((r) => regs.includes(r)) || regs[0];
  }

  // 1° passo: il sistema crea la partita — tiro d'iniziativa, regione scelta da chi la vince, terreno di quella regione
  function prepare() {
    sync();
    const arA = armyOf(ST.A), arB = armyOf(ST.B); if (!arA || !arB) return;
    // niente sfida con una lista oltre i punti consentiti
    for (const ar of [arA, arB]) { const tt = A.armyCost(ar, LISTS).total; if (tt > ar.points) { AP().toast(T("overNoSfida", { t: tt, p: ar.points })); return; } }
    const seed = 1 + Math.floor(Math.random() * 999999); const rnd = SIM().rng(seed * 7 + 3);
    const ini = rollInitiative(arA, arB, rnd);
    if (ST.B.src === "bot") { const pl = botPlan(arB, arA); ST.B.orders = pl.orders; ST.B.posture = pl.posture; }
    // preparazione da regolamento: chi vince l'iniziativa sceglie il ruolo, poi regione, terreni, piano e schieramento a corpi alternati
    ST.prep = { rules: true, seed, ini, region: null, terrain: [], stage: "role", log: [], pick: { A: [], B: [] }, flank: { A: null, B: null },
      off: { A: {}, B: {} }, uoff: { A: {}, B: {} }, goff: { A: {}, B: {} }, coff: { A: {}, B: {} }, fix: ST.camp ? { reg: ST.camp.region, place: ST.camp.title || "" } : null };
    ST.res = null; prepAdvance();
  }
  // l'attaccante ha scelto la regione: il sistema tira i pezzi di terreno di quella regione
  function pickRegion(region) { const P = ST.prep; if (!P) return; P.region = region; P.terrain = BT().makeTerrain(region, 120, 80, SIM().rng(P.seed * 7 + 11)); P.stage = "deploy"; botDefend(P.terrain); }
  // il bot, visto il terreno: un corpo che starebbe sulla difensiva tiene un pezzo di terreno favorevole nella propria metà del tavolo
  function botDefend(terr) {
    if (ST.B.src !== "bot" || !ST.B.orders || !terr || !terr.length) return; const ar = armyOf(ST.B); if (!ar) return; const S = SIM().armyUnits(ar, LISTS, A); const o = ST.B.orders;
    Object.keys(o).filter((k) => /^\d+$/.test(k) && (o[k] === "hold" || o[k] === "cautious")).forEach((ci) => {
      const us = S.units.filter((u) => u.corps === +ci && !u.p.light); if (!us.length) return;
      const good = terr.map((t, i) => ({ t, i, n: us.filter((u) => BT().goodFor(u, t)).length })).filter((x) => x.n * 2 >= us.length && x.t.y + x.t.h / 2 < 44) // metà del bot: in alto
        .sort((a, b) => b.n - a.n || (a.t.t === "hill" ? -1 : 1))[0];
      if (!good || Math.random() < .3) return; o[ci] = "defend"; o.tgt = o.tgt || {}; o.tgt[ci] = good.i; });
  }
  // ======== preparazione della battaglia come da regolamento (pag. 73-80) ========
  // contro il bot o tra due giocatori sullo stesso schermo:
  // iniziativa → chi la vince sceglie se attaccare o difendere e la regione (dalla lista del difensore) → scelta dei terreni
  // (prima il difensore, con il terreno obbligatorio) → piazzamento con 2D6 (settore e bordo), a partire dal difensore → controllo
  // del terreno con 1D6 (prima l'attaccante) → piano: marcia sul fianco e accampamento → schieramento a corpi alternati (prima il difensore)
  // chi gioca su questo schermo: il lato A sempre; il lato B se è un secondo giocatore sullo stesso schermo (non il bot, non l'avversario a distanza)
  const isHuman = (k) => !(ST.prep && ST.prep.auto) && (k === "A" || (ST.B.src !== "bot" && !(ST.prep && ST.prep.remote)));
  const otherOf = (k) => (k === "A" ? "B" : "A");
  // dadi della preparazione: derivati dal seme della partita e dal numero del tiro, uguali (e verificabili) per i due giocatori
  const d6 = () => { const P = ST.prep; P.nd = (P.nd || 0) + 1; const v = 1 + Math.floor(SIM().rng(P.seed * 7919 + P.nd * 104729)() * 6);
    const g = (P.diceG || []).slice(-1)[0]; if (g && g.open) g.v.push(v); return v; };
  // i tiri di ogni azione (di un giocatore o del bot) si mostrano nel vassoio dei dadi
  const rollGroup = (who) => { const P = ST.prep; if (!P) return; P.diceG = (P.diceG || []).filter((g) => g.v.length).slice(-2).map((g) => ({ ...g, open: false })); P.diceG.push({ who, v: [], open: true, n: (P.nd || 0) }); };
  const TW = 120, TH = 80;
  const sideName = (k) => (ST.prep && ST.prep.names ? ST.prep.names[k] : k === "A" ? T("sfSideAShort") : ST.B.src === "bot" ? T("sfBotName") : T("sfSideBShort"));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const terName = (t) => T("ter_" + t);
  const plog = (html) => ST.prep.log.push(html);
  const mixOf = (ar) => { const S = SIM().armyUnits(ar, LISTS, A); const n = Math.max(1, S.units.length);
    return { m: S.units.filter((u) => u.p.mounted).length / n, lf: S.units.filter((u) => !u.p.mounted && ["LI", "LMI", "MI"].includes(u.p.cat)).length / n, S }; };
  const myHalf = (k, t) => (k === "A" ? t.y + t.h / 2 >= TH / 2 : t.y + t.h / 2 < TH / 2); // metà tavolo del giocatore (A in basso)

  // ---- chi deve agire adesso ----
  function prepActor() {
    const P = ST.prep; if (!P || !P.rules) return null;
    if (P.stage === "role" || P.stage === "region") return P.ini.win;
    if (P.stage === "terrPick") return P.pickTurn;
    if (P.stage === "terrPlace") return P.cur && P.cur.side;
    if (P.stage === "terrCtrl") return P.ctrl && P.ctrl.who;
    if (P.stage === "plan") return SIDES.find((k) => !P.planned[k]) || null;
    if (P.stage === "deploy") return P.dep.turn;
    if (P.stage === "dismount") return P.disTurn;
    if (P.stage === "ambush") return P.ambTurn;
    return null;
  }
  if (/[?&]test=1/.test(location.search)) window.__SFIDA_T = { roadOptions, ambHidden, tryCtrl, initCtrl, autoPlaceCorps, ambProblem, ambUnits, buildRoad, chooseRoad, disOptions, render: () => renderSfida(),  deployProblem: (...a) => deployProblem(...a), sideInput: (...a) => sideInput(...a), armyOf: (s) => armyOf(s) };
  // il bot fa le sue mosse finché tocca a lui
  function prepAdvance() { for (let g = 0; g < 200; g++) { const k = prepActor(); if (!k || isHuman(k) || !ST[k] || ST[k].src !== "bot") return; botAct(k); } }

  // ---- 1. ruolo ----
  function setRole(k, role) { const P = ST.prep; P.att = role === "att" ? k : otherOf(k); P.def = otherOf(P.att);
    plog(T("prRoleLog", { n: cap(sideName(k)), r: T(role === "att" ? "prAtt" : "prDef") })); P.stage = "region"; if (P.fix) setRegion(P.fix.reg); }
  // il bot attacca se ha molti montati (vuole spazio e muove per primo), altrimenti difende (sceglie e piazza il terreno per primo)
  const botRole = (k) => (mixOf(armyOf(ST[k])).m >= 0.35 ? "att" : "def");

  // ---- 2. regione: dalla lista del difensore ----
  function setRegion(r) { const P = ST.prep; P.region = r; P.mand = (BT().REGION_TABLE[r] || BT().REGION_TABLE.Pianura).mand;
    plog(T(P.fix ? "prRegionFix" : "prRegionLog", { n: cap(sideName(P.ini.win)), c: esc((P.fix || {}).place || ""), r: esc(T("reg_" + r) || r), t: terName(P.mand) })); P.stage = "terrPick"; P.pickTurn = P.def; P.pick = { A: [], B: [] }; P.vtry = null; }

  // ---- 3. scelta dei terreni: 2-4 a testa, al massimo due uguali (obbligatorio compreso), entro il massimo della regione ----
  const regTable = () => BT().REGION_TABLE[ST.prep.region] || BT().REGION_TABLE.Pianura;
  const WATER = ["river", "coast"], LINEAR = ["river", "coast", "road"]; // fiume o zona costiera (uno solo), strada
  const usedOf = (t) => { const P = ST.prep; const same = (x) => x === t || (WATER.includes(t) && WATER.includes(x)); return [...P.pick.A, ...P.pick.B].filter(same).length + (P.mand === t ? 1 : 0); };
  const mineOf = (k, t) => { const P = ST.prep; return P.pick[k].filter((x) => x === t).length + (k === P.def && P.mand === t ? 1 : 0); };
  function canAdd(k, t) { const P = ST.prep; const mx = regTable().max[t] || 0;
    if (P.pick[k].length >= 4 || usedOf(t) >= mx || mineOf(k, t) >= 2) return false;
    if (t === "village") return k === P.def && !(P.vtry && P.vtry.k === k && P.vtry.r < 4) && !P.pick[k].includes("village"); // solo il difensore, con 4+
    if (WATER.includes(t)) return !(P.wtry && P.wtry[k] && P.wtry[k] < 4); // ognuno ci prova una volta, con 4+ (pag. 74): non è automatico
    return true; }
  function addPick(k, t) { const P = ST.prep; if (!canAdd(k, t)) return false;
    if (t === "village" && !(P.vtry && P.vtry.k === k)) { const r = d6(); P.vtry = { k, r }; plog(T(r >= 4 ? "prVillageOk" : "prVillageKo", { n: cap(sideName(k)), r })); if (r < 4) return false; }
    if (WATER.includes(t) && !(P.wtry && P.wtry[k])) { const r = d6(); P.wtry = { ...(P.wtry || {}), [k]: r }; plog(T(r >= 4 ? "prWaterOk" : "prWaterKo", { n: cap(sideName(k)), t: terName(t), r })); if (r < 4) return false; }
    P.pick[k].push(t); return true; }
  function confirmPick(k) { const P = ST.prep; if (P.pick[k].length < 2) return false;
    plog(T("prPickLog", { n: cap(sideName(k)), l: (k === P.def ? [terName(P.mand) + " (" + T("prMand") + ")"] : []).concat(P.pick[k].map(terName)).join(", ") }));
    if (k === P.def) P.pickTurn = P.att; else { buildQueue(); P.stage = "terrPlace"; nextPiece(); } return true; }
  // il bot: pochi terreni e aperti se ha molti montati, tanti terreni chiusi se ha molta fanteria
  function botPick(k) { const P = ST.prep; const mx = mixOf(armyOf(ST[k])); const want = mx.m >= 0.4 ? 2 : mx.lf >= 0.4 ? 4 : 3;
    const types = Object.keys(regTable().max); const lv = (t) => BT().TERR_LEVEL[t] || 0;
    const score = (t) => (t === "hill" ? .4 : 0) + (lv(t) >= 1 ? mx.lf * 1.5 - mx.m * 1.2 : mx.m) - (t === "imp" || t === "coast" ? .6 : 0) + Math.random() * .3;
    for (let g = 0; g < 12 && P.pick[k].length < want; g++) { const opts = types.filter((t) => canAdd(k, t)).sort((a, b) => score(b) - score(a)); if (!opts.length) break; addPick(k, opts[0]); }
    for (let g = 0; g < 12 && P.pick[k].length < 2; g++) { const opts = types.filter((t) => canAdd(k, t) && t !== "village"); if (!opts.length) break; addPick(k, opts[0]); }
    if (P.pick[k].length < 2) P.pick[k].push(...["rough", "hill"].slice(0, 2 - P.pick[k].length)); confirmPick(k); }

  // ---- 4. piazzamento: obbligatorio e villaggio del difensore, poi a turno a partire dal difensore; 2D6 = settore e bordo ----
  function buildQueue() { const P = ST.prep; const q = [{ side: P.def, t: P.mand, mand: true }];
    const D = P.pick[P.def].slice(), Aa = P.pick[P.att].slice(); const roads = [];
    const take = (arr, side, pred) => { for (let i = arr.length - 1; i >= 0; i--) if (pred(arr[i])) { const t = arr.splice(i, 1)[0]; (t === "road" ? roads : q).push({ side, t }); } };
    take(D, P.def, (t) => WATER.includes(t)); take(Aa, P.att, (t) => WATER.includes(t)); // fiume o zona costiera: lo piazza chi l'ha scelto
    const vi = D.indexOf("village"); if (vi >= 0) { D.splice(vi, 1); q.push({ side: P.def, t: "village" }); }
    take(D, P.def, (t) => t === "road"); take(Aa, P.att, (t) => t === "road"); // la strada sempre per ultima
    while (D.length || Aa.length) { if (D.length) q.push({ side: P.def, t: D.shift() }); if (Aa.length) q.push({ side: P.att, t: Aa.shift() }); }
    q.push(...roads);
    P.queue = q; P.qi = 0; P.reroll = { A: false, B: false }; P.terrain = []; }
  // settori di 10×10 UD: in alto 1-2-3 da sinistra, in basso 6-5-4 (pag. 75)
  // settori numerati come sul tappeto da gioco: 1-2-3 nella metà vicina (in basso, da sinistra), 4-5-6 in quella lontana (4 in alto a destra)
  const sectorRect = (n) => ({ x: [0, 40, 80, 80, 40, 0][n - 1], y: n <= 3 ? 40 : 0, w: 40, h: 40 });
  function placeOk(t, x, y, w, h, skip) { const P = ST.prep;
    if (x < 0 || y < 0 || x + w > TW || y + h > TH) return false;
    return !P.terrain.some((o, i) => i !== skip && o.t !== "road" && x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h); }
  const waterPiece = () => ST.prep.terrain.find((t) => WATER.includes(t.t));
  const touches = (a, b) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
  // fiume: interamente tra 2 e 6 UD da un lato corto; zona costiera: 4 UD lungo un lato corto (pag. 74)
  function waterSpots(c) { const out = [];
    for (const side of ["L", "R"]) { const xs = c.t === "coast" ? [side === "L" ? 0 : TW - c.w] : []; if (c.t === "river") for (let x = 8; x + c.w <= 24; x++) xs.push(side === "L" ? x : TW - x - c.w);
      xs.forEach((x) => { if (placeOk(c.t, x, 0, c.w, TH)) out.push([x, 0, side]); }); }
    return out; }
  function spotsOf(c) { if (c.water) return waterSpots(c); const s = sectorRect(c.sector), out = [];
    // villaggio con un fiume o una costa: obbligatoriamente accanto (pag. 75)
    const wp = c.t === "village" && waterPiece();
    if (wp) { for (let x = 0; x + c.w <= TW; x++) for (let y = 0; y + c.h <= TH; y++) if (touches({ x, y, w: c.w, h: c.h }, wp) && placeOk(c.t, x, y, c.w, c.h)) out.push([x, y]); return out; }
    for (let x = s.x; x + c.w <= s.x + s.w; x++) for (let y = s.y; y + c.h <= s.y + s.h; y++) {
      const edge = x <= 0 || y <= 0 || x + c.w >= TW || y + c.h >= TH, far = x >= 8 && y >= 8 && x + c.w <= TW - 8 && y + c.h <= TH - 8;
      if ((c.edge <= 4 ? edge : far) && placeOk(c.t, x, y, c.w, c.h)) out.push([x, y]); }
    return out; }
  function rollPiece(it) { const P = ST.prep; const sz = BT().SIZE[it.t] || [14, 10];
    if (WATER.includes(it.t)) return { ...it, water: true, w: sz[0], h: TH, sector: 0, edge: 0 };
    const area = P.terrain.filter((t) => !LINEAR.includes(t.t)); // strada, fiume e costa non contano (pag. 75)
    const top = area.filter((t) => t.y + t.h / 2 < TH / 2).length, bot = area.length - top; let sector, forced = false;
    if (Math.abs(top - bot) >= 3) { const d = d6(); const col = d <= 2 ? 0 : d <= 4 ? 1 : 2; sector = top > bot ? [1, 2, 3][col] : [6, 5, 4][col]; forced = true; } // metà con meno terreni
    else sector = d6();
    if (it.t === "imp") for (let g = 0; g < 30 && (sector === 2 || sector === 5); g++) sector = d6(); // l'intransitabile non va nei settori centrali
    const edge = d6(); return { ...it, sector, edge, forced, w: sz[0], h: sz[1] }; }
  function nextPiece() { const P = ST.prep;
    for (let g = 0; g < 40; g++) {
      if (P.qi >= P.queue.length) { P.cur = null; initCtrl(); return; }
      if (P.queue[P.qi].t === "road") { if (!buildRoad(P.queue[P.qi])) return; P.qi++; continue; }
      const q0 = P.queue[P.qi];
      if (P.rules && isHuman(q0.side) && !WATER.includes(q0.t) && P.rolledQi !== P.qi) { P.cur = { t: q0.t, side: q0.side, mand: q0.mand, await: true }; return; } // tocca al giocatore tirare i dadi
      let c = rollPiece(q0);
      if (c.water) { if (!waterSpots(c).length) { plog(T("prRemoved", { t: terName(c.t) })); P.qi++; continue; } P.cur = c; return; }
      if (!spotsOf(c).length && !spotsOf({ ...c, w: c.h, h: c.w }).length) {
        plog(T("prNoRoom", { n: cap(sideName(c.side)), t: terName(c.t), s: c.sector }));
        if (!P.reroll[c.side]) { P.reroll[c.side] = true; c = rollPiece(P.queue[P.qi]); plog(T("prReroll", { s: c.sector, e: c.edge })); }
        if (!spotsOf(c).length && !spotsOf({ ...c, w: c.h, h: c.w }).length) { plog(T("prRemoved", { t: terName(c.t) })); P.qi++; continue; } }
      if (!spotsOf(c).length) { const w = c.w; c.w = c.h; c.h = w; }
      P.cur = c; return; } }
  function placePiece(x, y) { const P = ST.prep, c = P.cur; if (!c || !placeOk(c.t, x, y, c.w, c.h)) return false;
    if (c.water) { const d = c.t === "river" ? d6() : null; const lv = c.t === "coast" ? 3 : d === 1 ? 0 : d <= 3 ? 1 : d <= 5 ? 2 : 3;
      P.terrain.push({ t: c.t, x, y: 0, w: c.w, h: TH, lv, by: c.side, mand: false });
      plog(T(c.t === "river" ? "prRiverLog" : "prCoastLog", { n: cap(sideName(c.side)), l: pieceLetter(P.terrain.length - 1), s: T(x < TW / 2 ? "prLeft" : "prRight"), d, r: T("prRiverLv_" + lv) }));
      P.qi++; nextPiece(); return true; }
    P.terrain.push({ t: c.t, x, y, w: c.w, h: c.h, by: c.side, mand: !!c.mand });
    plog(T("prPlaced", { n: cap(sideName(c.side)), t: terName(c.t), l: pieceLetter(P.terrain.length - 1), s: c.sector, e: T(c.edge <= 4 ? "prEdgeTouch" : "prEdgeFar"), d: c.edge, f: c.forced ? " " + T("prForced") : "" }));
    P.qi++; nextPiece(); return true; }
  // dal punto toccato: la posizione valida più vicina nel settore
  function snapPiece(cx, cy) { const c = ST.prep.cur; const sp = spotsOf(c); if (!sp.length) return null; const tx = cx - c.w / 2, ty = c.water ? 0 : cy - c.h / 2;
    return sp.reduce((b, p) => { const d = (p[0] - tx) ** 2 + (p[1] - ty) ** 2; return !b || d < b.d ? { p, d } : b; }, null).p; }
  function rotatePiece() { const c = ST.prep.cur; if (!c || c.water) return false; const r = { ...c, w: c.h, h: c.w }; if (spotsOf(r).length) { c.w = r.w; c.h = r.h; return true; } return false; }
  function botPlace() { if (ST.prep.cur && ST.prep.cur.road) return chooseRoad(Math.floor(Math.random() * ST.prep.cur.road.opts.length)); const sp = spotsOf(ST.prep.cur); const p = sp[Math.floor(Math.random() * sp.length)]; placePiece(p[0], p[1]); }

  // strada: per ultima; 2D6 indicano i settori di cui collega i bordi del tavolo (pag. 75); il percorso lo traccia il sistema,
  // dritto o con una curva per tornante, largo 3/4 di UD; dove incrocia il fiume c'è un ponte
  // la strada: i dadi danno i due estremi; se non sono sulla stessa colonna chi l'ha scelta decide dove passa la curva (in alto, a metà o in basso)
  // ---- strada (regolamento p. 75): unisce i bordi del tavolo dei due settori tirati con 2D6, dritta o con una sola curva,
  // lunga da 10 a 30 UD e mai lungo un bordo a meno di 2 UD. Settori: 1-2-3 metà vicina da sinistra, 6-5-4 metà lontana.
  const ROAD_W = 3;
  const SEC_COL = (n) => [0, 1, 2, 2, 1, 0][n - 1], SEC_HALF = (n) => (n <= 3 ? 1 : 0); // colonna 0-2, metà 1 = vicina (y 40-80)
  const SEC_EDGES = (n) => [["S", "W"], ["S"], ["S", "E"], ["N", "E"], ["N"], ["N", "W"]][n - 1];
  const vseg = (x, ya, yb) => ({ x: x - ROAD_W / 2, y: Math.min(ya, yb), w: ROAD_W, h: Math.abs(yb - ya) });
  const hseg = (y, xa, xb) => ({ x: Math.min(xa, xb) - ROAD_W / 2, y: y - ROAD_W / 2, w: Math.abs(xb - xa) + ROAD_W, h: ROAD_W });
  function roadOptions(a, b) { const out = [], cx = (n) => 20 + 40 * SEC_COL(n), cy = (n) => 20 + 40 * SEC_HALF(n);
    const long = (e) => e === "S" || e === "N", ey = (e) => (e === "S" ? TH : 0), ex = (e) => (e === "W" ? 0 : TW);
    for (const e1 of SEC_EDGES(a)) for (const e2 of SEC_EDGES(b)) {
      if (e1 === e2) continue; let segs = null, kind = "";
      if (long(e1) && long(e2)) { if (SEC_COL(a) === SEC_COL(b)) { segs = [vseg(cx(a), ey(e1), ey(e2))]; kind = "straight"; } }
      else if (!long(e1) && !long(e2)) { if (SEC_HALF(a) === SEC_HALF(b)) { segs = [hseg(cy(a), ex(e1), ex(e2))]; kind = "straight"; } }
      else { const [L, Ls, S, Ss] = long(e1) ? [e1, a, e2, b] : [e2, b, e1, a]; const x = cx(Ls), y = cy(Ss);
        segs = [vseg(x, ey(L), y), hseg(y, x, ex(S))]; kind = "bend"; }
      if (segs) { const len = segs.reduce((t, g) => t + Math.max(g.w, g.h) - ROAD_W, 0) + (segs.length > 1 ? ROAD_W : 0);
        const key = JSON.stringify(segs); if (len >= 40 && len <= 120 && !out.some((o) => o.key === key)) out.push({ kind, segs, key, len: Math.round(len / 4) }); } // 10-30 UD
      if (kind !== "straight") { // strada dritta in diagonale tra i due bordi
        const pt = (e, n) => (long(e) ? [cx(n), ey(e)] : [ex(e), cy(n)]); const [p1, p2] = [pt(e1, a), pt(e2, b)];
        const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (len < 40 || len > 120) continue;
        const dsegs = diagSegs(p1, p2), key = JSON.stringify([p1, p2]);
        if (!out.some((o) => o.key === key)) out.push({ kind: "straight", segs: dsegs, path: [p1, p2], key, len: Math.round(len / 4) }); }
    }
    return out.sort((p, q) => (p.kind === "straight" ? 0 : 1) - (q.kind === "straight" ? 0 : 1)).map(({ kind, segs, len, path }) => (path ? { kind, segs, len, path } : { kind, segs, len })); }
  // strada in diagonale: per il motore è una scala di piccoli rettangoli lungo la linea, per il disegno una linea
  function diagSegs(p1, p2) { const dx = p2[0] - p1[0], dy = p2[1] - p1[1], n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2)), out = [];
    for (let i = 0; i < n; i++) { const xa = p1[0] + dx * i / n, xb = p1[0] + dx * (i + 1) / n, ya = p1[1] + dy * i / n, yb = p1[1] + dy * (i + 1) / n;
      const x = Math.min(xa, xb) - ROAD_W / 2, y = Math.min(ya, yb) - ROAD_W / 2;
      out.push({ x: +x.toFixed(2), y: +y.toFixed(2), w: +(Math.abs(xb - xa) + ROAD_W).toFixed(2), h: +(Math.abs(yb - ya) + ROAD_W).toFixed(2) }); }
    return out; }
  function buildRoad(it) { const P = ST.prep; const a = d6(); let b = d6(); const same = a === b;
    if (same) b = { 1: 4, 2: 5, 3: 6, 4: 1, 5: 2, 6: 3 }[a]; // stesso settore: si sceglie un altro settore (qui quello opposto)
    let opts = roadOptions(a, b); if (!opts.length) opts = roadOptions(a, { 1: 4, 2: 5, 3: 6, 4: 1, 5: 2, 6: 3 }[a]);
    const r = { a, b, same, opts };
    if (opts.length > 1 && P.rules && isHuman(it.side)) { P.cur = { t: "road", side: it.side, road: r }; return false; }
    finishRoad(it.side, r, Math.floor(Math.random() * opts.length)); return true; }
  function finishRoad(side, r, oi) { const P = ST.prep; const o = r.opts[oi] || r.opts[0]; if (!o) return; const segs = o.segs.map((g) => ({ ...g }));
    const bx = Math.min(...segs.map((q) => q.x)), by = Math.min(...segs.map((q) => q.y)), bw = Math.max(...segs.map((q) => q.x + q.w)) - bx, bh = Math.max(...segs.map((q) => q.y + q.h)) - by;
    P.terrain.push({ t: "road", x: bx, y: by, w: bw, h: bh, segs, ...(o.path ? { path: o.path.map((q) => [...q]) } : {}), by: side, mand: false });
    plog(T("prRoadLog", { n: cap(sideName(side)), l: pieceLetter(P.terrain.length - 1), a: r.a, b: r.same ? r.b + " (" + T("prRoadSame") + ")" : r.b })); }
  function chooseRoad(oi) { const P = ST.prep; const c = P.cur; if (!c || !c.road) return; P.cur = null; finishRoad(c.side, c.road, oi); P.qi++; nextPiece(); }

  // ---- 5. controllo del terreno: chi ha scelto 2 terreni ha 2 tentativi, chi ne ha scelti 3 uno; prima l'attaccante ----
  function initCtrl() { const P = ST.prep; const n = (k) => ({ 2: 2, 3: 1 })[P.pick[k].length] || 0;
    // stratega (pag. 76): un tentativo in più oppure, una sola volta, ripetere un tiro fallito
    const strat = (k) => { const ar = armyOf(ST[k]); return !!(ar && ar.corps[0] && ar.corps[0].general && ar.corps[0].general.quality === "Stratega" && n(k) > 0); };
    P.ctrl = { order: [P.att, P.def], i: 0, left: { [P.att]: n(P.att) + (strat(P.att) ? 1 : 0), [P.def]: n(P.def) + (strat(P.def) ? 1 : 0) }, base: { [P.att]: n(P.att), [P.def]: n(P.def) },
      strat: { [P.att]: strat(P.att), [P.def]: strat(P.def) }, tried: { A: [], B: [] }, removed: { A: false, B: false }, pend: null, who: null };
    P.stage = "terrCtrl"; nextCtrl(); }
  function nextCtrl() { const P = ST.prep, C = P.ctrl; C.pend = null;
    while (C.i < 2 && !(C.left[C.order[C.i]] > 0)) C.i++;
    if (C.i >= 2) { C.who = null; startPlan(); return; } C.who = C.order[C.i]; }
  function skipCtrl() { const C = ST.prep.ctrl; C.left[C.who] = 0; nextCtrl(); }
  // tenta di controllare il terreno i: 1-2 resta; 3-4 si sposta fino a 4 UD; 5 fino a 6 UD o si ruota (l'intransitabile si può togliere);
  // 6 come 5 e si può anche togliere (non l'obbligatorio, e solo se nessun altro pezzo è già stato tolto così)
  function tryCtrl(i) { const P = ST.prep, C = P.ctrl, k = C.who, t = P.terrain[i]; if (!t || C.pend || t.t === "village" || LINEAR.includes(t.t) || C.tried[k].includes(i)) return false;
    C.tried[k].push(i); C.left[k]--; if (C.strat && C.tried[k].length > C.base[k]) C.strat[k] = false; // il tentativo in più dello stratega
    return ctrlResolve(i, d6()); }
  function ctrlReroll() { const P = ST.prep, C = P.ctrl, k = C.who; if (!C.pend || !C.pend.fail || !C.strat[k]) return false;
    C.strat[k] = false; C.left[k] = Math.max(0, C.left[k] - 1); const i = C.pend.i; C.pend = null; plog(T("prCtrlReroll", { n: cap(sideName(k)) })); return ctrlResolve(i, d6()); }
  function ctrlResolve(i, r) { const P = ST.prep, C = P.ctrl, k = C.who, t = P.terrain[i]; const imp = t.t === "imp";
    const pend = { i, r, move: imp ? 0 : r >= 5 ? 24 : r >= 3 ? 16 : 0, rot: !imp && r >= 5, rem: (imp && r >= 5) || (r === 6 && !t.mand && !C.removed.A && !C.removed.B) };
    plog(T("prCtrlRoll", { n: cap(sideName(k)), l: pieceLetter(i), t: terName(t.t), r }) + " " + T(r <= 2 ? "prCtrl12" : r <= 4 ? "prCtrl34" : r === 5 ? "prCtrl5" : "prCtrl6"));
    if (!pend.move && !pend.rot && !pend.rem) { if (C.strat && C.strat[k]) { C.pend = { i, r, fail: true }; return true; } nextCtrlIfDone(); return true; }
    C.pend = pend; return true; }
  function nextCtrlIfDone() { const C = ST.prep.ctrl; C.pend = null; if (!(C.left[C.who] > 0)) { C.i++; nextCtrl(); } }
  function ctrlMove(cx, cy) { const P = ST.prep, C = P.ctrl, p = C.pend; if (!p || !p.move) return false; const t = P.terrain[p.i];
    let dx = cx - (t.x + t.w / 2), dy = cy - (t.y + t.h / 2); const d = Math.hypot(dx, dy); if (d > p.move) { dx *= p.move / d; dy *= p.move / d; }
    let ok = null; for (let f = 1; f >= 0; f -= .05) { const x = Math.round(t.x + dx * f), y = Math.round(t.y + dy * f); if (placeOk(t.t, x, y, t.w, t.h, p.i)) { ok = [x, y]; break; } }
    if (!ok || (ok[0] === t.x && ok[1] === t.y)) return false; t.x = ok[0]; t.y = ok[1];
    plog(T("prCtrlMoved", { l: pieceLetter(p.i), d: String(Math.round(Math.hypot(dx, dy) / 4 * 10) / 10).replace(".", ",") })); nextCtrlIfDone(); return true; }
  function ctrlRotate() { const P = ST.prep, p = P.ctrl.pend; if (!p || !p.rot) return false; const t = P.terrain[p.i];
    const x = Math.round(t.x + t.w / 2 - t.h / 2), y = Math.round(t.y + t.h / 2 - t.w / 2); const nx = Math.max(0, Math.min(TW - t.h, x)), ny = Math.max(0, Math.min(TH - t.w, y));
    if (!placeOk(t.t, nx, ny, t.h, t.w, p.i)) return false; const w = t.w; t.w = t.h; t.h = w; t.x = nx; t.y = ny; plog(T("prCtrlRotated", { l: pieceLetter(p.i) })); nextCtrlIfDone(); return true; }
  function ctrlRemove() { const P = ST.prep, C = P.ctrl, p = C.pend; if (!p || !p.rem) return false; const t = P.terrain[p.i];
    if (t.t !== "imp") C.removed[C.who] = true; plog(T("prCtrlRemoved", { l: pieceLetter(p.i), t: terName(t.t) }));
    P.terrain.splice(p.i, 1); ["A", "B"].forEach((k) => { C.tried[k] = C.tried[k].filter((j) => j !== p.i).map((j) => (j > p.i ? j - 1 : j)); }); nextCtrlIfDone(); return true; }
  function ctrlKeep() { const P = ST.prep; if (!P.ctrl.pend) return; plog(T("prCtrlKept", { l: pieceLetter(P.ctrl.pend.i) })); nextCtrlIfDone(); }
  // il bot sposta o toglie i terreni che danno fastidio al suo esercito (chiusi se ha molti montati), soprattutto nella sua metà
  function botCtrl(k) { const P = ST.prep, C = P.ctrl; const mx = mixOf(armyOf(ST[k]));
    if (C.pend && C.pend.fail) { ctrlReroll(); return; }
    if (C.pend) { const p = C.pend; const t = P.terrain[p.i];
      if (p.rem) { ctrlRemove(); return; }
      if (p.move) { const dirY = k === "A" ? -1 : 1, dirX = t.x + t.w / 2 < TW / 2 ? -1 : 1; // lontano dalla propria metà o verso il bordo laterale
        if (!ctrlMove(t.x + t.w / 2 + dirX * p.move * .5, t.y + t.h / 2 + dirY * p.move) && !ctrlMove(t.x + t.w / 2 + dirX * p.move, t.y + t.h / 2)) ctrlKeep(); return; }
      ctrlKeep(); return; }
    const harm = (t) => { const lv = BT().TERR_LEVEL[t.t] || 0; const base = lv >= 1 ? mx.m * 1.5 - mx.lf : 0; return base * (myHalf(k, t) ? 1 : .5) + (t.t === "imp" ? .3 : 0); };
    const cand = P.terrain.map((t, i) => ({ t, i, h: harm(t) })).filter((x) => x.t.t !== "village" && !LINEAR.includes(x.t.t) && !C.tried[k].includes(x.i) && x.h > .3).sort((a, b) => b.h - a.h)[0];
    if (!cand) { skipCtrl(); return; } tryCtrl(cand.i); }

  // ---- 6. piano di battaglia: marcia sul fianco (un corpo, non quello del generale in capo, senza carri né artiglieria) e accampamento ----
  const flankOk = (ar, ci) => { if (!ci || !ar.corps[ci] || !nUnits(ar.corps[ci])) return false; const S = SIM().armyUnits(ar, LISTS, A);
    const us = S.units.filter((u) => u.corps === ci); return us.length > 0 && !us.some((u) => ["Art", "SCh", "WWg", "Ct", "HCh"].includes(u.p.cat)); };
  // accampamento in terreno aperto: se la posizione predefinita cade su un terreno, il primo punto libero lungo il bordo (pag. 76)
  function fixCamp(k) { const P = ST.prep; P.coff[k] = P.coff[k] || {}; const bad = () => ["sfDepCampTerr", "sfDepCamp"].includes(deployProblem(k)); if (!bad()) return;
    for (const dy of [0, -8, -16]) for (let i = 0; i <= 30; i++) { const dx = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 4; P.coff[k].c = { dx, dy }; if (!bad()) return; }
    P.coff[k].c = { dx: 0, dy: 0 }; }
  function startPlan() { const P = ST.prep; P.stage = "plan"; P.planned = { A: false, B: false }; P.flank = { A: null, B: null }; P.dep = null; if (!P.auto) SIDES.forEach(fixCamp); }
  function setPlan(k, flank) { const P = ST.prep; P.flank[k] = flank && flank.ci != null ? flank : null; P.planned[k] = true;
    if (SIDES.every((s) => P.planned[s])) startAmbush(); }
  function botFlank(k) { const ar = armyOf(ST[k]); const S = SIM().armyUnits(ar, LISTS, A); if (ar.corps.length < 3 || Math.random() < .55) return null;
    const c = ar.corps.map((c, ci) => ci).filter((ci) => flankOk(ar, ci)).map((ci) => { const us = S.units.filter((u) => u.corps === ci); return { ci, m: us.filter((u) => u.p.mounted).length / us.length, n: us.length }; })
      .filter((x) => x.m >= .8 && x.n <= S.units.length * .4).sort((a, b) => b.m - a.m)[0];
    return c ? { ci: c.ci, side: Math.random() < .5 ? "L" : "R" } : null; }

  // ---- 7. imboscate (pag. 77-78): segnalini di 1 UD prima dello schieramento, prima il difensore ----
  // fino a 4 unità di un corpo per segnalino (non artiglieria, carri falcati, carriaggi), oppure un'esca vuota;
  // il segnalino sta interamente in un terreno che permette l'imboscata, entro 5 UD dal proprio bordo (7 UD con sole truppe leggere);
  // il difensore anche fino a metà tavolo nei settori laterali. Contenuto segreto; i segnalini si vedono.
  const AMB_ALL = { wood: 1, plant: 1, gully: 1, village: 1 }, AMB_LI = { marsh: 1, field: 1, rough: 1, dunes: 1 };
  // tabella dei terreni (p. 72): bosco tutti; piantagione, gola e villaggio tutti tranne elefanti; macchia, campi, palude e dune solo fanteria leggera
  const ambTerrOk = (t, us) => !!(AMB_ALL[t.t] && !us.some((u) => u.p.cat === "El" && t.t !== "wood"))
    || !!(AMB_LI[t.t] && us.every((u) => u.p.cat === "LI"));
  // collina: imboscata dietro la linea dell'orizzonte (collina ripida anche dietro la cresta), cioè nella metà della collina lontana dal nemico
  const ambOnHillOk = (t, x, y) => (t.t === "hill" || t.t === "hillS") && y >= t.y + t.h / 2;
  const ambMax = (k) => { const ar = armyOf(ST[k]); return ar && ar.corps[0] && ar.corps[0].general && ar.corps[0].general.quality === "Stratega" ? 3 : 2; };
  const ownTerr = (k) => (ST.prep.terrain || []).map((t) => (k === "A" ? t : { ...t, x: TW - t.x - t.w, y: TH - t.y - t.h }));
  const ambKeysOf = (k) => ((ST.prep.ambKeys || {})[k] || []).flat();
  const inAmb = (k, key) => ambKeysOf(k).includes(key);
  function ambUnits(k) { const ar = armyOf(ST[k]); return sideInput(ar, {}, {}).S.units.filter((u) => !["Art", "SCh", "WWg"].includes(u.p.cat) && !(ST.prep.flank[k] && ST.prep.flank[k].ci === u.ci)); }
  // posizione (dal proprio bordo) valida per un segnalino con queste unità; null se nessuna
  function ambProblem(k, x, y, keys) { const P = ST.prep; const us = ambUnits(k).filter((u) => keys.includes(u.key));
    if (keys.length > 4) return "prAmbMax4"; if (new Set(us.map((u) => u.ci)).size > 1) return "prAmbOneCorps";
    const light = us.length && us.every((u) => u.p.light); const lat = k === P.def && y >= 40 && (x + BW <= 40 || x >= 80);
    if (!(y >= (light ? 52 : 60) || lat) || x < 0 || x + BW > TW || y + BW > TH) return "prAmbZone";
    // la strada non conta: il segnalino può stare su una strada che attraversa un terreno adatto (errata 2024)
    const ts = ownTerr(k).filter((t) => t.t !== "road" && x >= t.x && y >= t.y && x + BW <= t.x + t.w && y + BW <= t.y + t.h);
    if (!ts.some((t) => ambTerrOk(t, us) || ambOnHillOk(t, x, y)) && !ambHidden(k, x, y)) return "prAmbTerr";
    if ((P.amb[k] || []).some((m) => Math.abs(m.x - x) < BW && Math.abs(m.y - y) < BW)) return "prAmbOverlap";
    return null; }
  const BW = 4;
  // imboscata dietro un bosco, una piantagione, un villaggio o una collina (pag. 77): il segnalino deve essere fuori dalla vista
  // del nemico da qualunque punto della sua zona di schieramento, compresa la sua area delle imboscate
  const LOS_BLOCK = ["wood", "plant", "village", "hill", "hillS"];
  const segHits = (x1, y1, x2, y2, r) => { let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
    for (const [p, q] of [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]) {
      if (Math.abs(p) < 1e-9) { if (q <= 0) return false; continue; } const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    return t1 - t0 > 1e-3; };
  function ambHidden(k, x, y) { const P = ST.prep; const bl = ownTerr(k).filter((t) => LOS_BLOCK.includes(t.t)); if (!bl.length) return false;
    if (bl.some((t) => x < t.x + t.w && t.x < x + BW && y < t.y + t.h && t.y < y + BW)) return false; // dentro il terreno vale l'altra regola
    // punti di osservazione: il fronte della zona nemica (7 UD dal bordo) e, se il nemico difende, i settori laterali fino a metà tavolo
    const eye = []; for (let ex = 0; ex <= TW; ex += 2) eye.push([ex, 28]); for (let ey = 0; ey <= 28; ey += 4) eye.push([0, ey], [TW, ey]);
    if (otherOf(k) === P.def) for (let ex = 0; ex <= TW; ex += 2) if (ex <= 40 || ex >= 80) eye.push([ex, 40]);
    const corners = [[x, y], [x + BW, y], [x, y + BW], [x + BW, y + BW], [x + BW / 2, y + BW / 2]];
    return eye.every(([ex, ey]) => corners.every(([cx, cy]) => bl.some((t) => segHits(ex, ey, cx, cy, t)))); }
  function startAmbush() { const P = ST.prep; P.stage = "ambush"; P.amb = { A: [], B: [] }; P.ambKeys = P.ambKeys || { A: [], B: [] }; P.ambDone = { A: false, B: false }; P.ambTurn = P.def; P.ambPend = null; nextAmb(); }
  function nextAmb() { const P = ST.prep; if (P.ambDone[P.ambTurn]) P.ambTurn = otherOf(P.ambTurn); if (P.ambDone.A && P.ambDone.B) { P.ambTurn = null; startDeploy(); } }
  function addAmb(k, x, y, keys) { const P = ST.prep; const bad = ambProblem(k, x, y, keys); if (bad) return bad; if (P.amb[k].length >= ambMax(k)) return "prAmbMaxN";
    P.amb[k].push({ x, y, behind: !ownTerr(k).some((t) => t.t !== "road" && t.t !== "hill" && t.t !== "hillS" && x >= t.x && y >= t.y && x + BW <= t.x + t.w && y + BW <= t.y + t.h) }); P.ambKeys[k] = P.ambKeys[k] || []; P.ambKeys[k].push(keys.slice()); return null; }
  function doneAmb(k) { const P = ST.prep; P.ambDone[k] = true; P.ambPend = null; plog(T("prAmbLog", { n: cap(sideName(k)), c: P.amb[k].length })); P.ambTurn = otherOf(k); nextAmb(); }
  // il bot: le sue truppe leggere in un terreno adatto vicino al proprio bordo, a volte con un'esca
  function botAmbush(k) { const P = ST.prep; const us = ambUnits(k); const byCorps = {}; us.filter((u) => u.p.cat === "LI").forEach((u) => { (byCorps[u.ci] = byCorps[u.ci] || []).push(u); });
    const grp = Object.values(byCorps).sort((a, b) => b.length - a.length)[0]; const spots = [];
    ownTerr(k).forEach((t) => { for (let x = Math.ceil(t.x); x + BW <= t.x + t.w; x += 2) for (let y = Math.ceil(t.y); y + BW <= t.y + t.h; y += 2) spots.push([x, y]); });
    if (grp && Math.random() < .7) { const keys = grp.slice(0, Math.min(3, grp.length)).map((u) => u.key); const ok = spots.filter(([x, y]) => !ambProblem(k, x, y, keys)); if (ok.length) { const [x, y] = ok[Math.floor(Math.random() * ok.length)]; addAmb(k, x, y, keys); } }
    if (Math.random() < .4) { const ok = spots.filter(([x, y]) => !ambProblem(k, x, y, [])); if (ok.length) { const [x, y] = ok[Math.floor(Math.random() * ok.length)]; addAmb(k, x, y, []); } }
    doneAmb(k); }
  // ---- 7. schieramento a corpi alternati, a partire dal difensore ----
  // corpi ancora da schierare: li calcola solo chi li possiede (conosce la propria marcia sul fianco, che resta segreta)
  const leftOf = (k) => { const P = ST.prep, ar = armyOf(ST[k]); const S = sideInput(ar, {}, {}).S;
    return ar.corps.map((c, ci) => ci).filter((ci) => nUnits(ar.corps[ci]) && !(P.flank[k] && P.flank[k].ci === ci) && S.units.some((u) => u.corps === ci && !inAmb(k, u.key))); };
  function ensureDeployTurn() { const P = ST.prep, D = P && P.dep; if (!D || P.stage !== "deploy" || !D.turn) return; const k = D.turn;
    if (!(isHuman(k) || ST[k].src === "bot")) return; if (D.left[k] == null) D.left[k] = leftOf(k);
    if (!D.left[k].length) { D.turn = D.left[otherOf(k)] && !D.left[otherOf(k)].length ? null : otherOf(k); if (!D.turn) { plog(T("prAllDeployed")); startDismount(); } return; }
    if (D.cur == null || !D.left[k].includes(D.cur)) { D.cur = D.left[k][0]; autoPlaceCorps(k, D.cur); } }
  function startDeploy() { const P = ST.prep;
    P.dep = { turn: P.def, done: { A: [], B: [] }, left: { A: null, B: null }, cur: null }; P.stage = "deploy"; ensureDeployTurn();
    if (ST.B.src === "bot" && ST.B.orders) { botDefend(P.terrain); if (P.flank.B) ST.B.orders[P.flank.B.ci] = "attack"; }
    plog(T(P.flank.A || P.flank.B ? "prPlanFlank" : "prPlanDone")); }
  function corpsDone(k) { const P = ST.prep, D = P.dep; const ci = D.cur; if (ci == null) return;
    D.done[k].push(ci); D.left[k] = D.left[k].filter((x) => x !== ci); plog(T("prDeployed", { n: cap(sideName(k)), c: esc(corpsName(armyOf(ST[k]), ci)) }));
    const o = otherOf(k); D.turn = D.left[o] == null || D.left[o].length ? o : D.left[k].length ? k : null; D.cur = null;
    if (!D.turn) { plog(T("prAllDeployed")); startDismount(); } else ensureDeployTurn(); }
  // il corpo che entra nello schieramento si dispone da solo nel primo spazio libero della linea, vicino al suo posto naturale:
  // fanteria e cavalleria non leggere sulla linea (a 4 UD o più dai bordi laterali), le truppe leggere davanti
  function autoPlaceCorps(k, ci) { const P = ST.prep; const ar = armyOf(ST[k]); P.uoff[k] = P.uoff[k] || {}; P.off[k] = P.off[k] || {};
    const inp = sideInput(ar, P.off[k], P.uoff[k]); const mine = inp.S.units.filter((u) => u.ci === ci && !inAmb(k, u.key)); if (!mine.length) return;
    const busy = inp.S.units.filter((u) => u.ci !== ci && P.dep.done[k].includes(u.ci)).map((u) => inp.place[u.key]).filter(Boolean).map((p) => [p.x - .5, p.x + 4.5])
      .concat((P.terrain || []).filter((t) => (t.t === "river" && t.lv > 0) || t.t === "coast" || t.t === "imp").map((t) => (k === "A" ? t : { x: 120 - t.x - t.w, y: 80 - t.y - t.h, w: t.w, h: t.h })).filter((t) => t.y + t.h > ZLIGHT).map((t) => [t.x - .5, t.x + t.w + .5]));
    const main = mine.filter((u) => !isLightIt(u.it)), light = mine.filter((u) => isLightIt(u.it));
    // artiglieria pesante: il corpo evita anche i terreni non aperti che toccano la sua linea (errata 2024)
    if (main.some((u) => u.p.cat === "Art" && !u.p.light)) (P.terrain || []).filter((t) => t.t !== "road" && BT().LV(t) > 0).map((t) => (k === "A" ? t : { x: 120 - t.x - t.w, y: 80 - t.y - t.h, w: t.w, h: t.h }))
      .filter((t) => t.y + t.h > ZMAIN).forEach((t) => busy.push([t.x - .5, t.x + t.w + .5]));
    const pref = mine.reduce((a, u) => a + (inp.raw[u.key] ? inp.raw[u.key].x : 60), 0) / mine.length; const lo = main.length ? 16 : 0;
    // la linea più larga che trova posto; se non c'è spazio, su più file
    let best = null, perRow = 1, lightRow = light.length;
    for (let pr = Math.max(1, Math.min(main.length || 1, 22)); pr >= 1 && best == null; pr--) {
      const lr = Math.max(1, Math.min(light.length, Math.max(pr, Math.ceil(light.length / 2)))); const w = Math.max(main.length ? pr : 0, light.length ? lr : 0) * 4; const hi = (main.length ? 104 : 120) - w;
      for (let x = lo; x <= hi; x += 1) { if (busy.some(([a, b]) => x < b && a < x + w)) continue; if (best == null || Math.abs(x + w / 2 - pref) < Math.abs(best + w / 2 - pref)) best = x; }
      perRow = pr; lightRow = lr; }
    if (best == null) best = lo;
    const set = (u, x, y) => { const r = inp.raw[u.key] || { x, y }; P.uoff[k][u.key] = { dx: x - r.x, dy: y - r.y }; }; delete P.off[k][ci];
    const dMax = Math.max(1.5, ...main.map((u) => u.d)); main.forEach((u, i) => { const row = Math.floor(i / perRow), col = i % perRow; set(u, best + col * 4, ZMAIN + row * (dMax + .5)); });
    const dL = Math.max(1, ...light.map((u) => u.d)); light.forEach((u, i) => { const row = Math.floor(i / lightRow), col = i % lightRow; set(u, best + col * 4, Math.max(ZLIGHT, ZMAIN - (row + 1) * (dL + .3))); }); }

  // ---- 8. truppe smontate (pag. 21): a schieramento finito decide prima il difensore, poi l'attaccante ----
  // si può smontare se il nemico ha schierato elefanti, carri da guerra o unità con pali (non contano marce sul fianco e imboscate);
  // i cavalieri anche quando la lista prevede che smontino
  function disOptions(k) { const P = ST.prep, o = otherOf(k); const ar = armyOf(ST[k]), oa = armyOf(ST[o]); if (!ar || !oa) return [];
    const onTab = (kk, u) => corpsVisible(kk, u.ci) && !(P.flank && P.flank[kk] && P.flank[kk].ci === u.ci);
    const foes = sideInput(oa, P.off[o], P.uoff[o]).S.units.filter((u) => onTab(o, u) && !inAmb(o, u.key));
    const trig = foes.some((u) => u.p.cat === "El" || u.p.cat === "WWg" || u.p.stakes);
    const knOk = /smont/i.test(JSON.stringify(LISTS[ar.list] || {}));
    const fl = (u) => !!(P.flank && P.flank[k] && P.flank[k].ci === u.ci);
    return sideInput(ar, P.off[k], P.uoff[k]).S.units.filter((u) => (onTab(k, u) || fl(u)) && !inAmb(k, u.key) && BT().dismountOf(u.p) && (trig || (u.p.cat === "Kn" && knOk)))
      .map((u) => ({ key: u.key, ci: u.ci, name: troopLabel(u) + (fl(u) ? " — " + T("prDisFlank") : ""), to: BT().dismountOf(u.p) })); }
  const troopLabel = (u) => (AP().troopName ? AP().troopName(u.it) : u.label || u.p.type);
  function startDismount() { const P = ST.prep; P.stage = "dismount"; P.dis = { A: [], B: [] }; P.disDone = { A: false, B: false }; P.disTurn = P.def; nextDis(); }
  function nextDis() { const P = ST.prep;
    for (let g = 0; g < 3; g++) { const k = P.disTurn; if (!k) break; if (P.disDone[k]) { P.disTurn = P.disDone[otherOf(k)] ? null : otherOf(k); continue; }
      // chi non ha nessuna truppa da smontare passa da solo (se l'avversario è a distanza, lo decide il suo schermo)
      if ((isHuman(k) || ST[k].src === "bot") && !disOptions(k).length) { P.disDone[k] = true; continue; } break; }
    if (!P.disTurn || (P.disDone.A && P.disDone.B)) { P.disTurn = null; P.stage = "strategy"; } }
  function confirmDis(k, keys) { const P = ST.prep; const opts = disOptions(k); P.dis[k] = keys.filter((x) => opts.some((o) => o.key === x)); P.disDone[k] = true;
    const names = [...new Set(opts.filter((o) => P.dis[k].includes(o.key)).map((o) => o.name))];
    plog(names.length ? T("prDisLog", { n: cap(sideName(k)), c: P.dis[k].length, l: esc(names.join(", ")) }) : T("prDisNone", { n: cap(sideName(k)) }));
    P.disTurn = otherOf(k); nextDis(); }
  // il bot fa smontare cavalieri e cavalleria pesante davanti agli elefanti o ai pali (dove a cavallo soffrono di più)
  function botDismount(k) { const opts = disOptions(k); confirmDis(k, opts.filter((o) => ["HI"].includes(o.to.cat) && Math.random() < .7).map((o) => o.key)); }
  // a battaglia: i montati smontati combattono con il profilo a piedi (e la profondità di una basetta a piedi)
  function applyDis(inp, keys) { (keys || []).forEach((key) => { const u = inp.S.units.find((x) => x.key === key); const f = u && BT().dismountOf(u.p); if (f) { u.p = f; u.d = 1.5; } }); return inp; }

  // corpi sul tavolo: già schierati, più quello che si sta schierando
  const corpsVisible = (k, ci) => { const P = ST.prep; if (!P || !P.dep) return !(P && P.rules); return P.dep.done[k].includes(ci) || (P.stage === "deploy" && P.dep.turn === k && P.dep.cur === ci); };

  function botAct(k) { const P = ST.prep; rollGroup(k);
    if (P.stage === "role") setRole(k, botRole(k));
    else if (P.stage === "region") setRegion(chooseRegion(armyOf(ST[k]), defRegions(armyOf(ST[P.def]))));
    else if (P.stage === "terrPick") botPick(k);
    else if (P.stage === "terrPlace") botPlace();
    else if (P.stage === "terrCtrl") botCtrl(k);
    else if (P.stage === "plan") setPlan(k, botFlank(k));
    else if (P.stage === "deploy") { ensureDeployTurn(); if (P.dep.turn === k) corpsDone(k); }
    else if (P.stage === "dismount") botDismount(k);
    else if (P.stage === "ambush") botAmbush(k); }

  // ---- interfaccia della preparazione ----
  const PREP_STEPS = ["role", "region", "terrPick", "terrPlace", "terrCtrl", "plan", "ambush", "deploy", "dismount", "strategy"];
  function prepStepsHtml() { const P = ST.prep; const L = PREP_STEPS.filter((s) => s !== "region" || !P.fix), i = L.indexOf(P.stage);
    return `<ol class="vmsteps prsteps">${L.map((s, j) => `<li class="${j === i ? "on" : j < i ? "done" : ""}">${T("prStep_" + s)}</li>`).join("")}</ol>`; }
  function terrBoardHtml(mode) { const P = ST.prep;
    const sec = [1, 2, 3, 4, 5, 6].map((n) => { const r = sectorRect(n); const on = P.cur && P.cur.sector === n;
      return `<g class="prsec${on ? " on" : ""}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/><text x="${r.x + 3}" y="${r.y + 6}">${n}</text></g>`; }).join("");
    const pend = P.ctrl && P.ctrl.pend; const sel = pend ? P.terrain[pend.i] : null;
    const ring = sel && pend.move ? `<circle class="prring" cx="${sel.x + sel.w / 2}" cy="${sel.y + sel.h / 2}" r="${pend.move}"/>` : "";
    const hi = sel ? `<rect class="prsel" x="${sel.x - .5}" y="${sel.y - .5}" width="${sel.w + 1}" height="${sel.h + 1}" rx="1"/>` : "";
    const half = `<line class="prmid" x1="0" y1="40" x2="120" y2="40"/>`;
    const road = P.stage === "terrPlace" && P.cur && P.cur.road ? P.cur.road.opts.map((o, i) => { const g0 = o.segs[o.segs.length - 1]; return `<g class="prroadopt">${o.path ? `<line x1="${o.path[0][0]}" y1="${o.path[0][1]}" x2="${o.path[1][0]}" y2="${o.path[1][1]}" stroke-width="${ROAD_W}"/>` : o.segs.map((g) => `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}"/>`).join("")}<text x="${g0.x + g0.w / 2}" y="${g0.y + g0.h / 2 - 2}" text-anchor="middle">${i + 1}</text></g>`; }).join("") : "";
    const amb = P.stage === "ambush" ? ambMarksSvg(prepActor()) + (P.ambPend ? (() => { const q = toBoard(prepActor(), P.ambPend); return `<rect class="prambpend" x="${q.x}" y="${q.y}" width="4" height="4"/>`; })() : "") : "";
    return `<svg id="prBoard" class="sfboard prboard${mode ? " pr-" + mode : ""}" viewBox="-1 -1 ${TW + 2} ${TH + 2}" role="img" aria-label="${esc(T("prBoard"))}">${matSvg(P.region)}${half}${P.stage === "terrPlace" && !(P.cur && P.cur.water) ? sec : ""}${terrSvg(P.terrain)}${ring}${hi}${amb}${road}</svg>`; }
  // segnalini d'imboscata: i propri con il numero, quelli dell'avversario come «?»
  const toBoard = (k, m) => (k === "A" ? { x: m.x, y: m.y } : { x: TW - m.x - BW, y: TH - m.y - BW });
  function ambMarksSvg(viewer) { const P = ST.prep; return SIDES.map((k) => ((P.amb || {})[k] || []).map((m, i) => { const q = toBoard(k, m); const mine = isHuman(k) && (k === viewer || !P.remote);
    const n = mine ? ((P.ambKeys || {})[k] || [])[i] : null; const lbl = mine ? (n && n.length ? n.length : "∅") : "?";
    return `<g class="sfamb sfamb-${k}"><rect x="${q.x}" y="${q.y}" width="4" height="4" rx=".4"/><text x="${q.x + 2}" y="${q.y + 2.9}" text-anchor="middle">${lbl}</text></g>`; }).join("")).join(""); }
  // ---- dadi: vassoio con gli ultimi tiri, colore e faccia col logo del torneo scelti dal giocatore (memorizzati nel browser) ----
  const DIE_KEY = "adlg-die";
  const dieCfg = () => { try { return { color: "#b3202a", pips: "#ffffff", face: 6, img: null, ...JSON.parse(localStorage.getItem(DIE_KEY) || "{}") }; } catch (e) { return { color: "#b3202a", pips: "#ffffff", face: 6, img: null }; } };
  const saveDie = (c) => { try { localStorage.setItem(DIE_KEY, JSON.stringify(c)); } catch (e) { AP().toast(T("prDieTooBig")); } };
  const PIPS = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] };
  function dieSvg(v, cls) { const c = dieCfg();
    const face = c.img && +c.face === v ? `<clipPath id="dclip"><rect x="2" y="2" width="36" height="36" rx="7"/></clipPath><image href="${esc(c.img)}" x="2" y="2" width="36" height="36" preserveAspectRatio="xMidYMid slice" clip-path="url(#dclip)"/>`
      : PIPS[v].map(([x, y]) => `<circle cx="${x * 10}" cy="${y * 10}" r="3.6" fill="${esc(c.pips)}"/>`).join("");
    return `<svg class="die ${cls || ""}" viewBox="0 0 40 40" role="img" aria-label="${v}"><rect x="1" y="1" width="38" height="38" rx="8" fill="${esc(c.color)}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>${face}</svg>`; }
  function diceTray() { const P = ST.prep; const gs = (P.diceG || []).filter((g) => g.v.length).slice(-2); if (!gs.length) return "";
    const last = gs[gs.length - 1];
    return `<div class="prdice" aria-live="polite">${gs.map((g) => `<div class="prdg${g === last ? " on" : ""}"><span class="small mut">${esc(cap(sideName(g.who)))}</span>${g.v.map((v) => dieSvg(v, g === last && P.diceAnim !== g.n ? "roll" : "")).join("")}</div>`).join("")}
      <details class="prdieset"><summary class="small">⚙ ${T("prDieSet")}</summary><p class="row wrapr small"><label>${T("prDieColor")} <input type="color" id="prDieColor" value="${esc(dieCfg().color)}"></label>
        <label>${T("prDiePips")} <input type="color" id="prDiePips" value="${esc(dieCfg().pips)}"></label>
        <label>${T("prDieImg")} <input type="file" id="prDieImg" accept="image/jpeg,image/png,image/webp"></label>
        <label>${T("prDieFace")} <select id="prDieFace">${[1, 6].map((f) => `<option${+dieCfg().face === f ? " selected" : ""}>${f}</option>`).join("")}</select></label>
        ${dieCfg().img ? `<button type="button" id="prDieNoImg">${T("prDieNoImg")}</button>` : ""}</p></details></div>`; }
  function wireDice(host) { const q = (x) => host.querySelector(x); const c = dieCfg(); const P = ST.prep;
    const last = (P.diceG || []).filter((g) => g.v.length).slice(-1)[0]; if (last) setTimeout(() => { P.diceAnim = last.n; }, 0); // l'animazione una volta sola
    if (q("#prDieColor")) q("#prDieColor").onchange = (e) => { saveDie({ ...c, color: e.target.value }); renderSfida(); };
    if (q("#prDiePips")) q("#prDiePips").onchange = (e) => { saveDie({ ...c, pips: e.target.value }); renderSfida(); };
    if (q("#prDieFace")) q("#prDieFace").onchange = (e) => { saveDie({ ...c, face: +e.target.value }); renderSfida(); };
    if (q("#prDieNoImg")) q("#prDieNoImg").onclick = () => { saveDie({ ...c, img: null }); renderSfida(); };
    if (q("#prDieImg")) q("#prDieImg").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (!f) return;
      // la faccia col logo si rimpicciolisce a 120 px, così resta nel browser
      const img = new Image(); const url = URL.createObjectURL(f); img.onload = () => { const cv = document.createElement("canvas"); cv.width = cv.height = 120; const g = cv.getContext("2d");
        const m = Math.min(img.width, img.height); g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 120, 120); URL.revokeObjectURL(url);
        saveDie({ ...c, img: cv.toDataURL("image/jpeg", .85) }); renderSfida(); }; img.src = url; }; }
  function prepHtml() {
    const P = ST.prep; ensureDeployTurn(); const act = prepActor(); const me = act && isHuman(act); const nm = (k) => cap(sideName(k)); const arA = armyOf(ST.A), arB = armyOf(ST.B);
    const who = act ? `<p class="prwho">${me ? "👉 " + T(ST.B.src === "bot" || P.remote ? "prYourTurn" : "prTurnOf", { n: nm(act) }) : "⏳ " + T("prWait", { n: nm(act) }) + (P.remote ? ` <button type="button" id="vmReload">↻ ${T("vmReload")}</button>` : "")}</p>` : "";
    let h = `<div class="card sfprep prprep"><h3>🎲 ${T("prTitle")}</h3>${prepStepsHtml()}
      <p>${T("prIni", { a: sideName("A"), b: sideName("B"), ra: P.ini.a, rb: P.ini.b, w: `<b>${sideName(P.ini.win)}</b>` })}</p>`;
    if (P.att) h += `<p>${T("prRoles", { a: `<b>${sideName(P.att)}</b>`, d: `<b>${sideName(P.def)}</b>` })}</p>`;
    if (P.fix) h += `<p class="prfix">📍 ${T("prFixIs", { c: `<b>${esc(P.fix.place)}</b>`, r: `<b>${esc(T("reg_" + P.fix.reg) || P.fix.reg)}</b>`, t: terName((BT().REGION_TABLE[P.fix.reg] || BT().REGION_TABLE.Pianura).mand) })}</p>`;
    else if (P.region) h += `<p>${T("sfRegionIs", { r: `<b>${esc(T("reg_" + P.region) || P.region)}</b>` })} · ${T("prMandIs", { t: terName(P.mand) })}</p>`;
    h += who + diceTray();
    if (P.stage === "role" && me) h += `<p class="mut small">${T("prRoleHelp")}</p><p class="row wrapr"><button type="button" class="pri" data-pr="role" data-v="att">⚔ ${T("prAtt")}</button><button type="button" class="pri" data-pr="role" data-v="def">🛡 ${T("prDef")}</button></p>`;
    if (P.stage === "region" && me) { const regs = defRegions(armyOf(ST[P.def]));
      h += `<p class="mut small">${T("prRegionHelp", { d: sideName(P.def) })}</p><p class="row wrapr"><select id="prRegion">${regs.map((r) => `<option value="${esc(r)}">${esc(T("reg_" + r) || r)}</option>`).join("")}</select><button type="button" class="pri" data-pr="region">${T("sfPickGo")}</button></p>`; }
    if (P.stage === "terrPick" && me) { const k = act; const types = Object.keys(regTable().max);
      h += `<p class="mut small">${T(k === P.def ? "prPickHelpDef" : "prPickHelpAtt", { t: terName(P.mand) })}</p>
        <div class="prchips">${types.map((t) => { const n = P.pick[k].filter((x) => x === t).length; return `<span class="prchip"><span class="sftbig t-${t}">${n || ""}</span>${esc(terName(t))}
          <small class="mut">${usedOf(t)}/${regTable().max[t]}</small><button type="button" data-pr="pick-" data-v="${t}"${n ? "" : " disabled"} aria-label="−">−</button><button type="button" data-pr="pick+" data-v="${t}"${canAdd(k, t) ? "" : " disabled"} aria-label="+">+</button></span>`; }).join("")}</div>
        <p>${T("prChosen", { n: P.pick[k].length })} <button type="button" class="pri" data-pr="pickok"${P.pick[k].length >= 2 ? "" : " disabled"}>${T("prPickOk")}</button></p>`; }
    if (P.stage === "terrPlace" && P.cur && P.cur.await) { const c = P.cur;
      h += `<p>${T("prRollNow", { n: nm(c.side), t: `<b>${terName(c.t)}</b>` })}</p>`;
      if (me) h += `<p class="row wrapr"><button type="button" class="pri prrollbtn" data-pr="roll">🎲 ${T("prRollBtn")}</button></p>`; }
    else if (P.stage === "terrPlace" && P.cur && P.cur.road) { const c = P.cur;
      h += `<p>${T("prRoadChoose", { n: nm(c.side), a: c.road.a, b: c.road.b })}</p>`;
      if (me) h += `<p class="row wrapr">${c.road.opts.map((o, i) => `<button type="button" data-pr="road" data-v="${i}">${i + 1} · ${T(o.kind === "straight" ? "prRoadStraight" : "prRoadBend", { n: o.len })}</button>`).join("")}</p>`; }
    else if (P.stage === "terrPlace" && P.cur && P.cur.water) { const c = P.cur;
      h += `<p>${T(c.t === "river" ? "prWaterPlaceR" : "prWaterPlaceC", { n: nm(c.side) })}</p>`; if (me) h += `<p class="mut small">${T("prWaterHelp")}</p>`; }
    else if (P.stage === "terrPlace" && P.cur) { const c = P.cur;
      h += `<p>${T("prPlaceRoll", { n: nm(c.side), t: `<b>${terName(c.t)}</b>`, s: c.sector, e: c.edge, r: T(c.edge <= 4 ? "prEdgeTouch" : "prEdgeFar") })}${c.forced ? " " + T("prForced") : ""}</p>`;
      if (me) h += `<p class="mut small">${T("prPlaceHelp")}</p><p class="row wrapr"><button type="button" data-pr="rot">↻ ${T("prRotate")}</button></p>`; }
    if (P.stage === "terrCtrl" && P.ctrl.who) { const C = P.ctrl;
      if (me && !C.pend) h += `<p class="mut small">${T("prCtrlHelp", { n: C.left[act] })}</p><p class="row wrapr"><button type="button" data-pr="skip">${T("prCtrlSkip")}</button></p>`;
      if (me && C.pend && C.pend.fail) h += `<p>${T("prCtrlFail", { l: pieceLetter(C.pend.i), r: C.pend.r })}</p><p class="row wrapr"><button type="button" class="pri" data-pr="creroll">🎲 ${T("prCtrlRerollBtn")}</button><button type="button" data-pr="ckeep">${T("prKeep")}</button></p>`;
      else if (me && C.pend) h += `<p>${T("prCtrlNow", { l: pieceLetter(C.pend.i), r: C.pend.r })}${C.pend.move ? " " + T("prCtrlMoveHelp", { d: C.pend.move / 4 }) : ""}</p><p class="row wrapr">
        ${C.pend.rot ? `<button type="button" data-pr="crot">↻ ${T("prRotate")}</button>` : ""}${C.pend.rem ? `<button type="button" data-pr="crem">✕ ${T("prRemove")}</button>` : ""}<button type="button" data-pr="ckeep">${T("prKeep")}</button></p>`; }
    if (P.stage === "plan" && me) { const k = act, ar = armyOf(ST[k]); const ok = ar.corps.map((c, ci) => ci).filter((ci) => flankOk(ar, ci));
      h += `<p class="mut small">${T("prPlanHelp")}</p><p class="row wrapr"><label>${T("prFlank")} <select id="prFlankCi"><option value="">${T("prFlankNone")}</option>${ok.map((ci) => `<option value="${ci}">${esc(corpsName(ar, ci))}</option>`).join("")}</select></label>
        <label>${T("prFlankSide")} <select id="prFlankSide"><option value="L">${T("prLeft")}</option><option value="R">${T("prRight")}</option></select></label>
        <button type="button" class="pri" data-pr="plan">${T("prPlanOk")}</button></p>${ok.length ? "" : `<p class="mut small">${T("prFlankNo")}</p>`}`; }
    if (P.stage === "deploy" && me) { const k = act, ar = armyOf(ST[k]);
      h += `<p class="mut small">${T("prDeployHelp")}</p><p class="row wrapr"><label>${T("prCorpsNow")} <select id="prCorps">${P.dep.left[k].map((ci) => `<option value="${ci}"${P.dep.cur === ci ? " selected" : ""}>${esc(corpsName(ar, ci))}</option>`).join("")}</select></label>
        <button type="button" class="pri" data-pr="corps">${T("prCorpsOk")} ✓</button></p>`; }
    if (P.stage === "dismount" && me) { const opts = disOptions(act);
      h += `<p class="mut small">${T("prDisHelp")}</p><div class="prdis">${opts.map((o) => `<label class="row"><input type="checkbox" data-dis="${esc(o.key)}"> ${esc(corpsName(armyOf(ST[act]), o.ci))}: ${esc(o.name)} → <b>${esc(T("dis_" + o.to.type.replace(/\s+/g, "_")) || o.to.type)}</b> <small class="mut">(${o.to.cat}, ${T("prCoh", { n: o.to.coh })})</small></label>`).join("")}</div>
        <p class="row wrapr"><button type="button" class="pri" data-pr="disok">${T("prDisOk")}</button></p>`; }
    if (P.stage === "ambush" && me) { const k = act; const used = ambKeysOf(k); const us = ambUnits(k).filter((u) => !used.includes(u.key)); const ar = armyOf(ST[k]);
      h += `<p class="mut small">${T("prAmbHelp", { n: ambMax(k) })}${k === P.def ? " " + T("prAmbDef") : ""}</p><p>${T("prAmbCount", { c: P.amb[k].length, n: ambMax(k) })}</p>`;
      if (!P.ambPend) h += `<p class="row wrapr"><button type="button" class="pri" data-pr="ambdone">${T("prAmbDone")}</button></p>`;
      else h += `<p>${T("prAmbPick")}</p><div class="prdis">${us.map((u) => `<label class="row"><input type="checkbox" data-amb="${esc(u.key)}"> ${esc(corpsName(ar, u.ci))}: ${esc(troopLabel(u))}</label>`).join("")}</div>
        <p class="row wrapr"><button type="button" class="pri" data-pr="ambok">${T("prAmbOk")}</button><button type="button" data-pr="ambx">${T("prAmbCancel")}</button></p>`; }
    const board = ["terrPlace", "terrCtrl", "ambush"].includes(P.stage) || (P.stage === "terrPick" && P.terrain.length) ? terrBoardHtml(P.stage === "terrPlace" && me ? "place" : P.stage === "terrCtrl" && me ? "ctrl" : P.stage === "ambush" && me ? "ctrl" : "") : "";
    h += board + (P.log.length ? `<details class="prlog"${P.stage === "strategy" ? "" : " open"}><summary>${T("prLog")} (${P.log.length})</summary><ol>${P.log.map((l) => `<li>${l}</li>`).join("")}</ol></details>` : "") + `</div>`;
    if (["plan", "deploy", "dismount", "strategy"].includes(P.stage)) { P.locked = !(P.stage === "deploy" && me) && !(P.stage === "plan" && me);
      h += deployHtml(" ");
      if (P.stage === "strategy") { const fl = (k) => P.flank[k] ? `<p class="mut small">🐎 ${T("prFlankIs", { c: esc(corpsName(armyOf(ST[k]), P.flank[k].ci)), s: T(P.flank[k].side === "L" ? "prLeft" : "prRight") })}</p>` : "";
        if (P.remote && P.myConf) h += fl("A") + `<div class="card sfside sf-A"><h3>⚔ ${T("vmStep3")}</h3><p>${T("vmLaunched", { n: esc(P.names.B) })}</p><p class="row wrapr"><button type="button" id="vmUnlaunch">${T("vmUnlaunch")}</button><button type="button" id="vmReload">↻ ${T("vmReload")}</button></p></div>`;
        else h += fl("A") + stratHtml("A", arA, ST.A.orders, T("vmStep2") + " · " + T("sfSideA")) + (ST.B.src === "bot" || P.remote ? "" : fl("B") + stratHtml("B", arB, ST.B.orders, T("vmStep2") + " · " + T("sfSideB")))
          + `<div class="card row wrapr sfgo"><button type="button" class="pri" id="${P.remote ? "vmLaunch" : "sfGo"}">⚔ ${T("vmLaunch")}</button>${P.remote ? `<span class="mut small">${T(P.oppConf ? "vmOppReady" : "vmOppNotYet", { n: esc(P.names.B) })}</span>` : ""}</div>`; } }
    return h; }
  function wirePrep(host) {
    const P = ST.prep; if (!P || !P.rules) return; const k = prepActor(); const go = () => { prepAdvance(); if (P.remote) saveRemote(); else renderSfida(); };
    wireDice(host);
    host.querySelectorAll("[data-pr]").forEach((b) => (b.onclick = () => { const a = b.dataset.pr, v = b.dataset.v; rollGroup(k);
      if (a === "role") setRole(k, v);
      else if (a === "region") setRegion(host.querySelector("#prRegion").value);
      else if (a === "pick+") addPick(k, v);
      else if (a === "pick-") { const i = P.pick[k].lastIndexOf(v); if (i >= 0) P.pick[k].splice(i, 1); }
      else if (a === "pickok") confirmPick(k);
      else if (a === "rot") { if (!rotatePiece()) AP().toast(T("prNoRotate")); }
      else if (a === "skip") skipCtrl();
      else if (a === "crot") { if (!ctrlRotate()) AP().toast(T("prNoRotate")); }
      else if (a === "crem") ctrlRemove();
      else if (a === "ckeep") ctrlKeep();
      else if (a === "creroll") ctrlReroll();
      else if (a === "plan") { const bad = deployProblem(k); if (bad) return AP().toast(T(bad)); const ci = host.querySelector("#prFlankCi").value; setPlan(k, ci === "" ? null : { ci: +ci, side: host.querySelector("#prFlankSide").value });
        if (P.remote) { savePlanRemote().then(() => saveRemote()); return; } }
      else if (a === "road") chooseRoad(+b.dataset.v);
      else if (a === "roll") { if (P.cur && P.cur.await) { P.rolledQi = P.qi; P.cur = null; nextPiece(); } }
      else if (a === "ambx") P.ambPend = null;
      else if (a === "ambok") { const keys = [...host.querySelectorAll("[data-amb]:checked")].map((x) => x.dataset.amb); const bad = addAmb(k, P.ambPend.x, P.ambPend.y, keys);
        if (bad) return AP().toast(T(bad)); P.ambPend = null; if (P.remote) { savePlanRemote().then(() => saveRemote()); return; } }
      else if (a === "ambdone") { doneAmb(k); if (P.remote) { savePlanRemote().then(() => saveRemote()); return; } }
      else if (a === "disok") confirmDis(k, [...host.querySelectorAll("[data-dis]:checked")].map((x) => x.dataset.dis));
      else if (a === "corps") { const bad = deployProblem(k, { ci: P.dep.cur }); if (bad) return AP().toast(T(bad)); corpsDone(k); }
      go(); }));
    const sel = host.querySelector("#prCorps"); if (sel) sel.onchange = () => { P.dep.cur = +sel.value; autoPlaceCorps(k, P.dep.cur); renderSfida(); };
    const svg = host.querySelector("#prBoard"); if (!svg || !k || !isHuman(k)) return;
    const pt = (e) => { const m = svg.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
    // controllo del terreno riuscito: il pezzo si trascina (entro 4 o 6 UD, cerchio tratteggiato) oppure si clicca il punto d'arrivo
    let drag = null, dragDone = false;
    svg.style.touchAction = P.stage === "terrCtrl" && P.ctrl.pend && P.ctrl.pend.move ? "none" : "";
    svg.addEventListener("pointerdown", (e) => { const pd = P.stage === "terrCtrl" && P.ctrl.pend; if (!pd || !pd.move) return; const t = P.terrain[pd.i], p = pt(e);
      if (p.x < t.x || p.x > t.x + t.w || p.y < t.y || p.y > t.y + t.h) return; e.preventDefault(); svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
      const g = document.createElementNS("http://www.w3.org/2000/svg", "rect"); g.setAttribute("class", "prghost"); g.setAttribute("width", t.w); g.setAttribute("height", t.h); g.setAttribute("x", t.x); g.setAttribute("y", t.y); svg.appendChild(g);
      drag = { g, t, ox: p.x - t.x, oy: p.y - t.y, cx: t.x + t.w / 2, cy: t.y + t.h / 2, r: pd.move, to: null }; });
    svg.addEventListener("pointermove", (e) => { if (!drag) return; const p = pt(e); let nx = p.x - drag.ox + drag.t.w / 2, ny = p.y - drag.oy + drag.t.h / 2;
      const dx = nx - drag.cx, dy = ny - drag.cy, d = Math.hypot(dx, dy); if (d > drag.r) { nx = drag.cx + dx * drag.r / d; ny = drag.cy + dy * drag.r / d; }
      drag.to = [nx, ny]; drag.g.setAttribute("x", nx - drag.t.w / 2); drag.g.setAttribute("y", ny - drag.t.h / 2); });
    const endDrag = () => { if (!drag) return; const d = drag; drag = null; d.g.remove(); if (!d.to || Math.hypot(d.to[0] - d.cx, d.to[1] - d.cy) < .5) return;
      dragDone = true; setTimeout(() => (dragDone = false), 50); if (!ctrlMove(d.to[0], d.to[1])) AP().toast(T("prNoMove")); go(); };
    svg.addEventListener("pointerup", endDrag); svg.addEventListener("pointercancel", () => { if (drag) { drag.g.remove(); drag = null; } });
    svg.addEventListener("click", (e) => { if (dragDone) { e.stopPropagation(); return; } const p = pt(e); if (P.stage === "terrPlace" || (P.stage === "terrCtrl" && P.ctrl.pend)) e.stopPropagation();
      if (P.stage === "terrPlace" && P.cur && (P.cur.road || P.cur.await)) return;
      if (P.stage === "terrPlace" && P.cur) { const s = snapPiece(p.x, p.y); if (s) { placePiece(s[0], s[1]); go(); } return; }
      if (P.stage === "ambush") { const x = Math.round(k === "A" ? p.x - 2 : TW - p.x - 2), y = Math.round(k === "A" ? p.y - 2 : TH - p.y - 2);
        P.ambPend = { x: Math.max(0, Math.min(TW - BW, x)), y: Math.max(0, Math.min(TH - BW, y)) }; e.stopPropagation(); renderSfida(); return; }
      if (P.stage === "terrCtrl") { if (P.ctrl.pend) { if (P.ctrl.pend.move) { if (!ctrlMove(p.x, p.y)) AP().toast(T("prNoMove")); go(); } return; }
        const g = e.target.closest && e.target.closest(".sfterr"); if (!g) return; e.stopPropagation();
        const i = +g.dataset.ti, t = P.terrain[i]; if (t.t === "village" || LINEAR.includes(t.t)) return AP().toast(T("prNoCtrlVillage")); if (P.ctrl.tried[k].includes(i)) return AP().toast(T("prTried"));
        tryCtrl(i); go(); } }, true);
    if (P.stage === "terrPlace" && P.cur) { // anteprima del pezzo sotto il dito
      const ghost = document.createElementNS("http://www.w3.org/2000/svg", "rect"); ghost.setAttribute("class", "prghost"); svg.appendChild(ghost);
      svg.addEventListener("pointermove", (e) => { const p = pt(e); const s = snapPiece(p.x, p.y); if (!s) return;
        ghost.setAttribute("x", s[0]); ghost.setAttribute("y", s[1]); ghost.setAttribute("width", P.cur.w); ghost.setAttribute("height", P.cur.h); }); } }

  // ======== partita a distanza: la stessa preparazione, salvata sul database a ogni mossa ========
  // stato condiviso nel sistema del giocatore A (A in basso); chi è B lo vede ruotato, con sé in basso.
  // La marcia sul fianco resta nel piano privato di ciascuno.
  const swK = (k) => (k === "A" ? "B" : k === "B" ? "A" : k);
  const swO = (o) => (o && typeof o === "object" && !Array.isArray(o) ? { A: o.B, B: o.A } : o);
  const SECT_FLIP = { 1: 4, 2: 5, 3: 6, 4: 1, 5: 2, 6: 3 };
  function flipPrep(p) { const q = JSON.parse(JSON.stringify(p));
    if (q.ini) q.ini = { win: swK(q.ini.win), a: q.ini.b, b: q.ini.a };
    ["att", "def", "pickTurn", "actor", "disTurn", "ambTurn"].forEach((f) => { if (q[f]) q[f] = swK(q[f]); });
    ["pick", "reroll", "planned", "place", "dis", "disDone", "amb", "ambDone"].forEach((f) => { if (q[f]) q[f] = swO(q[f]); });
    if (q.cur) { q.cur.side = swK(q.cur.side); q.cur.sector = SECT_FLIP[q.cur.sector] || q.cur.sector;
      if (q.cur.road) { const r = q.cur.road; q.cur.road = { ...r, x1: TW - r.x1, x2: TW - r.x2, y1: TH - r.y1, y2: TH - r.y2 }; } }
    (q.queue || []).forEach((x) => { x.side = swK(x.side); });
    (q.terrain || []).forEach((t) => { t.by = swK(t.by); t.x = TW - t.x - t.w; t.y = TH - t.y - t.h; (t.segs || []).forEach((g) => { g.x = TW - g.x - g.w; g.y = TH - g.y - g.h; }); if (t.path) t.path = t.path.map(([x, y]) => [TW - x, TH - y]); });
    if (q.ctrl) { const C = q.ctrl; C.order = (C.order || []).map(swK); C.who = swK(C.who); C.left = swO(C.left); C.tried = swO(C.tried); C.removed = swO(C.removed); if (C.base) C.base = swO(C.base); if (C.strat) C.strat = swO(C.strat); }
    if (q.dep) { const D = q.dep; D.turn = swK(D.turn); D.done = swO(D.done); D.left = swO(D.left); }
    if (q.vtry) q.vtry.k = swK(q.vtry.k);
    if (q.wtry) q.wtry = { A: q.wtry.B, B: q.wtry.A };
    if (q.diceG) q.diceG = q.diceG.map((g) => ({ ...g, who: swK(g.who) }));
    return q; }
  const SHARED = ["rules", "seed", "ini", "stage", "log", "pick", "terrain", "region", "mand", "pickTurn", "vtry", "wtry", "queue", "qi", "cur", "reroll", "ctrl", "planned", "dep", "att", "def", "nd", "ver", "dis", "disDone", "disTurn", "amb", "ambDone", "ambTurn", "diceG", "rolledQi", "fix"];
  function sharedOf(P) { const o = {}; SHARED.forEach((k) => { if (P[k] !== undefined) o[k] = P[k]; });
    o.place = SIDES.reduce((a, k) => ({ ...a, [k]: { off: P.off[k] || {}, uoff: P.uoff[k] || {}, goff: (P.goff || {})[k] || {}, coff: (P.coff || {})[k] || {} } }), {});
    return JSON.parse(JSON.stringify(o)); }
  async function saveRemote() { const P = ST.prep; const sh = sharedOf(P);
    sh.actor = P.stage === "plan" || P.stage === "strategy" ? "*" : prepActor(); sh.ver = (P.ver || 0) + 1;
    const { error } = await sb.rpc("adlg_vmatch_prep", { p_id: P.matchId, p_prep: ST.M.side === "A" ? sh : flipPrep(sh) });
    if (error) AP().toast(T(/turno|conflitto/.test(error.message) ? "prConflict" : "error", { e: error.message }));
    await renderMatchFresh(P.matchId); }
  async function savePlanRemote(extra) { const P = ST.prep; const pl = (ST.M && ST.M.plan) || {};
    const row = { match_id: P.matchId, user_id: session.user.id, deploy: { ...(pl.deploy || {}), off: P.off.A, uoff: P.uoff.A, goff: (P.goff || {}).A || {}, coff: (P.coff || {}).A || {}, flank: P.flank.A || null, ambKeys: (P.ambKeys || {}).A || [], done: P.stage === "strategy" },
      orders: ST.A.orders || {}, posture: ST.A.posture || "balanced", confirmed: false, updated_at: new Date().toISOString(), ...(extra || {}) };
    const { error } = await sb.from("adlg_vmatch_plan").upsert(row); if (error) { AP().toast(T("error", { e: error.message })); return false; } if (ST.M) ST.M.plan = row; return true; }
  let pollT = 0;
  async function renderMatchPrep(host, M, head) {
    const m = M.m, me = M.side; const mine = me === "A" ? m.name_a : m.name_b, opp = me === "A" ? m.name_b : m.name_a;
    const myArmy = me === "A" ? m.army_a : m.army_b, oppArmy = me === "A" ? m.army_b : m.army_a;
    const P = me === "A" ? JSON.parse(JSON.stringify(m.prep)) : flipPrep(m.prep); const pl = M.plan || {};
    if (!(ST.A && ST.A.src === "match" && ST.A.army === myArmy)) ST.A = { army: myArmy, src: "match", orders: { ...(pl.orders || {}) }, posture: pl.posture || "balanced" };
    ST.B = { army: oppArmy, src: "opp" };
    const pa = P.place || {}; const g = (k, f) => JSON.parse(JSON.stringify((pa[k] && pa[k][f]) || {}));
    Object.assign(P, { rules: true, remote: true, matchId: M.id, names: { A: mine || T("sfSideAShort"), B: opp || "?" }, flank: { A: (pl.deploy && pl.deploy.flank) || null, B: null }, ambKeys: { A: (pl.deploy && pl.deploy.ambKeys) || [], B: [] },
      off: { A: g("A", "off"), B: g("B", "off") }, uoff: { A: g("A", "uoff"), B: g("B", "uoff") }, goff: { A: g("A", "goff"), B: g("B", "goff") }, coff: { A: g("A", "coff"), B: g("B", "coff") } });
    // gli spostamenti non ancora confermati del proprio corpo restano mentre si ridisegna la pagina
    const old = ST.prep; if (old && old.remote && old.matchId === M.id && old.ver === P.ver) { ["off", "uoff", "goff", "coff"].forEach((f) => { P[f].A = old[f].A; }); P.ambPend = old.ambPend || null; if (old.dep && P.dep && old.dep.cur != null && P.dep.turn === "A") P.dep.cur = old.dep.cur; }
    const st = M.state || {}; P.myConf = me === "A" ? !!st.a : !!st.b; P.oppConf = me === "A" ? !!st.b : !!st.a;
    ST.prep = P; ST.res = null; ensureDeployTurn();
    // tocca a me smontare ma non ho nulla da smontare: passo da solo
    // (il salvataggio parte dopo il disegno: dentro il disegno aspetterebbe sé stesso)
    if (P.stage === "dismount" && P.disTurn === "A" && !disOptions("A").length) { confirmDis("A", []); setTimeout(saveRemote, 0); }
    host.insertAdjacentHTML("beforeend", head + `<p class="small">${T("vmDeadline", { d: fmtDate(m.deadline) })}</p>` + prepHtml());
    wire(host); wireDeploy(host); wirePrep(host);
    const q = (x) => host.querySelector(x);
    if (q("#vmReload")) q("#vmReload").onclick = () => renderMatchFresh(M.id);
    if (q("#vmLaunch")) q("#vmLaunch").onclick = async () => { if (await savePlanRemote({ confirmed: true })) renderMatchFresh(M.id); };
    if (q("#vmUnlaunch")) q("#vmUnlaunch").onclick = async () => { if (await savePlanRemote({ confirmed: false })) renderMatchFresh(M.id); };
    // in attesa dell'avversario: si ricontrolla da soli ogni 10 secondi
    clearTimeout(pollT); const act = prepActor(); const waiting = (P.stage !== "strategy" && act && act !== "A" && P.stage !== "plan") || (P.stage === "plan" && P.planned.A) || (P.stage === "strategy" && P.myConf && !P.oppConf);
    if (waiting) pollT = setTimeout(() => { if (document.visibilityState === "visible" && ST.M && ST.M.id === M.id && location.hash.indexOf(M.id) >= 0) renderMatchFresh(M.id); }, 10000);
  }

  // 2° passo: dopo schieramento e ordini, il sistema gioca la battaglia
  function fight() {
    sync();
    const arA = armyOf(ST.A), arB = armyOf(ST.B); if (!arA || !arB || !ST.prep || !ST.prep.region) return;
    const { seed, ini, region, terrain, off } = ST.prep;
    const dis = ST.prep.dis || {}; const iA = applyDis(sideInput(arA, off.A, ST.prep.uoff.A), dis.A), iB = applyDis(sideInput(arB, off.B, ST.prep.uoff.B), dis.B);
    const g = ST.prep.goff || { A: {}, B: {} };
    const co = ST.prep.coff || {};
    const fl = ST.prep.flank || {};
    const ambOf = (k) => ((ST.prep.amb || {})[k] || []).map((m, i) => ({ x: m.x, y: m.y, behind: !!m.behind, keys: ((ST.prep.ambKeys || {})[k] || [])[i] || [] }));
    const res = BT().play({ amb: ambOf("A"), S: iA.S, place: iA.place, genAt: genAtOf(arA, off.A, g.A, ST.prep.uoff.A), camp: campCfg(arA, co.A), orders: ST.A.orders, then: ST.A.then, posture: ST.A.posture, flank: fl.A || null },
      { amb: ambOf("B"), S: iB.S, place: iB.place, genAt: genAtOf(arB, off.B, g.B, ST.prep.uoff.B), camp: campCfg(arB, co.B), orders: ST.B.orders, then: ST.B.then, posture: ST.B.posture, flank: fl.B || null },
      { seed, region, terrain, initA: ST.prep.rules ? ST.prep.att === "A" : ini.win === "A" });
    ST.res = { res, ini, region, att: ST.prep.att || ini.win, dis: JSON.parse(JSON.stringify(dis)), flank: JSON.parse(JSON.stringify(fl)), bot: ST.B.src === "bot" ? { orders: { ...ST.B.orders }, posture: ST.B.posture } : null, arA: JSON.parse(JSON.stringify(arA)), arB: JSON.parse(JSON.stringify(arB)), score: BT().score(res) };
    ST.play = { f: 0, t: 0, on: false };
    const sc = BT().score(res); ST.res.score = ST.res.score || sc;
    // stessa preparazione rigiocata con altre strategie: si tiene il confronto dei tentativi
    const P = ST.prep; P.tries = P.tries || []; P.tries.push({ n: P.tries.length + 1, sc, result: res.result, orders: { ...ST.A.orders }, posture: ST.A.posture });
    ST.res.tries = P.tries.slice();
    // bilancio contro il bot: conta solo la prima battaglia di ogni preparazione
    if (ST.camp && !ST.camp.done) { ST.camp.done = true; if (window.ADLG_CAMPAIGN) window.ADLG_CAMPAIGN.fightDone(ST.res.score); }
    if (ST.B.src === "bot" && !ST.camp && P.tries.length === 1) addRecord({ d: Date.now(), a: arA.list, b: arB.list, r: res.result, s: sc });
  }
  const REC_KEY = "adlg-sf-rec";
  function getRecord() { try { return JSON.parse(localStorage.getItem(REC_KEY) || "[]"); } catch (e) { return []; } }
  function addRecord(x) { const r = getRecord(); r.unshift(x); try { localStorage.setItem(REC_KEY, JSON.stringify(r.slice(0, 100))); } catch (e) { /* niente memoria del browser */ } }
  function recordHtml() { const r = getRecord(); if (!r.length) return "";
    const w = r.filter((x) => x.r === "W").length, d = r.filter((x) => x.r === "D").length, l = r.filter((x) => x.r === "L").length, pts = r.reduce((a, x) => a + x.s[0], 0);
    const byArmy = {}; r.forEach((x) => { const k = x.a; const o = byArmy[k] = byArmy[k] || { n: 0, w: 0, p: 0 }; o.n++; if (x.r === "W") o.w++; o.p += x.s[0]; });
    const best = Object.entries(byArmy).filter(([, o]) => o.n >= 2).sort((a, b) => b[1].p / b[1].n - a[1].p / a[1].n).slice(0, 3);
    const lt = (id) => (LISTS[id] ? `#${id} ${esc(listName(LISTS[id]))}` : "#" + id);
    return `<details class="card sfrec"><summary>📊 ${T("sfRecTitle", { w, d, l, avg: (pts / r.length).toFixed(1).replace(".", ",") })}</summary>
      ${best.length ? `<p class="small">${T("sfRecBest")}: ${best.map(([k, o]) => `${lt(k)} (${(o.p / o.n).toFixed(1).replace(".", ",")} · ${o.n})`).join(" · ")}</p>` : ""}
      <ol class="small sfrecl">${r.slice(0, 10).map((x) => `<li><b class="sfr-${x.r}">${x.s[0]}–${x.s[1]}</b> ${lt(x.a)} ⚔ ${lt(x.b)} <span class="mut">${new Date(x.d).toLocaleDateString()}</span></li>`).join("")}</ol>
      <p><button type="button" id="sfRecClear">${T("sfRecClear")}</button></p></details>`; }
  function triesHtml(r) { const ordName = (o) => T("ord_" + o) || o;
    return `<div class="sftries"><h4>${T("sfTries")}</h4><table class="small"><tbody>${r.tries.map((t) => `<tr${t.n === r.tries.length ? ' class="on"' : ""}><td>${t.n}</td><td><b class="sfr-${t.result}">${t.sc[0]}–${t.sc[1]}</b></td><td>${Object.entries(t.orders || {}).filter(([k, v]) => /^\d+$/.test(k) && typeof v === "string").map(([, v]) => ordName(v)).join(", ")} · ${T("post_" + t.posture) || ""}</td></tr>`).join("")}</tbody></table><p class="mut small">${T("sfTriesNote")}</p></div>`; }

  // ---------- replay ----------
  function unitSvg(u, fr, k, ar) {
    const [x, y, coh, gone, eng] = fr.u[k]; const it = u.it; const c = ar && ar.corps[u.corps];
    const col = u.side === "A" ? (c ? corpsColor(c, u.corps) : COL.A) : COL.B;
    let g = it ? G.glyph(it, col, 34, null, "", LISTS[u.list]) : "";
    g = g.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 x="0" y="0" width="4" height="${u.d}" preserveAspectRatio="none"`);
    const rot = u.side === "B" ? ` transform="rotate(180 2 ${u.d / 2})"` : "";
    return `<g class="sfu sftip${gone ? " gone" : ""}${eng ? " eng" : ""}" data-u="${k}"${u.key ? ` data-uk="${esc(u.key)}" data-us="${u.side}"` : ""} transform="translate(${x} ${y})"><g${rot}>${g || `<rect width="4" height="${u.d}" fill="${col}"/>`}</g>
      <rect class="sfbd" x="0" y="0" width="4" height="${u.d}" fill="none" stroke="${u.side === "A" ? COL.A : COL.B}" stroke-width=".35"/>${!gone ? `<text x="2" y="${u.d / 2 + .5}" class="sfcoh">${u.corps + 1}</text>` : ""}<title>${esc(T("sfBaseTip", { c: u.corps + 1, h: coh < 99 ? coh : "" }))}</title></g>`;
  }
  // pezzi di terreno con la loro lettera (A, B, C…): servono per l'ordine «Difendi il terreno»
  const pieceLetter = (i) => String.fromCharCode(65 + i);
  const LINEAR_T = ["river", "coast", "road"];
  const pieceName = (t, i) => `${pieceLetter(i)} · ${T("ter_" + t.t)}`;
  const terrSvg = (terrain) => (terrain || []).map((t, i) => { const lv = t.lv != null ? ` data-tl="${t.lv}"` : "";
    const shape = t.path ? `<line class="sft t-road troadl" x1="${t.path[0][0]}" y1="${t.path[0][1]}" x2="${t.path[1][0]}" y2="${t.path[1][1]}" stroke-width="${ROAD_W}"/>`
      : t.segs ? t.segs.map((q) => `<rect class="sft t-road" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}"/>`).join("")
      : `<rect class="sft t-${t.t}${t.lv != null ? " lv" + t.lv : ""}" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="${t.t === "village" ? .6 : LINEAR_T.includes(t.t) ? .4 : Math.min(t.w, t.h) / 2.2}"/>`;
    const c = t.segs ? t.segs[0] : t; const lx = c.x + c.w / 2, ly = t.segs ? Math.min(c.y + c.h / 2, 74) : t.t === "river" || t.t === "coast" ? 40 : c.y + c.h / 2;
    return `<g class="sfterr sftip" data-ti="${i}" data-tt="${t.t}" data-tw="${t.w}" data-th="${t.h}"${lv} role="button" tabindex="0" aria-label="${esc(pieceName(t, i))}"><title>${esc(pieceName(t, i))}</title>${shape}`
      + `<text class="sftl" x="${lx}" y="${ly + 1.4}" text-anchor="middle">${pieceLetter(i)}</text><text class="sfta" x="${lx}" y="${ly + 4.4}" text-anchor="middle">${esc(T("terAb_" + t.t) || "")}</text></g>`; }).join("");
  const matOf = (region) => (region === "Deserto" || region === "Steppa" ? "desert" : "grass");
  const matSvg = (region) => `<image href="img/mats/${matOf(region)}.jpg" x="0" y="0" width="120" height="80" preserveAspectRatio="none"/>`;
  function boardSvg(r) {
    const { res } = r; const W = res.W, H = res.H;
    const terr = terrSvg(res.terrain);
    return `<svg id="sfBoard" class="sfboard" viewBox="-1 -1 ${W + 2} ${H + 2}" role="img" aria-label="${esc(T("sfReplay"))}">${matSvg(r.region)}${terr}<g id="sfUnits"></g></svg>`;
  }
  function drawFrame(r, f, t) { // t ∈ [0,1): interpolazione verso la fase successiva
    const host = document.getElementById("sfUnits"); if (!host) return; TIP_R = r;
    const F = r.res.frames; const a = F[f], b = F[Math.min(F.length - 1, f + 1)]; const ease = t * t * (3 - 2 * t);
    const fr = { u: a.u.map((p, k) => { const q = b.u[k]; if (p[3] === 2) return t > .5 && f + 1 < F.length ? q : p; // marcia sul fianco: compare all'arrivo
      return t && f + 1 < F.length ? [p[0] + (q[0] - p[0]) * ease, p[1] + (q[1] - p[1]) * ease, t > .5 ? q[2] : p[2], t > .7 ? q[3] : p[3], t > .5 ? q[4] : p[4]] : p; }) };
    const gf = (t > .5 && b.g ? b.g : a.g) || [];
    const gs = (r.res.gens || []).map((g, i) => { const [ui, lost] = gf[i] || [-1, 1]; if (ui < 0 || lost) return ""; const u = r.res.units[ui]; const p = fr.u[ui]; if (!u || !p || p[3]) return "";
      const ar = g.side === "A" ? r.arA : r.arB; const c = ar.corps[g.corps]; if (!c) return "";
      const y = g.side === "A" ? Math.min(r.res.H - 4, p[1] + u.d) : Math.max(0, p[1] - 4);
      return genSvg(LISTS[c.ally ? c.ally.list : ar.list], c.general && c.general.quality, g.side === "A" ? corpsColor(c, g.corps) : COL.B, p[0], y, { cls: "" }); }).join("");
    const ct = (t > .5 && b.ct ? b.ct : a.ct) || [0, 0];
    const cs = ["A", "B"].map((k, i) => { const c = r.res.camps && r.res.camps[k]; if (!c) return ""; const ar = k === "A" ? r.arA : r.arB; return campSvg(LISTS[ar.list], c.kind, !!ct[i], c.x, c.y, { cls: "" }); }).join("");
    const mk = ((t > .5 && b.mk ? b.mk : a.mk) || []).map(([x, y, s]) => `<g class="sfamb sfamb-${s ? "B" : "A"}"><rect x="${x}" y="${y}" width="4" height="4" rx=".4"/><text x="${x + 2}" y="${y + 2.9}" text-anchor="middle">?</text></g>`).join("");
    host.innerHTML = cs + r.res.units.map((u, k) => (fr.u[k][3] === 2 || fr.u[k][3] === 3 ? "" : unitSvg(u, fr, k, u.side === "A" ? r.arA : r.arB))).join("") + gs + mk;
    const cur = t > .5 && f + 1 < F.length ? f + 1 : f;
    const lab = document.getElementById("sfPh"); if (lab) lab.textContent = T("sfPhase", { n: F[cur].ph, t: F.length - 1 });
    const la = document.getElementById("sfLA"), lb = document.getElementById("sfLB");
    if (la) la.style.width = Math.min(100, (F[cur].lossA / r.res.cohA) * 100) + "%"; if (lb) lb.style.width = Math.min(100, (F[cur].lossB / r.res.cohB) * 100) + "%";
    const sl = document.getElementById("sfSlider"); if (sl && document.activeElement !== sl) sl.value = cur;
    document.querySelectorAll("#sfLog [data-ph]").forEach((li) => li.classList.toggle("on", +li.dataset.ph === F[cur].ph));
  }
  function playLoop() {
    const r = ST.res, P = ST.play; if (!r || !P.on) return; const F = r.res.frames;
    const now = performance.now(); const dt = Math.min(100, now - (P.last || now)); P.last = now;
    P.t += dt * (ST.speed || 1) / 1300; if (P.t >= 1) { P.t = 0; P.f++; } if (P.f >= F.length - 1) { P.f = F.length - 1; P.t = 0; P.on = false; drawFrame(r, P.f, 0); paintBtns(); return; }
    drawFrame(r, P.f, P.t); requestAnimationFrame(playLoop);
  }
  const paintBtns = () => { const b = document.getElementById("sfPlay"); if (b) { b.textContent = ST.play.on ? "⏸" : "▶"; b.setAttribute("aria-label", ST.play.on ? T("sfPause") : T("sfPlayBtn")); } };

  // ---------- scheda di un pezzo di terreno (regolamento pag. 29, 65, 72-74) ----------
  const MV_TYPES = ["LI", "MI", "HI", "LH", "Cv", "Kn", "El", "LCh", "HCh", "WWg"];
  function terrTipHtml(t, i) {
    const lv = BT().LV(t); const ud = (v) => String(Math.round(v / 4 * 10) / 10).replace(".", ",");
    const mv = MV_TYPES.map((k) => { const v = (BT().MOVE[k] || [])[lv]; return `<span class="sfmv"><b>${k}</b> ${v ? v : "✕"}</span>`; }).join(" ");
    const row = (h, v) => `<tr><th>${h}</th><td>${v}</td></tr>`;
    return `<div class="uthead"><div class="sftbig t-${t.t}">${pieceLetter(i)}</div><div><b>${esc(T("ter_" + t.t))}</b><div class="mut small">${T("terCat_" + lv)}${t.t === "river" ? " (" + T("prRiverLv_" + lv) + ")" : ""}${t.t === "road" ? "" : " · " + T("terSize", { w: ud(t.w), h: ud(t.h) })}</div></div></div>
      <table class="uttab">${row(T("terMove"), `${mv}<div class="mut small">${T("terMoveH")}</div>`)}${row(T("terFight"), T("terFight_" + lv))}${row(T("terMore"), T("terNote_" + t.t))}
      ${lv ? row(T("terSfida"), T("terSfidaH")) : ""}</table><div class="mut small">${T("terRef")}</div>`;
  }
  const terrTip = (g) => { const t = { t: g.dataset.tt, w: +g.dataset.tw, h: +g.dataset.th, lv: g.dataset.tl != null ? +g.dataset.tl : undefined }; if (t.t) AP().unitTip(g, { html: terrTipHtml(t, +g.dataset.ti) }); };

  // ---------- scheda di un'unità (anche avversaria) toccandola sul tavolo o nel replay ----------
  let TIP_R = null; // partita mostrata nel replay
  function tipData(el) {
    const side = el.dataset.us || el.dataset.dk; if (!side) return null;
    const ar = el.closest("#sfUnits") ? TIP_R && (side === "A" ? TIP_R.arA : TIP_R.arB) : ST[side] && armyOf(ST[side]); if (!ar) return null;
    if (el.dataset.gen) { const ci = +el.dataset.dc; return ar.corps[ci] ? { gen: true, ci, ar } : null; }
    const key = el.dataset.uk || el.dataset.key; const su = sideInput(ar, {}, {}).S.units.find((u) => u.key === key); if (!su) return null;
    const CL = LISTS[ar.corps[su.ci] && ar.corps[su.ci].ally ? ar.corps[su.ci].ally.list : ar.list];
    return { b: { it: su.it, u: su.au, pr: AP().unitProf(su.it, su.au) || su.p, ui: su.ui }, CL, ci: su.ci, ar };
  }
  document.addEventListener("click", (e) => { const g = e.target.closest && e.target.closest("#sfDeploy .sftip:not(.sfdrag), #sfUnits .sftip, #sfBoard .sftip, .sfboard .sfterr"); if (!g) return;
    if (g.dataset.ti != null) { terrTip(g); return; } const x = tipData(g); if (x) AP().unitTip(g, x); });
  // un altro iscritto a caso dello stesso torneo
  document.addEventListener("click", async (e) => { const b = e.target.closest && e.target.closest('[data-sf-act="reroll"]'); if (!b) return; const k = b.dataset.k;
    b.disabled = true; ST[k].army = null; ST.prep = null; ST.res = null; await loadSide(k); renderSfida(); });
  document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("sfterr")) { e.preventDefault(); terrTip(e.target); } });

  // ---------- regole dello schieramento ----------
  // i corpi non si mescolano: l'intervallo laterale occupato da un corpo non può sovrapporsi a quello di un altro; niente basette sovrapposte
  // mv = basette appena spostate ({ ci } per un corpo intero, { key } per una sola): non possono uscire dal tavolo né superare la linea di schieramento
  function deployProblem(k, mv) {
    const P = ST.prep; const ar = armyOf(ST[k]); const inp = sideInput(ar, P.off[k], P.uoff[k]);
    const onTable = (u) => !P.rules || ((corpsVisible(k, u.ci) || (mv && mv.ci === u.ci)) && !(P.flank && P.flank[k] && P.flank[k].ci === u.ci) && !inAmb(k, u.key));
    const us = inp.S.units.map((u) => ({ u, p: inp.place[u.key] })).filter((x) => x.p && onTable(x.u));
    if (mv && us.some(({ u }) => (mv.key ? u.key === mv.key : u.ci === mv.ci) && inp.clamped.has(u.key))) return "sfDepZone";
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const a = us[i], b = us[j];
      if (a.p.x < b.p.x + 4 - .2 && b.p.x < a.p.x + 4 - .2 && a.p.y < b.p.y + b.u.d - .2 && b.p.y < a.p.y + a.u.d - .2) return "sfDepOverlap"; }
    const span = {}; us.forEach(({ u, p }) => { const s = span[u.ci] = span[u.ci] || [1e9, -1e9]; s[0] = Math.min(s[0], p.x); s[1] = Math.max(s[1], p.x + 4); });
    const cs = Object.keys(span); for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const a = span[cs[i]], b = span[cs[j]]; if (a[0] < b[1] - .2 && b[0] < a[1] - .2) return "sfDepMixed"; }
    // nessuna unità in un fiume (non in secca), in una zona costiera o in un terreno intransitabile (pag. 78)
    const wet = (P.terrain || []).filter((t) => (t.t === "river" && t.lv > 0) || t.t === "coast" || t.t === "imp").map((t) => (k === "A" ? t : { x: 120 - t.x - t.w, y: 80 - t.y - t.h, w: t.w, h: t.h }));
    if (us.some(({ u, p }) => wet.some((t) => p.x < t.x + t.w - .2 && t.x < p.x + 4 - .2 && p.y < t.y + t.h - .2 && t.y < p.y + u.d - .2))) return "sfDepWater";
    // artiglieria pesante solo in terreno aperto, nemmeno su una strada che attraversa un terreno (errata 2024, pag. 78)
    const rough = (P.terrain || []).filter((t) => t.t !== "road" && (BT().LV ? BT().LV(t) : 1) > 0).map((t) => (k === "A" ? t : { x: 120 - t.x - t.w, y: 80 - t.y - t.h, w: t.w, h: t.h }));
    if (us.some(({ u, p }) => u.p.cat === "Art" && !u.p.light && rough.some((t) => p.x < t.x + t.w - .2 && t.x < p.x + 4 - .2 && p.y < t.y + t.h - .2 && t.y < p.y + u.d - .2))) return "sfDepArt";
    // accampamento: nessuna unità sopra, in terreno aperto (pag. 76)
    const c = campPlace(ar, (P.coff || {})[k]);
    if (us.some(({ u, p }) => p.x < c.x + c.w - .2 && c.x < p.x + 4 - .2 && p.y < c.y + c.d - .2 && c.y < p.y + u.d - .2)) return "sfDepCamp";
    const cx = k === "A" ? c.x : 120 - c.x - c.w, cy = k === "A" ? c.y : 80 - c.y - c.d;
    if ((P.terrain || []).some((t) => cx < t.x + t.w && t.x < cx + c.w && cy < t.y + t.h && t.y < cy + c.d)) return "sfDepCampTerr";
    return null;
  }

  // ---------- schieramento: si trascinano le unità (o i corpi interi) sul tavolo con il terreno ----------
  function deployHtml(mt) {
    const P = ST.prep; const W = 120, H = 80;
    const terr = terrSvg(P.terrain);
    let units = "", gens = "", camps = "";
    // lo schieramento dell'avversario (giocatore o bot) resta segreto fino alla battaglia
    const hid = (k) => ST[k].src === "hidden" || (!P.rules && ST[k].src === "bot" && P.stage === "deploy");
    const vis = (k, ci) => !P.rules || (corpsVisible(k, ci) && !(P.flank && P.flank[k] && P.flank[k].ci === ci)); // il corpo in marcia sul fianco non è sul tavolo
    const act = P.rules ? prepActor() : null; const canDrag = (k, ci) => !P.rules || (P.stage === "deploy" && act === k && isHuman(k) && P.dep.cur === ci);
    const campDrag = (k) => !P.rules || ((P.stage === "plan" || P.stage === "deploy") && act === k && isHuman(k));
    for (const k of SIDES) { if (hid(k)) continue; const ar = armyOf(ST[k]); const inp = sideInput(ar, P.off[k], P.uoff[k]);
      const gp = genPlaces(ar, P.off[k], (P.goff || {})[k], P.uoff[k]); const drag = !(ST[k].src === "bot" || ST[k].src === "opp" || P.locked);
      { const c = campPlace(ar, (P.coff || {})[k]); const x = k === "A" ? c.x : W - c.x - c.w, y = k === "A" ? c.y : H - c.y - c.d;
        camps += campSvg(LISTS[c.list], c.kind, false, x, y, drag && campDrag(k) ? { cls: " sfdrag", attr: `data-dk="${k}" data-camp="1"` } : { cls: " sfbot" }); }
      Object.entries(gp).forEach(([ci, g]) => { if (!vis(k, +ci)) return; const x = k === "A" ? g.x : W - g.x - 4, y = k === "A" ? g.y : H - g.y - 4; const c = ar.corps[ci];
        gens += genSvg(LISTS[g.list], g.q, k === "A" ? corpsColor(c, +ci) : COL.B, x, y, drag && canDrag(k, +ci) ? { cls: " sfdrag sftip", attr: `data-dk="${k}" data-dc="${ci}" data-gen="1"` } : { cls: " sfbot sftip", attr: `data-us="${k}" data-dc="${ci}" data-gen="1"` }); });
      inp.S.units.forEach((u) => { const p = inp.place[u.key]; if (!p || !vis(k, u.corps) || (P.rules && inAmb(k, u.key))) return; const x = k === "A" ? p.x : W - p.x - 4, y = k === "A" ? p.y : H - p.y - u.d;
        const fake = { u: [[x, y, u.p.coh, 0, 0]] }; units += unitSvg({ side: k, it: u.it, list: u.list, corps: u.corps, d: u.d, key: u.key }, fake, 0, ar).replace('class="sfu', ST[k].src === "bot" || ST[k].src === "opp" || P.locked || !canDrag(k, u.corps) ? 'class="sfbot sfu' : `data-dk="${k}" data-dc="${u.corps}" data-key="${esc(u.key)}" class="sfdrag sfu`); }); }
    const r = P.ini; const who = (s) => (P.names ? P.names[s] : s === "A" ? T("sfSideAShort") : T("sfSideBShort"));
    return `<div class="card sfprep">${P.rules ? `<h3>${T(P.stage === "strategy" ? "prBoardDone" : "prStep_" + P.stage)}</h3>` : `<h3>${T("sfPrepTitle")}</h3>
      <p>${T("sfRegionIs", { r: `<b>${esc(T("reg_" + P.region) || P.region)}</b>` })} ${T("sfTerrDone", { n: P.terrain.length })}</p>
      ${P.locked ? "" : `<p class="mut small">${T("sfDeployHelp")}</p>`}`}
      <svg id="sfDeploy" class="sfboard" viewBox="-1 -1 ${W + 2} ${H + 2}" role="img" aria-label="${esc(T("sfPrepTitle"))}">${matSvg(P.region)}${terr}<g>${camps}${units}${gens}</g>${P.rules ? ambMarksSvg("A") : ""}</svg>
      ${P.locked || (P.rules && P.stage !== "deploy") ? "" : `<label class="sfwhole"><input type="checkbox" id="sfWhole"${ST.whole ? " checked" : ""}> ${T("sfWhole")}</label>`}
      ${SIDES.some(hid) ? `<p class="mut small">🔒 ${T("vmHidden")}${SIDES.some((k) => ST[k].src === "hidden") ? " " + T("vmLateRule") : ""}</p>` : ""}
      <div class="row sfctl">${P.locked || P.rules ? "" : `<button type="button" id="sfDepReset">${T("sfDepReset")}</button>`}${mt ? mt : `<button type="button" class="pri" id="sfGo">⚔ ${T("sfPlayGo")}</button><button type="button" id="sfNewGame">🎲 ${T("sfNewGame")}</button>`}</div></div>`;
  }
  function wireDeploy(host) {
    const svg = host.querySelector("#sfDeploy"); if (!svg) return;
    const pt = (e) => { const m = svg.getScreenCTM().inverse(); const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return p; };
    let drag = null;
    svg.querySelectorAll(".sfdrag").forEach((g) => { g.style.cursor = "grab";
      g.addEventListener("pointerdown", (e) => { e.preventDefault(); const k = g.dataset.dk, c = +g.dataset.dc, key = g.dataset.key; const gen = !!g.dataset.gen, camp = !!g.dataset.camp; const whole = !!ST.whole && !gen && !camp;
        ST.prep.goff = ST.prep.goff || { A: {}, B: {} }; ST.prep.coff = ST.prep.coff || { A: {}, B: {} };
        const o = camp ? ST.prep.coff[k].c || { dx: 0, dy: 0 } : gen ? ST.prep.goff[k][c] || { dx: 0, dy: 0 } : whole ? ST.prep.off[k][c] || { dx: 0, dy: 0 } : ST.prep.uoff[k][key] || { dx: 0, dy: 0 };
        drag = { k, c, key, whole, gen, camp, g, lx: 0, ly: 0, moved: false, p0: pt(e), o0: { ...o }, els: whole ? [...svg.querySelectorAll(`.sfdrag[data-dk="${k}"][data-dc="${c}"]`)] : [g] }; drag.els.forEach((x) => (x.dataset.t0 = x.getAttribute("transform"))); drag.base = deployProblem(k);
        svg.setPointerCapture(e.pointerId); drag.els.forEach((x) => x.classList.add("sfgrab")); }); });
    // durante il trascinamento la basetta si ferma dove le regole lo impongono: niente sopra un'altra basetta, niente corpi mescolati,
    // niente oltre la linea di schieramento o fuori dal tavolo
    const storeOf = (d) => (d.camp ? ST.prep.coff[d.k] : d.gen ? ST.prep.goff[d.k] : d.whole ? ST.prep.off[d.k] : ST.prep.uoff[d.k]);
    const idOf = (d) => (d.camp ? "c" : d.gen || d.whole ? d.c : d.key);
    const nvOf = (d, dx, dy) => { const sg = d.k === "A" ? 1 : -1; return { dx: d.o0.dx + sg * dx, dy: d.o0.dy + sg * dy }; }; // l'avversario guarda dall'altro lato
    const problemAt = (d, dx, dy) => { const st = storeOf(d), id = idOf(d), before = st[id]; st[id] = nvOf(d, dx, dy);
      const bad = deployProblem(d.k, d.camp || d.gen ? null : d.whole ? { ci: d.c } : { key: d.key }); if (before) st[id] = before; else delete st[id]; return bad; };
    const fits = (d, dx, dy) => { const b = problemAt(d, dx, dy); return !b || (b === d.base && !["sfDepZone", "sfDepOverlap", "sfDepMixed"].includes(b)); }; // un problema che c'era già (es. accampamento) non blocca lo spostamento
    const paint = (d) => d.els.forEach((x) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(x.dataset.t0); x.setAttribute("transform", `translate(${+m[1] + d.lx} ${+m[2] + d.ly})`); });
    let raf = 0, lastP = null;
    const step = () => { raf = 0; if (!drag || !lastP) return; const dx = lastP.x - drag.p0.x, dy = lastP.y - drag.p0.y; lastP = null;
      if (Math.hypot(dx, dy) > .6) drag.moved = true; if (!drag.moved) return;
      // la basetta (o il corpo) segue il dito ovunque, anche scavalcando un altro corpo: dove non può stare diventa rossa
      // e al rilascio si sistema nel posto libero più vicino (a destra o a sinistra dei corpi già schierati)
      drag.px = dx; drag.py = dy;
      if (fits(drag, dx, dy)) { drag.lx = dx; drag.ly = dy; drag.bad = false; }
      else drag.bad = true;
      paintAt(drag, dx, dy); };
    const paintAt = (d, x0, y0) => d.els.forEach((x) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(x.dataset.t0); x.setAttribute("transform", `translate(${+m[1] + x0} ${+m[2] + y0})`); x.classList.toggle("sfbad", !!d.bad); });
    // posto libero più vicino al punto di rilascio: prima sulla stessa fila, poi spostandosi anche in profondità
    const nearestFit = (d, dx, dy) => { for (let r = 0; r <= 100; r += 2) for (const ddy of [0, 2, -2, 4, -4, 6, -6]) for (const sx of r ? [r, -r] : [0]) { const x = dx + sx, y = dy + ddy; if (fits(d, x, y)) return [x, y]; } return null; };
    svg.addEventListener("pointermove", (e) => { if (!drag) return; lastP = pt(e); if (!raf) raf = requestAnimationFrame(step); });
    svg.addEventListener("pointerup", (e) => { if (!drag) return; if (raf) cancelAnimationFrame(raf); lastP = pt(e); step(); const d = drag; drag = null;
      d.els.forEach((x) => x.classList.remove("sfgrab"));
      if (!d.moved) { const el = d.els.find((x) => x === d.g) || d.els[0]; const x = tipData(el); if (x) AP().unitTip(el, x); return; } // tocco senza trascinare: scheda dell'unità
      if (d.bad) { const f = nearestFit(d, d.px, d.py); if (f) { d.lx = f[0]; d.ly = f[1]; } else { const b = problemAt(d, d.px, d.py); if (b) AP().toast(T(b)); } }
      if (d.lx || d.ly) { storeOf(d)[idOf(d)] = nvOf(d, d.lx, d.ly); } renderSfida(); });
    const wh = host.querySelector("#sfWhole"); if (wh) wh.onchange = () => { ST.whole = wh.checked; };
    const rs = host.querySelector("#sfDepReset"); if (rs) rs.onclick = () => { ST.prep.off = { A: {}, B: {} }; ST.prep.uoff = { A: {}, B: {} }; ST.prep.goff = { A: {}, B: {} }; ST.prep.coff = { A: {}, B: {} }; renderSfida(); };
    const ng = host.querySelector("#sfNewGame"); if (ng) ng.onclick = () => { prepare(); renderSfida(); };
  }

  // ---------- resoconto ----------
  function nameOf(r, id) { const u = r.res.units.find((x) => x.id === id); if (!u) return "?"; const ar = u.side === "A" ? r.arA : r.arB;
    const who = whoS(r, u.side); const ty = u.it ? troopName(u.it) : u.troop; // anche il tipo di truppa: la stessa voce può essere media o pesante (es. Auxilia Palatina)
    const lb = u.it && AP().LBL ? AP().LBL(u.it) : u.label; // etichetta nella lingua dell'utente (in inglese quella dell'Army List)
    const nm = lb && u.label !== u.troop && lb !== ty ? `${lb} · ${ty}` : ty;
    return `<span class="sfn sf-${u.side}">${esc(nm)}</span> <small class="mut">(${who}, ${esc(corpsName(ar, u.corps))})</small>`; }
  function report(r) {
    const E = r.res.events; const F = r.res.frames; const out = [];
    for (let ph = 1; ph < F.length; ph++) {
      const e = E.filter((x) => x.ph === ph); const lines = [];
      if (ph === 1 && r.dis) SIDES.forEach((k) => { const n = (r.dis[k] || []).length; if (n) lines.push(`🐴 ${T("evDis", { s: whoS(r, k), n })}`); });
      e.filter((x) => x.k === "flank").forEach((x) => lines.push(T("evFlank", { a: nameOf(r, x.a), b: nameOf(r, x.b) })));
      e.filter((x) => x.k === "rout").forEach((x) => lines.push(x.b ? T("evRout", { a: nameOf(r, x.a), b: nameOf(r, x.b) }) : T("evRoutShot", { a: nameOf(r, x.a) })));
      e.filter((x) => x.k === "switch").forEach((x) => { const ar = x.s === "A" ? r.arA : r.arB; lines.push(T("evSwitch", { c: esc(corpsName(ar, x.c)), s: whoS(r, x.s), o: T("ord_" + x.o) })); });
      { const seen = new Set(); e.filter((x) => x.k === "avoid" && !seen.has(x.a) && seen.add(x.a)).forEach((x) => lines.push(T("evAvoid", { a: nameOf(r, x.a), t: ((n) => (document.documentElement.lang === "de" ? n : n.charAt(0).toLowerCase() + n.slice(1)))(T("ter_" + x.t)) }))); }
      e.filter((x) => x.k === "hesitant").forEach((x) => lines.push(`<b>😟 ${T("evHesitant", { s: whoS(r, x.s), c: x.c + 1 })}</b>`));
      e.filter((x) => x.k === "messenger").forEach((x) => lines.push(`📜 ${T("evMessenger", { s: whoS(r, x.s), c: x.c + 1 })}`));
      e.filter((x) => x.k === "reliable").forEach((x) => lines.push(`<b>🤝 ${T("evReliable_" + x.how, { s: whoS(r, x.s), c: x.c + 1 })}</b>`));
      e.filter((x) => x.k === "ambush").forEach((x) => lines.push(`<b>🌳 ${T(x.n ? "evAmbush" : "evDecoy", { s: whoS(r, x.s), n: x.n })}</b>`));
      e.filter((x) => x.k === "fmRoll" && x.ok).forEach((x) => { const ar = x.s === "A" ? r.arA : r.arB; const f = (r.flank || {})[x.s]; lines.push(`🐎 ${T("evFmRoll", { c: esc(f ? corpsName(ar, f.ci) : "?"), s: whoS(r, x.s), r: x.r })}`); });
      e.filter((x) => x.k === "fmArrive" || x.k === "fmRepelled").forEach((x) => { const ar = x.s === "A" ? r.arA : r.arB; const f = (r.flank || {})[x.s];
        lines.push(`<b>🐎 ${T(x.k === "fmArrive" ? "evFmArrive" : "evFmRepelled", { c: esc(f ? corpsName(ar, f.ci) : "?"), s: whoS(r, x.s), side: T(x.side === "L" ? "prLeftShort" : "prRightShort"), n: x.n })}</b>`); });
      { const pn = e.filter((x) => x.k === "fmPanic"); if (pn.length) lines.push(T("evFmPanic", { e: pn.filter((x) => x.how === "evade").length, c: pn.filter((x) => x.how === "coh").length, l: pn.filter((x) => x.how === "lost").length })); }
      { const lo = e.filter((x) => x.k === "fmLost").length; if (lo) lines.push(T("evFmLost", { n: lo })); }
      e.filter((x) => x.k === "feint").forEach((x) => lines.push(T("evFeint", { a: nameOf(r, x.a) })));
      e.filter((x) => x.k === "campAssault").forEach((x) => lines.push(T("evCampAssault", { a: nameOf(r, x.a), r: x.r })));
      e.filter((x) => x.k === "campTaken").forEach((x) => lines.push(`<b>⛺ ${T("evCampTaken", { a: nameOf(r, x.a), s: whoS(r, x.s), n: x.kind === "std" ? 4 : 6 })}</b>`));
      e.filter((x) => x.k === "corpsRout").forEach((x) => { const ar = x.s === "A" ? r.arA : r.arB; lines.push(`<i>${T("evCorpsRout", { c: esc(corpsName(ar, x.c)), s: whoS(r, x.s) })}</i>`); });
      e.filter((x) => x.k === "genLost").forEach((x) => { const u = r.res.units.find((y) => y.id === x.a); lines.push(T("evGenLost", { s: whoS(r, u.side), c: x.c + 1 })); });
      e.filter((x) => x.k === "break").forEach((x) => lines.push(`<b>${x.s === "AB" ? T("evBreakBoth") : T("evBreak", { s: whoS(r, x.s) })}</b>`));
      const n = (k) => e.filter((x) => x.k === k).length;
      const sum = T("evSum", { c: n("charge") + n("flank"), m: n("melee"), s: e.filter((x) => x.k === "shot" && x.hit).length, v: n("evade"), r: n("rally") });
      // dadi: mischie (dado + qualità + fattori = totale) e tiri (dado di chi tira contro dado di chi para)
      const dice = e.filter((x) => (x.k === "melee" && x.ro) || (x.k === "shot" && x.dS)).map((x) => x.k === "melee"
        ? T("evDiceMelee", { a: nameOf(r, x.a) + modsTxt(x, "A"), b: nameOf(r, x.b) + modsTxt(x, "B"), da: x.ro.dA, db: x.ro.dB, ma: sgn(x.ro.ta - x.ro.dA), mb: sgn(x.ro.tb - x.ro.dB), ta: x.ro.ta, tb: x.ro.tb, res: x.la >= 99 ? T("evDestroyed", { s: nameOf(r, x.a) }) : x.lb >= 99 ? T("evDestroyed", { s: nameOf(r, x.b) }) : x.la || x.lb ? T("evLoses", { s: nameOf(r, x.la > x.lb ? x.a : x.b), n: Math.max(x.la, x.lb) }) : T("evNoLoss") })
        : T(x.hit ? "evDiceShotHit" : "evDiceShotMiss", { a: nameOf(r, x.a), b: nameOf(r, x.b), ds: x.dS, dt: x.dT, r: x.r, d: x.d }));
      // punti comando: per ogni corpo il dado, i PC e quanti gruppi hanno ricevuto un ordine
      const pcs = e.filter((x) => x.k === "pc").map((x) => { const ar = x.s === "A" ? r.arA : r.arB; return T("evPC", { s: whoS(r, x.s), c: esc(corpsName(ar, x.c)), d: x.d, n: x.n, m: x.m, g: x.g }); });
      out.push(`<li data-ph="${ph}" tabindex="0"><b>${T("sfPhase", { n: ph, t: F.length - 1 })}</b> — <span class="mut">${sum}</span>${lines.length ? `<ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>` : ""}${pcs.length ? `<details class="sfdice"><summary>📯 ${T("evPCs")}</summary><ul>${pcs.map((l) => `<li>${l}</li>`).join("")}</ul></details>` : ""}${dice.length ? `<details class="sfdice"><summary>🎲 ${T("evDice", { n: dice.length })}</summary><ul>${dice.map((l) => `<li>${l}</li>`).join("")}</ul></details>` : ""}</li>`);
    }
    return out.join("");
  }

  const sgn = (n) => (n >= 0 ? "+" + n : String(n));
  // fattore di combattimento finale e modificatori che lo compongono (fianco, appoggi, terreno, altezza, generale, primo turno)
  function modsTxt(x, k) {
    const m = x.mods; if (!m || !x.ro) return ""; const L = [];
    if (m["f" + k]) L.push(T("mod_flank")); if (m["sit" + k]) L.push(T("mod_sit")); if (m["h" + k]) L.push(T("mod_hi")); if (m["g" + k]) L.push(T("mod_gen"));
    if (m["s" + k] && !m["f" + k]) L.push(T("mod_sup", { n: Math.min(3, m["s" + k]) })); if (m["t" + k]) L.push(T(m["t" + k] === 2 ? "mod_terr2" : "mod_terr1")); if (m.first) L.push(T("mod_first"));
    return ` <small class="mut">[${T("mod_cf", { n: sgn(k === "A" ? x.ro.fa : x.ro.fb) })}${L.length ? ": " + L.join(", ") : ""}]</small>`;
  }
  function resultHtml(r) {
    const { res, ini, region, score } = r; const nA = listTitle(r.arA), nB = listTitle(r.arB);
    const head = res.result === "D" ? T("sfDraw") : T("sfWin", { s: whoS(r, res.result === "W" ? "A" : "B") });
    return `<div class="card sfres"><div class="sfhead"><div><h3>${head}${res.broke ? ` <small class="mut">· ${res.broke === "AB" ? T("sfByBoth") : (r.names ? T("evBreak", { s: whoS(r, res.broke) }) : LANGLOW(T("evBreak", { s: whoS(r, res.broke) })))}</small>` : ` <small class="mut">· ${T("sfByTime")}</small>`}</h3>
        <p class="mut small">${T("sfInit", { s: whoS(r, ini.win), a: ini.a, b: ini.b, r: T("reg_" + region) || region })} · ${T("sfSeed")} ${res.seed}</p></div>
        <div class="sfscore"><span class="sf-A">${score[0]}</span>–<span class="sf-B">${score[1]}</span></div></div>
      <div class="sfloss"><div><span class="sfn sf-A">${esc(nA)}</span><div class="sfbar"><i id="sfLA" style="background:${COL.A}"></i></div><small>${T("sfLoss", { l: res.lossA, c: res.cohA })}</small></div>
        <div><span class="sfn sf-B">${esc(nB)}</span><div class="sfbar"><i id="sfLB" style="background:${COL.B}"></i></div><small>${T("sfLoss", { l: res.lossB, c: res.cohB })}</small></div></div>
      ${boardSvg(r)}
      <div class="row sfctl"><button type="button" id="sfFirst" aria-label="${esc(T("sfFirst"))}">⏮</button><button type="button" id="sfPrev" aria-label="${esc(T("sfPrev"))}">◀</button>
        <button type="button" id="sfPlay" class="pri">▶</button><button type="button" id="sfNext" aria-label="${esc(T("sfNext"))}">▶|</button>
        <input type="range" id="sfSlider" min="0" max="${res.frames.length - 1}" value="0" aria-label="${esc(T("sfPhaseSel"))}"><span id="sfPh" class="mut"></span>
        <select id="sfSpeed" aria-label="${esc(T("sfSpeed"))}">${[0.5, 1, 2, 4].map((v) => `<option value="${v}"${(ST.speed || 1) === v ? " selected" : ""}>${String(v).replace(".", ",")}×</option>`).join("")}</select></div>
      ${r.tries && r.tries.length > 1 ? triesHtml(r) : ""}
      <p class="mut small">${T("sfLegend")}</p>
      ${r.bot ? `<p class="small"><b>🤖 ${T("sfBotPlan")}</b> ${r.arB.corps.map((c, ci) => { const th = (r.bot.orders.then || {})[ci]; const tg = (r.bot.orders.tgt || {})[ci]; return r.bot.orders[ci] ? `${esc(corpsName(r.arB, ci))}: ${T("ord_" + r.bot.orders[ci])}${r.bot.orders[ci] === "defend" && tg != null ? " " + pieceLetter(+tg) : ""}${th ? ` → ${T("ord_" + th.o)} (${T("when_" + th.when + "_" + th.n)})` : ""}` : ""; }).filter(Boolean).join(" · ")}</p>` : ""}
      <h4>${T("sfReport")}</h4><ol id="sfLog" class="sflog">${report(r)}</ol>
      <p class="mut small">${T("sfDisclaimer")}</p></div>`;
  }

  // =====================================================================================
  // Partite tra giocatori (database): sfida con invito, schieramento e ordini segreti, battaglia giocata dal sistema
  // =====================================================================================
  const MCOLS = "camp,prep,id,created_at,created_by,player_a,player_b,name_a,name_b,invite_email,points,rules_tour,tournament_id,game_id,round,status,army_a,army_b,seed,ini,region,terrain,days,deadline,result,played_at";
  const myName = () => { const p = AP().profile; const n = p ? [p.first_name, p.last_name].filter(Boolean).join(" ") || p.display_name : ""; return n || (session && session.user.email ? session.user.email.split("@")[0] : "?"); };
  const sfHash = () => (location.hash || "").replace(/^#sfida-?/, "");
  const go = (h) => { location.hash = "#sfida" + (h ? "-" + h : ""); };
  const tourById = (id) => (id ? (AP().TOURS || []).find((t) => String(t.id) === String(id)) || null : null);
  const fmtDate = (d) => { try { return new Date(d).toLocaleString(document.documentElement.lang || "it", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d; } };
  const tabsHtml = (v) => `<nav class="sftabs" aria-label="${esc(T("sfTitle"))}">${[["", "🤖 " + T("vmTabBot")], ["pvp", "👥 " + T("vmTabPvp")], ["mine", "📋 " + T("vmTabMine")], ["tour", "🏆 " + T("vmTabTour")], ["camp", "🗺 " + T("cpTab")]]
    .map(([h, l]) => `<a href="#sfida${h ? "-" + h : ""}" class="${v === h ? "on" : ""}">${l}</a>`).join("")}</nav>`;
  const needLogin = () => `<div class="card"><p>${T("vmLogin")}</p></div>`;
  // scelta della propria lista: quella del costruttore o una salvata
  const pickArmy = (C) => `<label>${T("sfSrc")} <select data-vm="src"><option value="cur"${C.src !== "mine" ? " selected" : ""}>${T("sfSrcCur")}</option><option value="mine"${C.src === "mine" ? " selected" : ""}>${T("sfSrcMine")}</option></select></label>
    ${C.src === "mine" ? `<label><select data-vm="mine"><option value="">—</option>${(mine || []).map((m) => `<option value="${m.id}"${C.mineId === m.id ? " selected" : ""}>${esc(m.name)} (#${m.list_id})</option>`).join("")}</select></label>` : ""}`;
  async function loadPick(C) {
    if (C.src === "mine" && C.mineId) { const { data } = await sb.from("armylists").select("data").eq("id", C.mineId).single(); C.army = data && data.data ? JSON.parse(JSON.stringify(data.data.army || data.data)) : null; }
    else if (C.src !== "mine") C.army = AP().army ? JSON.parse(JSON.stringify(AP().army)) : null; else C.army = null;
  }
  const armyLine = (ar, t) => { if (!ar) return `<p class="mut">${T("sfNoArmy")}</p>`; const e = errsOf(ar, t); const c = A.armyCost(ar, LISTS).total;
    return `<p><b>${esc(listTitle(ar))}</b> · ${c}/${ar.points} pt</p>${e.length ? `<p class="err small">⚠ ${T("sfInvalid", { n: e.length })}: ${esc(e[0].text)}</p>` : `<p class="ok small">✓ ${t ? T("sfValidTour", { t: t.name }) : T("sfValid")}</p>`}`; };
  function wirePick(host, C, again) {
    host.querySelectorAll("[data-vm]").forEach((el) => (el.onchange = async () => { const v = el.value;
      if (el.dataset.vm === "src") { C.src = v; if (v === "mine") C.mineId = (mine && mine[0] && mine[0].id) || null; await loadPick(C); }
      if (el.dataset.vm === "mine") { C.mineId = v || null; await loadPick(C); }
      if (el.dataset.vm === "tour") C.tour = v || "";
      if (el.dataset.vm === "days") C.days = +v;
      if (el.dataset.vm === "email") C.email = v.trim();
      again(); }));
  }

  // ---------- crea una sfida ----------
  async function renderCreate(host) {
    if (!session) { host.insertAdjacentHTML("beforeend", needLogin()); return; }
    const C = ST.C = ST.C || { src: "cur", tour: "", days: 2, email: "" }; if (!C.army) await loadPick(C);
    const t = tourById(C.tour); const ok = C.army && !errsOf(C.army, t).length && (!t || +t.points === +C.army.points || !t.points);
    host.insertAdjacentHTML("beforeend", `<div class="card vmcreate"><h3>👥 ${T("vmCreateTitle")}</h3><p class="mut">${T("vmCreateHelp")}</p>
      <div class="row wrapr">${pickArmy(C)}</div>${armyLine(C.army, t)}
      <div class="row wrapr"><label>${T("sfRules")} <select data-vm="tour"><option value="">${T("sfRulesNone", { p: (C.army && C.army.points) || 200 })}</option>${(AP().TOURS || []).map((x) => `<option value="${x.id}"${String(C.tour) === String(x.id) ? " selected" : ""}>${esc(x.name)} · ${x.points || 200} pt</option>`).join("")}</select></label>
        <label>${T("vmDays")} <select data-vm="days">${[1, 2, 3, 5, 7].map((d) => `<option value="${d}"${C.days === d ? " selected" : ""}>${T("vmDaysN", { n: d })}</option>`).join("")}</select></label></div>
      <div class="vmopp"><label>${T("vmOppSearch")} <input type="search" data-vmq value="${esc(C.q || "")}" placeholder="${esc(T("vmOppPh"))}" autocomplete="off"></label>
        <div class="vmres">${C.opp ? `<span class="chip">✓ ${esc(C.opp.name)}${C.opp.club ? ` <small class="mut">${esc(C.opp.club)}</small>` : ""} <button type="button" class="lnk" data-vmoppx>✕</button></span>` : ""}</div>
        <p class="mut small">${T("vmOppHelp")}</p></div>
      <label class="vmemail">${T("vmEmail")} <input type="email" data-vm="email" value="${esc(C.email || "")}" placeholder="nome@esempio.it"></label>
      <div class="row"><button type="button" class="pri" id="vmCreate"${ok ? "" : " disabled"}>📨 ${T("vmCreateBtn")}</button></div></div>`);
    wirePick(host, C, () => renderSfida());
    // avversario tra gli iscritti al sito che possono giocare la sfida (solo nome e club, mai l'email)
    const q = host.querySelector("[data-vmq]"), res = host.querySelector(".vmres"); let tmo = null;
    const paintOpp = () => { res.innerHTML = C.opp ? `<span class="chip">✓ ${esc(C.opp.name)}${C.opp.club ? ` <small class="mut">${esc(C.opp.club)}</small>` : ""} <button type="button" class="lnk" data-vmoppx>✕</button></span>` : "";
      const x = res.querySelector("[data-vmoppx]"); if (x) x.onclick = () => { C.opp = null; paintOpp(); }; };
    paintOpp();
    if (q) q.oninput = () => { C.q = q.value; clearTimeout(tmo); tmo = setTimeout(async () => {
      if (C.q.trim().length < 2) { paintOpp(); return; }
      const { data } = await sb.rpc("adlg_sfida_players", { p_q: C.q }); const L = data || [];
      res.innerHTML = L.length ? L.map((u, i) => `<button type="button" class="chip chipbtn" data-vmopp="${i}">${esc(u.name)}${u.club ? ` <small class="mut">${esc(u.club)}</small>` : ""}</button>`).join(" ") : `<span class="mut small">${T("vmOppNone")}</span>`;
      res.querySelectorAll("[data-vmopp]").forEach((b) => (b.onclick = () => { C.opp = L[+b.dataset.vmopp]; C.q = ""; q.value = ""; paintOpp(); }));
    }, 250); };
    host.querySelector("#vmCreate").onclick = async () => {
      const b = host.querySelector("#vmCreate"); b.disabled = true;
      const row = { player_a: session.user.id, created_by: session.user.id, name_a: myName(), army_a: C.army, points: C.army.points, rules_tour: C.tour || null, days: C.days, invite_email: C.email || null, invite_user: (C.opp && C.opp.id) || null };
      const { data, error } = await sb.from("adlg_vmatch").insert(row).select("id").single();
      if (error) { b.disabled = false; return AP().toast(T("error", { e: error.message })); }
      ST.C = null; go("m-" + data.id);
    };
  }

  // ---------- invito ricevuto ----------
  async function renderInvite(host, token) {
    if (!session) { host.insertAdjacentHTML("beforeend", needLogin()); return; }
    const { data: pv, error } = await sb.rpc("adlg_vmatch_preview", { p_token: token });
    if (error || !pv) { host.insertAdjacentHTML("beforeend", `<div class="card"><p class="err">${T("vmInvNotFound")}</p></div>`); return; }
    if (pv.mine) { go("m-" + pv.id); return; }
    if (pv.status !== "invited") { host.insertAdjacentHTML("beforeend", `<div class="card"><p>${T("vmInvUsed")}</p></div>`); return; }
    const C = ST.I = ST.I && ST.I.token === token ? ST.I : { token, src: "cur" }; if (!C.army) await loadPick(C);
    const t = tourById(pv.rules_tour); const okPts = C.army && +C.army.points === +pv.points; const ok = C.army && okPts && !errsOf(C.army, t).length;
    host.insertAdjacentHTML("beforeend", `<div class="card vminv"><h3>⚔ ${T("vmInvTitle", { n: esc(pv.name_a || "?") })}</h3>
      <p>${T("vmInvInfo", { p: pv.points, d: pv.days })}${t ? ` · ${T("sfRules")}: <b>${esc(t.name)}</b>` : ""}</p>
      <p>${T("vmInvList", { l: esc(LISTS[pv.list_a] ? `#${pv.list_a} ${listName(LISTS[pv.list_a])}` : "#" + pv.list_a) })}</p>
      <h4>${T("vmYourList")}</h4><div class="row wrapr">${pickArmy(C)}</div>${armyLine(C.army, t)}${C.army && !okPts ? `<p class="err small">${T("vmPtsMismatch", { p: pv.points })}</p>` : ""}
      <div class="row"><button type="button" class="pri" id="vmAccept"${ok ? "" : " disabled"}>✅ ${T("vmAccept")}</button><button type="button" id="vmDecline">${T("vmDecline")}</button></div></div>`);
    wirePick(host, C, () => renderSfida());
    host.querySelector("#vmAccept").onclick = async () => { const { data: id, error: e } = await sb.rpc("adlg_vmatch_accept", { p_token: token, p_army: C.army, p_name: myName() });
      if (e) return AP().toast(T("error", { e: e.message })); ST.I = null; go("m-" + id); };
    host.querySelector("#vmDecline").onclick = async () => { await sb.rpc("adlg_vmatch_decline", { p_token: token }); AP().toast(T("vmDeclined")); go("mine"); };
  }

  // ---------- le mie partite ----------
  async function renderMyMatches(host) {
    if (!session) { host.insertAdjacentHTML("beforeend", needLogin()); return; }
    const { data: inv } = await sb.rpc("adlg_vmatch_my_invites");
    if ((inv || []).length) host.insertAdjacentHTML("beforeend", `<div class="card vminv"><h3>⚔ ${T("vmInvRecv")}</h3>${inv.map((x) => `<p>${T("vmInvLine", { a: esc(x.name_a || "?"), p: x.points, l: esc(LISTS[x.list_a] ? `#${x.list_a} ${listName(LISTS[x.list_a])}` : "#" + x.list_a) })} <a class="btn pri" href="#sfida-i-${x.token}">${T("vmInvOpen")}</a></p>`).join("")}</div>`);
    const { data } = await sb.from("adlg_vmatch").select(MCOLS).or(`player_a.eq.${session.user.id},player_b.eq.${session.user.id}`).order("created_at", { ascending: false }).limit(100);
    const me = session.user.id;
    const rows = (data || []).map((m) => { const iA = m.player_a === me; const opp = iA ? m.name_b : m.name_a; const sc = m.result && m.result.score ? (iA ? m.result.score : [m.result.score[1], m.result.score[0]]) : null;
      return `<tr><td>${fmtDate(m.created_at)}</td><td>${esc(opp || "—")}${m.tournament_id ? ` <small class="mut">🏆 ${T("vmRound", { n: m.round })}</small>` : ""}</td><td><span class="vmst vm-${m.status}">${T("vmSt_" + m.status)}</span>${m.status === "setup" && m.deadline ? `<br><small class="mut">${T("vmDeadline", { d: fmtDate(m.deadline) })}</small>` : ""}</td>
        <td>${sc ? `<b>${sc[0]}–${sc[1]}</b>` : ""}</td><td><a href="#sfida-m-${m.id}">${T("vmOpen")}</a></td></tr>`; }).join("");
    host.insertAdjacentHTML("beforeend", `<div class="card"><h3>📋 ${T("vmTabMine")}</h3>${rows ? `<div class="tscroll"><table class="st vmtab"><thead><tr><th>${T("vmWhen")}</th><th>${T("vmOpp")}</th><th>${T("vmStatus")}</th><th>${T("vmScore")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="mut">${T("vmNone")}</p>`}
      <p><a href="#sfida-pvp" class="btn pri">👥 ${T("vmCreateTitle")}</a></p></div>`);
  }

  // ---------- una partita ----------
  const rot = (t) => ({ ...t, x: 120 - t.x - t.w, y: 80 - t.y - t.h }); // il giocatore B vede il tavolo dal suo lato
  const holdAll = (ar) => Object.fromEntries((ar.corps || []).map((_, i) => [i, "hold"]));
  // generali: basetta quadrata di 1 UD; parte dietro il centro del corpo (unità non leggere) e segue lo spostamento del corpo
  function genPlaces(ar, off, goff, uoff) { // il generale segue il suo corpo (anche gli spostamenti delle singole unità)
    const inp = sideInput(ar, off || {}, uoff || {}); const out = {};
    ar.corps.forEach((c, ci) => { if (!c.general) return; const us = inp.S.units.filter((u) => u.ci === ci && inp.place[u.key]); if (!us.length) return;
      const main = us.filter((u) => !u.p.light).length ? us.filter((u) => !u.p.light) : us;
      const x0 = main.reduce((a, u) => a + inp.place[u.key].x, 0) / main.length, y0 = Math.max(...main.map((u) => inp.place[u.key].y + u.d)) + .6;
      const q = (goff && goff[ci]) || { dx: 0, dy: 0 };
      out[ci] = { x: Math.max(0, Math.min(116, x0 + q.dx)), y: Math.max(52, Math.min(76, y0 + q.dy)), q: c.general.quality, list: c.ally ? c.ally.list : ar.list }; });
    return out;
  }
  const CAMP_W = 8, CAMP_D = 4; // 2×1 UD (40×80 mm), pag. 7
  function campPlace(ar, coff) { const kind = SIM().armyUnits(ar, LISTS, A).campKind || "std"; const o = (coff && coff.c) || coff || { dx: 0, dy: 0 }; // coff = { c: { dx, dy } }
    const x = Math.max(0, Math.min(120 - CAMP_W, 56 + (o.dx || 0))), y = kind === "fort" ? Math.max(52, Math.min(80 - CAMP_D, 76 + (o.dy || 0))) : 80 - CAMP_D;
    return { x, y, w: CAMP_W, d: CAMP_D, kind, list: ar.list }; }
  const campCfg = (ar, coff) => { const c = campPlace(ar, coff); return { x: c.x, y: c.y, w: c.w, d: c.d, kind: c.kind }; };
  const campSvg = (L, kind, taken, x, y, extra) => `<g class="sfcamp${extra.cls || ""}" ${extra.attr || ""} transform="translate(${x} ${y})">${G.campGlyph(L, kind, taken).replace('<svg class="glyph camp"', `<svg class="glyph camp" x="0" y="0" width="${CAMP_W}" height="${CAMP_D}"`)}<title>${esc(T("campTip_" + kind))}</title></g>`;
  const genAtOf = (ar, off, goff, uoff) => Object.fromEntries(Object.entries(genPlaces(ar, off, goff, uoff)).map(([k, v]) => [k, { x: v.x, y: v.y }]));
  const genSvg = (L, q, col, x, y, extra) => `<g class="sfgen${extra.cls || ""}" ${extra.attr || ""} transform="translate(${x} ${y})">${G.genGlyph(L, q, col, 4).replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, '<svg$1 x="0" y="0" width="4" height="4"')}</g>`;
  function matchBattle(m, plans) {
    const pa = plans && plans.a, pb = plans && plans.b; const dA = (pa && pa.deploy) || {}, dB = (pb && pb.deploy) || {};
    LAT = !!m.prep; try { return matchBattle0(m, plans, dA, dB, pa, pb); } finally { LAT = null; } }
  function matchBattle0(m, plans, dA, dB, pa, pb) {
    const dis = (m.prep && m.prep.dis) || {}; const iA = applyDis(sideInput(m.army_a, dA.off, dA.uoff), dis.A), iB = applyDis(sideInput(m.army_b, dB.off, dB.uoff), dis.B);
    const fA = dA.flank || null, fB = dB.flank || null; const att = m.prep && m.prep.att ? m.prep.att : m.ini.win;
    const ambOf = (k, d) => (((m.prep || {}).amb || {})[k] || []).map((q, i) => ({ x: q.x, y: q.y, behind: !!q.behind, keys: (d.ambKeys || [])[i] || [] }));
    const res = BT().play({ S: iA.S, place: iA.place, genAt: genAtOf(m.army_a, dA.off, dA.goff, dA.uoff), camp: campCfg(m.army_a, dA.coff), orders: pa ? pa.orders : holdAll(m.army_a), posture: pa ? pa.posture : "balanced", flank: fA, amb: ambOf("A", dA) },
      { S: iB.S, place: iB.place, genAt: genAtOf(m.army_b, dB.off, dB.goff, dB.uoff), camp: campCfg(m.army_b, dB.coff), orders: pb ? pb.orders : holdAll(m.army_b), posture: pb ? pb.posture : "balanced", flank: fB, amb: ambOf("B", dB) }, { seed: m.seed, region: m.region, terrain: m.terrain, initA: att === "A" });
    return { res, ini: m.ini, region: m.region, att, dis, flank: { A: fA, B: fB }, arA: m.army_a, arB: m.army_b, score: BT().score(res), names: { A: m.name_a || "A", B: m.name_b || "B" } };
  }
  async function renderMatch(host, id, force) {
    if (!session) { host.insertAdjacentHTML("beforeend", needLogin()); return; }
    let M = ST.M;
    if (!M || M.id !== id || force) {
      const { data: m, error } = await sb.from("adlg_vmatch").select(MCOLS).eq("id", id).maybeSingle();
      if (error || !m) { host.insertAdjacentHTML("beforeend", `<div class="card"><p class="err">${T("vmNotFound")}</p></div>`); return; }
      M = ST.M = { id, m, side: m.player_a === session.user.id ? "A" : m.player_b === session.user.id ? "B" : null };
      // il sistema crea la partita (una volta): iniziativa, regione scelta da chi la vince, terreno di quella regione
      if (m.status === "setup" && m.seed == null && M.side) {
        const seed = 1 + Math.floor(Math.random() * 999999); const rnd = SIM().rng(seed * 7 + 3);
        const ini = rollInitiative(m.army_a, m.army_b, rnd);
        await sb.rpc("adlg_vmatch_setup", { p_id: id, p_seed: seed, p_ini: ini, p_region: null, p_terrain: null });
        return renderMatch(host, id, true);
      }
      // preparazione da regolamento (le partite nuove): stato iniziale condiviso, il primo a muovere è chi ha vinto l'iniziativa
      if (m.status === "setup" && m.seed != null && !m.region && !m.prep && M.side) {
        const P0 = { rules: true, seed: m.seed, ini: m.ini, region: null, terrain: [], stage: "role", log: [], pick: { A: [], B: [] }, planned: { A: false, B: false }, place: { A: {}, B: {} }, ver: 1, actor: m.ini.win, nd: 0, ...(m.camp && m.camp.reg ? { fix: { reg: m.camp.reg, place: m.camp.place || "" } } : {}) };
        await sb.rpc("adlg_vmatch_prep", { p_id: id, p_prep: P0 }); return renderMatch(host, id, true);
      }
      // scaduto il tempo senza che l'attaccante abbia scelto: la regione la sceglie il sistema
      if (m.status === "setup" && m.seed != null && !m.region && !m.prep && M.side && m.deadline && new Date(m.deadline) < new Date()) {
        const attA = m.ini.win === "A"; const region = chooseRegion(attA ? m.army_a : m.army_b, defRegions(attA ? m.army_b : m.army_a));
        await sb.rpc("adlg_vmatch_region", { p_id: id, p_region: region, p_terrain: BT().makeTerrain(region, 120, 80, SIM().rng(m.seed * 7 + 11)) });
        return renderMatch(host, id, true);
      }
      if (m.status === "setup" && M.side) { const { data: pl } = await sb.from("adlg_vmatch_plan").select("*").eq("match_id", id).maybeSingle(); M.plan = pl || null; const { data: stt } = await sb.rpc("adlg_vmatch_state", { p_id: id }); M.state = stt || {}; }
      if (m.status === "played" || (m.status === "setup" && m.region && M.state && ((M.state.a && M.state.b) || (m.deadline && new Date(m.deadline) < new Date())))) {
        const { data: rv } = await sb.rpc("adlg_vmatch_reveal", { p_id: id });
        if (rv && !rv.waiting) { m.status = "played"; M.r = matchBattle(m, rv); ST.play = { f: 0, t: 0, on: false };
          if (!m.result) { const r = M.r.res; await sb.rpc("adlg_vmatch_result", { p_id: id, p_result: { score: M.r.score, result: r.result, broke: r.broke, lossA: r.lossA, lossB: r.lossB, cohA: r.cohA, cohB: r.cohB, phases: r.phases } }); } }
      }
    }
    const m = M.m; const me = M.side; const opp = me === "A" ? m.name_b : m.name_a;
    const head = `<div class="card vmhead"><h3>⚔ ${esc(m.name_a || "?")} <span class="mut">vs</span> ${esc(m.name_b || "…")}</h3>
      <p class="mut small">${esc(listTitle(m.army_a))}${m.army_b ? ` · ${esc(listTitle(m.army_b))}` : ""} · ${m.points} pt${tourById(m.rules_tour) ? ` · ${T("sfRules")}: ${esc(tourById(m.rules_tour).name)}` : ""} · <span class="vmst vm-${m.status}">${T("vmSt_" + m.status)}</span></p></div>`;
    if (m.status === "invited") {
      let link = ""; if (m.created_by === session.user.id) { const { data: tk } = await sb.rpc("adlg_vmatch_link", { p_id: id }); if (tk) link = location.origin + location.pathname + "#sfida-i-" + tk; }
      host.insertAdjacentHTML("beforeend", head + `<div class="card">${link ? `<p>${T("vmShare")}</p><p class="row wrapr"><input type="text" readonly id="vmLink" value="${esc(link)}" class="vmlink"><button type="button" id="vmCopy">📋 ${T("vmCopy")}</button>
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(T("vmWaText", { n: myName(), l: link }))}">WhatsApp</a></p>${m.invite_email ? `<p class="mut small">${T("vmMailed", { e: esc(m.invite_email) })}</p>` : ""}
        <p><button type="button" id="vmCancel">${T("vmCancel")}</button></p>` : `<p>${T("vmWaitAccept")}</p>`}</div>`);
      const cp = host.querySelector("#vmCopy"); if (cp) cp.onclick = () => { const i = host.querySelector("#vmLink"); i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand("copy"); } AP().toast(T("vmCopied")); };
      const cc = host.querySelector("#vmCancel"); if (cc) cc.onclick = async () => { await sb.rpc("adlg_vmatch_cancel", { p_id: id }); go("mine"); };
      return;
    }
    if (m.status === "declined" || m.status === "cancelled") { host.insertAdjacentHTML("beforeend", head); return; }
    if (m.status === "played" && M.r) {
      ST.res = M.r; host.insertAdjacentHTML("beforeend", head + `<div id="sfOut">${resultHtml(M.r)}</div>`); wire(host); drawFrame(M.r, ST.play.f, 0); paintBtns(); return;
    }
    if (!me) { host.insertAdjacentHTML("beforeend", head + `<div class="card"><p>${T("vmWaitPlayers")}</p></div>`); return; }
    if (m.prep && m.status === "setup") return renderMatchPrep(host, M, head);
    // ---- preparazione: il mio schieramento e i miei ordini (segreti) ----
    const myArmy = me === "A" ? m.army_a : m.army_b, oppArmy = me === "A" ? m.army_b : m.army_a;
    // iniziativa tirata: l'attaccante sceglie la regione del difensore, vedendo il nome dell'esercito avversario
    if (!m.region) {
      const iAtt = m.ini.win === me; const nmOf = (s) => (s === me ? T("sfSideAShort") : opp || "?");
      host.insertAdjacentHTML("beforeend", head + `<div class="card">${stepsHtml("region")}</div>` + regionHtml({ att: nmOf(m.ini.win), def: nmOf(m.ini.win === "A" ? "B" : "A"), ra: m.ini.win === "A" ? m.ini.a : m.ini.b, rb: m.ini.win === "A" ? m.ini.b : m.ini.a,
        opp: listTitle(oppArmy), regs: defRegions(iAtt ? oppArmy : myArmy), region: null, canPick: iAtt, waitFor: opp || "?" }) + (iAtt ? "" : `<p><button type="button" id="vmReload">↻ ${T("vmReload")}</button></p>`));
      const rg = host.querySelector("#sfRegionGo"); if (rg) rg.onclick = async () => { const region = host.querySelector("#sfRegionSel").value; rg.disabled = true;
        const { error } = await sb.rpc("adlg_vmatch_region", { p_id: id, p_region: region, p_terrain: BT().makeTerrain(region, 120, 80, SIM().rng(m.seed * 7 + 11)) });
        if (error) { AP().toast(T("error", { e: error.message })); rg.disabled = false; return; } renderMatchFresh(id); };
      const rl = host.querySelector("#vmReload"); if (rl) rl.onclick = () => renderMatchFresh(id);
      return;
    }
    const pl = M.plan || { deploy: {}, orders: {}, posture: "balanced", confirmed: false };
    // le modifiche fatte dall'ultima visualizzazione (ordini, atteggiamento, spostamenti, «schieramento iniziale») restano
    if (M.ui && ST.A && ST.A.src === "match" && ST.A.army === myArmy) { M.ui.posture = ST.A.posture || M.ui.posture; M.ui.orders = ST.A.orders || M.ui.orders; if (ST.prep && ST.prep.seed === m.seed) { M.ui.off = ST.prep.off.A; M.ui.uoff = ST.prep.uoff.A; M.ui.goff = (ST.prep.goff || {}).A || M.ui.goff; M.ui.coff = (ST.prep.coff || {}).A || M.ui.coff; } }
    ST.res = null;
    if (!M.ui) M.ui = { orders: { ...(pl.orders || {}) }, posture: pl.posture || "balanced", off: (pl.deploy && pl.deploy.off) || {}, uoff: (pl.deploy && pl.deploy.uoff) || {}, goff: (pl.deploy && pl.deploy.goff) || {}, coff: (pl.deploy && pl.deploy.coff) || {} };
    ST.A = { army: myArmy, src: "match", orders: M.ui.orders, posture: M.ui.posture }; ST.B = { army: oppArmy, src: "hidden" };
    const iniMe = { win: m.ini.win === me ? "A" : "B", a: me === "A" ? m.ini.a : m.ini.b, b: me === "A" ? m.ini.b : m.ini.a };
    ST.prep = { seed: m.seed, ini: iniMe, region: m.region, terrain: me === "A" ? m.terrain : m.terrain.map(rot), off: { A: M.ui.off, B: {} }, uoff: { A: M.ui.uoff, B: {} }, goff: { A: M.ui.goff || {}, B: {} }, coff: { A: M.ui.coff || {}, B: {} }, names: { A: T("sfSideAShort"), B: opp || "?" } };
    const st = M.state || {}; const myConf = me === "A" ? st.a : st.b, oppConf = me === "A" ? st.b : st.a;
    // passi: schieramento → (attesa dell'avversario) → strategia con i due schieramenti visibili → partita avviata
    if (!M.ui.stage) M.ui.stage = myConf ? "launched" : pl.deploy && pl.deploy.done ? "strategy" : "deploy";
    let oppDep = null;
    if (M.ui.stage !== "deploy") { const { data: dp } = await sb.rpc("adlg_vmatch_deploys", { p_id: id }); if (dp && !dp.waiting) oppDep = me === "A" ? dp.b : dp.a; }
    if (M.ui.stage !== "deploy" && !oppDep) M.ui.stage = "waitDeploy"; else if (M.ui.stage === "waitDeploy" && oppDep) M.ui.stage = myConf ? "launched" : "strategy";
    if (oppDep) { ST.B = { army: oppArmy, src: "opp" }; ST.prep.off.B = oppDep.off || {}; ST.prep.uoff.B = oppDep.uoff || {}; ST.prep.goff.B = oppDep.goff || {}; ST.prep.coff.B = oppDep.coff || {}; }
    const stage = M.ui.stage; ST.prep.locked = stage !== "deploy"; ST.prep.stage = stage === "deploy" ? "deploy" : "strategy";
    const steps = `      <p class="small">${T("vmDeadline", { d: fmtDate(m.deadline) })} · ${T("vmOppState", { n: esc(opp || "?") })}: <b>${oppConf ? T("vmReady") : T("vmNotReady")}</b></p>`;
    const ords = BT().ORDERS, posts = BT().POSTURES;
    let panel = "", btns = "";
    if (stage === "deploy") btns = `<button type="button" class="pri" id="vmDeployDone">${T("vmDeployDone")} →</button>`;
    if (stage === "waitDeploy") panel = `<div class="card sfside sf-A"><h3>⏳ ${T("vmStep1")}</h3><p>${T("vmWaitDeploy", { n: esc(opp || "?") })}</p>
      <p class="row wrapr"><button type="button" id="vmBackDeploy">← ${T("vmBackDeploy")}</button><button type="button" id="vmReload">↻ ${T("vmReload")}</button></p></div>`;
    if (stage === "strategy") panel = `<p class="mut small">👁 ${T("vmBothDeployed", { n: esc(opp || "?") })}</p>` + stratHtml("A", myArmy, M.ui.orders, T("vmStep2")) + `<div class="card row wrapr"><button type="button" class="pri" id="vmLaunch">⚔ ${T("vmLaunch")}</button></div>`;
    if (stage === "launched") panel = `<div class="card sfside sf-A"><h3>⚔ ${T("vmStep3")}</h3><p>${T("vmLaunched", { n: esc(opp || "?") })}</p><p><button type="button" id="vmUnlaunch">${T("vmUnlaunch")}</button></p></div>`;
    host.insertAdjacentHTML("beforeend", head + `<div class="card">${stepsHtml(stage === "launched" ? "battle" : stage === "waitDeploy" ? "deploy" : stage)}${steps}</div>` + deployHtml(btns || " ") + panel);
    // i cambi di ordini e atteggiamento (gestiti da wire) e gli spostamenti (wireDeploy) aggiornano M.ui; qui si salvano
    wire(host); wireDeploy(host);
    M.ui.orders = ST.A.orders; M.ui.posture = ST.A.posture;
    const planNow = () => ({ deploy: { off: ST.prep.off.A, uoff: ST.prep.uoff.A, goff: ST.prep.goff.A, coff: ST.prep.coff.A, done: M.ui.stage !== "deploy" }, orders: M.ui.orders, posture: M.ui.posture });
    const save = async (confirmed) => { const { error } = await sb.from("adlg_vmatch_plan").upsert({ match_id: id, user_id: session.user.id, ...planNow(), confirmed, updated_at: new Date().toISOString() }); if (error) { AP().toast(T("error", { e: error.message })); return false; } M.saved = JSON.stringify(planNow()); return true; };
    const sig = JSON.stringify(planNow());
    if (M.saved !== undefined && M.saved !== sig && stage !== "launched") await save(false);
    else if (M.saved === undefined) M.saved = sig;
    const q = (s) => host.querySelector(s);
    if (q("#vmDeployDone")) q("#vmDeployDone").onclick = async () => { const bad = deployProblem("A"); if (bad) return AP().toast(T(bad)); M.ui.stage = "strategy"; ST.prep.locked = true; ST.prep.stage = "strategy";
      if (await save(false)) { M.saved = undefined; renderSfida(); window.scrollTo({ top: 0, behavior: "smooth" }); } };
    // finché l'avversario non ha finito si può ancora correggere lo schieramento
    if (q("#vmBackDeploy")) q("#vmBackDeploy").onclick = async () => { M.ui.stage = "deploy"; ST.prep.locked = false; ST.prep.stage = "deploy"; renderSfida(); };
    if (q("#vmReload")) q("#vmReload").onclick = () => renderMatchFresh(id);
    if (q("#vmLaunch")) q("#vmLaunch").onclick = async () => { const bad = deployProblem("A"); if (bad) return AP().toast(T(bad)); M.ui.stage = "launched"; ST.prep.locked = true;
      if (await save(true)) { AP().toast(T("vmConfirmedToast")); renderMatchFresh(id); } };
    if (q("#vmUnlaunch")) q("#vmUnlaunch").onclick = async () => { M.ui.stage = "strategy"; if (await save(false)) { if (me === "A") st.a = false; else st.b = false; renderSfida(); } };
  }
  async function renderMatchFresh(id) { ST.M = null; await renderSfida(); }

  // ---------- tornei virtuali ----------
  async function renderTours(host) {
    const vt = (AP().TOURS || []).filter((t) => t.virtual && !t.closed);
    const cards = vt.map((t) => `<div class="card vmtour"><h3>🏆 ${esc(t.name)}</h3><p class="mut small">${t.points || 200} pt · ${T("vmDaysN", { n: t.vdays || 2 })}${t.event_date ? " · " + esc(t.event_date) : ""}</p>
      <p class="row wrapr"><a class="btn" href="#tournaments-${t.id}">${T("vmToursOpen")}</a>${session ? ` <a class="btn pri" href="#tournaments-${t.id}">${T("vmToursJoin")}</a>` : ""}</p></div>`).join("");
    let mineH = "";
    if (session) {
      const me = session.user.id;
      const { data } = await sb.from("adlg_vmatch").select(MCOLS).not("tournament_id", "is", null).or(`player_a.eq.${me},player_b.eq.${me}`).order("created_at", { ascending: false }).limit(100);
      const rows = (data || []).map((m) => { const iA = m.player_a === me; const sc = m.result && m.result.score ? (iA ? m.result.score : [m.result.score[1], m.result.score[0]]) : null; const t = tourById(m.tournament_id);
        return `<tr><td>${esc(t ? t.name : "?")}</td><td>${T("vmRound", { n: m.round })}</td><td>${esc((iA ? m.name_b : m.name_a) || "—")}</td><td><span class="vmst vm-${m.status}">${T("vmSt_" + m.status)}</span>${m.status === "setup" && m.deadline ? `<br><small class="mut">${T("vmDeadline", { d: fmtDate(m.deadline) })}</small>` : ""}</td><td>${sc ? `<b>${sc[0]}–${sc[1]}</b>` : ""}</td><td><a href="#sfida-m-${m.id}">${T("vmOpen")}</a></td></tr>`; }).join("");
      if (rows) mineH = `<div class="card"><h3>📋 ${T("vmToursMy")}</h3><div class="tscroll"><table class="st vmtab vmtourtab"><thead><tr><th>🏆</th><th>#</th><th>${T("vmOpp")}</th><th>${T("vmStatus")}</th><th>${T("vmScore")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    }
    host.insertAdjacentHTML("beforeend", `<p class="mut">${T("vmToursIntro")}</p>${mineH}${cards || `<div class="card"><p class="mut">${T("vmToursNone")}</p></div>`}`);
  }

  // area di prova: aperta all'amministratore o a chi ha inserito la password. La password la controlla il server
  // (adlg_sfida_unlock) e senza accesso il database rifiuta creazione, accettazione e schieramento.
  const ACC = { uid: null, ok: false, guest: false, busy: null };
  const unlocked = () => { const p = AP().profile; if (p && p.is_admin) return true; return !!(session && ACC.uid === session.user.id && ACC.ok); };
  // ospite: invitato a una campagna (o già dentro), senza accesso al resto: vede solo le sue campagne e le battaglie che ne nascono
  const guest = () => !unlocked() && !!(session && ACC.uid === session.user.id && ACC.guest);
  const guestView = (v) => guest() && (v === "camp" || /^(camp|m)-[0-9a-f]{8}-/.test(v));
  async function loadAcc(again) { sync(); if (!session) { ACC.uid = null; ACC.ok = ACC.guest = false; return; } if (ACC.uid === session.user.id && !(again && !unlocked() && !ACC.guest)) return; if (ACC.busy) return ACC.busy;
    ACC.busy = (async () => { const uid = session.user.id; const { data } = await sb.from("adlg_sfida_access").select("user_id").eq("user_id", uid).maybeSingle(); const g = data ? null : (await sb.rpc("adlg_campaign_guest_any")).data; ACC.uid = uid; ACC.ok = !!data; ACC.guest = g === true; ACC.busy = null; })(); return ACC.busy; }
  // nessuna voce nel menu: alla Sfida si arriva solo dal link diretto (#sfida) e con la password
  function paintNav() { sync(); if (session && ACC.uid !== session.user.id) loadAcc(); }
  window.ADLG_SFIDA_ON = () => unlocked(); window.ADLG_CAMP_ON = () => unlocked() || guest();
  // una visualizzazione alla volta: due chiamate ravvicinate (accesso e indirizzo) non si mescolano
  let RQ = Promise.resolve();
  function renderSfida() { RQ = RQ.then(renderNow, renderNow).catch((e) => console.error(e)); return RQ; }
  async function renderNow() {
    sync(); const host = document.getElementById("sfidaBody"); if (!host) return; paintNav();
    await loadAcc(true);
    if (!unlocked() && !guestView(sfHash())) {
      // senza accesso non si vede nulla della funzione: solo «area riservata» e il campo password
      host.innerHTML = `<div class="card sflock"><h2>🔒 ${T("sfRestricted")}</h2>${session ? `
        <form id="sfPassF" class="row wrapr"><label>${T("sfPass")} <input type="password" id="sfPass" autocomplete="off"></label><button class="pri" type="submit">${T("sfUnlock")}</button></form><p id="sfPassErr" class="err" hidden></p>` : `<p>${T("sfRestrictedLogin")}</p>`}</div>`;
      const f = host.querySelector("#sfPassF");
      if (f) f.onsubmit = async (e) => { e.preventDefault(); const { data, error } = await sb.rpc("adlg_sfida_unlock", { p_pass: host.querySelector("#sfPass").value.trim() });
        const er = host.querySelector("#sfPassErr");
        if (data === true) { ACC.ok = true; ACC.uid = session.user.id; paintNav(); renderSfida(); } else { er.textContent = error && /troppi/.test(error.message) ? T("sfPassMany") : T("sfPassBad"); er.hidden = false; } };
      return;
    }
    if (!BT() || !SIM()) { host.innerHTML = `<p>${T("error", { e: "battle.js" })}</p>`; return; }
    const hv = sfHash(); const view = hv.startsWith("m-") ? "m" : hv.startsWith("i-") ? "i" : hv;
    if (session && mine === null) { const { data } = await sb.from("armylists").select("id,name,list_id").eq("owner", session.user.id).order("updated_at", { ascending: false }).limit(200); mine = data || []; }
    if (ST.camp && (view === "m" || view === "i" || view === "pvp")) campEnd(); // si apre un'altra partita: la battaglia della campagna resta in attesa
    if (view && view !== "bot") {
      host.innerHTML = guest() ? (view === "m" ? `<p><a href="#sfida-camp">← ${T("cpBackList")}</a></p>` : "") : `<h2>⚔ ${T("sfTitle")}</h2>${tabsHtml(view === "m" || view === "i" ? "" : view.startsWith("camp") ? "camp" : view)}`;
      if (view === "pvp") return renderCreate(host);
      if (view === "mine") return renderMyMatches(host);
      if (view === "tour") return renderTours(host);
      if (view === "camp" || view.startsWith("camp-")) { if (window.ADLG_CAMPAIGN) return window.ADLG_CAMPAIGN.render(host); host.insertAdjacentHTML("beforeend", `<p>${T("loading")}</p>`); return; }
      if (view === "i") return renderInvite(host, hv.slice(2));
      if (view === "m") return renderMatch(host, hv.slice(2));
    }
    if (ST.camp && !ST.A.army) ST.camp = null;
    if (ST.A.src === "match") { ST.A = { src: "cur" }; ST.B = { src: "typ", list: null }; ST.prep = null; ST.res = null; }
    if (session && mine === null) { const { data } = await sb.from("armylists").select("id,name,list_id").eq("owner", session.user.id).order("updated_at", { ascending: false }).limit(200); mine = data || []; }
    // l'esercito «in costruzione» segue il costruttore: se nel frattempo è cambiato si ricarica
    for (const k of SIDES) if (ST[k].src === "cur" && ST[k].army && ST[k].curSig !== JSON.stringify(AP().army || null)) { ST[k].army = null; ST.prep = null; ST.res = null; }
    for (const k of SIDES) if (!ST[k].army) await loadSide(k);
    if (ST.B.src === "bot" && ST.B.botList === "hist" && ST.A.army && ST.B.histFor !== histSig()) { ST.B.army = null; ST.prep = null; ST.res = null; await loadSide("B"); }
    const arA = armyOf(ST.A), arB = armyOf(ST.B); const P = ST.prep && arA && arB ? ST.prep : null;
    const stage = ST.res ? "battle" : P ? P.stage : "army"; const bot = ST.B.src === "bot";
    const nm = (k) => (k === "A" ? T("sfSideAShort") : bot ? T("sfBotName") : T("sfSideBShort"));
    let body = "";
    if (P && P.rules) body += prepHtml();
    else if (P) {
      const att = P.ini.win, def = att === "A" ? "B" : "A";
      body += regionHtml({ att: nm(att), def: nm(def), ra: P.ini[att.toLowerCase()], rb: P.ini[def.toLowerCase()], opp: listTitle(arB), regs: defRegions(att === "A" ? arB : arA), region: P.region, botPicked: P.botPicked, canPick: !P.region });
      if (P.region) {
        P.locked = P.stage !== "deploy";
        const btns = P.stage === "deploy" ? `<button type="button" class="pri" id="sfDeployDone">${T("vmDeployDone")} →</button>` : `<button type="button" id="sfNewGame">🎲 ${T("sfNewGame")}</button>`;
        body += deployHtml(btns);
        // dopo lo schieramento si vede quello dell'avversario e non si torna indietro: si sceglie la strategia
        if (P.stage === "strategy") body += (bot ? `<p class="mut small">👁 ${T("sfBotDeployed")}</p>` : "") + stratHtml("A", arA, ST.A.orders, T("vmStep2") + " · " + T("sfSideA")) + (bot ? "" : stratHtml("B", arB, ST.B.orders, T("vmStep2") + " · " + T("sfSideB")))
          + `<div class="card row wrapr sfgo"><button type="button" class="pri" id="sfGo">⚔ ${T("vmLaunch")}</button></div>`;
      }
    }
    host.innerHTML = `<h2>⚔ ${T("sfTitle")}</h2>${tabsHtml("")}${ST.camp ? `<div class="card row wrapr sfcamp"><b>🗺 ${T("cpFightTitle")}: ${esc(ST.camp.title)} · ${esc(ST.camp.a)} – ${esc(ST.camp.b)}</b><button type="button" class="${ST.camp.done ? "pri" : ""}" id="sfCampBack">${ST.camp.done ? `✓ ${T("cpFightBack")}` : T("cpFightLater")}</button></div>` : ""}<div class="card">${stepsHtml(stage)}</div>
      <div class="card row wrapr sfrules"${ST.camp ? " hidden" : ""}><label>${T("sfRules")} <select data-sf="tour"><option value="">${T("sfRulesNone", { p: (ST.A.army && ST.A.army.points) || 200 })}</option>${(AP().TOURS || []).map((t) => `<option value="${t.id}"${String(ST.tour) === String(t.id) ? " selected" : ""}>${esc(t.name)} · ${t.points || 200} pt</option>`).join("")}</select></label></div>
      <div class="sfgrid"${ST.camp ? " hidden" : ""}>${sidePanel("A")}${sidePanel("B")}</div>
      <div class="card row wrapr sfgo"${ST.camp ? " hidden" : ""}><button type="button" class="pri" id="sfPrep"${arA && arB ? "" : " disabled"}>🎲 ${T(ST.prep ? "sfNewGame" : "sfRollIni")}</button></div>
      ${ST.camp && ST.camp.done ? "" : body}
      <div id="sfOut">${ST.res ? resultHtml(ST.res) : ""}</div>${bot && !ST.camp ? recordHtml() : ""}`;
    wire(host); wireDeploy(host); wirePrep(host);
    const cb = host.querySelector("#sfCampBack"); if (cb) cb.onclick = () => { campEnd(); go("camp-solo"); };
    const q = (x) => host.querySelector(x);
    if (q("#sfRegionGo")) q("#sfRegionGo").onclick = () => { pickRegion(q("#sfRegionSel").value); renderSfida().then(() => { const d = document.querySelector(".sfprep"); if (d) d.scrollIntoView({ behavior: "smooth" }); }); };
    if (q("#sfDeployDone")) q("#sfDeployDone").onclick = () => { const bad = deployProblem("A") || (!bot && deployProblem("B")); if (bad) return AP().toast(T(bad)); P.stage = "strategy"; renderSfida(); };
    if (q("#sfBackDeploy")) q("#sfBackDeploy").onclick = () => { P.stage = "deploy"; renderSfida(); };
    if (ST.res) { drawFrame(ST.res, ST.play.f, 0); paintBtns(); }
  }

  function wire(host) {
    // ricerca negli elenchi degli eserciti: si ricostruiscono solo le voci del menu accanto
    host.querySelectorAll("[data-sfq]").forEach((inp) => (inp.oninput = () => { const k = inp.dataset.k, f = inp.dataset.sfq, sv = ST[k];
      const sel = host.querySelector(`select[data-sf="${f}"][data-k="${k}"]`); if (!sel) return;
      const all = Object.keys(LISTS).filter((x) => /^\d+$/.test(x)).map(Number).sort((a, b) => a - b);
      if (f === "list") sel.innerHTML = listOptions(all, sv.list, inp.value);
      else { const ids = tourSel() ? all.filter((id) => A.tournamentAllows(LISTS[id], tourSel())) : all; const keep = [...sel.options].filter((o) => o.value === "" || o.value === "hist").map((o) => o.outerHTML).join("");
        sel.innerHTML = keep + listOptions(ids, sv.botList, inp.value); } }));
    host.querySelectorAll("[data-sf]").forEach((el) => (el.onchange = async () => {
      const k = el.dataset.k, s = k && ST[k]; const v = el.value;
      if (el.dataset.sf === "src") { s.src = v; s.army = null; if (v === "mine") s.mineId = (mine && mine[0] && mine[0].id) || null; await loadSide(k); }
      if (el.dataset.sf === "list") { s.list = +v; s.army = null; await loadSide(k); }
      if (el.dataset.sf === "botlist") { s.botList = v === "hist" ? v : v ? +v : null; s.army = null; await loadSide(k); }
      if (el.dataset.sf === "mine") { s.mineId = v || null; s.army = null; await loadSide(k); }
      if (el.dataset.sf === "ord") s.orders[+el.dataset.ci] = v;
      // «Difendi il terreno»: pezzo scelto con la sua lettera; di partenza il più vicino al proprio bordo
      if (el.dataset.sf === "tgt") { s.orders.tgt = s.orders.tgt || {}; s.orders.tgt[+el.dataset.ci] = +v; }
      if ((el.dataset.sf === "ord" || el.dataset.sf === "then") && v === "defend") { const ci = +el.dataset.ci; s.orders.tgt = s.orders.tgt || {};
        if (s.orders.tgt[ci] == null) { const terr = (ST.prep && ST.prep.terrain) || []; let best = 0; terr.forEach((t, i) => { const c = t.y + t.h / 2, b = terr[best].y + terr[best].h / 2; if (k === "B" ? c < b : c > b) best = i; }); s.orders.tgt[ci] = best; } }
      // seconda strategia del corpo e condizione per passarci (salvata dentro gli ordini, così vale anche per le partite tra giocatori)
      if (el.dataset.sf === "then" || el.dataset.sf === "when") { const ci = +el.dataset.ci; s.orders.then = s.orders.then || {}; const t = s.orders.then[ci] || { o: "", when: "ph", n: 5 };
        if (el.dataset.sf === "then") t.o = v; else { const [w, n] = v.split(":"); t.when = w; t.n = +n; }
        if (t.o) s.orders.then[ci] = t; else delete s.orders.then[ci]; s.then = s.orders.then; }
      if (el.dataset.sf === "post") s.posture = v;
      if (el.dataset.sf === "region") ST.region = v;
      if (el.dataset.sf === "tour") { ST.tour = v || ""; const t = tourSel(); if (t && +ST.B.botList && !A.tournamentAllows(LISTS[+ST.B.botList], t)) ST.B.botList = ""; // esercito non ammesso: a caso tra quelli del torneo
        if (ST.B.src === "bot") { ST.B.army = null; await loadSide("B"); } }
      if (["src", "list", "mine", "botlist", "tour"].includes(el.dataset.sf)) { ST.prep = null; ST.res = null; }
      renderSfida();
    }));
    const pp = host.querySelector("#sfPrep"); if (pp) pp.onclick = () => { prepare(); if (!ST.prep) return; renderSfida().then(() => { const d = document.querySelector(".sfprep"); if (d) d.scrollIntoView({ behavior: "smooth" }); }); };
    const go = host.querySelector("#sfGo"); if (go) go.onclick = () => { fight(); renderSfida().then(() => { ST.play.on = true; ST.play.last = 0; paintBtns(); requestAnimationFrame(playLoop); const o = document.getElementById("sfOut"); if (o) o.scrollIntoView({ behavior: "smooth" }); }); };
    const rc = host.querySelector("#sfRecClear"); if (rc) rc.onclick = () => { try { localStorage.removeItem(REC_KEY); } catch (e) { /* niente memoria del browser */ } renderSfida(); };
    const r = ST.res; if (!r) return; const F = r.res.frames;
    const set = (f) => { ST.play.on = false; ST.play.f = Math.max(0, Math.min(F.length - 1, f)); ST.play.t = 0; drawFrame(r, ST.play.f, 0); paintBtns(); };
    host.querySelector("#sfFirst").onclick = () => set(0);
    host.querySelector("#sfPrev").onclick = () => set(ST.play.f - 1);
    host.querySelector("#sfNext").onclick = () => set(ST.play.f + 1);
    host.querySelector("#sfSlider").oninput = (e) => set(+e.target.value);
    host.querySelector("#sfPlay").onclick = () => { if (ST.play.on) { ST.play.on = false; paintBtns(); return; } if (ST.play.f >= F.length - 1) ST.play.f = 0; ST.play.on = true; ST.play.last = 0; paintBtns(); requestAnimationFrame(playLoop); };
    const sp = host.querySelector("#sfSpeed"); if (sp) sp.onchange = () => { ST.speed = +sp.value; try { localStorage.setItem("adlg-sf-speed", sp.value); } catch (e) { /* niente memoria del browser */ } };
    host.querySelectorAll("#sfLog > li[data-ph]").forEach((li) => (li.onclick = () => set(+li.dataset.ph)));
  }

  window.renderSfida = renderSfida;
  // la voce di menu compare solo a chi ha accesso (controllo ripetuto dopo l'accesso dell'utente)
  setInterval(paintNav, 3000); setTimeout(paintNav, 800);
  // apertura diretta di #sfida: il router ha già girato prima che questo file fosse caricato; aspetta i dati delle liste
  if (/^#sfida/.test(location.hash)) { let n = 0; const go = () => { if (AP().LISTS && Object.keys(AP().LISTS).length) renderSfida(); else if (n++ < 100) setTimeout(go, 100); }; go(); }
  window.__sfidaTest = { fight, ST, sideInput, botArmy, botBuild, errsOf, sync };
  // per la modalità campagna (stesso accesso riservato della sfida): eserciti del bot, piani e battaglia rapida
  // battaglia della campagna giocata qui: esercito del giocatore contro quello del computer, nella regione della mappa; vale il primo risultato
  function campBattle(a, b, region, info) { ST.camp = Object.assign({ region, done: false }, info); const cp = (x) => JSON.parse(JSON.stringify(x.army));
    ST.A = { src: "camp", army: cp(a), orders: {}, ordersFor: a.army.list, posture: "balanced" }; ST.B = { src: "bot", botList: b.army.list, army: cp(b), orders: {}, ordersFor: b.army.list, posture: "balanced" }; ST.tour = ""; ST.prep = null; ST.res = null; prepare(); go("bot"); renderSfida(); }
  const campEnd = () => { ST.camp = null; ST.A = { src: "cur" }; ST.B = { src: "typ", list: null }; ST.prep = null; ST.res = null; };
  // terreno come da regolamento senza giocatori (battaglie risolte dal computer, tavoli dal vivo): iniziativa, ruoli, scelta dei pezzi,
  // 2D6 per il settore e il bordo, 1D6 per il controllo. Con lo stesso seme e gli stessi eserciti il tavolo è sempre uguale
  function ruleTerrain(arA, arB, region, seed, names, place) { if (!Object.keys(LISTS || {}).length) sync(); const keep = { A: ST.A, B: ST.B, prep: ST.prep, camp: ST.camp }, rand = Math.random, rnd = SIM().rng(Math.imul(seed, 2654435761) >>> 1); for (let i = 0; i < 5; i++) rnd();
    try { Math.random = rnd; ST.camp = null; ST.A = { src: "bot", army: arA }; ST.B = { src: "bot", army: arB }; const ini = rollInitiative(arA, arB, rnd); const o = () => ({ A: {}, B: {} });
      const P = (ST.prep = { rules: true, auto: true, seed, ini, region: null, terrain: [], stage: "role", log: [], pick: { A: [], B: [] }, flank: { A: null, B: null }, off: o(), uoff: o(), goff: o(), coff: o(), names: names || null, fix: { reg: region, place: place || "" } });
      for (let g = 0; g < 150 && P.stage !== "plan"; g++) { const k = prepActor(); if (!k) break; botAct(k); }
      return P.stage === "plan" ? { terrain: P.terrain, att: P.att, def: P.def, ini, log: P.log, region: P.region } : null;
    } catch (e) { console.error(e); return null; } finally { Math.random = rand; ST.A = keep.A; ST.B = keep.B; ST.prep = keep.prep; ST.camp = keep.camp; } }
  const fieldSvg = (f) => `<svg class="sfboard prboard" viewBox="-1 -1 ${TW + 2} ${TH + 2}" role="img" aria-label="${esc(T("prBoard"))}">${matSvg(f.region)}<line class="prmid" x1="0" y1="40" x2="120" y2="40"/>${terrSvg(f.terrain)}</svg>`;
  window.__SFIDA_API = { unlocked, guest: () => guest(), campBattle, botBuild, botPlan, errsOf, ruleTerrain, fieldSvg, regTable: (r) => BT().REGION_TABLE[r] || BT().REGION_TABLE.Pianura, mandOf: (r) => terName((BT().REGION_TABLE[r] || BT().REGION_TABLE.Pianura).mand),
    quickBattle: (arA, arB, seed, region) => { if (!Object.keys(LISTS || {}).length) sync(); const iA = sideInput(arA, {}, {}, false), iB = sideInput(arB, {}, {}, false); const pA = botPlan(arA, arB), pB = botPlan(arB, arA); const F = ruleTerrain(arA, arB, region, seed);
      const res = BT().play({ S: iA.S, place: iA.place, genAt: genAtOf(arA, {}, {}, {}), camp: campCfg(arA, {}), orders: pA.orders, then: pA.orders.then, posture: pA.posture, amb: [] },
        { S: iB.S, place: iB.place, genAt: genAtOf(arB, {}, {}, {}), camp: campCfg(arB, {}), orders: pB.orders, then: pB.orders.then, posture: pB.posture, amb: [] }, { seed, region, ...(F ? { terrain: F.terrain } : {}), initA: F ? F.att === "A" : Math.random() < .5 });
      return { res, field: F, score: BT().score(res) }; } };
})();
