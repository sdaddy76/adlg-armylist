// Test: lo Stratega consuma 2 punti del valore di comando (come un Brillante), reg. pag. 25.
// Con comando +4: Stratega + Brillante ammessi; iniziativa = (2+2)/2 + 1.
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const ar = A.newArmy(1, 200, L); ok(A.commandInfo(ar, L).max === 4, "lista 1 con comando 4");
ar.corps[0].general.quality = "Stratega"; ar.corps[1].general.quality = "Brillante";
const ci = A.commandInfo(ar, L); ok(ci.used === 4 && ci.left === 0, "Stratega+Brillante = 4 punti usati: " + JSON.stringify(ci));
ok(!A.validate(ar, L).some((x) => x.level === "err" && /comando/i.test(x.text)), "nessun errore di comando con Stratega+Brillante");
const ar2 = A.newArmy(1, 200, L); ar2.corps[1].general.quality = "Brillante";
ok(A.generalChoices(ar2, L, 0).find((o) => o.q === "Stratega").ok, "con un Brillante già scelto, il generale in capo può essere Stratega");
ar2.corps[2].general.quality = "Competente";
ok(!A.generalChoices(ar2, L, 0).find((o) => o.q === "Stratega").ok, "Brillante+Competente: lo Stratega supererebbe il comando");
ok(A.GEN_VALUE.Stratega === 3, "lo Stratega resta +3 per i PC del suo corpo");
console.log(bad ? bad + " errori" : "stratega: tutto ok"); process.exit(bad ? 1 : 0);
