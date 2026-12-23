// Il campo non appartiene a nessun comando; lo stratega fuori dal suo periodo dà un avviso (non un errore).
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = require("../data/lists.json");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
const C = (q, units = []) => ({ ally: null, general: { quality: q }, units });
const sl = L[1].sections.flatMap((s) => s.slots).find((s) => s.items.some((i) => /^campo fortificato/i.test(i.troop)));
const camp = { slot: sl.id, item: sl.items.findIndex((i) => /^campo fortificato/i.test(i.troop)), qty: 1, upgrades: [] };
const a = { list: 1, points: 200, options: [], corps: [C("Ordinario", [camp]), C("Ordinario"), C("Ordinario")] };
const cost = A.armyCost(a, L), coh = A.cohesion(a, L);
ok(cost.perCorps[0] === 0 && cost.camp === 6 && cost.total === 6, "punti del campo fuori dai comandi " + JSON.stringify(cost));
ok(coh.perCorps[0].cohesion === 0 && coh.cohesion === 1, "coesione del campo solo per l'esercito");
const s = (list, year) => A.validate({ list, points: 200, year, options: [], corps: [C("Stratega"), C("Ordinario"), C("Ordinario")] }, L).filter((m) => /stratega non è disponibile/.test(m.text));
ok(s(130, 631).length === 1 && s(130, 631)[0].level === "warn", "Khalid nel 631: avviso");
ok(s(130, 635).length === 0, "Khalid nel 635: nessun avviso");
ok(s(53, -206).length === 0 && s(53, -150).length === 1, "Scipione / Mario");
ok(s(130, "").length === 0, "senza anno nessun avviso");
console.log(fail ? `${fail} errori` : "ok"); process.exit(fail ? 1 : 0);
