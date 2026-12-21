// Test: il file Excel di ADLG viene letto con data, opzioni, alleati e generali corretti
const path = require("path"), fs = require("fs");
const XLSX = require("../js/vendor/xlsx.full.min.js");
global.window = { XLSX }; require("../js/i18n.js"); const A = require("../js/engine.js"); A.setI18n((globalThis.I18N || window.I18N).M.it);
const LISTS = A.registerAllyTables(require("../data/lists.json")); require("../js/xlsximport.js");
const parse = (f) => window.ADLG_XLSX_IMPORT.parseWorkbook(XLSX.read(fs.readFileSync(path.join(__dirname, "fixtures", f))), { LISTS, A });
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("ERRORE: " + m); } };
const gen = (r) => r.army.corps.map((c) => [c.general.quality, !!c.general.included, !!c.general.unreliable, c.ally ? c.ally.list : null].join("/")).join(" | ");
const WANT = "Stratega/true/false/ | Competente/false/true/ | Ordinario/false/false/158";
for (const f of ["bizantini_slavi.xlsx", "bizantini_alleato_senza_nome.xlsx", "bizantini_generali_italiano.xlsx"]) {
  const r = parse(f);
  ok(r.army.list === 126, f + ": lista " + r.army.list);
  ok(r.army.year === 905, f + ": anno " + r.army.year);
  ok(r.army.options.includes(2), f + ": opzione «Dopo il 903» mancante");
  ok(gen(r) === WANT, f + ": generali/alleati " + gen(r));
  ok(JSON.stringify(r.army.corps[0].units.map((u) => u.slot)) === JSON.stringify(["cavalleria-tematica", "skoutatoi", "kataphraktoi"]), f + ": unità del corpo 1");
}
ok(parse("bizantini_alleato_senza_nome.xlsx").notes.some((n) => n.k === "xiAllyGuess"), "alleato senza nome: manca l'avviso");
const P = window.ADLG_XLSX_IMPORT.parseYear;
[["275 BC", [-275, -105], -275], ["200 a.C.", [-275, -105], -200], ["AD 1066", [650, 1100], 1066], ["1066 d.C.", [650, 1100], 1066], ["200", [-275, -105], -200], ["150 v. Chr.", [-275, -105], -150], ["200 av. J.-C.", [-275, -105], -200], ["Legioni di reclute", [-275, -105], null]]
  .forEach(([t, y, w]) => ok(P(t, y) === w, `anno «${t}»: ${P(t, y)} invece di ${w}`));
const r53 = parse("romani_53.xlsx"); ok(r53.army.list === 53, "romani: lista " + r53.army.list);
console.log(bad ? bad + " errori" : "ok"); process.exit(bad ? 1 : 0);
