// Stima di vittoria / pareggio / sconfitta tra due eserciti ADLG V4.
// Simulazione Monte Carlo semplificata, costruita sulle regole del regolamento:
// tabella dei tipi di truppa (pag. 22), abilità speciali (pagg. 17-19), tiro (pagg. 57-58),
// mischia (pagg. 62-64), terreno (pag. 64 e 74), rotta dell'esercito (pag. 69).
// Non riproduce il movimento sul tavolo: astrae schieramento, accoppiamenti, appoggi e fianchi.
(function (root) {
  "use strict";

  // ---------- profilo di combattimento di un tipo di truppa ----------
  const MOUNTED = new Set(["LH", "Cv", "HCh", "Ct", "Kn", "El", "SCh"]);
  const LIGHT = new Set(["LI", "LH"]);
  const COH = { LI: 2, LMI: 3, MI: 3, HI: 4, WWg: 4, Art: 2, LH: 2, Cv: 3, HCh: 3, Ct: 3, Kn: 3, El: 3, SCh: 1 };

  // migliorie del libro -> parola del tipo o qualità (come per l'export Excel)
  function upgradeEffect(name) {
    const n = (name || "").toLowerCase();
    if (/élite|elite/.test(n)) return { quality: "E" };
    if (/mediocre/.test(n)) return { quality: "M" };
    if (/ordinario/.test(n)) return { quality: "O" };
    if (/a2m/.test(n)) return { mod: "2hw" };
    if (/arma ad asta/.test(n)) return { mod: "polearm" };
    if (/armatura pesante/.test(n)) return { mod: "heavyarmour" };
    if (/armatura|\barm\./.test(n)) return { mod: "armour" };
    if (/pavese/.test(n)) return { mod: "pavise" };
    if (/supporto/.test(n)) return { mod: "support" };
    if (/impatto/.test(n)) return { mod: "impact" };
    if (/pali|palizzat/.test(n)) return { mod: "stakes" };
    if (/impetuos/.test(n)) return { mod: "impetuous" };
    return {};
  }

  function profile(type, quality, mods) {
    const t = ((type || "") + " " + (mods || []).join(" ")).toLowerCase().replace(/swords\./g, "swordsmen").replace(/spear\./g, "spearmen").replace(/xbowmen/g, "crossbowmen");
    const has = (w) => new RegExp("\\b" + w).test(t);
    const p = { type, q: quality || "O", cat: "MI", sub: "", armour: 0, prot: 1, shoot: null, impact: has("impact"), imp: has("impetuous"),
      a2m: has("2hw"), polearm: has("polearm"), support: has("support"), pavise: has("pavise"), stakes: has("stakes"), expendable: has("expendable"), blades: has("blades"), camel: has("camel"),
      incend: has("incendiary"), half: /½ bow/.test(t) && !/^½/.test(t) };
    const shootOf = () => (has("longbow") ? "longbow" : has("crossbow") ? "xbow" : has("firearm") || has("handgun") ? "firearm" : has("bow") ? "bow" : has("sling") ? "sling" : has("javelin") ? "javelin" : has("incendiary") ? "javelin" : has("atlatl") ? "javelin" : null);
    if (/^light infantry/.test(t)) { p.cat = "LI"; p.shoot = shootOf(); }
    else if (/^(bowmen|crossbowmen|longbowmen|handgunner)/.test(t)) { p.cat = "LMI"; p.sub = "shot"; p.prot = 0; p.shoot = shootOf(); }
    else if (/^javelinmen/.test(t)) { p.cat = "LMI"; p.sub = "jav"; p.shoot = "javelin"; }
    else if (/^½/.test(t)) { p.cat = /heavy/.test(t) ? "HI" : "MI"; p.sub = /spear/.test(t) ? "spear" : "sword"; p.shoot = shootOf(); p.mixed = true; }
    else if (/^knight on foot/.test(t)) { p.cat = "HI"; p.sub = "sword"; p.armour = 2; p.prot = 3; p.a2m = true; }
    else if (/^pikemen/.test(t)) { p.cat = "HI"; p.sub = "pike"; }
    else if (/^levy/.test(t)) { p.cat = "HI"; p.sub = "levy"; }
    else if (/^medium (swordsmen|spearmen)/.test(t)) { p.cat = "MI"; p.sub = /spear/.test(t) ? "spear" : "sword"; p.shoot = /atlatl/.test(t) ? "javelin" : shootOf(); }
    else if (/^heavy (swordsmen|spearmen)/.test(t)) { p.cat = "HI"; p.sub = /spear/.test(t) ? "spear" : "sword"; if (/missile support/.test(t)) p.support = true; }
    else if (/^war wagon/.test(t)) { p.cat = "WWg"; p.prot = 2; p.shoot = /artillery/.test(t) ? "art" : shootOf(); }
    else if (/artillery/.test(t) && !/^elephant/.test(t)) { p.cat = "Art"; p.shoot = "art"; }
    else if (/^light (cavalry|camelry)/.test(t)) { p.cat = "LH"; p.shoot = shootOf(); }
    else if (/^(medium (cavalry|camelry)|light chariot)/.test(t)) { p.cat = "Cv"; p.prot = 0; p.shoot = shootOf(); }
    else if (/^heavy cavalry/.test(t)) { p.cat = "Cv"; p.armour = 1; p.prot = 1; p.shoot = shootOf(); }
    else if (/^heavy chariot/.test(t)) { p.cat = "HCh"; p.armour = 1; p.prot = 1; }
    else if (/^cataphract/.test(t)) { p.cat = "Ct"; p.armour = 2; p.prot = 2; p.impact = true; } // Impatto incluso (pag. 16)
    else if (/^medium knight/.test(t)) { p.cat = "Kn"; p.armour = 1; p.prot = 1; }
    else if (/^heavy knight/.test(t)) { p.cat = "Kn"; p.armour = 2; p.prot = 2; }
    else if (/^elephant/.test(t)) { p.cat = "El"; p.prot = 0; p.impact = true; // Impatto tranne contro LI, LH e giavellottisti
      p.shoot = /artillery/.test(t) ? "art" : null; }
    else if (/^scythed chariot/.test(t)) { p.cat = "SCh"; p.prot = 0; p.expendable = true; }
    // armatura dei fanti (quella dei montati è già nel tipo)
    if (!MOUNTED.has(p.cat) && p.cat !== "WWg" && !/^knight on foot/.test(t)) {
      if (has("heavyarmour")) { p.armour = 2; p.prot += 2; } else if (has("armour")) { p.armour = 1; p.prot += 1; }
    }
    if (p.cat === "Cv" && /^light chariot/.test(t) && has("armour")) { p.armour = 1; p.prot = 1; }
    if (p.cat === "Cv" && /^heavy cavalry/.test(t)) p.armour = 1;
    p.coh = COH[p.cat] - (p.sub === "levy" ? 1 : 0);
    p.mounted = MOUNTED.has(p.cat); p.light = LIGHT.has(p.cat); p.foot = !p.mounted; p.jav = p.shoot === "javelin" && (p.light || p.sub === "jav") && !p.incend; // abilità Giavellotto in mischia (pag. 19)
    p.spear = p.sub === "spear" || p.sub === "pike";
    if (p.foot && p.imp) p.impact = true; // i fanti Impetuosi hanno l'Impatto (nota ** pag. 22)
    return p;
  }

  // fattore di combattimento di a contro b (tabella pag. 22); open = terreno aperto
  function cf(a, b, open) {
    switch (a.cat) {
      case "LI": return 0;
      case "LMI": return a.sub === "jav" ? (["LI", "LH", "El", "SCh"].includes(b.cat) ? 1 : 0) : (["LI", "LH"].includes(b.cat) ? 1 : 0);
      case "MI": return ["Ct", "HCh", "Kn"].includes(b.cat) ? 0 : 1;
      case "HI":
        if (a.sub === "pike") return 2;
        if (a.sub === "levy") return ["LI", "LMI", "LH"].includes(b.cat) ? 1 : 0;
        return (b.cat === "LMI" && open) || b.cat === "LH" ? 2 : 1;
      case "WWg": return b.mounted && (b.cat !== "El" || a.blades) ? 2 : b.cat === "LI" ? 1 : 0;
      case "Art": return 0;
      case "LH": return b.cat === "LI" && open ? 1 : 0;
      case "Cv": return b.mounted || ["LI", "LMI", "MI"].includes(b.cat) || b.sub === "levy" ? 1 : 0;
      case "HCh": case "Ct": return ["LMI", "LH"].includes(b.cat) ? 2 : b.cat === "WWg" ? 0 : 1;
      case "Kn": return ["LMI", "LH", "Cv"].includes(b.cat) ? 2 : b.cat === "WWg" ? 0 : 1;
      case "El": return b.mounted ? 2 : 1;
      case "SCh": return 0;
    }
    return 0;
  }
  // penalità di terreno in mischia (pag. 64): terr = 0 aperto, 1 accidentato, 2 difficile
  function terrPen(a, terr) {
    if (!terr) return 0;
    if (a.cat === "LI") return 0;
    if (a.cat === "HI" || a.cat === "WWg") return terr === 2 ? -2 : (a.spear ? -2 : -1);
    if (a.cat === "MI" || a.cat === "LMI") return terr === 2 ? -1 : 0;
    if (a.mounted) { if (a.cat === "El" && terr === 1) return 0; if (a.camel && terr === 1) return 0; return terr === 2 ? -3 : -2; }
    return 0;
  }
  const charger = (u) => u.mounted || u.imp || u.impact;
  // chi carica: 1 = a, -1 = b; se non è noto, tra montati e fanti caricano i montati, altrimenti conta come se caricasse a
  const whoCharges = (a, b, c) => (c ? c : a.mounted !== b.mounted ? (a.mounted ? 1 : -1) : 0);
  // l'unità a ha Carica furiosa contro b nel primo turno (pag. 18); c = chi carica
  function furious(a, b, terr, c) {
    c = whoCharges(a, b, c);
    if (terrPen(a, terr) < 0) return false;
    if (b.cat === "WWg" && !(a.cat === "El" && !b.blades)) return false;
    if (a.mounted && c !== -1 && ((b.foot && b.support) || b.stakes)) return false; // supporto e pali ricevono la carica dei montati
    if (a.foot && a.imp && b.foot) return true;
    if (["LH", "Cv", "HCh", "Ct", "Kn"].includes(a.cat) && (a.imp || a.impact) && b.foot) return true;
    if (["Cv", "HCh", "Kn"].includes(a.cat) && b.cat === "LMI") return true;
    if (a.cat === "LH" && b.cat === "LI") return true;
    if ((a.cat === "El" || a.cat === "SCh") && b.foot && b.cat !== "LI" && b.sub !== "jav") return true;
    return false;
  }
  // l'Impatto di a vale contro b? (pagg. 15-18, errata 2024)
  function impactOn(a, b, terr, c) {
    c = whoCharges(a, b, c);
    if (!a.impact || b.cat === "El" || b.cat === "WWg") return false;
    if (a.mounted) {
      if (b.stakes && c !== -1) return false;
      if (a.cat === "El") return !["LI", "LH"].includes(b.cat) && b.sub !== "jav";
      if (terrPen(a, terr) < 0) return false;
      if (b.spear && b.foot && c !== -1) return false; // lancieri e picchieri caricati annullano l'Impatto dei montati
      if ((a.cat === "HCh" || a.cat === "Ct") && b.cat === "Kn" && b.impact) return false; // carri pesanti e catafratti contro cavalieri con Impatto
      return true;
    }
    if (b.mounted) return c === -1 && !b.impact && !(a.cat === "MI" && a.sub === "spear" && !a.imp); // i fanti non l'hanno se caricano i montati o se i montati hanno Impatto
    if (a.imp && b.sub === "sword" && !b.imp && c !== -1) return false; // ** spadaccini caricati annullano l'Impatto dei fanti Impetuosi
    return true;
  }
  // bonus del primo turno di mischia per a contro b; c = chi carica (1 = a, -1 = b)
  function firstTurn(a, b, terr, c) {
    c = whoCharges(a, b, c); let m = 0; const sch = a.cat === "SCh" || b.cat === "SCh"; const hit = b.mounted && b.cat !== "El" && c !== 1; // riceve la carica dei montati
    if (impactOn(a, b, terr, c) && (!sch || a.cat === "El")) m += 1;
    if (a.jav && b.cat !== "WWg" && !(impactOn(b, a, terr, c))) m += 1; // Giavellotto: annullato dall'Impatto nemico
    if (sch) return m; // contro i carri falcati contano solo Giavellotto e Impatto degli elefanti
    if (a.spear && a.foot && hit) m += 1; // @ ricevere la carica dei montati
    if (a.polearm && hit) m += 1; // arma ad asta, non contro gli elefanti
    if (a.cat === "LMI" && a.sub === "shot" && b.mounted && c !== 1) m += 1; // arcieri caricati dai montati
    if (a.cat === "Cv" && !a.impact && (b.cat === "LMI" || (b.cat === "MI" && b.sub === "sword")) && terrPen(a, terr) >= 0 && !b.stakes) m += 1; // errata 2024: solo LMI e spadaccini medi
    return m;
  }
  // modificatori validi per tutta la mischia: pali, panico, incendiari, carriaggi pronti a combattere
  function steady(a, b, c) {
    let m = 0;
    if (b.stakes && a.mounted && a.cat !== "El" && whoCharges(a, b, c) !== -1) m -= 2; // pali (pag. 20)
    if (a.mounted && a.cat !== "El" && a.cat !== "SCh" && (b.cat === "El" || (b.camel && !a.camel))) m -= 1; // panico (pag. 19)
    if (a.incend && (b.cat === "El" || b.cat === "WWg")) m += 1;
    if (a.cat === "WWg" && a.q !== "M") m += 1; // pronto a combattere
    return m;
  }
  const lower = (q) => (q === "E" ? "O" : "M");
  const meleeQ = (p) => (p.mixed ? lower(p.q) : p.q); // unità miste: in mischia una qualità in meno (pag. 20)

  // ---------- dadi ----------
  const d6 = (rnd) => 1 + Math.floor(rnd() * 6);
  const qual = (die, q) => (q === "E" && die <= 3 ? die + 1 : q === "M" && die >= 4 ? die - 1 : die);
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  // ---------- un turno di mischia tra a e b ----------
  // ctx: { first, terr, supA, supB, flankA (a attaccato sul fianco), flankB }
  // ctx: first (primo turno), terrA/terrB (terreno di ciascuna unità: 0 aperto, 1 accidentato, 2 difficile; chi carica un nemico
  // sul bordo di un terreno prende il terreno peggiore, pag. 64), supA/supB (appoggi, max 3), flankA/flankB (attaccata sul fianco o retro:
  // fattore a zero), sitA/sitB (+1 a chi attacca come unità principale sul fianco o retro, pag. 64), hiA/hiB (+1 altezza, pag. 65),
  // genA/genB (+1 generale aggregato che combatte, pag. 65)
  function melee(a, b, ctx, rnd) {
    const pa = a.p, pb = b.p; const tA = ctx.terrA != null ? ctx.terrA : ctx.terr || 0, tB = ctx.terrB != null ? ctx.terrB : ctx.terr || 0; const open = !tA && !tB;
    // fanteria leggera distrutta in terreno aperto (pag. 62): non se si trova in terreno accidentato o difficile
    const KILL = ["LMI", "MI", "HI", "Cv", "Ct", "HCh", "Kn"]; // errata 2024: non in mischia con i carriaggi
    if (!tA && pa.cat === "LI" && KILL.includes(pb.cat)) return { lossA: 99, lossB: 0, roll: null, auto: "A" };
    if (!tB && pb.cat === "LI" && KILL.includes(pa.cat)) return { lossA: 0, lossB: 99, roll: null, auto: "B" };
    // attaccata sul fianco o retro da truppe non leggere: fattore 0; da truppe leggere (o senza conformarsi): solo le abilità annullate
    const chg = ctx.chg || (a.chg ? 1 : b.chg ? -1 : 0), cA = whoCharges(pa, pb, chg), cB = -cA; const sch = ctx.first && (pa.cat === "SCh" || pb.cat === "SCh");
    const nA = !!(ctx.flankA || ctx.noAbilA), nB = !!(ctx.flankB || ctx.noAbilB);
    const side = (x, y, flank, sup, noAb, terr, extra, c, yNo) => {
      let f = flank ? 0 : cf(x.p, y.p, open);
      if (x.p.cat === "SCh" || y.p.cat === "SCh") { if (ctx.first && y.p.cat === "SCh" && !["LI", "LH", "LMI", "WWg", "El"].includes(x.p.cat)) f = 0; }
      if (y.p.cat === "Art" && !y.p.light && !["LI", "LH"].includes(x.p.cat)) f += 1;
      f += terrPen(x.p, terr);
      if (ctx.first && !noAb && !(y.p.cat === "WWg" && x.p.cat !== "El")) f += firstTurn(x.p, yNo ? { ...y.p, spear: false, impact: false, stakes: false } : y.p, terr, c); // un'unità presa sul fianco non annulla le abilità di chi la attacca
      if (!flank) f += steady(x.p, yNo ? { ...y.p, stakes: false } : y.p, c);
      if (x.coh < x.p.coh) f -= 1; // disordine
      f += Math.min(3, sup) + extra; // appoggi (al massimo tre) e altri modificatori
      return f;
    };
    const fa = side(a, b, ctx.flankA, ctx.supA, nA, tA, (ctx.sitA || 0) + (ctx.hiA || 0) + (ctx.genA || 0), cA, nB), fb = side(b, a, ctx.flankB, ctx.supB, nB, tB, (ctx.sitB || 0) + (ctx.hiB || 0) + (ctx.genB || 0), cB, nA);
    const dA = d6(rnd), dB = d6(rnd); let ra = qual(dA, meleeQ(pa)), rb = qual(dB, meleeQ(pb)); const qa = ra - dA, qb = rb - dB;
    if (fa > fb) ra += fa - fb; else rb += fb - fa;
    // armatura (pag. 17): annullata da elefanti, carica furiosa del primo turno, armatura uguale
    const cfA = ctx.first && !nA && furious(pa, pb, tA, cA), cfB = ctx.first && !nB && furious(pb, pa, tB, cB);
    let arA = pa.armour, arB = pb.armour;
    if (pb.cat === "El" || cfB) arA = 0;
    if (pa.cat === "El" || cfA) arB = 0;
    // supporto: solo al primo turno e se l'unità ha ricevuto la carica sul fronte (pag. 20); contro i carri falcati A2M e armature non contano
    const bonusIfLose = (x, ar, arOpp, flank, c) => (ar > arOpp && !sch ? 1 : 0) + (x.p.support && !flank && ctx.first && c !== 1 ? 1 : 0);
    const bonusIfWin = (x, y, flank) => (!flank && !sch && (x.p.a2m || (x.p.polearm && y.p.mounted)) ? 1 : 0);
    if (ra === rb) {
      // pareggio: A2M contro lancieri/picchieri aggiunge 1
      if (pa.a2m && pb.spear && !nA && !sch) ra += 1 - (arB > arA ? 1 : 0);
      if (pb.a2m && pa.spear && !nB && !sch) rb += 1 - (arA > arB ? 1 : 0);
    }
    let lossA = 0, lossB = 0;
    if (ra > rb) {
      const m = ra + bonusIfWin(a, b, nA) - rb - bonusIfLose(b, arB, arA, nB, cB);
      lossB = m <= 0 ? 0 : m <= 2 ? 1 : m <= 4 ? 2 : m <= 6 ? 3 : 99;
      if (lossB && cfA) lossB += 1;
    } else if (rb > ra) {
      const m = rb + bonusIfWin(b, a, nB) - ra - bonusIfLose(a, arA, arB, nA, cA);
      lossA = m <= 0 ? 0 : m <= 2 ? 1 : m <= 4 ? 2 : m <= 6 ? 3 : 99;
      if (lossA && cfB) lossA += 1;
    }
    // dadi e fattori, per il resoconto: dado, qualità, differenza dei fattori e totale
    return { lossA, lossB, roll: { dA, dB, fa, fb, ta: ra, tb: rb, qa, qb } };
  }

  // ---------- tiro (pagg. 57-58) ----------
  function shoot(s, t, rnd, sup) {
    const ps = s.p, pt = t.p; if (!ps.shoot) return 0;
    if (ps.shoot === "javelin" && rnd() < 0.5) return 0; // gittata di 1 UD: spesso fuori portata
    const dS = d6(rnd); let r = qual(dS, ps.half ? lower(ps.q) : ps.q) + Math.min(3, sup || 0);
    if (ps.light) r -= 1;
    if (s.coh < ps.coh) r -= 1;
    if (!ps.light && ps.foot && ["bow", "xbow", "firearm", "longbow"].includes(ps.shoot) && pt.mounted && ps.cat !== "WWg") r += 1;
    if (ps.shoot === "art" && (pt.cat === "El" || pt.cat === "WWg")) r += 1;
    if (ps.incend && (pt.cat === "El" || pt.cat === "WWg")) r += 1;
    let prot = pt.prot;
    if ((ps.shoot === "xbow" || ps.shoot === "firearm") && pt.cat !== "WWg" && pt.cat !== "El") prot = 1; // protezione 1 per tutti (pag. 58)
    if (ps.shoot === "longbow" && !pt.light && pt.cat !== "Art" && pt.cat !== "WWg") prot = Math.max(0, prot - 1);
    if (ps.shoot === "art" || ps.incend) { if (!pt.light) prot = 0; } else if (pt.pavise) prot += 1; // artiglieria e incendiari: niente protezione né pavese
    const dT = d6(rnd); const d = qual(dT, pt.q) + prot;
    shoot.last = { dS, dT, r, d }; // dadi e totali dell'ultimo tiro, per il resoconto
    return r > d ? 1 : 0;
  }

  // ---------- dall'esercito del costruttore alle unità ----------
  const GEN_VALUE = { Ordinario: 0, Competente: 1, Brillante: 2, Stratega: 3 };
  const CAMP = (tr) => /^(campo fortificato|accampamento fortificato|campo sacro)/i.test(tr || "");
  function armyUnits(army, lists, A) {
    const units = [], gens = []; let camp = false, campKind = "std";
    (army.corps || []).forEach((c, ci) => {
      const L = lists[c.ally ? c.ally.list : army.list]; if (!L) return;
      gens.push({ corps: ci, value: GEN_VALUE[c.general && c.general.quality] || 0, ally: !!c.ally, unreliable: !!(c.general && c.general.unreliable) });
      (c.units || []).forEach((u) => {
        const x = A.slotById(L, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
        if (CAMP(it.troop)) { camp = true; campKind = /sacro/i.test(it.troop) ? "sacred" : "fort"; return; }
        if (/^(fortificazion|fortificationi|ostacol|campo|accampamento)/i.test(it.troop || "") || !it.type) return;
        let q = it.quality || "O"; const mods = [];
        (u.upgrades || []).forEach((n) => { const e = upgradeEffect(n); if (e.quality) q = e.quality; if (e.mod) mods.push(e.mod); });
        const p = profile(it.type, q, mods);
        for (let k = 0; k < (u.qty || 1); k++) units.push({ p, corps: ci, label: it.label || it.troop, troop: it.troop, it, list: L.id });
      });
    });
    return { units, gens, camp, campKind, list: army.list, points: army.points, initiative: A.initiative ? A.initiative(army, lists).total : 0 };
  }

  // ---------- composizione tipica di una lista (per il confronto generico) ----------
  // avg: { "slot|item": qty medio } dalle liste salvate; altrimenti riempie i blocchi fino ai punti
  function typicalArmy(listId, points, lists, A, avg) {
    const L = lists[listId]; const army = A.newArmy(listId, points, lists); const n = army.corps.length;
    const maxCmd = A.commandFor(L.command, points); const vals = Array(n).fill(0); let left = maxCmd, i = 0;
    while (left > 0 && i < 50) { const k = i % n; if (vals[k] < (k === 0 ? 2 : 1) + (left > n * 2 ? 1 : 0)) { vals[k]++; left--; } i++; }
    const QN = ["Ordinario", "Competente", "Brillante", "Stratega"];
    army.corps.forEach((c, k) => (c.general.quality = QN[Math.min(3, vals[k])]));
    // sezioni a scelta: si attiva la prima (variante principale della lista)
    const optSi = (L.sections || []).findIndex((sec) => sec.optional);
    if (optSi >= 0) army.options = [optSi];
    const slots = A.allSlots(L).filter((x) => (!x.section.optional || x.si === optSi) && !x.slot.replaces);
    const picks = [];
    if (avg && Object.keys(avg).length) {
      Object.entries(avg).forEach(([k, q]) => { const [slot, item] = k.split("|"); const x = A.slotById(L, slot); if (x && x.slot.items[+item] && q >= 0.5) picks.push({ slot, item: +item, qty: Math.max(1, Math.round(q)), upgrades: [] }); });
    }
    if (!picks.length) {
      const sc = (v) => (v == null ? null : A.scaleMain(v, points, ""));
      const rows = slots.map((x) => { const it = x.slot.items[0]; const mn = sc(x.slot.min) || 0; let mx = sc(x.slot.max); if (mx === "all" || mx == null) mx = mn + 4;
        return { slot: x.slot.id, it, mn, mx, cost: A.baseCost(it, points) || 0, camp: CAMP(it.troop) || /^(fortific|ostacol|campo|accamp)/i.test(it.troop || "") }; }).filter((r) => !r.camp && r.it.type);
      const genCost = army.corps.reduce((a, c) => a + A.generalCost(c.general, points, false), 0);
      const cost = (f) => genCost + rows.reduce((a, r) => a + r.cost * Math.round(r.mn + f * (r.mx - r.mn)), 0);
      let lo = 0, hi = 1; for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (cost(mid) > points) hi = mid; else lo = mid; }
      rows.forEach((r) => (r.q = Math.round(r.mn + lo * (r.mx - r.mn))));
      const tot = () => genCost + rows.reduce((a, r) => a + r.cost * r.q, 0);
      // completa i punti: aggiunge unità ai blocchi non ancora al massimo, a turno
      for (let guard = 0; guard < 60; guard++) { const room = points - tot(); const c = rows.filter((r) => r.q < r.mx && r.cost <= room && r.cost > 0); if (!c.length) break; c.sort((a, b) => (a.q - a.mn) / (a.mx - a.mn + 1) - (b.q - b.mn) / (b.mx - b.mn + 1)); c[0].q++; }
      rows.forEach((r) => { if (r.q > 0) picks.push({ slot: r.slot, item: 0, qty: r.q, upgrades: [] }); });
    }
    // distribuisce le unità nei corpi (a giro)
    let k = 0; picks.forEach((u) => { for (let j = 0; j < u.qty; j++) { const c = army.corps[k++ % n]; const ex = c.units.find((v) => v.slot === u.slot && v.item === u.item); if (ex) ex.qty++; else c.units.push({ slot: u.slot, item: u.item, qty: 1, upgrades: [] }); } });
    return army;
  }

  // ---------- regioni di terreno: probabilità che una mischia avvenga in terreno accidentato / difficile ----------
  const REGION = { Pianura: [0.10, 0.05], Foresta: [0.12, 0.20], Montagna: [0.15, 0.18], Steppa: [0.03, 0.02], Deserto: [0.12, 0.08] };
  const regionsOf = (L) => [...new Set((L.terrain || []).map((t) => Object.keys(REGION).find((r) => t.startsWith(r))).filter(Boolean))];

  // ---------- una battaglia ----------
  function battle(SA, SB, region, rnd, opt) {
    const MAXT = opt.turns || 9, APPROACH = 2;
    const mk = (S, side) => S.units.map((u, i) => ({ p: u.p, corps: u.corps, coh: u.p.coh, side, id: side + i, gone: false, opp: null }));
    const A = mk(SA, "A"), B = mk(SB, "B");
    const genOf = (S, arr) => S.gens.map((g) => { const pool = arr.filter((u) => u.corps === g.corps); const pick = pool.find((u) => !u.p.light && !u.p.expendable) || pool[0]; return { ...g, unit: pick || null, lost: false }; });
    const GA = genOf(SA, A), GB = genOf(SB, B);
    const cohOf = (arr, S) => arr.filter((u) => !u.p.expendable).length + (S.camp ? 1 : 0);
    const cohA = cohOf(A, SA), cohB = cohOf(B, SB);
    const lossOf = (arr, G) => arr.reduce((a, u) => a + (u.p.expendable ? 0 : u.gone ? 2 : u.coh < u.p.coh ? 1 : 0), 0) + G.reduce((a, g) => a + (g.lost ? 1 + g.value : 0), 0);
    const [pr, pd] = REGION[region] || REGION.Pianura;
    // un buon giocatore schiera fanteria leggera e media nei terreni, dove la fanteria pesante e i montati sono penalizzati
    const terrFor = (x, y) => {
      const k = (u, o) => (u.p.cat === "LI" ? 2.5 : (u.p.cat === "MI" || u.p.cat === "LMI") && (o.p.cat === "HI" || o.p.cat === "WWg" || (o.p.mounted && !o.p.light)) ? 2 : 1);
      const m = Math.max(k(x, y), k(y, x)); const r = rnd(); return r < pd * m ? 2 : r < pd * m + pr * m ? 1 : 0; };
    const alive = (arr) => arr.filter((u) => !u.gone);
    const lineOf = (arr) => alive(arr).filter((u) => !u.p.light);
    // accoppiamenti della linea: casuali, poi ogni giocatore migliora alcuni confronti (abilità dei generali)
    const expEdge = (x, y) => { const o = cf(x.p, y.p, true) + firstTurn(x.p, y.p, 0) - cf(y.p, x.p, true) - firstTurn(y.p, x.p, 0); return o + (x.p.armour > y.p.armour ? 0.4 : 0) - (y.p.armour > x.p.armour ? 0.4 : 0) + (x.p.a2m ? 0.3 : 0) - (y.p.a2m ? 0.3 : 0) + (x.p.q === "E" ? 0.4 : x.p.q === "M" ? -0.4 : 0) - (y.p.q === "E" ? 0.4 : y.p.q === "M" ? -0.4 : 0); };
    function pairLine() {
      const la = lineOf(A).filter((u) => !u.opp), lb = lineOf(B).filter((u) => !u.opp);
      for (const arr of [la, lb]) for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      const n = Math.min(la.length, lb.length); if (!n) return;
      const pa = la.slice(0, n), pb = lb.slice(0, n);
      // ogni giocatore fa a turno lo scambio migliore tra due sue unità; i generali migliori fanno più scelte
      const E = pa.map((x) => pb.map((y) => expEdge(x, y)));
      const ia = pa.map((_, i) => i), ib = pb.map((_, i) => i); // pa[ia[k]] contro pb[ib[k]]
      const move = (forA) => { let best = 0, bi = -1, bj = -1;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const cur = E[ia[i]][ib[i]] + E[ia[j]][ib[j]];
          const alt = forA ? E[ia[j]][ib[i]] + E[ia[i]][ib[j]] : E[ia[i]][ib[j]] + E[ia[j]][ib[i]];
          const gain = forA ? alt - cur : cur - alt; if (gain > best + 1e-9) { best = gain; bi = i; bj = j; } }
        if (bi < 0) return; if (forA) [ia[bi], ia[bj]] = [ia[bj], ia[bi]]; else [ib[bi], ib[bj]] = [ib[bj], ib[bi]]; };
      const kA = 1 + GA.reduce((a, g) => a + g.value, 0) + (opt.initA ? 1 : 0), kB = 1 + GB.reduce((a, g) => a + g.value, 0) + (opt.initA ? 0 : 1);
      // schieramento solo in parte controllabile: le mosse riescono con probabilità 60%
      for (let t = 0; t < Math.max(kA, kB); t++) { const firstA = rnd() < 0.5; for (const side of firstA ? [true, false] : [false, true]) if ((side ? t < kA : t < kB) && rnd() < 0.6) move(side); }
      const qa = ia.map((i) => pa[i]), qb = ib.map((i) => pb[i]); pa.splice(0, n, ...qa); pb.splice(0, n, ...qb);
      for (let i = 0; i < n; i++) {
        // i montati (non elefanti) possono rifiutare la mischia con fanti più lenti se il confronto è sfavorevole e tirare invece;
        // le unità senza speranza vengono tenute di riserva da un buon giocatore
        const e = expEdge(pa[i], pb[i]);
        const avoid = (x, y, edge) => !x.p.imp && ((x.p.mounted && x.p.cat !== "El" && y.p.foot && edge < 0 && rnd() < (x.p.shoot ? 0.75 : 0.5)) || (edge < -2 && rnd() < 0.4));
        if (avoid(pa[i], pb[i], e) || avoid(pb[i], pa[i], -e)) continue;
        pa[i].opp = pb[i]; pb[i].opp = pa[i]; pa[i].first = pb[i].first = true; pa[i].terr = pb[i].terr = terrFor(pa[i], pb[i]);
      }
    }
    const route = (u, G) => { if (u.gone) return; if (opt.trace) { const k = 'rout' + u.side + (u.p.light ? 'L' : u.p.mounted ? 'M' : 'F'); opt.trace[k] = (opt.trace[k] || 0) + 1; } u.gone = true; u.coh = 0; if (u.opp) { u.opp.opp = null; u.opp = null; } G.forEach((g) => { if (g.unit === u && !g.lost) g.lost = true; }); };
    let result = "D", turn = 0, stats = { lineA: 0, lineB: 0 };
    for (turn = 1; turn <= MAXT; turn++) {
      // --- tiro ---
      const shots = [];
      for (const [mine, theirs] of [[A, B], [B, A]]) {
        // pag. 57: non si tira contro un'unità in mischia, né da un'unità in mischia o in supporto
        const tgts = alive(theirs).filter((u) => !u.opp); if (!tgts.length) continue;
        alive(mine).forEach((s) => { if (!s.p.shoot || s.opp || s.helping) return;
          // bersaglio a portata (2-4 UD): frequente durante l'avvicinamento, meno dopo
          const reach = turn <= APPROACH ? (s.p.light ? 0.7 : 0.5) : (s.p.light ? 0.5 : s.p.cat === "Art" ? 0.5 : 0.3);
          if (rnd() > reach) return;
          const t = tgts[Math.floor(rnd() * tgts.length)]; shots.push([t, shoot(s, t, rnd, rnd() < 0.3 ? 1 : 0)]); });
      }
      const hit = new Set(); shots.forEach(([t, h]) => { if (h && !hit.has(t.id)) { hit.add(t.id); t.coh -= 1; if (opt.trace) opt.trace['shot' + t.side] = (opt.trace['shot' + t.side] || 0) + 1; } });
      [...A, ...B].forEach((u) => { if (!u.gone && u.coh <= 0) route(u, u.side === "A" ? GA : GB); });
      // --- contatto ---
      if (turn > APPROACH) {
        if (turn === APPROACH + 1 || rnd() < 0.6) pairLine();
        // truppe leggere: scaramucce e unità leggere sorprese da truppe libere
        for (const [mine, theirs, G] of [[A, B, GB], [B, A, GA]]) {
          alive(theirs).filter((u) => u.p.light && !u.opp).forEach((l) => {
            const free = alive(mine).filter((u) => !u.opp && !u.p.light && !u.p.expendable);
            if (free.length && rnd() < Math.min(0.2, 0.05 + 0.01 * free.length)) {
              const h = free[Math.floor(rnd() * free.length)];
              if (l.p.cat === "LH" && rnd() < 0.85) return; // evade (pag. 46)
              if (l.p.cat === "LI" && rnd() < (h.p.mounted ? 0.4 : 0.65)) return;
              l.opp = h; h.opp = l; l.first = h.first = true; l.terr = h.terr = terrFor(l, h);
            } else if (rnd() < 0.15) {
              const ls = alive(mine).filter((u) => u.p.light && !u.opp); if (!ls.length) return;
              const h = ls[Math.floor(rnd() * ls.length)]; l.opp = h; h.opp = l; l.first = h.first = true; l.terr = h.terr = terrFor(l, h);
            }
          });
        }
        // --- mischia ---
        [...A, ...B].forEach((u) => (u.helping = false));
        const fights = []; const seen = new Set();
        [...A, ...B].forEach((u) => { if (!u.gone && u.opp && !seen.has(u.id)) { seen.add(u.id); seen.add(u.opp.id); fights.push(u.side === "A" ? [u, u.opp] : [u.opp, u]); } });
        // unità libere: appoggiano o attaccano sul fianco un combattimento vicino
        const help = { A: new Map(), B: new Map() };
        for (const [mine, key] of [[A, "A"], [B, "B"]]) {
          // le unità che sopravanzano la linea nemica sono poche (le ali): al massimo 3 per turno appoggiano o aggirano
          let helpers = 0;
          alive(mine).filter((u) => !u.opp && !u.p.expendable && u.p.cat !== "Art" && u.p.cat !== "WWg").forEach((u) => {
            if (!fights.length || helpers >= 3 || rnd() < (u.p.light ? 0.7 : 0.55)) return; helpers++;
            const f = fights[Math.floor(rnd() * fights.length)]; const h = help[key].get(f) || { sup: 0, flank: false }; u.helping = true;
            // un attacco sul fianco richiede manovra: possibile solo dopo il primo urto e non da truppe leggere
            if (!u.p.light && !f[0].first && rnd() < 0.12) h.flank = true; else h.sup = Math.min(3, h.sup + 1);
            help[key].set(f, h);
          });
        }
        const losses = [];
        fights.forEach((f) => {
          const [a, b] = f; const ha = help.A.get(f) || { sup: 0, flank: false }, hb = help.B.get(f) || { sup: 0, flank: false };
          const r = melee(a, b, { first: a.first, terr: a.terr || 0, supA: ha.sup, supB: hb.sup, flankA: hb.flank, flankB: ha.flank }, rnd);
          losses.push([a, r.lossA], [b, r.lossB]);
          if (opt.pairs && !a.p.light && !b.p.light) { const k = a.p.type + "|" + a.p.q + "§" + b.p.type + "|" + b.p.q; const o = opt.pairs[k] = opt.pairs[k] || [0, 0, 0]; o[0]++; o[1] += Math.min(r.lossA, 4); o[2] += Math.min(r.lossB, 4); }
          a.first = b.first = false;
          if (!a.p.light && !b.p.light) { stats.lineA += r.lossB > 0 ? 1 : 0; stats.lineB += r.lossA > 0 ? 1 : 0; }
        });
        losses.forEach(([u, l]) => { u.coh -= l; if (opt.trace && l) { const k = 'mel' + u.side + (u.p.light ? 'L' : ''); opt.trace[k] = (opt.trace[k] || 0) + Math.min(l, u.coh + l); } });
        [...A, ...B].forEach((u) => { if (!u.gone && u.coh <= 0) route(u, u.side === "A" ? GA : GB); });
        // recupero: i generali rimettono ordine in un'unità non in mischia
        for (const [arr, G] of [[A, GA], [B, GB]]) G.forEach((g) => { if (g.lost) return; const u = alive(arr).find((x) => x.corps === g.corps && !x.opp && x.coh < x.p.coh && x.p.cat !== "El" && !x.p.expendable); /* elefanti e sacrificabili non recuperano */ if (u && rnd() < 0.25 + 0.1 * g.value) u.coh += 1; });
      }
      // --- rotta dell'esercito ---
      const brA = lossOf(A, GA) >= cohA, brB = lossOf(B, GB) >= cohB;
      if (brA || brB) { result = brA && brB ? "D" : brA ? "L" : "W"; break; }
    }
    return { result, turns: Math.min(turn, MAXT), lossA: lossOf(A, GA) / cohA, lossB: lossOf(B, GB) / cohB, stats };
  }

  // ---------- stima completa ----------
  // SA, SB: armyUnits(...); LA, LB: liste (per i terreni). Restituisce probabilità e fattori.
  function estimate(SA, SB, LA, LB, opt) {
    opt = opt || {}; const N = opt.n || 2000; const rnd = rng(opt.seed || 12345);
    const run = (region, n) => { const r = { W: 0, D: 0, L: 0, turns: 0, lossA: 0, lossB: 0 }; for (let i = 0; i < n; i++) { const b = battle(SA, SB, region, rnd, opt); r[b.result]++; r.turns += b.turns; r.lossA += b.lossA; r.lossB += b.lossB; } return r; };
    // regolamento pag. 73: chi vince l'iniziativa sceglie la regione e se attaccare o difendere
    // (in attacco una regione della lista avversaria, in difesa una della propria): sceglie la più favorevole tra tutte quelle possibili;
    // poi i due giocatori scelgono e piazzano i pezzi di terreno di quella regione (prima il difensore)
    const regA0 = regionsOf(LA).length ? regionsOf(LA) : ["Pianura"], regB0 = regionsOf(LB).length ? regionsOf(LB) : ["Pianura"];
    const regA = [...new Set([...regA0, ...regB0])], regB = regA;
    const score = (r, forA) => (forA ? r.W - r.L : r.L - r.W);
    const pick = (regs, forA) => { if (regs.length === 1) return regs[0]; let best = regs[0], bs = -1e9; regs.forEach((g) => { const s = score(run(g, Math.max(150, N / 10)), forA); if (s > bs) { bs = s; best = g; } }); return best; };
    const choiceA = pick(regA, true), choiceB = pick(regB, false);
    // probabilità che A vinca l'iniziativa: 1D6 ciascuno, chi ha il valore più alto aggiunge la differenza (al massimo +4); i pareggi si ritirano
    const dI = Math.max(-4, Math.min(4, (SA.initiative || 0) - (SB.initiative || 0)));
    let pAinit = 0, tot = 0; for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) { const a = x + Math.max(0, dI), b = y + Math.max(0, -dI); if (a !== b) { tot++; if (a > b) pAinit++; } }
    pAinit = tot ? pAinit / tot : 0.5;
    // rA: partite in cui A ha l'iniziativa (regione scelta da A); rB: partite in cui ce l'ha B (regione scelta da B)
    const nA = Math.round(N * pAinit), nB = N - nA;
    opt.pairs = {}; opt.initA = true; const rA = run(choiceA, Math.max(1, nA)); opt.initA = false; const rB = run(choiceB, Math.max(1, nB)); delete opt.initA;
    const N2 = nA + nB; const matchups = Object.entries(opt.pairs).map(([k, o]) => { const [x, y] = k.split("§"); const [ta, qa] = x.split("|"), [tb, qb] = y.split("|"); return { a: ta, qa, b: tb, qb, perBattle: o[0] / N2, lossA: o[1] / o[0], lossB: o[2] / o[0], net: (o[2] - o[1]) / N2 }; }).sort((p, q) => Math.abs(q.net) - Math.abs(p.net)); delete opt.pairs;
    const W = (rA.W / Math.max(1, nA)) * pAinit + (rB.W / Math.max(1, nB)) * (1 - pAinit);
    const D = (rA.D / Math.max(1, nA)) * pAinit + (rB.D / Math.max(1, nB)) * (1 - pAinit);
    const L = 1 - W - D;
    const all = { turns: (rA.turns + rB.turns) / (nA + nB), lossA: (rA.lossA + rB.lossA) / (nA + nB), lossB: (rA.lossB + rB.lossB) / (nA + nB) };
    return { W, D, L, pAinit, terrainA: choiceA, terrainB: choiceB, n: nA + nB, ...all, factors: factors(SA, SB), matchups };
  }

  // fattori sintetici da mostrare
  function factors(SA, SB) {
    const sum = (S) => { const u = S.units; const n = u.filter((x) => !x.p.expendable).length + (S.camp ? 1 : 0);
      const by = (f) => u.filter(f).length;
      return { units: u.length, cohesion: n, light: by((x) => x.p.light), mounted: by((x) => x.p.mounted && !x.p.light), heavyFoot: by((x) => x.p.cat === "HI"), mediumFoot: by((x) => x.p.cat === "MI" || x.p.cat === "LMI"),
        shooters: by((x) => !!x.p.shoot), elite: by((x) => x.p.q === "E"), mediocre: by((x) => x.p.q === "M"), armoured: by((x) => x.p.armour > 0), gens: S.gens.reduce((a, g) => a + g.value, 0), initiative: S.initiative }; };
    const a = sum(SA), b = sum(SB);
    // vantaggio medio nei confronti di linea (fattori, primo turno, armatura, qualità)
    const la = SA.units.filter((x) => !x.p.light), lb = SB.units.filter((x) => !x.p.light);
    let edge = 0, n = 0; la.forEach((x) => lb.forEach((y) => { edge += cf(x.p, y.p, true) - cf(y.p, x.p, true) + (firstTurn(x.p, y.p, 0) - firstTurn(y.p, x.p, 0)) * 0.5 + (x.p.q === "E" ? 0.3 : x.p.q === "M" ? -0.3 : 0) - (y.p.q === "E" ? 0.3 : y.p.q === "M" ? -0.3 : 0); n++; }));
    return { A: a, B: b, lineEdge: n ? edge / n : 0 };
  }

  // combina la simulazione con i risultati reali registrati (media bayesiana: la simulazione vale come K partite)
  function blend(sim, real, K) {
    K = K || 10; const n = (real.W || 0) + (real.D || 0) + (real.L || 0); if (!n) return { ...sim, real: 0 };
    return { W: (sim.W * K + real.W) / (K + n), D: (sim.D * K + real.D) / (K + n), L: (sim.L * K + real.L) / (K + n), real: n };
  }

  const api = { profile, cf, melee, shoot, armyUnits, typicalArmy, estimate, battle, blend, regionsOf, upgradeEffect, rng, firstTurn, impactOn, steady, terrPen, furious };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_SIM = api;
})(typeof window !== "undefined" ? window : globalThis);
