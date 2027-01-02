// contromosse: risultati coerenti con le regole e limiti del torneo rispettati
const C = require("../js/counters.js"), L = require("../data/lists.json"), S = require("../js/sim.js"), co = require("../js/coach.js");
const all = Object.values(L); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error("KO", m); } };
const P = (t, q, m) => S.profile(t, q || "O", m || []);
// il valore esatto coincide con il sorteggio del simulatore
const a = P("Heavy knight impact", "E"), b = P("Heavy swordsmen 2HW"); const e = C.duel(a, b, 0), m = co.duel(a, b, { n: 30000, rounds: 3 });
ok(Math.abs(e.done - m.lossB) < 0.05 && Math.abs(e.taken - m.lossA) < 0.05, "esatto/simulato " + e.done + " " + m.lossB);
const s = C.duel(b, a, 0); ok(Math.abs(s.done - e.taken) < 1e-9 && Math.abs(s.kill - e.die) < 1e-9, "simmetria");
const r = C.rank({ lists: all, foe: "f:a2mh", points: 200 }); ok(r.armies.length === all.length && r.units[0].d.net > 0, "classifica");
ok(r.armies.every((x, i) => !i || r.armies[i - 1].s >= x.s - 0.011), "ordine"); ok(r.armies.every((x) => x.pick.reduce((n, p) => n + p.take, 0) <= 4 && x.pick.every((p) => p.take <= p.n)), "limiti");
const top = r.units[0].type, x = C.rank({ lists: all, foe: "f:a2mh", points: 200, exclude: new Set([top]) }); ok(x.units.every((u) => u.type !== top), "truppe escluse");
const mx = C.rank({ lists: all, foe: "f:a2mh", points: 200, maxOf: { [top]: 1 } }); ok(mx.armies.every((z) => z.pick.filter((p) => p.type === top).reduce((n, p) => n + p.take, 0) <= 1), "massimo del torneo");
ok(C.rank({ lists: all, foe: "f:kn", points: 200 }).units.slice(0, 4).some((u) => /Pikemen|Elephant/.test(u.type)), "cavalieri: picche o elefanti");
ok(C.rank({ lists: all, foeLists: [L[43]], foe: "f:pike", points: 200 }).foe.who.join() === "43", "avversario scelto");
console.log(bad ? "contromosse: " + bad + " errori" : "contromosse: ok"); process.exit(bad ? 1 : 0);
