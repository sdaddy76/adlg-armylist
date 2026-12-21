// Test: «al massimo 1/4 dei legionari e degli auxilia palatina» con A2M (liste 86 e 87) e periodo della voce
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const mk = (leg, a2mL, aux, a2mA, year) => { const ar = A.newArmy(87, 200, L); ar.year = year;
  ar.corps[0].units = [{ slot: "legionari", item: 0, qty: leg, upgrades: [] }, { slot: "legionari", item: 2, qty: a2mL, upgrades: [] },
    { slot: "auxilia-palatina", item: 0, qty: aux, upgrades: [] }, { slot: "auxilia-palatina", item: 2, qty: a2mA, upgrades: [] }].filter((u) => u.qty); return ar; };
const errs = (ar) => A.validate(ar, L).filter((x) => x.level === "err" && /A2M/.test(x.text)).map((x) => x.text);
ok(!errs(mk(6, 2, 2, 0, 300)).length, "2 A2M su 10 (legionari+auxilia) devono andare bene: " + errs(mk(6, 2, 2, 0, 300)));
ok(errs(mk(5, 3, 2, 0, 300)).some((t) => /1\/4/.test(t)), "3 A2M su 10 devono dare errore");
ok(!errs(mk(7, 1, 1, 1, 300)).length, "quota condivisa tra legionari e auxilia: 1+1 su 10");
ok(errs(mk(4, 2, 3, 1, 300)).some((t) => /1\/4/.test(t)), "2+1 A2M su 10: errore");
ok(errs(mk(6, 2, 2, 0, 360)).some((t) => /solo/.test(t)), "dopo il 349 gli A2M non sono ammessi");
ok(!errs(mk(6, 2, 2, 0, null)).some((t) => /solo/.test(t)), "senza data nessun errore sul periodo");
// aggiunta: con 2 legionari non si può aggiungere un A2M (1/4 di 3 = 0)
const u = [{ slot: "legionari", item: 0, qty: 2, upgrades: [] }];
ok(!!A.canAdd(L[87], u, [], "main", 200, "legionari", 2), "aggiunta oltre 1/4 non bloccata");
ok(!A.canAdd(L[87], [{ slot: "legionari", item: 0, qty: 3, upgrades: [] }], [], "main", 200, "legionari", 2), "con 3 legionari il primo A2M è ammesso");
const r86 = A.newArmy(86, 200, L); r86.year = 250; r86.corps[0].units = [{ slot: "legionari-pretoriani", item: 1, qty: 1, upgrades: [] }, { slot: "legionari-pretoriani", item: 0, qty: 4, upgrades: [] }];
ok(errs(r86).some((t) => /solo/.test(t)), "lista 86: A2M solo dal 269");
console.log(bad ? bad + " errori" : "ok"); process.exit(bad ? 1 : 0);
