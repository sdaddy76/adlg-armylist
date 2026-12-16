// Test: "Sostituisci tutti/tutta …" con limiti propri (es. #47 Sanniti: tutta la cavalleria 2-6, tutti i guerrieri).
// Esercito di riferimento: 47 Popoli Italici – Sanniti con alleato Campani (#51) con opliti, 200 punti (lista corretta del torneo di Salerno).
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = require("../data/lists.json");
const it = (l, slot, type) => A.slotById(L[l], slot).slot.items.findIndex((i) => i.type === type);
const U = (l, slot, type, qty, ups = []) => ({ slot, item: it(l, slot, type), qty, upgrades: ups });
const army = { list: 47, points: 200, options: [2], corps: [
  { ally: null, general: { quality: "Brillante" }, units: [U(47, "sanniti-guerrieri", "Medium swordsmen impact", 4, ["Promuovi ad élite"]), U(47, "fanteria-leggera-giavellotto", "Light infantry javelin", 2), U(47, "sanniti-cavalleria", "Heavy cavalry", 2), U(47, "sanniti-cavalleria", "Medium cavalry", 4)] },
  { ally: null, general: { quality: "Ordinario" }, units: [U(47, "sanniti-guerrieri", "Medium swordsmen impact", 4, ["Promuovi ad élite"]), U(47, "fanteria-leggera-giavellotto", "Light infantry javelin", 1)] },
  { ally: { list: 51, options: [1] }, general: { quality: "Competente" }, units: [U(51, "campani-guerrieri-337", "Heavy swordsmen impact", 2), U(51, "opliti", "Heavy spearmen", 1), U(51, "triarii", "Heavy spearmen armour", 1), U(51, "giavellottista", "Light infantry javelin", 1), U(51, "cavalleria", "Heavy cavalry", 2), U(51, "cavalleria-leggera-giavellotto", "Light cavalry javelin", 1)] },
] };
const errs = A.validate(army, L).filter((m) => m.level === "err");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
ok(A.armyCost(army, L).total === 200, "200 punti");
ok(!errs.length, "lista corretta senza errori: " + errs.map((e) => e.text).join(" | "));
// la cavalleria base non si può più prendere con l'opzione Sanniti
ok(!!A.canAdd(L[47], army.corps[0].units, [2], "main", 200, "cavalleria", 0), "cavalleria base bloccata con l'opzione Sanniti");
// massimo 6 della cavalleria sannita (non più il 4 della cavalleria base)
ok(!A.canAdd(L[47], [U(47, "sanniti-cavalleria", "Medium cavalry", 5)], [2], "main", 200, "sanniti-cavalleria", 0), "6ª cavalleria sannita ammessa");
ok(!!A.canAdd(L[47], [U(47, "sanniti-cavalleria", "Medium cavalry", 6)], [2], "main", 200, "sanniti-cavalleria", 0), "7ª cavalleria sannita bloccata");
// minimo della cavalleria sannita: 2
const a2 = JSON.parse(JSON.stringify(army)); a2.corps[0].units = a2.corps[0].units.filter((u) => u.slot !== "sanniti-cavalleria").concat([U(47, "sanniti-cavalleria", "Medium cavalry", 1)]);
ok(A.validate(a2, L).some((m) => m.level === "err" && /minimo 2/.test(m.text)), "minimo 2 della cavalleria sannita");
console.log(fail ? `${fail} errori` : "ok"); process.exit(fail ? 1 : 0);
