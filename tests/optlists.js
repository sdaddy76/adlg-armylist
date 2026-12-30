// Liste con truppe riservate a un'opzione: #121 Koguryo/Paekche/Silla, #218 Danimarca/Norvegia/Svezia,
// #239 alleato Grande Compagnia Inglesi / Francesi o Navarresi, #273 ostaggi solo con Tamerlano
const fs = require("fs"), vm = require("vm");
const ctx = { window: {}, console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["js/i18n.js", "js/engine.js"]) vm.runInContext(fs.readFileSync(f, "utf8"), ctx);
const A = ctx.window.ADLG || ctx.ADLG, LISTS = JSON.parse(fs.readFileSync("data/lists.json", "utf8"));
if (A.registerAllyTables) A.registerAllyTables(LISTS);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
const si = (L, t) => L.sections.findIndex((s) => s.title === t);
// 121
{ const L = LISTS[121], K = si(L, "Koguryo"), P = si(L, "Paekche"), S = si(L, "Silla");
  ok(K > 0 && P > 0 && S > 0, "121 opzioni");
  ok(!!A.canAdd(L, [], [P], "main", 200, "cavalleria-guardia", 3), "121 catafratti Koguryo vietati a Paekche");
  ok(!A.canAdd(L, [], [K], "main", 200, "cavalleria-guardia", 3), "121 catafratti Koguryo ok");
  ok(!!A.canAdd(L, [], [P], "main", 200, "ausiliari", 0), "121 ausiliari vietati a Paekche");
  ok(!A.canAdd(L, [], [S], "main", 200, "ausiliari", 0), "121 ausiliari ok per Silla");
  ok(!!A.canAdd(L, [], [S], "main", 200, "truppe-provinciali", 2), "121 lancieri solo Koguryo vietati a Silla"); }
// 218
{ const L = LISTS[218], D = si(L, "Danimarca"), N = si(L, "Norvegia"), V = si(L, "Svezia");
  ok(!!A.canAdd(L, [], [N], "main", 200, "danimarca-balestra", 0), "218 balestra Danimarca vietata a Norvegia");
  ok(!A.canAdd(L, [], [D], "main", 200, "danimarca-balestra", 0), "218 balestra Danimarca ok");
  ok(!!A.canAdd(L, [], [D], "main", 200, "norvegia-svezia", 0), "218 Norvegia-Svezia vietata a Danimarca");
  ok(!A.canAdd(L, [], [V], "main", 200, "norvegia-svezia", 0), "218 Svezia ok"); }
// 239 Grande Compagnia
{ const G = LISTS["239:5"]; ok(G && si(G, "Inglesi") > 0 && si(G, "Francesi o Navarresi") > 0, "239:5 opzioni alleato");
  const I = si(G, "Inglesi"), F = si(G, "Francesi o Navarresi");
  ok(!!A.canAdd(G, [], [F], "ally", 200, "gc-arcieri", 0), "GC arcieri arco lungo vietati ai Francesi");
  ok(!A.canAdd(G, [], [I], "ally", 200, "gc-arcieri", 0), "GC arcieri ok per Inglesi");
  ok(!!A.canAdd(G, [], [I], "ally", 200, "gc-balestrieri", 0), "GC balestrieri vietati agli Inglesi");
  ok(!!A.canAdd(G, [], [I], "ally", 200, "gc-cavalieri", 1), "GC cavalieri a cavallo vietati agli Inglesi"); }
// 273
{ const mk = (q) => ({ list: 273, points: 200, year: 1390, options: [], tournament: null, layout: [0, 1, 2], corps: [
    { ally: null, general: { quality: q }, units: [{ slot: "nobili-timuridi", item: 0, qty: 6, upgrades: [] }, { slot: "ostaggi", item: 0, qty: 2, upgrades: [] }] },
    { ally: null, general: { quality: "Ordinario" }, units: [] }, { ally: null, general: { quality: "Ordinario" }, units: [] }] });
  const e = (a) => A.validate(a, LISTS).filter((x) => x.level === "err").map((x) => x.text).join(" | ");
  ok(/itemStrat|stratega/i.test(e(mk("Ordinario"))), "273 ostaggi senza Tamerlano devono dare errore");
  ok(!/itemStrat|stratega/i.test(e(mk("Stratega"))), "273 ostaggi con Tamerlano ok: " + e(mk("Stratega"))); }
// periodi: voci e opzioni con anni presi dalle etichette del libro
{ const e = (a) => A.validate(a, LISTS).filter((x) => x.level === "err").map((x) => x.text).join(" | ");
  const it = (k, lab) => { for (const S of LISTS[k].sections) for (const sl of S.slots) for (const x of sl.items) if ((x.label || "") === lab) return x; };
  ok(it(130, "Tenda del profeta (prima del 632)").yearTo === 631, "130 tenda del profeta fino al 631");
  ok(it(71, "Nobili (dal 204 a.C. al 244 d.C.)").yearFrom === -204 && it(71, "Nobili (dal 204 a.C. al 244 d.C.)").yearTo === 244, "71 nobili a cavallo dell'era");
  ok(it(50, "Thureforoi (a partire dal 275 d.C.)").yearFrom === -275, "50 refuso d.C. corretto in a.C.");
  const S55 = LISTS[55].sections.findIndex((x) => x.title === "Annibale in Italia dal 216 al 203 a.C.");
  ok(LISTS[55].sections[S55].yearFrom === -216 && LISTS[55].sections[S55].yearTo === -203, "55 opzione Annibale in Italia");
  const T = { list: 55, points: 200, year: -202, options: [S55], tournament: null, layout: [0, 1, 2], corps: [{ ally: null, general: { quality: "Ordinario" }, units: [] }, { ally: null, general: { quality: "Ordinario" }, units: [] }, { ally: null, general: { quality: "Ordinario" }, units: [] }] };
  ok(/optYears/.test(e(T)), "55 opzione fuori periodo deve dare errore");
  T.year = -210; ok(!/optYears/.test(e(T)), "55 opzione nel periodo ok"); }
// etichette inglesi dall'Army List inglese; #183 Brabancon: sostituzione totale come nel libro inglese
{ const lab = (k, id, i) => { for (const S of LISTS[k].sections) for (const sl of S.slots) if (sl.id === id) return sl.items[i]; };
  ok(lab(130, "cavalleria-cittadina", 0).label_en === "City cavalry", "130 City cavalry");
  ok(lab(130, "fanteria-regolare", 0).label_en === "Replace all fanatic warriors", "130 Replace all fanatic warriors");
  const x = A.slotById(LISTS[183], "brabancon-mercenari"); ok(x && x.slot.replaces === "mercenari-brabancon" && A.isReplAll(x.slot), "183 sostituisci tutti i Brabancon"); }
ok((LISTS[87].notes_en || [])[1] === "Pavise ability represents armoured archers.", "87 note inglesi");
ok(!LISTS[191].notes_en || LISTS[191].notes_en.length === LISTS[191].notes.length, "191 note inglesi solo se complete");
console.log(fail ? fail + " errori" : "ok liste con opzioni"); process.exit(fail ? 1 : 0);
