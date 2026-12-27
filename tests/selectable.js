// Test: ogni truppa, opzione e miglioria di ogni lista deve essere selezionabile.
// Uso: node tests/selectable.js [percorso/lists.json]
require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n(globalThis.I18N.M.it);
const L = A.registerAllyTables(require(process.argv[2] ? require("path").resolve(process.argv[2]) : "../data/lists.json"));
const out = { items: [], upgrades: [], allies: [], other: [] }; let nItems = 0, nUps = 0;
for (const l of Object.values(L)) {
  l.sections.forEach((s, si) => s.slots.forEach((sl) => {
    const opts = s.optional ? [si] : [];
    // tabelle alleate del libro: si provano come corpo alleato (lista virtuale "id:sezione")
    const LL = s.allyTable ? L[s.allyTable] : l, mode = s.allyTable ? "ally" : "main", oo0 = s.allyTable ? [] : opts;
    sl.items.forEach((it, ii) => {
      nItems++;
      // voce riservata a un'opzione («Nobili (solo Croati)»): si prova con quell'opzione attiva
      const o1 = Array.isArray(it.opt) ? it.opt[0] : it.opt;
      const oo = o1 ? [...oo0, LL.sections.findIndex((x) => x.title === o1)] : oo0;
      // per "sostituisci tutti" fuori opzione o slot sostituiti, l'aggiunta parte da esercito vuoto
      // voci a quota («al massimo 1/4 di …»): si aggiungono dopo qualche unità dello stesso blocco
      const base = it.fracGroup ? [{ slot: sl.id, item: sl.items.findIndex((x) => !x.fracGroup), qty: 3, upgrades: [] }] : [];
      const why = A.canAdd(LL, base, oo, mode, 200, sl.id, ii);
      if (why && !(sl.max === 0)) out.items.push([l.id, sl.id, it.troop, why]);
      (sl.upgrades || []).forEach((up) => {
        if (up.appliesTo && !up.appliesTo.includes(ii)) return;
        nUps++;
        const units = [{ slot: sl.id, item: ii, qty: 2, upgrades: [] }];
        const w2 = A.canAdd(LL, units, oo, mode, 200, sl.id, ii, up.name);
        if (w2) out.upgrades.push([l.id, sl.id, it.troop, up.name, w2]);
        if (A.unitCost(l, { slot: sl.id, item: ii, upgrades: [up.name] }) !== it.cost + up.cost) out.upgrades.push([l.id, sl.id, it.troop, up.name, "costo miglioria non applicato"]);
      });
    });
  }));
  (l.allies || []).forEach((a) => { if (a.list != null && !L[a.list]) out.allies.push([l.id, a.list, a.name, "lista alleata inesistente"]); });
}
console.log(`truppe: ${nItems} · migliorie: ${nUps}`);
for (const k of Object.keys(out)) { console.log(`${k} non selezionabili: ${out[k].length}`); out[k].slice(0, 60).forEach((r) => console.log("  " + JSON.stringify(r))); }
process.exit(Object.values(out).some((x) => x.length) ? 1 : 0);
