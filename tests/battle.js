// Battaglia astratta (js/battle.js): riproducibile con lo stesso seme, finisce, gli ordini contano, niente unità fuori dal tavolo.
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const SIM = require("../js/sim.js"); globalThis.ADLG_SIM = SIM; const BT = require("../js/battle.js");
const L = require("../data/lists.json");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
const S = (id) => { const s = SIM.armyUnits(SIM.typicalArmy(id, 200, L, A), L, A); s.units.forEach((u, i) => { u.key = "k" + i; u.d = u.p.mounted ? 3 : u.p.light ? 2 : 1.5; }); return s; };
const SA = S(130), SB = S(87);
const r1 = BT.play({ S: SA }, { S: SB }, { seed: 42 }), r2 = BT.play({ S: SA }, { S: SB }, { seed: 42 });
ok(JSON.stringify(r1.events) === JSON.stringify(r2.events) && r1.result === r2.result, "stesso seme, stessa partita");
ok(r1.frames.length === r1.phases + 1 && r1.phases <= 12, "fasi registrate");
let W = 0, Ls = 0, out = 0, sc = 0;
for (let k = 1; k <= 100; k++) { const r = BT.play({ S: SA }, { S: SB }, { seed: k }); if (r.result === "W") W++; if (r.result === "L") Ls++;
  r.frames.forEach((f) => f.u.forEach(([x, y]) => { if (x < -0.01 || x > r.W - 4 + 0.01 || y < -0.01 || y > r.H) out++; }));
  const s = BT.score(r); if (s[0] + s[1] !== 10) sc++; }
ok(W > 15 && Ls > 15, `risultati vari (W ${W}, L ${Ls})`);
ok(out === 0, "unità sempre sul tavolo");
ok(sc === 0, "punteggio sempre 10 in totale");
// gli ordini cambiano la partita
const diff = [1, 2, 3, 4, 5].some((k) => BT.play({ S: SA, orders: { 2: "reserve" } }, { S: SB }, { seed: k }).result !== BT.play({ S: SA }, { S: SB }, { seed: k }).result);
ok(diff, "la riserva cambia almeno una partita");
// stesso esercito contro sé stesso: nessun lato vince sempre
let wa = 0; for (let k = 1; k <= 100; k++) if (BT.play({ S: SA }, { S: SA }, { seed: k }).result === "W") wa++;
ok(wa > 20 && wa < 80, `specchio equilibrato (${wa}/100)`);
ok(BT.makeTerrain("Foresta", 120, 80, SIM.rng(3)).every((t) => t.y > 20 && t.y + t.h < 60), "terreno fuori dalle zone di schieramento");
console.log(fail ? `${fail} errori` : "ok"); process.exit(fail ? 1 : 0);
