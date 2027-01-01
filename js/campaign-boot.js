// Avvio della campagna senza pagina web: lo usano la funzione del server campaign-run (che risolve i turni e nasconde gli eserciti altrui)
// e le prove automatiche. code = { nome: testo del file }, lists = elenco degli eserciti (data/lists.json), sb = accesso al database.
(function (root) {
  root.ADLG_CPBOOT = function (code, lists, sb) {
    const none = () => null, noop = () => {};
    const doc = { getElementById: none, querySelector: none, querySelectorAll: () => [], addEventListener: noop, createElement: () => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, appendChild: noop }), documentElement: { classList: { add: noop, remove: noop, toggle: noop } }, head: { appendChild: noop }, body: { appendChild: noop } };
    const loc = { hash: "", pathname: "/", origin: "", search: "", hostname: "server", protocol: "https:" }, store = { getItem: none, setItem: noop, removeItem: noop };
    const w = { addEventListener: noop, removeEventListener: noop, document: doc, location: loc, localStorage: store, navigator: {}, __CP_SRV: true };
    const run = (f) => new Function("window", "document", "location", "localStorage", "navigator", "setTimeout", "setInterval", "requestAnimationFrame", code[f])(w, doc, loc, store, {}, () => 0, () => 0, noop);
    run("i18n.js"); run("engine.js"); const I = w.I18N, A = w.ADLG; if (A.setI18n) A.setI18n(I.M.it);
    const LISTS = A.registerAllyTables(lists);
    w.ADLG_APP = { LISTS, T: (k, p) => I.fmt(I.S.it[k] != null ? I.S.it[k] : k, p), esc: (x) => String(x), listName: (L) => (L ? L.name : ""), troopName: (it) => it.troop, upName: (n) => n, toast: noop, TOURS: [], sb, session: { user: { id: "server" } } };
    ["sim.js", "battle.js", "glyphs.js", "freedeploy.js"].forEach(run);
    Object.assign(w.ADLG_APP, { corpsColor: () => "#777" }, w.ADLG_FREEDEP({ lists: () => LISTS, troopName: (it) => it.troop })); // senza queste le battaglie del server finivano sempre 5-5
    ["sfida.js", "campaign-maps.js", "campaign-maps-img.js", "campaign-plus.js", "campaign.js"].forEach(run);
    return w.ADLG_CAMPAIGN._srv;
  };
  root.ADLG_CPBOOT.FILES = ["i18n.js", "engine.js", "sim.js", "battle.js", "glyphs.js", "freedeploy.js", "sfida.js", "campaign-maps.js", "campaign-maps-img.js", "campaign-plus.js", "campaign.js"];
})(typeof globalThis !== "undefined" ? globalThis : window);
