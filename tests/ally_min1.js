// Test: in un alleato le truppe con minimo 1 si possono lasciare fuori,
// purché non si prendano truppe alleate senza minimo (min 0).
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require("../data/lists.json"));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const errs = (ar) => A.validate(ar, L).filter((x) => x.level === "err" && /Alleat/i.test(x.text)).map((x) => x.text);
const ally = (units) => { const ar = A.newArmy(9, 200, L); const c = ar.corps[1];
  c.ally = { list: 15, options: [] }; c.units = units.map(([slot, qty]) => ({ slot, item: 0, qty, upgrades: [] })); return ar; };
// lista 15 come alleato: carri 2→1 (facoltativo), mashuash 4→2 (obbligatorio), guerrieri egizi 1 e arcieri egizi 1 (facoltativi)
let e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2]]));
ok(!e.some((t) => /Guerrieri egizi|Arcieri egizi/i.test(t)), "senza truppe a minimo 0, le truppe a minimo 1 sono facoltative: " + e.join(" | "));
e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2], ["cavalleria-media", 1]]));
ok(e.some((t) => /Guerrieri egizi/i.test(t)), "con una truppa a minimo 0, le truppe a minimo 1 diventano obbligatorie");
e = errs(ally([["carri-due-cavalli", 1], ["mashuash", 2], ["guerrieri-egizi", 1], ["arcieri-egizi", 1], ["cavalleria-media", 1]]));
ok(!e.some((t) => /Guerrieri egizi|Arcieri egizi|prima/i.test(t)), "con le truppe a minimo 1 prese, quelle a minimo 0 sono ammesse: " + e.join(" | "));
e = errs(ally([["mashuash", 2]]));
ok(!e.some((t) => /Carri/i.test(t)), "minimo 2 nel libro = 1 nell'alleato: facoltativo senza truppe a minimo 0: " + e.join(" | "));
e = errs(ally([["carri-due-cavalli", 1]]));
ok(e.some((t) => /Mashuash/i.test(t)), "le truppe con minimo 2 o più nell'alleato restano obbligatorie");
// l'ordine di aggiunta è libero: si può aggiungere una truppa a minimo 0 anche prima (la verifica segnala cosa manca)
ok(!A.canAdd(L[15], [], [], "ally", 200, "cavalleria-media", 0), "aggiunta di una truppa a minimo 0 non deve essere bloccata");
// esercito 126 con alleato slavo: cavalleria slava (2 nel libro → 1) facoltativa
const sl = A.newArmy(126, 200, L); sl.corps[1].ally = { list: 158, options: [] };
sl.corps[1].units = [{ slot: "guerrieri-slavi", item: 0, qty: 3, upgrades: [] }];
e = A.validate(sl, L).filter((x) => x.level === "err" && /Alleat/i.test(x.text)).map((x) => x.text);
ok(!e.some((t) => /Cavalleria slava|Arcier/i.test(t)), "Slavi alleati: cavalleria slava e arcieri facoltativi senza truppe a minimo 0: " + e.join(" | "));
sl.corps[1].units.push({ slot: "guerrieri-male-armati", item: 0, qty: 1, upgrades: [] });
e = A.validate(sl, L).filter((x) => x.level === "err" && /Alleat/i.test(x.text)).map((x) => x.text);
ok(e.some((t) => /Cavalleria slava/i.test(t)), "Slavi alleati: con una truppa a minimo 0 la cavalleria slava diventa obbligatoria");
console.log(bad ? bad + " errori" : "ok");
process.exit(bad ? 1 : 0);
