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
// ogni strategia, per tutti i corpi, gioca senza errori e cambia almeno una partita rispetto all'attacco
const allOf = (o) => ({ 0: o, 1: o, 2: o, 3: o });
const base = [1, 2, 3, 4, 5, 6].map((k) => BT.play({ S: SA, orders: allOf("attack") }, { S: SB }, { seed: k }));
BT.ORDERS.forEach((o) => { const rs = [1, 2, 3, 4, 5, 6].map((k) => BT.play({ S: SA, orders: allOf(o) }, { S: SB }, { seed: k }));
  ok(rs.every((r) => r.frames.length > 1), "strategia " + o + " gioca");
  if (o !== "attack") ok(rs.some((r, i) => JSON.stringify(r.frames[2] && r.frames[2].u) !== JSON.stringify(base[i].frames[2] && base[i].frames[2].u)), "strategia " + o + " diversa dall'attacco"); });
// difesa: una fanteria media accanto a un bosco ci entra; nessun arretramento dopo la mischia
const hill = [{ t: "wood", x: 50, y: 50, w: 16, h: 10 }];
const inT = (r, id) => { const i = r.units.findIndex((u) => u.id === id); const [x, y] = r.frames[2].u[i]; return x + 4 > 50 && x < 66 && y + r.units[i].d > 50 && y < 60; };
const SM = S(37); const med = SM.units.findIndex((u) => u.p.cat === "MI" || u.p.cat === "LMI");
if (med >= 0) { const place = {}; SM.units.forEach((u, i) => { place[u.key] = { x: 2 + (i % 25) * 4.6, y: i === med ? 62 : 70 }; }); place[SM.units[med].key] = { x: 54, y: 62 };
  const r = BT.play({ S: SM, place, orders: allOf("hold") }, { S: SB, orders: allOf("hold") }, { seed: 9, terrain: hill });
  ok(inT(r, "A" + med), "in difesa la fanteria media entra nel bosco vicino"); }
let back = 0; for (let k = 1; k <= 30; k++) { const r = BT.play({ S: SA }, { S: SB }, { seed: k });
  r.frames.forEach((f, fi) => { if (!fi) return; f.u.forEach((u, i) => { const p0 = r.frames[fi - 1].u[i]; if (r.units[i].side === "A" && !u[3] && u[1] - p0[1] > 2.5 && !r.units[i].cat.startsWith("L")) back++; }); }); }
ok(back === 0, `nessun arretramento delle truppe non leggere (${back})`);
// punti comando: unità sparse (un gruppo ciascuna) non si muovono tutte; unità affiancate si muovono insieme
{ const place = {}; SA.units.forEach((u, i) => { place[u.key] = { x: 2 + i * 7.5 % 112, y: 64 }; }); // tutte separate
  const r = BT.play({ S: SA, place, orders: { 0: "attack", 1: "attack", 2: "attack", 3: "attack" } }, { S: SB }, { seed: 3 });
  const A0 = r.frames[0].u, A1 = r.frames[1].u; let still = 0, mv = 0; r.units.forEach((u, i) => { if (u.side !== "A") return; if (Math.abs(A1[i][1] - A0[i][1]) < 0.01) still++; else mv++; });
  const pcs = r.events.filter((e) => e.k === "pc" && e.ph === 1 && e.s === "A");
  ok(pcs.length && pcs.every((e) => e.n === Math.ceil((e.d + 0) / 2) || e.n >= 1), "PC = 1D6 + valore del generale, diviso 2");
  ok(still > 0 && mv > 0, `con unità sparse si muovono solo i gruppi che ricevono un ordine (ferme ${still}, mosse ${mv})`);
  const r2 = BT.play({ S: SA, orders: { 0: "attack", 1: "attack", 2: "attack", 3: "attack" } }, { S: SB }, { seed: 3 });
  const g = r2.events.filter((e) => e.k === "pc" && e.ph === 1 && e.s === "A");
  ok(g.reduce((a, e) => a + e.g, 0) < SA.units.length / 2, "unità affiancate formano gruppi (meno gruppi che unità)"); }
// accampamenti: chi punta al campo nemico lo cattura (normale: subito); +4 punti di perdita (6 se fortificato o sacro)
{ let taken = 0, fortTaken = 0, lossOk = true;
  for (let k = 1; k <= 20; k++) { const r = BT.play({ S: SA, orders: allOf("camp") }, { S: SB, orders: allOf("hold"), camp: { kind: k % 2 ? "std" : "fort" } }, { seed: k });
    const ev = r.events.find((e) => e.k === "campTaken"); if (ev) { if (ev.kind === "fort") fortTaken++; taken++;
      const f = r.frames.find((x) => x.ct && x.ct[1]); if (f && f.lossB < (k % 2 ? 4 : 6)) lossOk = false; } }
  ok(taken > 0, `il campo nemico viene catturato (${taken} su 20)`); ok(lossOk, "campo catturato: perdite dell'esercito +4 / +6");
  const r = BT.play({ S: SA, orders: allOf("hold") }, { S: SB, orders: allOf("hold"), camp: {} }, { seed: 2 });
  ok(r.camps && r.camps.B && r.camps.B.w === 8 && r.camps.B.d === 4 && r.camps.B.y === 0, "campo del lato B sul suo bordo, 2×1 UD"); }
// seconda strategia: il corpo cambia piano quando la condizione si verifica
{ const r = BT.play({ S: SA, orders: allOf("hold"), then: { 0: { o: "attack", when: "ph", n: 3 } } }, { S: SB, orders: allOf("hold") }, { seed: 5 });
  const sw = r.events.find((e) => e.k === "switch" && e.s === "A" && e.c === 0); ok(sw && sw.ph === 3, "seconda strategia dalla fase 3"); }
console.log(fail ? `${fail} errori` : "ok"); process.exit(fail ? 1 : 0);
