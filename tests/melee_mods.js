// modificatori di mischia del regolamento (pagg. 62-65): terreno, fianco, situazione, altezza, generale, fanteria leggera
const SIM = require("../js/sim.js");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("KO", m); } };
const P = (cat, o = {}) => ({ cat, q: "O", coh: cat === "LI" || cat === "LH" ? 2 : 3, mounted: ["LH", "Cv", "Kn", "Ct", "HCh", "El", "Cm"].includes(cat), foot: !["LH", "Cv", "Kn", "Ct", "HCh", "El", "Cm"].includes(cat), ...o });
const U = (p) => ({ p, coh: p.coh });
const fixed = (v) => () => (v - 1) / 6 + 0.01; // dado fisso
const f = (a, b, ctx) => SIM.melee(U(a), U(b), { first: false, supA: 0, supB: 0, ...ctx }, fixed(3)).roll;
const HI = P("HI", { sub: "sword" }), MI = P("MI", { sub: "sword" }), Cv = P("Cv"), LI = P("LI");
ok(f(HI, HI, {}).fa === 1, "fanteria pesante: fattore 1");
ok(f(HI, HI, { terrA: 1 }).fa === 0, "fanteria pesante in terreno accidentato: -1");
ok(f(HI, HI, { terrA: 2 }).fa === -1, "fanteria pesante in terreno difficile: -2");
ok(f(MI, MI, { terrA: 2 }).fa === 0, "fanteria media in terreno difficile: -1");
ok(f(Cv, Cv, { terrA: 1 }).fa === -1, "montati in terreno accidentato: -2");
ok(f(Cv, Cv, { terrA: 2 }).fa === -2, "montati in terreno difficile: -3");
ok(f(HI, HI, { flankA: true }).fa === 0, "attaccata sul fianco: fattore 0");
ok(f(HI, HI, { flankA: true, supA: 2 }).fa === 2, "attaccata sul fianco: gli appoggi contano ancora");
ok(f(P("Cv", { impact: true }), HI, { first: true, noAbilA: true }).fa === f(P("Cv"), HI, { first: true }).fa, "fianco attaccato da truppe leggere: abilità annullate, fattore normale");
ok(f(HI, HI, { sitA: 1 }).fa === 2, "unità principale sul fianco del nemico: +1");
ok(f(HI, HI, { hiA: 1 }).fa === 2, "dall'alto: +1");
ok(f(HI, HI, { genA: 1 }).fa === 2, "generale che combatte: +1");
ok(f(HI, HI, { supA: 5 }).fa === 4, "appoggi al massimo 3");
ok(SIM.melee(U(LI), U(HI), { supA: 0, supB: 0 }, fixed(3)).lossA === 99, "fanteria leggera in terreno aperto contro fanteria pesante: eliminata");
ok(SIM.melee(U(LI), U(HI), { supA: 0, supB: 0, terrA: 1 }, fixed(3)).lossA !== 99, "fanteria leggera in terreno accidentato: non eliminata in automatico");
// tabella dei risultati: 1-2 punti −1, 3-4 −2, 5-6 −3, 7+ rotta
const R = (da, db) => { let k = 0; const seq = [da, db]; return SIM.melee(U(MI), U(MI), { supA: 0, supB: 0 }, () => (seq[k++ % 2] - 1) / 6 + 0.01); };
ok(R(4, 4).lossA === 0 && R(4, 4).lossB === 0, "pareggio: nessuna perdita");
ok(R(5, 3).lossB === 1, "2 punti: −1"); ok(R(6, 2).lossB === 2, "4 punti: −2"); ok(R(6, 1).lossB === 3, "5 punti: −3");
console.log(fail ? fail + " errori" : "ok"); process.exit(fail ? 1 : 0);
