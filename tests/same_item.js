// Test: le voci «(tutti identici)» (es. Guerrieri della lista 114) devono essere tutte dello stesso tipo.
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const ar = A.newArmy(114, 200, L); const c = ar.corps[0];
c.units.push({ slot: "guerrieri", item: 0, qty: 6, upgrades: [] });
ok(A.canAdd(L[114], c.units, [], "main", 200, "guerrieri", 1), "deve impedire di aggiungere l'altro tipo di Guerrieri");
ok(!A.canAdd(L[114], c.units, [], "main", 200, "guerrieri", 0), "deve permettere altri Guerrieri dello stesso tipo");
let m = A.validate(ar, L).map((x) => x.text).join("\n");
ok(!/da verificare a mano.*Guerrieri/i.test(m), "la nota manuale non deve più comparire");
c.units.push({ slot: "guerrieri", item: 1, qty: 2, upgrades: [] });
m = A.validate(ar, L);
ok(m.some((x) => x.level === "err" && /stesso tipo/.test(x.text)), "Guerrieri misti devono dare errore");
console.log(bad ? bad + " errori" : "ok");
process.exit(bad ? 1 : 0);
