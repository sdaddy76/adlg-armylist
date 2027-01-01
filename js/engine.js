// ADLG V4 – motore di costo e validazione armylist
// Esportato come window.ADLG nel browser e module.exports in Node.
(function (root) {
  "use strict";

  const GEN_COST = {
    100: { Stratega: 6, Brillante: 4, Competente: 2, Ordinario: 0, malus: 2, camp: 3 },
    200: { Stratega: 10, Brillante: 6, Competente: 3, Ordinario: 0, malus: 3, camp: 6 },
    300: { Stratega: 16, Brillante: 10, Competente: 5, Ordinario: 0, malus: 5, camp: 9 },
    400: { Stratega: 10, Brillante: 6, Competente: 3, Ordinario: 0, malus: 3, camp: 6 }, // solo per la campagna (due eserciti da 200 uniti): costi del formato 200
  };
  const GEN_VALUE = { Ordinario: 0, Competente: 1, Brillante: 2, Stratega: 3 }; // reg. pag. 24: Ordinario 0, Competente +1, Brillante +2, Stratega +3
  // valore che il generale consuma dal valore di comando dell'esercito: lo Stratega conta solo 2, come un Brillante (reg. pag. 25),
  // pur dando +3 ai PC del suo corpo e +1 all'iniziativa
  const CMD_VALUE = { Ordinario: 0, Competente: 1, Brillante: 2, Stratega: 2 };
  const QUALITIES = ["Ordinario", "Competente", "Brillante", "Stratega"];

  // ---- hook di traduzione (impostati dall'app) ----
  let MSG = {}; let HOOK = { td: (x) => x, troop: (it) => it.troop, label: (it) => it.label || it.troop, up: (n) => n, list: (l) => l.name };
  function T(k, p) { let s = (MSG[k] != null ? MSG[k] : k); for (const key in (p || {})) s = s.split("{" + key + "}").join(p[key]); return s; }
  const NM = (it) => HOOK.troop(it), LB = (it) => HOOK.label(it), UN = (n) => HOOK.up(n), LN = (l) => HOOK.list(l);
  function setI18n(messages, hooks) { MSG = messages || {}; Object.assign(HOOK, hooks || {}); }

  function corpsCount(points) { return points === 100 ? 2 : points === 300 ? 4 : 3; }
  function maxAllies(points) { return points === 300 ? 2 : 1; }
  function commandFor(cmd, points) {
    if (points === 100) return cmd <= 3 ? 2 : cmd <= 5 ? 3 : 4;
    if (points === 300) return cmd + 1;
    return cmd;
  }
  // valore di comando dell'esercito: massimo dalla lista (scalato ai punti) e somma dei valori dei generali
  // valore di comando della lista: alcune liste lo cambiano con un'opzione o in un periodo ("Comando +3 o +4 se Sparta")
  // commandAlt = { value, cond, s?: [opzioni] } — con s vale solo se l'opzione è attiva; senza s è ammesso ma va controllato
  function listCommand(L, options) {
    const a = L && L.commandAlt; if (!a) return { cmd: L ? L.command : 0, cond: null };
    if (a.s) return { cmd: a.s.some((si) => (options || []).includes(si)) ? a.value : L.command, cond: null };
    return { cmd: Math.max(L.command, a.value), base: L.command, cond: a.cond };
  }
  function commandInfo(army, lists) {
    const L = lists[army.list]; const max = L ? commandFor(listCommand(L, army.options).cmd, army.points) : 0;
    const used = (army.corps || []).reduce((a, c) => a + (CMD_VALUE[c.general && c.general.quality] || 0), 0);
    return { max, used, left: max - used };
  }
  // qualità che un generale può avere senza superare il valore di comando (e senza Stratega dove non ammesso)
  function generalChoices(army, lists, ci) {
    const L = lists[army.list]; const c = army.corps[ci]; const { left } = commandInfo(army, lists);
    const cur = CMD_VALUE[c.general.quality] || 0;
    return QUALITIES.map((q) => {
      let why = null;
      if (q === "Stratega" && (ci !== 0 || c.ally || !(L.strategists || []).length)) why = "strat";
      else if ((CMD_VALUE[q] || 0) - cur > left) why = "cmd";
      return { q, ok: !why, why };
    });
  }
  const isFort = (t) => /^(fortificazion|ostacol|campo fortificato|accampamento)/i.test(t || "");
  const isCamp = (t) => /^(campo fortificato|accampamento)/i.test(t || "");

  // ---- limiti scalati ----
  function scaleMain(n, points, troop) {
    if (n === "all") return n;
    if (points === 100) return Math.ceil(n / 2);
    if (points === 300 && !isCamp(troop)) return Math.floor(n * 1.5);
    return n;
  }
  function scaleAlly(min, max) {
    // min dimezzato per difetto (1 resta 1), max dimezzato per difetto.
    // Una truppa che nell'alleato ha minimo 1 (1 nel libro, oppure 2 o 3 dimezzati) è obbligatoria
    // solo se l'alleato prende anche truppe con minimo 0: altrimenti si può lasciare fuori.
    if (min === "all") return { min, max, optionalOne: false };
    const m = min === 1 ? 1 : Math.floor(min / 2);
    return { min: m, max: Math.floor(max / 2), optionalOne: m === 1 };
  }

  // ---- utilità sulla lista ----
  function allSlots(list) {
    const out = [];
    (list.sections || []).forEach((s, si) => (s.slots || []).forEach((sl) => out.push({ slot: sl, section: s, si })));
    return out;
  }
  function slotById(list, id) { return allSlots(list).find((x) => x.slot.id === id); }
  // le tabelle "Alleato …" dentro una lista non sono opzioni dell'esercito: si usano solo come corpo alleato
  // voce riservata a un'opzione della lista («Nobili (solo Croati)»): ammessa solo se quella sezione opzionale è scelta
  function optOn(list, title, enabled) { if (Array.isArray(title)) return title.some((t) => optOn(list, t, enabled));
    const si = (list.sections || []).findIndex((x) => x.title === title); return si < 0 || (enabled || []).includes(si); }
  const optTxt = (o) => (Array.isArray(o) ? o.join(" / ") : o);
  function sectionEnabled(sec, si, enabled) { return !sec.allyTable && (!sec.optional || (enabled || []).includes(si)); }
  // registra le tabelle alleate interne come liste "virtuali" (chiave "48:1"), non enumerabili: non compaiono negli elenchi delle liste
  function registerAllyTables(lists) {
    Object.keys(lists).forEach((k) => { const l = lists[k]; if (!l || !l.sections) return;
      l.sections.forEach((S) => { if (!S.allyTable || Object.prototype.hasOwnProperty.call(lists, S.allyTable)) return;
        Object.defineProperty(lists, S.allyTable, { enumerable: false, configurable: true, value: {
          id: S.allyTable, name: S.title, name_en: S.title, parent: l.id, parentName: l.name, command: l.command, dates: l.dates, years: l.years, terrain: l.terrain,
          strategists: [], sections: [{ title: null, optional: false, slots: S.slots }, ...(S.allyOptions || []).map((o) => ({ title: o.title, optional: true, slots: o.slots || [] }))],
          optGroups: S.allyOptGroups || undefined, allies: [], rules: [], notes: [], allyRaw: true, virtual: true } }); }); });
    return lists;
  }
  // "Sostituisci tutti/tutta/tutte …" con limiti propri (es. Sanniti: tutta la cavalleria 2-6): la voce prende il posto
  // di quella sostituita, con i suoi minimi e massimi; le sostituzioni parziali ("alcuni …") passano a lei.
  function replAllOwn(slot) { return !!(slot && slot.replaces && slot.max !== "all" && (slot.allOrNone || /sostituisci\s+tutt/i.test(((slot.items || [])[0] || {}).label || ""))); }
  function isReplAll(slot) { return !!(slot && slot.replaces && (slot.max === "all" || replAllOwn(slot))); }
  // sostituzione totale attiva per la voce baseId: opzione scelta, oppure (fuori da un'opzione) se ne è presa almeno una unità
  // con una condizione di data ("A partire dal 275 a.C. sostituisci tutti…") la sostituzione è una scelta: vale solo se la si prende
  const yrTxt = (f, t) => { const y = (v) => `${Math.abs(v)} ${v < 0 ? T("bcShort") : T("adShort")}`; return f != null && t != null ? `${y(f)} – ${y(t)}` : f != null ? T("fromYear",{y:y(f)}) : T("untilYear",{y:y(t)}); };
  const replDated = (slot) => { const l = ((slot.items || [])[0] || {}).label || ""; return /\b\d{3,4}\b|[ad]\.\s?C\./i.test(l) || /^(a partire|prima|dopo|fino|dal|nel|tra)\b/i.test(l.trim()); };
  const replAuto = (y) => y.section.optional && !replDated(y.slot) && !y.slot.allOrNone; // "tutti o nessuno": vale solo se lo si prende
  // «Sostituisci tutti i guerrieri con arco e con mazza»: una sostituzione totale può riguardare più voci (alsoReplaces)
  // «Sostituisci alcuni arcieri e picchieri con unità miste» (replMode "either"): ogni unità mista prende il posto di UNA unità,
  // a scelta tra le voci indicate, e vale 1 anche per i loro minimi (FAQ ufficiale ADLG)
  const isEither = (slot) => slot.replMode === "either" && Array.isArray(slot.alsoReplaces);
  const eitherIds = (slot) => [slot.replaces, ...slot.alsoReplaces];
  const replacesId = (slot, id) => slot.replaces === id || (Array.isArray(slot.alsoReplaces) && slot.alsoReplaces.includes(id));
  // limiti di una sostituzione «tutti»: somma dei limiti delle voci sostituite
  const replAllLim = (list, slot, limFn) => { const ids = [slot.replaces, ...(slot.alsoReplaces || [])];
    const rs = ids.map((id) => slotById(list, id)).filter(Boolean); if (!rs.length) return null;
    return rs.map((r) => limFn(r.slot)).reduce((a, l) => ({ min: a.min + (l.min || 0), max: a.max + (l.max || 0) }), { min: 0, max: 0 }); };
  function activeReplAll(list, enabled, cnt, baseId) {
    return allSlots(list).find((y) => replacesId(y.slot, baseId) && isReplAll(y.slot) && sectionEnabled(y.section, y.si, enabled) && (replAuto(y) || cnt(y.slot.id) > 0));
  }
  // voce a cui conta una sostituzione parziale: quella sostituita, o chi l'ha sostituita del tutto
  function replTarget(list, enabled, cnt, slot) {
    if (!slot.replaces || isReplAll(slot)) return slot.replaces;
    const ra = activeReplAll(list, enabled, cnt, slot.replaces);
    return ra && replAllOwn(ra.slot) ? ra.slot.id : slot.replaces;
  }

  // la miglioria con quel nome che si applica a quella truppa (due riquadri dello stesso blocco possono avere migliorie omonime)
  function upFor(slot, itemIdx, name) {
    const ups = slot.upgrades || [];
    return ups.find((p) => p.name === name && (!p.appliesTo || p.appliesTo.includes(itemIdx))) || ups.find((p) => p.name === name);
  }
  const appliesTo = (up, itemIdx) => !up.appliesTo || up.appliesTo.includes(itemIdx);

  // costo base di una voce; il campo fortificato dipende dal punteggio (reg. pag. 81: 3/6/9), quello sacro vale 2
  function baseCost(it, points) {
    const tr = (it && it.troop) || "";
    if (points && /^(campo fortificato|accampamento fortificato)/i.test(tr)) return points === 400 ? 6 : Math.round(3 * points / 100);
    if (/^campo sacro/i.test(tr)) return 2;
    return Number(it && it.cost) || 0;
  }
  function unitCost(list, u, points) {
    const x = slotById(list, u.slot); if (!x) return 0;
    const it = x.slot.items[u.item]; if (!it) return 0;
    let c = baseCost(it, points);
    (u.upgrades || []).forEach((name) => {
      const up = upFor(x.slot, u.item, name);
      if (up) c += Number(up.cost) || 0;
    });
    return c;
  }
  function unitLabel(list, u) {
    const x = slotById(list, u.slot); if (!x) return "?";
    const it = x.slot.items[u.item];
    let s = NM(it) + (it.label ? ` (${it.label})` : "");
    if (u.upgrades && u.upgrades.length) s += " + " + u.upgrades.map(UN).join(", ");
    return s;
  }
  function upgradesFor(slot, itemIdx) {
    return (slot.upgrades || []).filter((up) => !up.appliesTo || up.appliesTo.includes(itemIdx));
  }

  // ---- costo totale ----
  function generalCost(g, points, isAlly) {
    const t = GEN_COST[points];
    let c = t[g.quality] || 0;
    if (isAlly || g.unreliable) c -= t.malus;
    if (g.included) c -= t.malus;
    return c;
  }
  function armyCost(army, lists) {
    // il campo (fortificato o sacro) non appartiene a nessun comando: i suoi punti contano solo nel totale
    let total = 0, camp = 0; const perCorps = [];
    army.corps.forEach((c, i) => {
      const list = lists[c.ally ? c.ally.list : army.list];
      let pts = generalCost(c.general, army.points, !!c.ally);
      (c.units || []).forEach((u) => { const x = slotById(list, u.slot); const it = x && x.slot.items[u.item]; const v = unitCost(list, u, army.points) * (u.qty || 1);
        if (it && cohesionKind(it) === "camp") camp += v; else pts += v; });
      perCorps.push(pts); total += pts;
    });
    return { total: total + camp, perCorps, camp };
  }

  // ---- coesione dell'esercito (regolamento V4, pag. 69) ----
  // Coesione = numero di unità; campo fortificato o sacro +1; le unità Sacrificabili (carri falcati,
  // leve sacrificabili, pag. 20) non contano; fortificazioni e ostacoli non sono unità.
  // L'esercito va in rotta quando le perdite raggiungono la coesione. Non esiste rottura del singolo corpo.
  function cohesionKind(it) {
    const tr = (it && it.troop) || "", ty = (it && it.type) || "";
    if (/^(campo fortificato|accampamento fortificato|campo sacro)/i.test(tr)) return "camp";
    if (/^(fortificazion|fortificationi|ostacol)/i.test(tr)) return "terrain";
    if (/scythed chariot|expendable/i.test(ty) || /sacrificabil/i.test(tr)) return "sacrificable";
    return "unit";
  }
  function isCampUnit(list, u) { const x = slotById(list, u.slot); const it = x && x.slot.items[u.item]; return !!it && cohesionKind(it) === "camp"; }
  function cohesion(army, lists) {
    let camp = false;
    const perCorps = army.corps.map((c) => {
      const list = lists[c.ally ? c.ally.list : army.list]; const r = { units: 0, cohesion: 0, sacrificable: 0, camp: 0 };
      (c.units || []).forEach((u) => {
        const x = slotById(list, u.slot); const it = x && x.slot.items[u.item]; if (!it) return; const q = u.qty || 1;
        const k = cohesionKind(it);
        if (k === "unit") { r.units += q; r.cohesion += q; }
        else if (k === "sacrificable") { r.units += q; r.sacrificable += q; }
        else if (k === "camp") camp = true; // il campo vale +1 per l'esercito, non per un comando
      });
      return r;
    });
    const units = perCorps.reduce((a, r) => a + r.units, 0), total = perCorps.reduce((a, r) => a + r.cohesion, 0) + (camp ? 1 : 0);
    return { perCorps, units, cohesion: total, breakPoint: total, sacrificable: perCorps.reduce((a, r) => a + r.sacrificable, 0), camp };
  }

  // ---- iniziativa (regolamento V4, pag. 73) ----
  // metà del valore totale dei generali (per difetto) + 1 se comanda uno Stratega
  // + esploratori: +1 con 2 LH, +2 con 6 LH; ogni gruppo di 3 LI vale 1 LH (alleati compresi)
  function initiative(army, lists) {
    let gen = 0, lh = 0, li = 0;
    const strat = !!(army.corps[0] && army.corps[0].general && army.corps[0].general.quality === "Stratega");
    army.corps.forEach((c) => {
      gen += CMD_VALUE[c.general && c.general.quality] || 0;
      const list = lists[c.ally ? c.ally.list : army.list];
      (c.units || []).forEach((u) => {
        const x = slotById(list, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
        const t = (it.type || "").toLowerCase(), q = u.qty || 1;
        if (/^light cavalry|^light camel/.test(t)) lh += q;
        else if (/^light infantry/.test(t)) li += q;
      });
    });
    const half = Math.floor(gen / 2), lhEq = lh + Math.floor(li / 3);
    const scouts = lhEq >= 6 ? 2 : lhEq >= 2 ? 1 : 0;
    return { gen, half, strat: strat ? 1 : 0, lh, li, lhEq, scouts, total: half + (strat ? 1 : 0) + scouts };
  }

  // ---- validazione di un insieme di unità contro una lista ----
  // limiti che cambiano con un'opzione (es. "Dario III a Gaugamela: guardia obbligatoria, max 2 mercenari")
  // list.optLimits = [{ s: indiceSezione, slot: id, min?, max? }] — valori del libro, scalati come gli altri
  const OL_CACHE = new WeakMap();
  function withOptLimits(list, enabled) {
    const ol = list && list.optLimits; if (!ol || !ol.length) return list;
    const act = ol.filter((o) => (enabled || []).includes(o.s)); if (!act.length) return list;
    const key = act.map((o) => ol.indexOf(o)).join(",");
    let m = OL_CACHE.get(list); if (!m) OL_CACHE.set(list, (m = {})); if (m[key]) return m[key];
    const c = Object.assign({}, list, { sections: list.sections.map((sec) => Object.assign({}, sec, { slots: sec.slots.map((sl) => {
      const o = act.filter((x) => x.slot === sl.id); if (!o.length) return sl;
      const n = Object.assign({}, sl); o.forEach((x) => { if (x.min != null) n.min = x.min; if (x.max != null) n.max = x.max; if (n.max === 0) n.min = 0; }); return n; }) })) });
    Object.defineProperty(c, "base", { value: list, enumerable: false });
    return (m[key] = c);
  }
  function validateTroops(list, units, enabled, mode, points, push, where, year) {
    list = withOptLimits(list, enabled);
    // mode: "main" | "ally"
    const counts = {}; // per slot
    const itemCounts = {}; // slot|item
    const upCounts = {}; // slot|upgrade
    const sharedCounts = {}; // shared key
    const upByName = {}; // nome upgrade -> per slot
    units.forEach((u) => {
      const q = u.qty || 1;
      counts[u.slot] = (counts[u.slot] || 0) + q;
      itemCounts[u.slot + "|" + u.item] = (itemCounts[u.slot + "|" + u.item] || 0) + q;
      const x = slotById(list, u.slot);
      if (!x) { push("err", T("unknownUnit",{w:where,s:u.slot})); return; }
      if (!sectionEnabled(x.section, x.si, enabled)) push("err", T("inactiveOption",{w:where,u:unitLabel(list,u),o:x.section.title}));
      if (mode === "ally" && isFort(x.slot.items[u.item].troop)) push("err", T("allyNoFort",{w:where,t:NM(x.slot.items[u.item])}));
      (u.upgrades || []).forEach((n) => {
        const up = upFor(x.slot, u.item, n);
        if (!up) return;
        if (!appliesTo(up, u.item)) push("err", T("upNotApplies",{w:where,up:UN(n),t:NM(x.slot.items[u.item])}));
        const ui = x.slot.upgrades.indexOf(up);
        upCounts[u.slot + "|" + ui] = (upCounts[u.slot + "|" + ui] || 0) + q;
        if (up.shared) sharedCounts[up.shared] = (sharedCounts[up.shared] || 0) + q;
        upByName[n] = upByName[n] || {}; upByName[n][u.slot] = (upByName[n][u.slot] || 0) + q;
      });
    });

    const slots = allSlots(list);
    // sostituzioni
    const replacers = {}; // id sostituito -> [slot sostituti attivi]
    const eitherOf = {}, eitherList = []; // unità miste «a scelta» tra più voci
    const cnt = (id) => counts[id] || 0;
    slots.forEach(({ slot, section, si }) => {
      if (slot.replaces && sectionEnabled(section, si, enabled)) {
        if (isEither(slot)) { eitherList.push(slot); eitherIds(slot).forEach((id) => (eitherOf[id] = eitherOf[id] || []).push(slot)); return; }
        const tg = replTarget(list, enabled, cnt, slot); (replacers[tg] = replacers[tg] || []).push(slot);
        if (!isReplAll(slot)) (slot.alsoReplaces || []).forEach((id) => (replacers[id] = replacers[id] || []).push(slot)); }
    });

    if (mode === "ally" && list.allyRaw) mode = "raw"; // tabella alleata del libro: i numeri sono già quelli dell'alleato
    const minMax = (slot) => {
      const troop = slot.items[0] && slot.items[0].troop;
      let mn = slot.min, mx = slot.max;
      if (mode === "raw") return { min: mn, max: mx, optionalOne: false };
      if (mode === "ally") { const a = scaleAlly(mn, mx); return a; }
      return { min: scaleMain(mn, points, troop), max: scaleMain(mx, points, troop), optionalOne: false };
    };

    let haveMinZeroPick = false; const unmetOnes = [];
    const fracG = {}; // quote condivise tra più voci («al massimo 1/4 dei legionari e degli auxilia»)
    slots.forEach(({ slot, section, si }) => {
      if (!sectionEnabled(section, si, enabled)) return;
      const name = LB(slot.items[0]);
      const own = counts[slot.id] || 0;
      if (slot.max === "all") {
        // sostituisce tutti: usa i limiti dello slot sostituito (fuori da un'opzione è facoltativo: vale solo se lo si prende)
        const rep = slotById(list, slot.replaces);
        if (rep && (replAuto({ slot, section }) || own > 0)) {
          const lim = replAllLim(list, slot, minMax);
          if (own < lim.min || own > lim.max) push("err", T("replAllRange",{w:where,n:name,r:LB(rep.slot.items[0]),min:lim.min,max:lim.max,have:own}));
        }
        return;
      }
      const lim = minMax(slot);
      const reps = (replacers[slot.id] || []).filter((r) => !isReplAll(r));
      const repAll = activeReplAll(list, enabled, cnt, slot.id);
      if (repAll) {
        if (own > 0) push("err", T("mustReplaceAll",{w:where,n:name}));
        return;
      }
      // sostituzione totale con limiti propri: vale come voce a sé (solo se attiva)
      const ownAll = replAllOwn(slot);
      if (ownAll && !(replAuto({ slot, section }) || own > 0)) return;
      const repCount = reps.reduce((a, r) => a + (counts[r.id] || 0), 0);
      const eCover = (eitherOf[slot.id] || []).reduce((a, r) => a + (counts[r.id] || 0), 0); // le miste possono coprire il minimo
      const tot = own + repCount;
      if (lim.max === 0 && own > 0) push("err", T("maxZero",{w:where,n:name}));
      else if (own > lim.max && (!slot.replaces || ownAll)) push("err", T("slotMax",{w:where,n:name,max:lim.max,have:own}));
      if (slot.replaces && !ownAll) {
        if (own > lim.max) push("err", T("replMax",{w:where,n:name,max:lim.max,have:own}));
        if (slot.minFrac || slot.maxFrac) { // "sostituisci almeno metà" / "da 1/3 a 2/3": quote sul totale dello slot sostituito
          const tg = replTarget(list, enabled, cnt, slot);
          const all = cnt(tg) + (replacers[tg] || []).reduce((a, r) => a + cnt(r.id), 0);
          const rn = LB(slotById(list, tg).slot.items[0]);
          const need = Math.ceil(all * (slot.minFrac || 0) - 1e-9), cap = slot.maxFrac ? Math.floor(all * slot.maxFrac + 1e-9) : all;
          if (slot.minFrac && own < need) push("err", T("replMinFrac",{w:where,n:name,r:rn,min:need,have:own}));
          if (slot.maxFrac && own > cap) push("err", T("replMaxFrac",{w:where,n:name,r:rn,max:cap,have:own}));
        }
      } else {
        if (tot > lim.max && lim.max > 0) push("err", T("slotReplMax",{w:where,n:name,max:lim.max,have:tot}));
        // voce datata del libro ("Elefanti (a partire dal 1043)"): il minimo vale solo se l'esercito è di quel periodo
        // alleato: una truppa con minimo 1 si può lasciare a zero, purché non si prendano truppe alleate senza minimo (controllo allyOrder più sotto)
        if (tot + eCover < lim.min && !(lim.optionalOne && tot + eCover === 0)) { if (tot === 0 && (slot.softMin || replDated(slot) && slot.items.every((it) => !it.label || it.label === slot.items[0].label))) push("warn", T("slotMinDated",{w:where,n:name,min:lim.min})); else push("err", T("slotMin",{w:where,n:name,min:lim.min,have:tot})); }
      }
      if (mode === "ally") {
        if (slot.min === 0 && own > 0) haveMinZeroPick = true;
        if (lim.optionalOne && tot === 0) unmetOnes.push(name);
      }
      // voci «(tutti identici)»: tutte le unità devono essere dello stesso tipo
      const same = sameGroup(slot).filter((ii) => (itemCounts[slot.id + "|" + ii] || 0) > 0);
      if (same.length > 1) push("err", T("sameItem",{w:where,n:name,list:same.map((ii) => NM(slot.items[ii])).join(", ")}));
      // limiti per item
      slot.items.forEach((it, ii) => {
        const n = itemCounts[slot.id + "|" + ii] || 0;
        // voce valida solo in un periodo («A partire dal 269 d.C.», «Prima del 350 d.C.»)
        const y = year == null || year === "" ? null : +year;
        if (n > 0 && y != null && ((it.yearFrom != null && y < it.yearFrom) || (it.yearTo != null && y > it.yearTo)))
          push("err", T("itemYears",{w:where,t:NM(it),p:yrTxt(it.yearFrom, it.yearTo)}));
        if (n > 0 && it.opt && !optOn(list, it.opt, enabled)) push("err", T("itemOpt",{w:where,t:NM(it),o:optTxt(it.opt)}));
        if (it.max == null) return;
        const fr = typeof it.max === "string" && /^(\d+)\/(\d+)$/.exec(it.max);
        if (fr && it.fracGroup) { const g = fracG[it.fracGroup] = fracG[it.fracGroup] || { n: 0, tot: 0, a: +fr[1], b: +fr[2], names: [], it }; g.n += n; g.tot += tot; g.names.push(name); return; }
        const m = fr ? Math.floor(tot * +fr[1] / +fr[2]) : (mode === "ally" ? Math.max(1, Math.floor(it.max / 2)) : it.max);
        if (n > m) push("err", T(fr ? "itemFrac" : "itemMax",{w:where,t:NM(it),max:m,have:n,f:it.max,n:name}));
      });
      // upgrade
      (slot.upgrades || []).forEach((up, upi) => {
        const n = upCounts[slot.id + "|" + upi] || 0;
        // unità delle truppe a cui la miglioria si applica
        const own = slot.items.reduce((a, it2, ii) => a + (appliesTo(up, ii) ? (itemCounts[slot.id + "|" + ii] || 0) : 0), 0);
        if (up.max != null && !up.shared) {
          const m = up.max === "1/2" ? Math.floor(own / 2) : up.max;
          if (n > m) push("err", T("upMax",{w:where,up:UN(up.name),n:name,max:m,have:n}));
        }
        if (up.mode === "all_half_none" && n > 0 && n !== own && n !== Math.floor(own / 2) && n !== Math.ceil(own / 2))
          push("err", T("upAllHalf",{w:where,up:UN(up.name),n:name,have:n,of:own}));
        if (up.mode === "all_or_none" && n > 0 && n !== own)
          push("err", T("upAllNone",{w:where,up:UN(up.name),n:name,have:n,of:own}));
      });
    });
    // unità miste «a scelta»: ognuna prende il posto di un'unità di una delle voci (somma dei massimi; i minimi vanno coperti tutti)
    eitherList.forEach((r) => { const own = cnt(r.id); if (!own) return;
      const ts = eitherIds(r).map((id) => slotById(list, id)).filter(Boolean); const lims = ts.map((t) => minMax(t.slot));
      const rn = ts.map((t) => LB(t.slot.items[0])).join(" + ");
      const have = ts.reduce((a, t) => a + cnt(t.slot.id), 0) + own, max = lims.reduce((a, l) => a + (l.max || 0), 0);
      if (have > max) push("err", T("eitherMax",{w:where,n:LB(r.items[0]),r:rn,max,have}));
      const deficit = ts.reduce((a, t, i) => a + Math.max(0, (lims[i].min || 0) - cnt(t.slot.id)), 0);
      if (deficit > own) push("err", T("eitherMin",{w:where,n:LB(r.items[0]),r:rn,need:deficit,have:own})); });
    // limiti condivisi
    const sharedMax = {};
    slots.forEach(({ slot }) => (slot.upgrades || []).forEach((up) => { if (up.shared && up.max != null) sharedMax[up.shared] = { max: up.max, name: up.name }; }));
    Object.keys(sharedMax).forEach((k) => {
      const n = sharedCounts[k] || 0;
      if (n > sharedMax[k].max) push("err", T("upShared",{w:where,up:UN(sharedMax[k].name),max:sharedMax[k].max,have:n}));
    });
    Object.values(fracG).forEach((g) => { const m = Math.floor(g.tot * g.a / g.b);
      if (g.n > m) push("err", T("itemFrac",{w:where,t:NM(g.it),max:m,have:g.n,f:g.it.max,n:g.names.join(" + ")})); });
    if (mode === "ally" && haveMinZeroPick && unmetOnes.length)
      push("err", T("allyOrder",{w:where,list:unmetOnes.join(", ")}));

    // regole dalle note
    (list.rules || []).forEach((r) => {
      const c = (id) => counts[id] || 0;
      const sum = (ids) => (ids || []).reduce((a, id) => a + c(id), 0);
      if (r.type === "ratio") {
        const allowed = Math.floor(sum(r.of) / r.per) * r.max;
        if (c(r.slot) > allowed) push("err", T("ruleRatio",{w:where,text:HOOK.td(r.text),max:allowed,have:c(r.slot)}));
      } else if (r.type === "max_combined") {
        const m = mode === "ally" ? Math.floor(r.max / 2) : r.max;
        if (sum(r.slots) > m) push("err", T("ruleHave",{w:where,text:HOOK.td(r.text),have:sum(r.slots)}));
      } else if (r.type === "max_items_upgrade") {
        const n = (r.slots || []).reduce((a, id) => a + ((upByName[r.upgrade] || {})[id] || 0), 0);
        if (n > r.max) push("err", T("ruleHave",{w:where,text:HOOK.td(r.text),have:n}));
      } else if (r.type === "option_max") { // con un'opzione attiva: massimo per alcune voci o truppe (es. Sasanidi dal 629: niente catafratti)
        const si = list.sections.findIndex((x) => x.title === r.option); if (si < 0 || !sectionEnabled(list.sections[si], si, enabled)) return;
        const n = sum(r.slots) + (r.items || []).reduce((a, [id, ii]) => a + (itemCounts[id + "|" + ii] || 0), 0);
        if (n > r.max) push("err", T("ruleHave",{w:where,text:HOOK.td(r.text),have:n}));
      } else if (r.type === "requires") {
        if (c(r.slot) > 0 && c(r.requires) < (r.min || 1)) push("err", T("ruleText",{w:where,text:HOOK.td(r.text)}));
      } else if (r.type === "manual") {
        if (/tutti identici|stesso tipo/i.test(r.text) && slots.some(({ slot }) => sameGroup(slot).length > 1)) return; // controllato in automatico
        push("info", T("ruleManual",{w:where,text:HOOK.td(r.text)}));
      }
    });
    return counts;
  }

  // ---- validazione completa ----
  function validate(army, lists) {
    const msgs = []; const push = (level, text) => msgs.push({ level, text });
    const main = lists[army.list];
    if (!main) return [{ level: "err", text: T("selectList") }];
    const pts = army.points;
    const nCorps = corpsCount(pts);
    if (army.corps.length !== nCorps) push("err", T("nCorps",{n:nCorps,p:pts}));

    const cost = armyCost(army, lists);
    if (cost.total > pts) push("err", T("overPoints",{t:cost.total,p:pts}));
    else if (cost.total < pts) push("info", T("leftPoints",{n:pts - cost.total}));

    // generali
    const lc = listCommand(main, army.options); const cmd = commandFor(lc.cmd, pts);
    let used = 0;
    army.corps.forEach((c, i) => {
      const g = c.general; const name = T("corps",{n:i + 1});
      used += CMD_VALUE[g.quality] || 0;
      if (g.quality === "Stratega") {
        if (i !== 0) push("err", T("stratOnlyCiC",{w:name}));
        if (c.ally) push("err", T("stratNoAlly",{w:name}));
        if (!(main.strategists || []).length) push("err", T("stratNone",{w:name,l:main.name}));
        else { const y = army.year; // anno dell'esercito fuori dal periodo di tutti gli strateghi: avviso, non errore
          if (y != null && y !== "" && !isNaN(+y)) { const rs = main.strategists.map((x) => stratYears(x, main)).filter(Boolean);
            if (rs.length && !rs.some((r) => +y >= r[0] && +y <= r[1])) push("warn", T("stratYear",{w:name,y:YR(+y),s:main.strategists.join(" · ")})); } }
        // stratega consentito solo con un'opzione della lista (es. #199 Ahmad ibn Buya solo con i Buyidi di Baghdad, errata 2024)
        (main.rules || []).filter((r) => r.type === "strategist_option").forEach((r) => { const si = main.sections.findIndex((x) => x.title === r.option);
          if (si >= 0 && !(army.options || []).includes(si)) push("err", T("ruleText",{w:name,text:HOOK.td(r.text)})); });
      }
      if (i === 0 && (g.unreliable || c.ally)) push("err", T("cicReliable"));
      if (g.included) {
        const list = lists[c.ally ? c.ally.list : army.list];
        const u = (c.units || [])[g.includedIn];
        const x = u && slotById(list, u.slot);
        if (!x) push("err", T("chooseGenUnit",{w:name}));
        else if (!x.slot.items[u.item].general) push("err", T("genStarOnly",{w:name,t:NM(x.slot.items[u.item])}));
      }
      if (!(c.units || []).length) push("err", T("corpsEmpty",{w:name}));
    });
    if (used > cmd) push("err", T("command",{u:used,c:cmd}));
    else if (lc.cond && used > commandFor(lc.base, pts)) push("warn", T("commandCond",{c:cmd,cond:HOOK.td(lc.cond)}));

    // opzioni alternative / obbligatorie (es. "Scegli tra: …", "Deve essere scelta una delle opzioni")
    optGroupErrors(main, army.options).forEach((t) => push("err", t));
    // opzioni legate a un periodo («Prima del 235 a.C.», «Dinastia Tang (618 - 755)»): l'anno dell'esercito deve rientrarvi
    const optYears = (L, opts, w) => { const y = army.year == null || army.year === "" ? null : +army.year; if (y == null) return;
      (opts || []).forEach((si) => { const S = (L.sections || [])[si]; if (!S || (S.yearFrom == null && S.yearTo == null)) return;
        if ((S.yearFrom != null && y < S.yearFrom) || (S.yearTo != null && y > S.yearTo)) push("err", T("optYears",{w,o:S.title,p:yrTxt(S.yearFrom, S.yearTo)})); }); };
    optYears(main, army.options, T("army"));
    army.corps.forEach((c) => { if (c.ally && lists[c.ally.list]) optYears(lists[c.ally.list], c.ally.options, T("allyW",{l:LN(lists[c.ally.list])})); });
    // con un'opzione attiva, solo certi alleati (es. #155 Vichinghi in Irlanda: solo alleati irlandesi, errata 2024)
    (main.rules || []).filter((r) => r.type === "allies_option").forEach((r) => { const si = main.sections.findIndex((x) => x.title === r.option);
      if (si < 0 || !(army.options || []).includes(si)) return;
      army.corps.forEach((c, i) => { if (c.ally && !r.lists.map(String).includes(String(c.ally.list))) push("err", T("ruleText",{w:T("corps",{n:i + 1}),text:HOOK.td(r.text)})); }); });
    // truppe dell'esercito principale
    const mainUnits = army.corps.filter((c) => !c.ally).flatMap((c) => c.units || []);
    validateTroops(main, mainUnits, army.options, "main", pts, push, T("army"), army.year);
    { const g0 = army.corps[0] && !army.corps[0].ally && army.corps[0].general; const hasStrat = !!(g0 && g0.quality === "Stratega");
      if (!hasStrat) mainUnits.forEach((u) => { const x = slotById(main, u.slot), it = x && x.slot.items[u.item];
        if (it && it.needStrat && (u.qty || 0) > 0) push("err", T("itemStrat",{w:T("army"),t:NM(it)})); }); }

    // alleati
    const allies = army.corps.filter((c) => c.ally);
    if (allies.length > maxAllies(pts)) push("err", T("maxAllies",{n:maxAllies(pts),p:pts}));
    let allyPts = 0;
    army.corps.forEach((c, i) => {
      if (!c.ally) return;
      allyPts += cost.perCorps[i];
      const al = lists[c.ally.list];
      if (!al) { push("err", T("allyMissing",{w:T("corps",{n:i+1})})); return; }
      if (!(main.allies || []).some((a) => a.list === c.ally.list) && c.ally.list !== army.list)
        push("warn", T("allyNotListed",{w:T("corps",{n:i+1}),l:al.name}));
      validateTroops(al, c.units || [], c.ally.options, "ally", pts, push, T("allyW",{l:LN(al)}), army.year);
      optGroupErrors(al, c.ally.options).forEach((t) => push("err", T("allyW",{l:LN(al)}) + ": " + t));
      if (i === 0) push("err", T("cicNotAlly"));
    });
    if (allyPts > pts * 0.4) push("err", T("ally40",{n:allyPts,m:Math.floor(pts * 0.4)}));

    const cond = allies.map((c) => (main.allies || []).find((a) => a.list === c.ally.list)).filter((a) => a && a.condition);
    cond.forEach((a) => push("info", T("allyCond",{l:a.name,c:a.condition})));
    return msgs;
  }

  // ---- si può aggiungere 1 unità (slot,item) senza superare i massimi? null = sì, altrimenti il motivo ----
  function optGroupErrors(list, enabled) {
    const out = []; const on = enabled || [];
    (list.optGroups || []).forEach((g) => {
      const n = g.s.filter((si) => on.includes(si)); const names = g.s.map((si) => (list.sections[si] || {}).title).filter(Boolean).join(", ");
      if (g.max != null && n.length > g.max) out.push(T("optGroupMax", { o: names }));
      if (g.min && n.length < g.min) out.push(T("optGroupMin", { o: names }));
    });
    return out;
  }
  // scegliendo un'opzione si tolgono quelle che non possono stare insieme a lei
  function optToggle(list, enabled, si) {
    const arr = (enabled || []).filter((x) => x !== si);
    (list.optGroups || []).forEach((g) => { if (g.max === 1 && g.s.includes(si)) g.s.forEach((o) => { const i = arr.indexOf(o); if (i >= 0) arr.splice(i, 1); }); });
    arr.push(si); return arr;
  }
  function limitsOf(slot, mode, points) {
    if (mode === "raw") return { min: slot.min, max: slot.max };
    if (mode === "ally") { const a = scaleAlly(slot.min, slot.max); return a; }
    const troop = slot.items[0] && slot.items[0].troop;
    return { min: scaleMain(slot.min, points, troop), max: scaleMain(slot.max, points, troop) };
  }
  function slotCount(units, id) { return units.filter((u) => u.slot === id).reduce((a, u) => a + (u.qty || 1), 0); }
  // indici delle voci di una truppa segnate «(tutti identici)» nel libro
  function sameGroup(slot) { return (slot.items || []).map((it, ii) => /tutti identici/i.test(it.label || "") ? ii : -1).filter((ii) => ii >= 0); }
  function canAdd(list, units, enabled, mode, points, slotId, itemIdx, upgradeName) {
    list = withOptLimits(list, enabled);
    if (mode === "ally" && list.allyRaw) mode = "raw";
    const x = slotById(list, slotId); if (!x) return T("unknownUnit",{w:"",s:slotId});
    const slot = x.slot, it = slot.items[itemIdx];
    if (x.section.allyTable) return T("allyTableOnly",{o:x.section.title});
    if (!sectionEnabled(x.section, x.si, enabled)) return T("enableOption",{o:x.section.title});
    if (it && it.opt && !optOn(list, it.opt, enabled)) return T("enableOption",{o:optTxt(it.opt)});
    if ((mode === "ally" || mode === "raw") && isFort(it.troop)) return T("allyNoFortGeneric");
    const name = LB(it);
    const cntU = (id) => slotCount(units, id);
    // sostituzioni parziali che contano verso la voce id (anche quelle rivolte a una voce che id ha sostituito del tutto)
    const replacersOf = (id) => allSlots(list).filter((y) => y.slot.replaces && !isReplAll(y.slot) && !isEither(y.slot) && sectionEnabled(y.section, y.si, enabled) && (replTarget(list, enabled, cntU, y.slot) === id || (y.slot.alsoReplaces || []).includes(id))).map((y) => y.slot);
    const replSum = (id) => replacersOf(id).reduce((a, r) => a + slotCount(units, r.id), 0);
    // unità miste «a scelta» che coinvolgono la voce id: voci + miste non superano la somma dei massimi
    const eitherBlock = (r) => { const ts = eitherIds(r).map((id) => slotById(list, id)).filter(Boolean);
      const max = ts.reduce((a, t) => a + (limitsOf(t.slot, mode, points).max || 0), 0);
      const have = ts.reduce((a, t) => a + slotCount(units, t.slot.id), 0) + slotCount(units, r.id);
      return have + 1 > max ? T("addEither",{n:LB(r.items[0]),r:ts.map((t) => LB(t.slot.items[0])).join(" + "),max,have}) : null; };
    { const es = allSlots(list).filter((y) => isEither(y.slot) && sectionEnabled(y.section, y.si, enabled) && (y.slot.id === slotId || (slotCount(units, y.slot.id) > 0 && eitherIds(y.slot).includes(slotId))));
      for (const y of es) { const why = eitherBlock(y.slot); if (why) return why; } }
    if (upgradeName) {
      const up = upFor(slot, itemIdx, upgradeName); if (!up) return null;
      const mine = units.filter((u) => u.slot === slotId && appliesTo(up, u.item));
      const own = mine.reduce((a, u) => a + (u.qty || 1), 0);
      const n = mine.filter((u) => (u.upgrades || []).includes(upgradeName)).reduce((a, u) => a + (u.qty || 1), 0);
      if (up.max != null && !up.shared) { const m = up.max === "1/2" ? Math.floor(own / 2) : up.max; if (n + 1 > m) return T("addUpMax",{up:UN(upgradeName),max:m,n:name}); }
      if (up.shared && up.max != null) {
        const keyN = units.reduce((a, u) => { const y = slotById(list, u.slot); return a + ((y && (y.slot.upgrades || []).some((p) => p.shared === up.shared && (u.upgrades || []).includes(p.name))) ? (u.qty || 1) : 0); }, 0);
        if (keyN + 1 > up.max) return T("addUpShared",{up:UN(upgradeName),max:up.max});
      }
      return null;
    }
    const own = slotCount(units, slotId);
    { const g = sameGroup(slot);
      if (g.includes(itemIdx)) { const other = units.find((u) => u.slot === slotId && u.item !== itemIdx && g.includes(u.item) && (u.qty || 1) > 0);
        if (other) return T("addSameItem",{n:LB(it),t:NM(slot.items[other.item])}); } }
    // alleati: le truppe si aggiungono in qualsiasi ordine; se si prendono truppe con minimo 0 senza quelle con minimo 1,
    // lo segnala la verifica della lista (allyOrder), senza bloccare l'aggiunta
    // slot che sostituisce "tutti": usa il massimo dello slot sostituito
    if (slot.max === "all") {
      const lim = replAllLim(list, slot, (x) => limitsOf(x, mode, points)) || { max: 0 };
      if (own + 1 > lim.max) return T("addSlotMax0",{n:name,max:lim.max});
    } else {
      const lim = limitsOf(slot, mode, points);
      if (own + 1 > lim.max) return T("addSlotMax",{n:name,max:lim.max,have:own});
      if (!slot.replaces || replAllOwn(slot)) {
        if (activeReplAll(list, enabled, cntU, slotId)) return T("addAllReplaced",{n:name});
        const tot = own + replSum(slotId);
        if (tot + 1 > lim.max) return T("addSlotRepl",{n:name,max:lim.max,have:tot});
      }
    }
    if (slot.replaces && !isReplAll(slot) && !isEither(slot)) {
      for (const tid of [replTarget(list, enabled, cntU, slot), ...(slot.alsoReplaces || [])]) {
        const rep = slotById(list, tid);
        if (rep && rep.slot.max !== "all") {
          const lim = limitsOf(rep.slot, mode, points);
          const tot = slotCount(units, rep.slot.id) + replSum(rep.slot.id);
          if (tot + 1 > lim.max) return T("addReplCount",{n:LB(rep.slot.items[0]),max:lim.max,have:tot});
        }
      }
    }
    // quota condivisa («al massimo 1/4 dei legionari e degli auxilia»): si blocca l'aggiunta che la supera già adesso
    const fq = typeof it.max === "string" && /^(\d+)\/(\d+)$/.exec(it.max);
    if (fq && it.fracGroup) {
      let n = 0, tot = 0;
      allSlots(list).forEach(({ slot: s2 }) => s2.items.forEach((i2, k) => { if (i2.fracGroup !== it.fracGroup) return;
        tot += slotCount(units, s2.id); n += units.filter((u) => u.slot === s2.id && u.item === k).reduce((a, u) => a + (u.qty || 1), 0); }));
      const m = Math.floor((tot + 1) * +fq[1] / +fq[2]);
      if (n + 1 > m) return T("addItemFrac",{t:NM(it),f:it.max,max:m});
    }
    if (typeof it.max === "number") { // le quote («½», «¼») dipendono dal totale finale del blocco: le verifica il pannello Verifica
      const n = units.filter((u) => u.slot === slotId && u.item === itemIdx).reduce((a, u) => a + (u.qty || 1), 0);
      const tot = own + 1;
      const m = it.max === "1/2" ? Math.floor(tot / 2) : (mode === "ally" ? Math.max(1, Math.floor(it.max / 2)) : it.max);
      if (n + 1 > m) return T(it.max === "1/2" ? "addItemHalf" : "addItemMax",{t:NM(it),max:m,n:LB(slot.items[0])});
    }
    return null;
  }

  // ---- tornei ----
  // t: { points, list_mode: 'all'|'lists'|'period', allowed_lists:[], period_from, period_to, allies_allowed, rules:[{kind:'min'|'max'|'exclude', type, n}] }
  function tournamentAllows(L, t) {
    if (!t || !L) return true;
    // alleati obbligatori: servono liste che possono avere un alleato
    if (t.allies_required && !(L.allies || []).length) return false;
    const inList = () => (t.allowed_lists || []).includes(L.id);
    const inPeriod = () => { const y = L.years; if (!y) return false;
      const from = t.period_from == null ? -99999 : t.period_from, to = t.period_to == null ? 99999 : t.period_to;
      return y[0] <= to && y[1] >= from; }; // il periodo della lista si sovrappone a quello del torneo
    const ao = ruleOf(t, "allyOnly"); if (ao && (ao.lists || []).includes(L.id)) return false; // liste ammesse solo come alleato
    if (t.list_mode === "lists") return inList();
    if (t.list_mode === "period") return inPeriod();
    if (t.list_mode === "mixed") return inPeriod() || inList(); // liste del periodo più quelle indicate
    return true;
  }
  function typeCount(army, lists, key) {
    let n = 0;
    army.corps.forEach((c) => { const L = lists[c.ally ? c.ally.list : army.list]; (c.units || []).forEach((u) => {
      const x = slotById(L, u.slot); const it = x && x.slot.items[u.item]; if (it && it.type && it.type.trim() === key) n += u.qty || 1; }); });
    return n;
  }
  // truppe montate: carri, elefanti, cavalleria, cammelli, catafratti, cavalieri (non appiedati)
  const isMounted = (ty) => /chariot|Elephant|cavalry|camelry|Cataphract/i.test(ty || "") || (/knight/i.test(ty || "") && !/on foot/i.test(ty || ""));
  // punti spesi in truppe montate (costo pieno dell'unità con le migliorie: lo sconto del generale incluso non conta)
  function mountedPoints(army, lists) {
    let n = 0;
    army.corps.forEach((c) => { const L = lists[c.ally ? c.ally.list : army.list]; (c.units || []).forEach((u) => {
      const x = slotById(L, u.slot); const it = x && x.slot.items[u.item]; if (it && isMounted(it.type)) n += unitCost(L, u, army.points) * (u.qty || 1); }); });
    return n;
  }
  const ruleOf = (t, k) => (t && t.rules || []).find((r) => r.kind === k);
  // alleato ammesso dal torneo? (regola "alleati solo dalle liste ammesse")
  function tournamentAllyOk(listId, t) {
    if (!t || !ruleOf(t, "alliesInList")) return true;
    const id = typeof listId === "string" && /:/.test(listId) ? +listId.split(":")[0] : +listId; // tabelle alleate del libro: valgono come la lista che le contiene
    return (t.allowed_lists || []).includes(id);
  }
  const YR = (y) => (y == null ? "…" : y < 0 ? -y + " a.C." : y + " d.C.");
  // periodo di uno stratega: «Scipione l'Africano (210-202 a.C.)», «Khalid (632-642 d.C.)», «Re Agga (2700 a.C.)»;
  // senza a.C./d.C. vale l'era della lista
  function stratYears(txt, L) {
    const m = /\(([^()]*\d[^()]*)\)/.exec(String(txt || "")); if (!m) return null;
    const ns = (m[1].match(/\d{1,4}/g) || []).map(Number); if (!ns.length) return null;
    let a = ns[0], b = ns.length > 1 ? ns[1] : ns[0];
    const yy = L.years || [0, 0];
    let bc = /a\.\s*C/i.test(m[1]) ? true : /d\.\s*C/i.test(m[1]) ? false : null;
    if (bc === null) bc = yy[1] < 0 ? true : yy[0] >= 0 ? false : (-Math.max(a, b) >= yy[0] && -Math.min(a, b) <= 0);
    const r = bc ? [-Math.max(a, b), -Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
    return r;
  }
  // l'anno scelto rientra nel periodo della lista (e degli alleati)?
  function yearCheck(army, lists) {
    const out = []; const y = army.year; if (y == null || y === "") return out;
    const seen = new Set();
    [army.list].concat(army.corps.filter((c) => c.ally).map((c) => c.ally.list)).forEach((id) => {
      const L = lists[id]; if (!L || seen.has(id)) return; seen.add(id);
      const yy = L.years || (L.parent && lists[L.parent] && lists[L.parent].years);
      if (yy && (y < yy[0] || y > yy[1])) out.push({ level: "err", text: T("yearOutList", { y: YR(y), l: LN(L), a: YR(yy[0]), b: YR(yy[1]) }) });
    });
    return out;
  }
  function tournamentCheck(army, lists, t, typeName) {
    const out = []; if (!t) return out;
    const TN = typeName || ((k) => k);
    const L = lists[army.list];
    if (!tournamentAllows(L, t)) out.push({ level: "err", text: T("tNotAllowed", { l: LN(L), t: t.name }) });
    if (t.points && army.points !== t.points) out.push({ level: "err", text: T("tPoints", { p: t.points }) });
    if (t.allies_allowed === false && army.corps.some((c) => c.ally)) out.push({ level: "err", text: T("tNoAllies") });
    if (t.allies_required && !army.corps.some((c) => c.ally)) out.push({ level: "err", text: T("tAlliesReq") });
    (t.rules || []).forEach((r) => {
      const n = typeCount(army, lists, r.type);
      if (r.kind === "mountedPts") { const m = mountedPoints(army, lists); if (m > r.n) out.push({ level: "err", text: T("tMountedPts", { n: r.n, have: m }) }); return; }
      if (r.kind === "alliesInList") { army.corps.forEach((c) => { if (c.ally && !tournamentAllyOk(c.ally.list, t)) out.push({ level: "err", text: T("tAllyNotIn", { l: LN(lists[c.ally.list]) }) }); }); return; }
      if (r.kind === "allyOnly") return;
      if (r.kind === "yearRequired") { // anno esatto dell'esercito: obbligatorio, nel periodo del torneo e in quello della lista
        const y = army.year;
        if (y == null || y === "") { out.push({ level: "err", text: T("tYearNeeded") }); return; }
        if ((t.period_from != null && y < t.period_from) || (t.period_to != null && y > t.period_to)) out.push({ level: "err", text: T("tYearPeriod", { y: YR(y), a: YR(t.period_from), b: YR(t.period_to) }) });
        return; }
      if (r.kind === "exclude" && n > 0) out.push({ level: "err", text: T("tExcluded", { u: TN(r.type) }) });
      if (r.kind === "max" && n > r.n) out.push({ level: "err", text: T("tMax", { u: TN(r.type), n: r.n, have: n }) });
      if (r.kind === "min" && n < r.n) out.push({ level: "err", text: T("tMin", { u: TN(r.type), n: r.n, have: n }) });
    });
    return out;
  }
  // si può aggiungere 1 unità di quel tipo rispettando le regole del torneo? null = sì
  function tournamentCanAdd(army, lists, t, item, typeName) {
    if (!t || !item || !item.type) return null;
    const key = item.type.trim(); const TN = typeName || ((k) => k);
    for (const r of t.rules || []) {
      if (r.kind === "mountedPts" && isMounted(key)) { const m = mountedPoints(army, lists), c = baseCost(item, army.points); if (m + c > r.n) return T("tMountedPts", { n: r.n, have: m }); }
      if (r.type !== key) continue;
      if (r.kind === "exclude") return T("tExcluded", { u: TN(key) });
      if (r.kind === "max" && typeCount(army, lists, key) + 1 > r.n) return T("tMax", { u: TN(key), n: r.n, have: typeCount(army, lists, key) });
    }
    return null;
  }

  function newArmy(listId, points, lists) {
    const n = corpsCount(points);
    return {
      list: listId, points, options: [],
      corps: Array.from({ length: n }, () => ({ ally: null, general: { quality: "Ordinario", unreliable: false, included: false, includedIn: null }, units: [] })),
    };
  }

  const api = { isReplAll, replAllOwn, isCampUnit, yearCheck, mountedPoints, isMounted, tournamentAllyOk, listCommand, withOptLimits, registerAllyTables, optGroupErrors, optToggle, initiative, commandInfo, generalChoices, baseCost, tournamentAllows, tournamentCheck, tournamentCanAdd, typeCount, upFor, setI18n, T, canAdd, GEN_COST, GEN_VALUE, CMD_VALUE, QUALITIES, corpsCount, commandFor, scaleMain, scaleAlly, allSlots, slotById, unitCost, unitLabel, upgradesFor, generalCost, armyCost, cohesion, cohesionKind, validate, newArmy, isFort, sectionEnabled };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG = api;
})(typeof window !== "undefined" ? window : globalThis);
