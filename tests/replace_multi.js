// «Sostituisci tutti i guerrieri con arco e con mazza» (#294 Tupi): la sostituzione vale per entrambe le voci,
// quindi si possono prendere fino a 32 unità (16 + 16) e né arcieri né mazze restano disponibili.
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = require("../data/lists.json");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
const U = (slot, qty) => ({ slot, item: 0, qty, upgrades: [] });
const T = L[294];
ok(!A.canAdd(T, [U("guerrieri-arco-mazza", 16)], [], "main", 200, "guerrieri-arco-mazza", 0), "17ª unità ammessa");
ok(!A.canAdd(T, [U("guerrieri-arco-mazza", 31)], [], "main", 200, "guerrieri-arco-mazza", 0), "32ª unità ammessa");
ok(!!A.canAdd(T, [U("guerrieri-arco-mazza", 32)], [], "main", 200, "guerrieri-arco-mazza", 0), "33ª unità bloccata");
ok(!!A.canAdd(T, [U("guerrieri-arco-mazza", 4)], [], "main", 200, "guerrieri-con-mazza", 0), "mazze bloccate dopo la sostituzione");
ok(!!A.canAdd(T, [U("guerrieri-arco-mazza", 4)], [], "main", 200, "guerrieri-con-arco", 0), "archi bloccati dopo la sostituzione");
const army = (units) => ({ list: 294, points: 200, options: [], corps: [{ ally: null, general: { quality: "Ordinario" }, units }, { ally: null, general: { quality: "Ordinario" }, units: [] }, { ally: null, general: { quality: "Ordinario" }, units: [] }] });
const errOf = (a) => A.validate(a, L).filter((m) => m.level === "err").map((m) => m.text).join(" | ");
ok(!/sostituisce tutti/.test(errOf(army([U("guerrieri-arco-mazza", 20)]))), "20 sostitutori validi: " + errOf(army([U("guerrieri-arco-mazza", 20)])));
ok(/sostituisce tutti|devono essere sostituiti/.test(errOf(army([U("guerrieri-arco-mazza", 10), U("guerrieri-con-mazza", 4)]))), "mazze insieme alla sostituzione segnalate");
// Peceneghi: con i carri da guerra niente fanteria né campo fortificato
const P = L[164];
ok(!!A.canAdd(P, [{ slot: "carri-da-guerra", item: 0, qty: 1, upgrades: [] }], [], "main", 200, "campo-fortificato", 0), "Peceneghi: campo bloccato con i carri");
// Ordinanza Borgognona: ogni unità mista prende il posto di UN arciere o di UN picchiere d'Ordinanza (a scelta; FAQ ADLG)
// arcieri 2-6, picchieri 1-3, miste 0-6 → arcieri + picchieri + miste al massimo 9
const B = L[246]; const opt = B.sections.findIndex((x) => x.title && /1471/.test(x.title));
const UB = (slot, qty) => ({ slot, item: 0, qty, upgrades: [] });
const add = (units, slot) => A.canAdd(B, units.map((x) => UB(...x)), [opt], "main", 200, slot, 0);
ok(!!add([["picchieri-dordinanza", 3]], "picchieri-dordinanza"), "4º picchiere bloccato");
ok(!!add([["arcieri-dordinanza", 6], ["picchieri-dordinanza", 3]], "unita-miste"), "6 arcieri + 3 picchieri: nessuna mista");
ok(!!add([["arcieri-dordinanza", 5], ["picchieri-dordinanza", 3], ["unita-miste", 1]], "arcieri-dordinanza"), "5 arcieri + 3 picchieri + 1 mista: 6º arciere bloccato");
ok(!add([["arcieri-dordinanza", 4], ["picchieri-dordinanza", 2], ["unita-miste", 2]], "picchieri-dordinanza"), "4 + 2 + 2 miste: 3º picchiere ammesso");
ok(!add([["arcieri-dordinanza", 2], ["picchieri-dordinanza", 1], ["unita-miste", 5]], "unita-miste"), "6ª mista ammessa");
ok(!!add([["unita-miste", 6]], "unita-miste"), "7ª mista bloccata");
const army2 = (units) => ({ list: 246, points: 200, options: [opt], corps: [{ ally: null, general: { quality: "Ordinario" }, units: units.map((x) => UB(...x)) }, { ally: null, general: { quality: "Ordinario" }, units: [] }, { ally: null, general: { quality: "Ordinario" }, units: [] }] });
const errs2 = (u) => A.validate(army2(u), L).filter((m) => m.level === "err").map((m) => m.text).join(" | ");
ok(/in totale/.test(errs2([["arcieri-dordinanza", 6], ["picchieri-dordinanza", 3], ["unita-miste", 1]])), "troppe unità segnalate");
ok(/minimi/.test(errs2([["unita-miste", 2]])), "2 miste non coprono i minimi (2 arcieri + 1 picchiere)");
ok(!/minimi|Arcieri d'Ordinanza.*minimo|Picchieri d'Ordinanza.*minimo/i.test(errs2([["unita-miste", 3]])), "3 miste coprono i minimi: " + errs2([["unita-miste", 3]]));
console.log(fail ? `${fail} errori` : "ok"); process.exit(fail ? 1 : 0);
