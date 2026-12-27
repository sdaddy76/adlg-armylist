// Errata e FAQ di febbraio 2024: liste corrette, regole di combattimento e generali alleati/inaffidabili riluttanti
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const SIM = require("../js/sim.js"); globalThis.ADLG_SIM = SIM; const BT = require("../js/battle.js");
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const errs = (ar) => A.validate(ar, L).filter((x) => x.level === "err").map((x) => x.text);
const slot = (id, s) => A.slotById(L[id], s).slot;
// liste
ok(slot(48, "nobili").items[0].cost === 7, "48: carro leggero a 7 punti");
ok(slot(14, "guerrieri").items[1].troop === "Lanciere medio", "14: guerrieri lancieri medi");
ok(L[243].years[0] === 1297, "243: dal 1297");
ok(!slot(233, "nobili-scozzesi").items.some((i) => i.troop === "Cavaliere a piedi"), "233: niente cavaliere a piedi");
ok(L[150].allies.some((a) => a.list === 156) && L[214].allies.some((a) => a.list === 165), "alleati irlandese #156 e russo #165");
let ar = A.newArmy(109, 200, L); ar.options = [L[109].sections.findIndex((s) => s.title === "Dal 629 d.C.")];
ar.corps[0].units.push({ slot: "savaran-arco-629", item: 0, qty: 8, upgrades: [] }, { slot: "arcieri-a-cavallo", item: 0, qty: 7, upgrades: [] });
ok(errs(ar).some((t) => /629.*6 cavallerie/.test(t)), "109: dal 629 al massimo 6 cavallerie leggere con arco");
ar = A.newArmy(263, 200, L); ar.year = 1320; ar.corps[0].units.push({ slot: "cavalieri-ospitalieri", item: 2, qty: 2, upgrades: [] });
ok(errs(ar).some((t) => /1330/.test(t)), "263: cavalieri pesanti solo dal 1330");
ar = A.newArmy(220, 200, L); ar.year = 1220; ok(!errs(ar).some((t) => /Turcop/.test(t)), "220: turcopoli non obbligatori prima del 1230");
ar = A.newArmy(199, 200, L); ar.corps[0].general.quality = "Stratega"; ok(errs(ar).some((t) => /Ahmad/.test(t)), "199: stratega solo con i Buyidi di Baghdad");
ar = A.newArmy(155, 200, L); ar.options = [L[155].sections.findIndex((s) => s.title === "Solo i Vichinghi in Irlanda")]; ar.corps[2].ally = { list: 157, options: [] };
ok(errs(ar).some((t) => /irlandesi/.test(t)), "155: in Irlanda solo alleati irlandesi");
ok(A.slotById(L[37], "ausiliari-tribali").slot.upgrades.some((u) => /pavese/.test(u.name)), "37: pavese per gli ausiliari tribali");
// combattimento
const P = (t) => SIM.profile(t, "O");
ok(SIM.firstTurn(P("Medium cavalry"), P("Medium spearmen"), 0) === 0, "cavalleria: niente +1 contro i lancieri medi");
ok(SIM.firstTurn(P("Medium cavalry"), P("Medium swordsmen"), 0) === 1, "cavalleria: +1 contro gli spadaccini medi");
const li = { p: P("Light infantry javelin"), coh: 1 }, ww = { p: P("War wagon"), coh: 3 };
ok(!SIM.melee(li, ww, { first: true, terrA: 0, terrB: 0 }, SIM.rng(3)).auto, "fanteria leggera non distrutta dai carriaggi");
// generali alleati o inaffidabili: con 1 al dado il corpo è riluttante e non si muove
const S = (id) => { const s = SIM.armyUnits(SIM.typicalArmy(id, 200, L, A), L, A); s.units.forEach((u, i) => { u.key = "k" + i; u.d = u.p.mounted ? 3 : u.p.light ? 2 : 1.5; }); s.gens.forEach((g, i) => { if (i > 0) g.unreliable = true; }); return s; };
let hes = 0, rel = 0; for (let k = 1; k <= 60; k++) { const r = BT.play({ S: S(53) }, { S: S(155) }, { seed: k }); hes += r.events.filter((e) => e.k === "hesitant").length; rel += r.events.filter((e) => e.k === "reliable").length; }
ok(hes > 5 && rel > 0, "corpi riluttanti: " + hes + " riluttanti, " + rel + " tornati affidabili");
// zona di controllo e interpenetrazione: nessuna sovrapposizione, la ZdC interviene
let zoc = 0, ov = 0; for (let k = 1; k <= 20; k++) { const r = BT.play({ S: S(53) }, { S: S(155) }, { seed: k }); zoc += r.events.filter((e) => e.k === "zoc").length;
  r.frames.forEach((f) => { const u = f.u; for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) { if (u[i][3] || u[j][3]) continue;
    const ox = Math.min(u[i][0] + 4, u[j][0] + 4) - Math.max(u[i][0], u[j][0]), oy = Math.min(u[i][1] + r.units[i].d, u[j][1] + r.units[j].d) - Math.max(u[i][1], u[j][1]); if (ox > 0.35 && oy > 0.35) ov++; } }); }
ok(!ov, "basette sovrapposte: " + ov); ok(zoc > 0, "zona di controllo mai intervenuta");
console.log(bad ? bad + " errori" : "ok"); process.exit(bad ? 1 : 0);
