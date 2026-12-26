// Texcala (lista 290): le unità miste prendono il posto di arcieri e/o guerrieri e contano per i loro minimi (anche da alleato degli Aztechi)
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const minErr = (ar) => A.validate(ar, L).filter((x) => x.level === "err" && /almeno|minimo|min\b/i.test(x.text)).map((x) => x.text);
let ar = A.newArmy(290, 200, L); const c = ar.corps[0];
c.units.push({ slot: "ordini-militari", item: 0, qty: 2, upgrades: [] }, { slot: "telpochcalli", item: 0, qty: 2, upgrades: [] }, { slot: "arcieri", item: 0, qty: 3, upgrades: [] },
  { slot: "unita-miste", item: 0, qty: 3, upgrades: [] }, { slot: "tiratori", item: 0, qty: 2, upgrades: [] });
const m = minErr(ar); ok(!m.some((t) => /telpochcalli|Arciere|arcieri/i.test(t)), "i minimi di guerrieri e arcieri contano le unità miste: " + m.join(" | "));
c.units.find((u) => u.slot === "unita-miste").qty = 1;
ok(minErr(ar).length > 0, "senza abbastanza unità miste il minimo non è coperto");
console.log(bad ? bad + " errori" : "ok"); process.exit(bad ? 1 : 0);
