// Lista #162 Serbo-Croati: bisogna scegliere Serbi o Croati; arcieri serbi (min 2) solo per i Serbi,
// nobili «solo Croati» e guerrieri con ascia solo per i Croati
const fs = require("fs"), vm = require("vm");
const ctx = { window: {}, console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ["js/i18n.js", "js/engine.js"]) vm.runInContext(fs.readFileSync(f, "utf8"), ctx);
const A = ctx.window.ADLG || ctx.ADLG, LISTS = JSON.parse(fs.readFileSync("data/lists.json", "utf8"));
const L = LISTS[162]; const si = (t) => L.sections.findIndex((s) => s.title === t);
const S = si("Serbi"), C = si("Croati"); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("FAIL", m); } };
ok(S > 0 && C > 0, "sezioni Serbi/Croati");
const base = (opts, extra) => ({ list: 162, points: 200, year: 900, options: opts, tournament: null, layout: [0, 1, 2], corps: [
  { ally: null, general: { quality: "Ordinario" }, units: [{ slot: "nobili", item: 0, qty: 4, upgrades: [] }, { slot: "guerrieri", item: 2, qty: 8, upgrades: [] }, ...(extra || [])] },
  { ally: null, general: { quality: "Ordinario" }, units: [{ slot: "guerrieri", item: 2, qty: 6, upgrades: [] }] },
  { ally: null, general: { quality: "Ordinario" }, units: [{ slot: "nobili", item: 1, qty: 2, upgrades: [] }] }] });
const errs = (a) => A.validate(a, LISTS).filter((x) => x.level === "err").map((x) => x.text).join(" | ");
const e0 = errs(base([])); ok(/optGroupMin|Serbi|Croati|opzion/i.test(e0), "nessuna opzione scelta deve dare errore: " + e0);
const eS = errs(base([S])); ok(/slotMin|arcieri|Arciere|Solo i Serbi/i.test(eS), "Serbi senza arcieri: manca il minimo: " + eS);
const eS2 = errs(base([S], [{ slot: "arcieri-serbi", item: 0, qty: 2, upgrades: [] }])); ok(!/slotMin|Solo i Serbi.*min|minimo/i.test(eS2), "Serbi con 2 arcieri: " + eS2);
const eC = errs(base([C])); ok(!/slotMin|Solo i Serbi/i.test(eC), "Croati non devono avere il minimo degli arcieri serbi: " + eC);
const eSn = errs(base([S], [{ slot: "arcieri-serbi", item: 0, qty: 2, upgrades: [] }, { slot: "nobili", item: 2, qty: 1, upgrades: [] }])); ok(/itemOpt|Croati/.test(eSn), "nobili solo Croati vietati ai Serbi: " + eSn);
ok(!!A.canAdd(L, [], [S], "main", 200, "nobili", 2), "canAdd nobili croati con Serbi deve rifiutare");
ok(!A.canAdd(L, [], [C], "main", 200, "nobili", 2), "canAdd nobili croati con Croati ok");
ok(!!A.canAdd(L, [], [C], "main", 200, "arcieri-serbi", 0), "canAdd arcieri serbi con Croati deve rifiutare");
console.log(fail ? fail + " errori" : "ok serbo-croati"); process.exit(fail ? 1 : 0);
