// Test: in un alleato le truppe con minimo 1 si possono lasciare fuori,
// purché non si prendano truppe alleate senza minimo (min 0).
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const errs = (ar) => A.validate(ar, L).filter((x) => x.level === "err" && /Alleat/i.test(x.text)).map((x) => x.text);
const ally = (units) => { const ar = A.newArmy(9, 200, L); const c = ar.corps[1];
  c.ally = { list: 15, options: [] }; c.units = units.map(([slot, qty]) => ({ slot, item: 0, qty, upgrades: [] })); return ar; };
// lista 15 come alleato: carri 2→1, mashuash 4→2, guerrieri egizi 1 (facoltativo), arcieri egizi 1 (facoltativo)
let e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2]]));
ok(!e.some((t) => /Guerrieri egizi|Arcieri egizi/i.test(t)), "senza truppe a minimo 0, le truppe a minimo 1 sono facoltative: " + e.join(" | "));
e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2], ["cavalleria-media", 1]]));
ok(e.some((t) => /Guerrieri egizi/i.test(t)), "con una truppa a minimo 0, le truppe a minimo 1 diventano obbligatorie");
e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2], ["guerrieri-egizi", 1], ["arcieri-egizi", 1], ["cavalleria-media", 1]]));
ok(!e.some((t) => /Guerrieri egizi|Arcieri egizi|prima/i.test(t)), "con le truppe a minimo 1 prese, quelle a minimo 0 sono ammesse: " + e.join(" | "));
e = errs(ally([["mashuash", 2]]));
ok(e.some((t) => /Carri/i.test(t)), "le truppe con minimo 2 o più restano obbligatorie");
console.log(bad ? bad + " errori" : "ok");
process.exit(bad ? 1 : 0);
