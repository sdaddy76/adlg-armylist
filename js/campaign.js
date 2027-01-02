// Modalità campagna (prototipo, accesso riservato come la Sfida): si sceglie un tema con il suo periodo e la sua mappa,
// ogni giocatore distribuisce i punti tra uno o più eserciti, ogni anno ha 4 turni (primavera, estate, autunno, inverno).
// Movimenti strategici sulla mappa, conquista delle regioni, battaglie risolte con il motore della Sfida.
// Per ora si gioca contro il computer e la partita resta salvata su questo dispositivo.
(function () {
  "use strict";
  const AP = () => window.ADLG_APP || {};
  const SF = () => window.__SFIDA_API;
  const A = () => window.ADLG;
  const SIM = () => window.ADLG_SIM;
  const T = (k, p) => AP().T(k, p), esc = (s) => AP().esc(s);
  const LISTS = () => AP().LISTS || {};
  const KEY = "adlg-campaign";
  const SEASONS = ["spring", "summer", "autumn", "winter"];
  const REGION_BATTLE = { plain: "Pianura", forest: "Foresta", hill: "Montagna", mountain: "Montagna", desert: "Deserto", steppe: "Steppa" };

  // ---------- temi: periodo, fazioni (liste ammesse), mappa ----------
  // terrain: tipo della regione (decide la regione della battaglia); mud: in autunno vi si entra e ci si ferma;
  // city: città (rifornimenti, nuovi eserciti, rendita doppia); cap: capitale della fazione (conquistarla vince la campagna)
  const THEMES = {
    punic: {
      years: [-218, -202], factions: {
        R: { name: "Roma", name_en: "Rome", color: "#a3262a", lists: [53], cap: "lat" },
        C: { name: "Cartagine", name_en: "Carthage", color: "#2b5a8a", lists: [55], cap: "afr" } },
      regions: [
        ["hisU", "Hispania Ulterior", 130, 420, "hill", "C", 1, 0, "Gades", 1], ["hisC", "Hispania Citerior", 250, 320, "hill", "C", 1, 0, "Carthago Nova", 1], ["bal", "Baleari", 370, 420, "plain", "C", 0, 0],
        ["narb", "Gallia Narbonense", 370, 210, "plain", null, 0, 1], ["cis", "Gallia Cisalpina", 560, 140, "plain", null, 0, 1], ["etr", "Etruria", 580, 250, "hill", "R", 1, 0, "Arretium"],
        ["lat", "Lazio", 640, 320, "plain", "R", 1, 0, "Roma"], ["cam", "Campania", 700, 390, "plain", "R", 1, 0, "Capua", 1], ["apu", "Apulia", 800, 350, "plain", "R", 1, 0, "Tarentum"],
        ["bru", "Bruzio", 770, 460, "mountain", "R", 0, 0], ["sic", "Sicilia", 690, 550, "hill", "R", 1, 0, "Siracusa", 1], ["sar", "Sardegna e Corsica", 470, 330, "hill", "R", 1, 0, "Karalis"],
        ["afr", "Africa", 520, 600, "plain", "C", 1, 0, "Cartagine"], ["num", "Numidia", 330, 600, "steppe", null, 1, 0, "Cirta"], ["mau", "Mauretania", 150, 560, "desert", null, 0, 0]],
      edges: [["hisU", "hisC"], ["hisC", "narb"], ["narb", "cis"], ["cis", "etr"], ["etr", "lat"], ["lat", "cam"], ["cam", "apu"], ["cam", "bru"], ["apu", "bru"],
        ["afr", "num"], ["num", "mau"], ["hisC", "bal", 1], ["bal", "sar", 1], ["sar", "etr", 1], ["sar", "afr", 1], ["sic", "bru", 1], ["sic", "afr", 1], ["hisU", "mau", 1], ["lat", "sar", 1]] },
    hyw: {
      years: [1337, 1360], factions: {
        E: { name: "Inghilterra", name_en: "England", color: "#a3262a", lists: [236], cap: "eng" },
        F: { name: "Francia", name_en: "France", color: "#2b4f9a", lists: [237], cap: "idf" } },
      regions: [
        ["eng", "Inghilterra", 150, 130, "plain", "E", 1, 0, "Londra"], ["cal", "Calais", 380, 140, "plain", "F", 1, 1, "Calais"], ["pic", "Piccardia", 480, 190, "plain", "F", 0, 1],
        ["nor", "Normandia", 330, 250, "plain", "F", 1, 1, "Rouen", 1], ["bre", "Bretagna", 150, 330, "forest", null, 1, 1, "Nantes"], ["idf", "Île-de-France", 490, 290, "plain", "F", 1, 0, "Parigi"],
        ["cha", "Champagne", 640, 250, "plain", "F", 1, 1, "Troyes"], ["bou", "Borgogna", 680, 400, "hill", null, 1, 0, "Digione"], ["anj", "Angiò e Maine", 310, 360, "forest", "F", 0, 1],
        ["ber", "Berry", 470, 400, "plain", "F", 0, 1], ["poi", "Poitou", 300, 470, "plain", "F", 0, 1], ["auv", "Alvernia", 520, 500, "mountain", "F", 0, 0],
        ["gui", "Guienna", 260, 580, "plain", "E", 1, 1, "Bordeaux", 1], ["lan", "Linguadoca", 520, 600, "hill", "F", 1, 0, "Tolosa"]],
      edges: [["cal", "pic"], ["pic", "nor"], ["pic", "idf"], ["pic", "cha"], ["nor", "idf"], ["nor", "bre"], ["nor", "anj"], ["bre", "anj"], ["idf", "cha"], ["idf", "ber"], ["idf", "anj"],
        ["cha", "bou"], ["ber", "bou"], ["ber", "auv"], ["ber", "anj"], ["ber", "poi"], ["anj", "poi"], ["poi", "gui"], ["poi", "auv"], ["gui", "lan"], ["auv", "lan"], ["auv", "bou"],
        ["eng", "cal", 1], ["eng", "nor", 1], ["eng", "bre", 1], ["eng", "gui", 1]] },
  };
  // mappe con la costa vera e le città (js/campaign-maps.js): ogni luogo è una città su cui si muovono gli eserciti
  const MAPS = window.ADLG_CPMAPS || {};
  if (MAPS.roman) THEMES.roman = { years: [-264, -146], map: MAPS.roman, factions: {
      R: { name: "Roma", name_en: "Rome", color: "#a3262a", lists: [53], cap: "roma" },
      C: { name: "Cartagine", name_en: "Carthage", color: "#2b5a8a", lists: [55], cap: "carth" } },
    regions: MAPS.roman.nodes, edges: MAPS.roman.edges };
  // le altre due campagne con la costa vera e le città al posto delle regioni schematiche
  if (MAPS.punic) THEMES.punic = { years: [-218, -202], map: MAPS.punic, factions: {
      R: { name: "Roma", name_en: "Rome", color: "#a3262a", lists: [53], cap: "roma" },
      C: { name: "Cartagine", name_en: "Carthage", color: "#2b5a8a", lists: [55], cap: "carth" } },
    regions: MAPS.punic.nodes, edges: MAPS.punic.edges };
  if (MAPS.hyw) THEMES.hyw = { years: [1337, 1360], map: MAPS.hyw, factions: {
      E: { name: "Inghilterra", name_en: "England", color: "#a3262a", lists: [236], cap: "london" },
      F: { name: "Francia", name_en: "France", color: "#2b4f9a", lists: [237], cap: "paris" } },
    regions: MAPS.hyw.nodes, edges: MAPS.hyw.edges };
  // Europa e Mediterraneo nel 1066: Normanni contro Anglo-Danesi (contro il computer); a più giocatori tutte le province sono libere
  if (MAPS.europe1066) THEMES.europe1066 = { years: [1066, 1100], map: MAPS.europe1066, factions: {
      N: { name: "Normanni", name_en: "Normans", color: "#2b5a8a", lists: [179], cap: "normand" },
      E: { name: "Anglo-Danesi", name_en: "Anglo-Danes", color: "#a3262a", lists: [180], cap: "wessex" } },
    regions: MAPS.europe1066.nodes, edges: MAPS.europe1066.edges };
  // Comuni d'Italia: la Lega Lombarda (Comunali Italiani) contro l'Impero di Federico Barbarossa (Tedeschi Feudali)
  if (MAPS.comuni) THEMES.comuni = { years: [1154, 1183], map: MAPS.comuni, factions: {
      L: { name: "Lega Lombarda", name_en: "Lombard League", color: "#2b5a8a", lists: [189], cap: "milano" },
      I: { name: "Impero", name_en: "Empire", color: "#b08a1e", lists: [191], cap: "pavia" } },
    regions: MAPS.comuni.nodes, edges: MAPS.comuni.edges };
  // i Diadochi: Antigono in Asia contro Tolomeo in Egitto; le Crociate: il regno di Gerusalemme contro Saladino;
  // Giappone: la guerra Ōnin, inizio del Sengoku; le conquiste mongole: Gengis Khan contro l'impero Jin
  if (MAPS.diadochi) THEMES.diadochi = { years: [-320, -281], map: MAPS.diadochi, factions: {
      A: { name: "Antigono", name_en: "Antigonus", color: "#a3262a", lists: [41], cap: "antig" }, T: { name: "Tolomeo", name_en: "Ptolemy", color: "#2b5a8a", lists: [43], cap: "alexa" } }, regions: MAPS.diadochi.nodes, edges: MAPS.diadochi.edges };
  if (MAPS.crociate) THEMES.crociate = { years: [1174, 1192], map: MAPS.crociate, factions: {
      C: { name: "Regno di Gerusalemme", name_en: "Kingdom of Jerusalem", color: "#a3262a", lists: [196], cap: "jerusal" }, S: { name: "Saladino", name_en: "Saladin", color: "#2f7d3a", lists: [207], cap: "cairo" } }, regions: MAPS.crociate.nodes, edges: MAPS.crociate.edges };
  if (MAPS.onin) THEMES.onin = { years: [1467, 1500], map: MAPS.onin, factions: {
      H: { name: "Hosokawa", name_en: "Hosokawa", color: "#2b5a8a", lists: [280], cap: "kyoto" }, Y: { name: "Yamana", name_en: "Yamana", color: "#a3262a", lists: [280], cap: "harima" } }, regions: MAPS.onin.nodes, edges: MAPS.onin.edges };
  // Alessandro Magno contro l'impero persiano
  if (MAPS.alessandro) THEMES.alessandro = { years: [-334, -323], map: MAPS.alessandro, factions: {
      A: { name: "Alessandro", name_en: "Alexander", color: "#a3262a", lists: [39], cap: "pella" }, P: { name: "Impero persiano", name_en: "Persian empire", color: "#2b5a8a", lists: [68], cap: "babyl" } }, regions: MAPS.alessandro.nodes, edges: MAPS.alessandro.edges };
  if (MAPS.mongoli) THEMES.mongoli = { years: [1211, 1234], map: MAPS.mongoli, factions: {
      M: { name: "Mongoli", name_en: "Mongols", color: "#2b5a8a", lists: [229], cap: "karak" }, J: { name: "Impero Jin", name_en: "Jin empire", color: "#a3262a", lists: [227], cap: "zhongdu" } }, regions: MAPS.mongoli.nodes, edges: MAPS.mongoli.edges };
  const themeName = (id) => T("cpTheme_" + id);
  const facName = (th, f) => { const x = THEMES[th].factions[f]; return T("cpLang") === "en" && x.name_en ? x.name_en : x.name; };
  // fazioni della partita: quelle del tema contro il computer, i giocatori iscritti nella campagna a più giocatori
  const facs = (S) => (S.mp ? S.factions : THEMES[S.theme].factions);
  const fN = (f) => (S && S.mp ? (S.factions[f] || {}).name || "?" : facName(S.theme, f));
  const REG = (S) => Object.fromEntries(THEMES[S.theme].regions.map(([id, name, x, y, terrain, owner, city, mud, cityName, rich, port, lab]) => [id, { id, name, x, y, terrain, owner, city: !!city, mud: !!mud, cityName: cityName || "", rich: !!rich, port: !!port, lab: lab || "s" }]));
  const LABPOS = { s: [0, 1, "middle"], n: [0, -1, "middle"], e: [1, 0, "start"], w: [-1, 0, "end"], ne: [1, -1, "start"], nw: [-1, -1, "end"], se: [1, 1, "start"], sw: [-1, 1, "end"] };
  // monete in primavera: regione senza città 5, città 10, città costiera 15, capitale e città ricche 25
  const COINS = { land: 5, city: 10, coast: 15, cap: 25, rich: 25 };
  const coastal = (S, r) => THEMES[S.theme].edges.some((e) => e[2] && (e[0] === r || e[1] === r));
  const isCap = (S, r) => Object.values(facs(S)).some((f) => f.cap === r);
  const coinsOf = (S, R) => !R.city ? COINS.land : isCap(S, R.id) ? COINS.cap : R.rich ? COINS.rich : coastal(S, R.id) ? COINS.coast : COINS.city;
  const cityKind = (S, R) => !R.city ? "" : isCap(S, R.id) ? "cap" : R.rich ? "rich" : coastal(S, R.id) ? "coast" : "city";
  const nbrs = (S, r, season) => THEMES[S.theme].edges.filter((e) => (e[0] === r || e[1] === r) && !(e[2] && season === "winter")).map((e) => (e[0] === r ? e[1] : e[0]));
  const isSea = (S, a, b) => THEMES[S.theme].edges.some((e) => e[2] && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)));
  const other = (S, f) => Object.keys(THEMES[S.theme].factions).find((x) => x !== f);
  const season = (S) => SEASONS[S.turn % 4];
  const yearOf = (S) => (S.y0 != null ? S.y0 : THEMES[S.theme].years[0]) + Math.floor(S.turn / 4);
  const lastYear = (S) => (S.yEnd != null ? S.yEnd : THEMES[S.theme].years[1]);
  const yrs = (n) => T(n === 1 ? "cpYears1" : "cpYearsN", { n });
  const DURATIONS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20];
  const endOf = (y0, n) => { let y = y0 + n - 1; if (y0 < 0 && y >= 0) y++; return y; }; // non c'è l'anno 0
  const yTxt = (y) => (y < 0 ? `${-y} ${T("cpBC")}` : `${y}`);
  const rnd = (n) => Math.floor(Math.random() * n);

  // ---------- eserciti ----------
  const cost = (ar) => A().armyCost(ar, LISTS()).total;
  const unitsOf = (ar) => { try { return SIM().armyUnits(ar, LISTS(), A()).units; } catch (e) { return []; } };
  const nUnits = (ar) => ar.corps.reduce((t, c) => t + (c.units || []).reduce((a, u) => a + (u.qty || 0), 0), 0);
  const mountedShare = (ar) => { const us = unitsOf(ar); return us.length ? us.filter((u) => u.p.mounted).length / us.length : 0; };
  const moveRange = (ar) => (mountedShare(ar) >= 0.7 ? 2 : 1); // almeno il 70% di cavalleria: due spazi
  function loseUnits(ar, n) { const lost = []; for (let i = 0; i < n; i++) { const pool = []; ar.corps.forEach((c, ci) => (c.units || []).forEach((u, ui) => { if (u.qty > 0) pool.push([ci, ui]); }));
      if (!pool.length) break; const [ci, ui] = pool[rnd(pool.length)]; const u = ar.corps[ci].units[ui]; u.qty--; lost.push(u.slot); if (u.qty <= 0) ar.corps[ci].units.splice(ui, 1); }
    return lost; }
  const alive = (a) => nUnits(a.army) >= 3; // con meno di 3 unità l'esercito si scioglie
  function newArmyFor(f, list, points, region) { const L = LISTS()[list]; const ar = SF().botBuild(L, points, Math.random); ar.year = null;
    return { id: "a" + Date.now().toString(36) + rnd(1e6).toString(36), side: f, region, army: ar, base: JSON.parse(JSON.stringify(ar)), points, list, order: null, from: null }; }

  // ---------- stato ----------
  // fazioni ostili tra loro: non lo sono i compagni di squadra né chi ha firmato una tregua o un'alleanza
  const pair = (a, b) => [a, b].sort().join("|");
  const team = (f) => (S.mp && S.teams && S.factions[f] ? S.factions[f].team : null);
  const treaty = (a, b) => (S.mp && S.dip && S.dip[pair(a, b)]) || null;
  const mates = (a, b) => a !== b && ((team(a) != null && team(a) === team(b)) || (treaty(a, b) || {}).k === "ally"); // si vedono gli eserciti a vicenda
  const enemy = (a, b) => a !== b && !(team(a) != null && team(a) === team(b)) && !treaty(a, b);
  const mv = (a) => moveRange(a.army) + P.extraMove(a);
  const regionOf = (r) => REGION_BATTLE[REG(S)[r].terrain] || "Pianura";
  const P = window.ADLG_CPPLUS({ S: () => S, T: (k, p) => T(k, p), esc: (x) => esc(x), REG, SF, rnd, season, nbrs, isSea, isCap, coastal, yearOf, other, cost, nUnits, loseUnits,
    enemy: (a, b) => enemy(a, b), owner: (r) => owner(r), armiesIn: (r, f) => armiesIn(r, f), supplied: (a) => supplied(a), capOf: (f) => capOf(f), fN: (f) => fN(f), log: (m) => log(m), region: (r) => regionOf(r),
    known: (b, f) => known(b, f), scouted: (b, f) => scouted(b, f), newArmy: (f, l, p, r) => newArmyFor(f, l, p, r), listOf: (f) => (S.mp ? S.factions[f].list : THEMES[S.theme].factions[f].lists[0]), list: (id) => LISTS()[id], listName: (id) => AP().listName(LISTS()[id]),
    color: (f) => (facs(S)[f] || {}).color || "#777", coins: (r) => coinsNow(r), theme: () => THEMES[S.theme], unitsOf: (ar) => unitsOf(ar), facs: () => facs(S), lose: (a, n) => { loseUnits(a.army, n); stat(a.side, "lost", n); },
    lostUnits: (a) => lostUnits(a), buyBack: (a, k) => buyBack(a, k),
    seaNbrs: (r) => THEMES[S.theme].edges.filter((e) => e[2] && (e[0] === r || e[1] === r)).map((e) => (e[0] === r ? e[1] : e[0])) });
  const coinsNow = (r) => coinsOf(S, REG(S)[r]) + P.bonus(r);
  const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || "null"); if (!x || !THEMES[x.theme]) return null;
      const ids = new Set(THEMES[x.theme].regions.map((r) => r[0])); return Object.keys(x.owner || {}).every((r) => ids.has(r)) ? x : null; } catch (e) { return null; } };
  const save = (S) => { if (S && S.mp) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { AP().toast(T("cpNoSave")); } };
  let S = null, SELF = null, SEL = null, PICK = null, FOE = null, INFO = null, ZOOM = 0, CENTER = null, VIEW = null, ZAUTO = true, FULL = false, UPP = 1, MARK = 8, SETUP = { theme: "punic", side: null, budget: 400 };
  const owner = (r) => S.owner[r];
  const armiesIn = (r, f) => S.armies.filter((a) => a.region === r && (!f || a.side === f));
  const income = (f) => Math.round(((S.tax || {})[f] || 1) * P.taxMul(f) * Object.values(REG(S)).reduce((t, r) => t + (owner(r.id) === f && !P.blocked(r.id, f) ? coinsOf(S, r) + P.bonus(r.id) : 0), 0));
  // rifornito: si traccia una linea lungo le strade (non il mare) dall'esercito alla propria capitale senza passare per territori nemici
  // le rotte per mare contano come strada solo tra due regioni proprie (porti tenuti dalla stessa fazione: es. Inghilterra–Calais)
  const supplyNbrs = (r, f) => THEMES[S.theme].edges.filter((e) => (e[0] === r || e[1] === r) && (!e[2] || (owner(e[0]) === f && owner(e[1]) === f))).map((e) => (e[0] === r ? e[1] : e[0]));
  const capOf = (f) => facs(S)[f].cap;
  const hostile = (r, f) => !!owner(r) && enemy(owner(r), f); // regione di un'altra fazione (le neutrali non bloccano)
  function supplied(a) { const cap = capOf(a.side); if (owner(cap) !== a.side) return false; if (a.region === cap) return true;
    const seen = new Set([a.region]); let q = [a.region];
    while (q.length) { const nx = []; for (const r of q) for (const n of supplyNbrs(r, a.side)) { if (seen.has(n) || hostile(n, a.side)) continue; if (n === cap) return true; seen.add(n); nx.push(n); } q = nx; }
    return false; }
  // distanza dalla capitale in spazi (anche per mare): più si è lontani, più unità si perdono d'inverno senza rifornimenti
  function capDist(a) { const cap = capOf(a.side); if (a.region === cap) return 0; const seen = new Set([a.region]); let q = [a.region], d = 0;
    while (q.length) { d++; const nx = []; for (const r of q) for (const n of nbrs(S, r, "summer")) { if (seen.has(n)) continue; if (n === cap) return d; seen.add(n); nx.push(n); } q = nx; }
    return 6; }
  // fotografia dei proprietari alla fine di ogni turno (un carattere per città), per il diario
  // (ordine fisso: il database può cambiare l'ordine delle chiavi). S.film: posizioni, spostamenti e battaglie del turno, per il replay;
  // degli eserciti si segnano solo fazione e città, cioè quello che tutti vedono già sulla mappa
  const FX = () => (S.mp ? Object.keys(facs(S)).sort() : Object.keys(facs(S))), CX = () => THEMES[S.theme].regions.map((r) => r[0]);
  const snap = () => { const F = FX(), C = CX(), ix = (r) => C.indexOf(r); S.film = S.film || [];
    S.film.push({ t: S.turn, a: S.armies.map((a) => { const t = (Array.isArray(a.trail) ? a.trail : []).map(ix).filter((i) => i >= 0); if (t.length && t[t.length - 1] !== ix(a.region)) t.push(ix(a.region)); return [F.indexOf(a.side), ix(a.region), ...(t.length > 1 ? [t] : [])]; }), b: (S.battles || []).filter((b) => b.rid).map((b) => [ix(b.rid), F.indexOf(b.fa), F.indexOf(b.fb), b.sa, b.sb]) }); if (S.film.length > 250) S.film.shift();
    (S.snap = S.snap || []).push([S.turn, C.map((r) => (S.owner[r] ? F.indexOf(S.owner[r]) : "-")).join("")]); if (S.snap.length > 250) S.snap.shift(); };
  const winterLoss = (a) => { const n = Math.min(5, Math.max(1, capDist(a))); return a.camp === a.region ? Math.ceil(n / 2) : n; }; // il campo fortificato dimezza le perdite
  const log = (m) => { (S.dia = S.dia || []).push(`${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}: ${m}`); if (S.dia.length > 600) S.dia.shift(); S.log.unshift(`${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}: ${m}`); S.log = S.log.slice(0, 80); };

  // ---------- campagna guidata: una partita vera contro un avversario fermo, con un passo alla volta ----------
  // ok: quando il passo è fatto si va avanti da soli; senza ok si legge e si preme «Avanti». hl: che cosa mettere in evidenza
  const KEYB = "adlg-campaign-prima"; const mineIn = (r) => armiesIn(r, S.me).length > 0, goingTo = (r) => S.armies.some((a) => a.side === S.me && pathOf(a).includes(r));
  const GUIDE = [
    { k: 1 },
    { k: 2, hl: ["pisae"], ok: () => { const a = S.armies.find((x) => x.id === SEL); return (a && a.region === "pisae") || goingTo("genua") || S.turn > 0; } },
    { k: 3, hl: ["genua"], ok: () => goingTo("genua") || S.turn > 0 },
    { k: 4, hl: ["#cpEnd"], ok: () => S.turn > 0 },
    { k: 5, hl: ["#cpNewsX"], ok: () => !S.news },
    { k: 6, hl: ["roma", '[data-cpact*="market"]'], ok: () => Object.values(S.bld || {}).some((b) => b.market) },
    { k: 7, hl: ["rheg", "mess"], ok: () => goingTo("mess") || mineIn("mess") || S.turn > 1 },
    { k: 4, hl: ["#cpEnd"], t: 8, ok: () => S.turn > 1 },
    { k: 9, hl: ["mess", "panor"], ok: () => goingTo("panor") || mineIn("panor") || S.turn > 2 || S.phase === "fight" },
    { k: 10, hl: ["#cpEnd"], ok: () => S.turn > 2 || S.phase === "fight" },
    { k: 11, hl: ["#cpFAuto"], ok: () => S.phase !== "fight" },
    { k: 12, hl: ["panor"] },
    { k: 13, hl: ["#cpEnd"], ok: () => S.turn > 3 },
    { k: 14 }, { k: 15 }, { k: 16, end: true },
  ];
  function startGuide() { try { const o = localStorage.getItem(KEY); if (o && !/"guide":/.test(o)) localStorage.setItem(KEYB, o); } catch (e) {}
    const keep = Object.assign({}, SETUP); Object.assign(SETUP, { theme: "roman", side: "R", budget: 400, years: null, diff: 1, plus: true, eco: false, events: false, auto: false }); startCampaign(); Object.keys(SETUP).forEach((k) => delete SETUP[k]); Object.assign(SETUP, keep);
    const F = THEMES.roman.factions, en = F[S.bot].lists[0]; S.armies = [newArmyFor(S.me, F[S.me].lists[0], 200, "pisae"), newArmyFor(S.me, F[S.me].lists[0], 200, "rheg"), newArmyFor(S.bot, en, 100, "panor"), newArmyFor(S.bot, en, 200, F[S.bot].cap)];
    S.armies[1].scout = true; S.gar = { panor: 1 }; S.treasury[S.me] = 150; S.left = 0; S.phase = "play"; S.news = null; S.snap = []; S.film = []; snap(); S.guide = { i: 0 }; SEL = PICK = INFO = FOE = null; VIEW = null; save(S); }
  // fine della guida: si continua la stessa partita (l'avversario si sveglia) oppure si torna alla campagna che c'era prima
  function endGuide(go) { if (go) { delete S.guide; S.diff = 1; save(S); return; } S = null; SEL = PICK = INFO = null; try { const o = localStorage.getItem(KEYB); localStorage.removeItem(KEYB); if (o) localStorage.setItem(KEY, o); else localStorage.removeItem(KEY); } catch (e) {} }
  function guideStep() { const g = S.guide; if (!g) return null; const i0 = g.i; while (g.i < GUIDE.length - 1 && GUIDE[g.i].ok && GUIDE[g.i].ok()) g.i++; if (S.phase === "over") g.i = GUIDE.length - 1; if (g.i !== i0) save(S); return GUIDE[g.i]; }
  function guideBox() { const q = guideStep(); if (!q) return ""; const n = S.guide.i, txt = T("cpG" + (q.t || q.k)) + (q.k === 12 && !mineIn("panor") ? " " + T("cpGLost") : "");
    return `<div class="cpguide" id="cpGuide" role="status"><div class="cpgbar"><i style="width:${Math.round((100 * n) / (GUIDE.length - 1))}%"></i></div><p><b>🎓 ${T("cpGuideStep", { n: n + 1, t: GUIDE.length })}</b> ${txt}</p>
      <div class="row wrapr">${q.end ? `<button type="button" class="pri" id="cpGGo">▶ ${T("cpGuideGo")}</button><button type="button" id="cpGX">${T("cpGuideExit")}</button>` : `<button type="button" class="${q.ok ? "lnk" : "pri"}" id="cpGN">${T(q.ok ? "cpGuideSkip" : "cpGuideNext")}</button><button type="button" class="lnk" id="cpGX">${T("cpGuideExit")}</button>`}</div></div>`; }
  function guideMark(host) { if (!S.guide) return; const q = GUIDE[S.guide.i]; host.querySelectorAll(".cpghl").forEach((e) => e.classList.remove("cpghl")); (q.hl || []).forEach((h) => { const e = host.querySelector(/^[#[]/.test(h) ? h : `[data-cpreg="${h}"]`); if (e) e.classList.add("cpghl"); }); }

  function startCampaign() {
    const th = THEMES[SETUP.theme]; const me = SETUP.side || Object.keys(th.factions)[0], bot = Object.keys(th.factions).find((x) => x !== me);
    S = { v: 1, theme: SETUP.theme, yEnd: SETUP.years ? endOf(th.years[0], SETUP.years) : null, me, bot, turn: 0, owner: {}, armies: [], treasury: { [me]: 0, [bot]: 0 }, log: [], budget: SETUP.budget, phase: "build", left: SETUP.budget, battles: [], plus: SETUP.plus !== false, eco: SETUP.plus !== false && !!SETUP.eco, diff: SETUP.diff || 2, events: SETUP.events !== false, auto: !!SETUP.auto };
    th.regions.forEach((r) => (S.owner[r[0]] = r[5])); snap(); if (P.on()) P.start();
    // il computer divide i suoi punti in eserciti da 200 (o 100 per il resto) nella capitale e nelle città
    let left = S.budget; const cities = th.regions.filter((r) => r[5] === bot && r[6]).map((r) => r[0]); let k = 0;
    while (left >= 100) { const p = left >= 200 ? 200 : 100; S.armies.push(newArmyFor(bot, th.factions[bot].lists[0], p, k === 0 ? th.factions[bot].cap : cities[k % cities.length])); left -= p; k++; }
    log(T("cpLogStart", { t: themeName(S.theme) })); save(S); SEL = null;
  }

  // ---------- movimento ----------
  // raggiungibili: uno spazio (due con il 70% di cavalleria); non si attraversa una regione con eserciti nemici;
  // inverno: niente invasioni (solo regioni proprie) e niente mare; autunno: nelle zone fangose ci si ferma
  function reachable(a) { const out = new Set(), m = mv(a); let front = [[a.region, m]]; const seen = { [a.region]: m };
    while (front.length) { const nx = [];
      for (const [r, k] of front) { if (k <= 0) continue;
        for (const n of nbrs(S, r, season(S))) { const left = stepLeft(a, r, n, k); if (left == null) continue;
          if (!out.has(n) || (seen[n] ?? -1) < left) { out.add(n); if ((seen[n] ?? -1) < left) { seen[n] = left; nx.push([n, left]); } } } }
      front = nx; }
    out.delete(a.region); return [...out]; }

  // un passo da r a n per l'esercito a con mv passi rimasti: null se non si può, altrimenti i passi che restano dopo
  function stepLeft(a, r, n, mv) { const sea = season(S), R = REG(S); const foe = () => armiesIn(n).some((b) => enemy(b.side, a.side)); if (mv <= 0 || !nbrs(S, r, sea).includes(n)) return null;
    if (sea === "winter" && owner(n) !== a.side) return null;
    // per mare: un solo spazio da porto a porto (due partendo da un proprio arsenale: il mezzo passo che resta vale solo per mare)
    if (isSea(S, r, n)) { if (r === a.region) return P.on() && P.bl(r, "harbour") && owner(r) === a.side && !foe() ? .5 : 0; return mv === .5 ? 0 : null; } if (mv < 1) return null;
    let left = mv - 1; if (sea === "autumn" && R[n].mud) left = 0; if (foe()) left = 0; return left; }
  // percorso (elenco di città) valido? restituisce i passi che restano, o -1
  function pathLeft(a, path) { let r = a.region, m = mv(a); for (const n of path || []) { const l = stepLeft(a, r, n, m); if (l == null) return -1; m = l; r = n; } return m; }
  const pathOf = (a) => (Array.isArray(a.path) && a.path.length ? a.path : a.order ? [a.order] : []);
  const pathOk = (a, p) => p.length > 0 && pathLeft(a, p) >= 0;
  // le città in cui si può fare il passo successivo
  function nextSteps(a) { if (a.hold) return []; const p = pathOf(a); const mv = pathLeft(a, p); if (mv <= 0) return []; const end = p.length ? p[p.length - 1] : a.region;
    return nbrs(S, end, season(S)).filter((n) => n !== a.region && !p.includes(n) && stepLeft(a, end, n, mv) != null); }
  function botOrders() { if (P.on()) return P.botOrders(reachable); const R = REG(S), f = S.bot, foe = S.me, sea = season(S);
    S.armies.filter((a) => a.side === f).forEach((a) => { const reach = reachable(a); a.order = null; if (!reach.length) return;
      const str = cost(a.army); const foeIn = (r) => armiesIn(r, foe).reduce((t, b) => t + cost(b.army), 0);
      // inverno: torna verso una regione propria se non è rifornito; altrimenti resta
      if (sea === "winter") { if (!supplied(a)) a.order = reach.find((r) => owner(r) === f) || null; return; }
      const score = (r) => { const fs = foeIn(r); let s = 0; if (R[r].id === THEMES[S.theme].factions[foe].cap) s += 6; if (owner(r) !== f) s += R[r].city ? 4 : 2;
        if (fs) s += str >= fs * 1.1 ? 3 : -8; return s + Math.random(); };
      const best = reach.map((r) => [r, score(r)]).sort((x, y) => y[1] - x[1])[0]; if (best && best[1] > 1) a.order = best[0]; }); }

  // ---------- fine del turno: movimenti, battaglie, conquiste, logoramento invernale, stagione successiva ----------
  function endTurn() {
    S.tmp = { old: S.log, t0: `${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}` }; S.log = [];
    if (!S.guide) { P.botActs(); botOrders(); } P.moveFleets();
    S.armies.forEach((a) => { const p = pathOf(a); const ok = a.path ? pathOk(a, p) : a.order && reachable(a).includes(a.order);
      a.trail = ok ? trailOf(a, p) : null;
      if (ok && P.marching(a, (a.trail || [a.region, ...p]).slice(1))) { a.from = a.region; a.region = p[p.length - 1]; } else { a.from = null; a.trail = null; } a.order = null; a.path = null; });
    S.armies = S.armies.filter(alive); P.ambushes(); S.battles = []; S.fought = {}; S.phase = "fight"; stepFights(); }
  // la prossima battaglia da risolvere: i due eserciti più forti in una città contesa (al massimo 6 per città)
  function nextFight() { for (const r of Object.keys(REG(S))) { if ((S.fought[r] || 0) >= 6) continue; const mine = armiesIn(r, S.me).filter(alive), theirs = armiesIn(r, S.bot).filter(alive); if (!mine.length || !theirs.length) continue;
      const top = (L) => L.sort((x, y) => cost(y.army) - cost(x.army))[0]; return { r, a: top(mine).id, b: top(theirs).id }; } return null; }
  // all: risolve tutto il computer; altrimenti si ferma alla prima battaglia e chiede se giocarla
  function stepFights(all) { for (let g = 0; g < 200; g++) { const f = nextFight(); if (!f) return finishTurn(); if (P.on() && !S.auto && !all) { S.fight = f; save(S); return; } resolveFight(f); } finishTurn(); }
  function resolveFight(f, score) { const a = S.armies.find((x) => x.id === f.a), b = S.armies.find((x) => x.id === f.b); S.fought[f.r] = (S.fought[f.r] || 0) + 1; S.fight = null; if (!a || !b) return;
    const sc = score || P.fight(a, b, f.r); applyBattle(a, b, f.r, sc[0], sc[1], { played: !!score }); }
  function finishTurn() { const R = REG(S), t0 = S.tmp.t0, old = S.tmp.old; S.fight = null; S.phase = "play"; delete S.tmp; delete S.fought;
    S.armies = S.armies.filter(alive);
    // conquista: una regione con eserciti di una sola fazione passa a quella fazione
    for (const r of Object.keys(R)) { const fs = [...new Set(armiesIn(r).map((a) => a.side))]; if (fs.length === 1 && owner(r) !== fs[0] && P.conquer(r, fs[0])) { S.owner[r] = fs[0]; log(T("cpLogConq", { f: fN(fs[0]), r: R[r].name })); } }
    P.sweepSieges(); P.feed([S.me, S.bot]); S.armies = S.armies.filter(alive);
    if (season(S) === "winter") { // le armate non rifornite perdono unità a caso
      S.armies.forEach((a) => { if (!supplied(a) && !P.winterSafe(a)) { const n = winterLoss(a); loseUnits(a.army, n); log(T("cpLogAttr", { a: armyName(a), n })); } });
      S.armies = S.armies.filter(alive); }
    S.turn++; snap();
    if (season(S) === "spring") { [S.me, S.bot].forEach((f) => (S.treasury[f] += Math.round(income(f) * (P.on() && f === S.bot ? [1, .75, 1, 1.25][S.diff || 2] : 1)))); if (!S.guide) botSpend(); log(T("cpLogIncome", { n: S.treasury[S.me] })); }
    P.newSeason([S.me, S.bot]); S.armies = S.armies.filter(alive);
    const win = winner(); if (win) { S.phase = "over"; S.win = win; log(T("cpLogWin", { f: fN(win) })); }
    // resoconto: gli spostamenti visibili dell'avversario, poi battaglie, conquiste e perdite nell'ordine in cui sono avvenute
    const mvd = S.armies.filter((a) => a.side === S.bot && a.trail && a.trail[a.trail.length - 1] === a.region).map((a) => T("cpNewsMove", { f: fN(a.side), a: R[a.trail[0]].name, b: R[a.region].name }));
    S.news = { t: t0, lines: [...mvd, ...S.log.slice().reverse().map((l) => l.slice(l.indexOf(": ") + 2))].slice(0, 16) }; S.log = [...S.log, ...old].slice(0, 80);
    save(S); }
  // città attraversate: l'ordine del computer dice solo l'arrivo, quindi per due spazi si cerca la città di mezzo
  function trailOf(a, p) { const d = p[p.length - 1]; if (p.length > 1 || nbrs(S, a.region, season(S)).includes(d)) return [a.region, ...p]; const m = nbrs(S, a.region, season(S)).find((n) => nbrs(S, n, season(S)).includes(d)); return m ? [a.region, m, d] : null; }

  // esito di una battaglia: chi perde si ritira e perde unità in base alla differenza dei punti; nel pareggio torna indietro chi è arrivato.
  // late: chi non ha giocato in tempo la partita della Sfida subisce 2 perdite in più
  function applyBattle(a, b, r, sa, sb, late) { late = late || {}; const R = REG(S); const diff = Math.abs(sa - sb); seeEach(a, b);
    const rec = { rid: r, fa: a.side, fb: b.side, r: R[r].name, a: armyName(a), b: armyName(b), sa, sb, auto: !!late.auto };
    if (sa === sb) { loseUnits(a.army, 1); loseUnits(b.army, 1); const mover = a.from ? a : b.from ? b : b; retreat(mover, r); rec.out = T("cpDraw"); stat(a.side, "d"); stat(b.side, "d");
    } else { const [w, l] = sa > sb ? [a, b] : [b, a]; let n = Math.max(1, Math.round(diff / 2)); if (late.played) n = P.losses(w, l, r, n); loseUnits(l.army, n); stat(l.side, "lost", n); retreat(l, r);
      if (S.mp) armiesIn(r, l.side).forEach((x) => retreat(x, r)); // le altre armate di chi perde si ritirano con lui
      stat(w.side, "w"); stat(l.side, "l"); rec.out = T("cpWon", { w: w === a ? rec.a : rec.b, n, l: l === a ? rec.a : rec.b }); }
    [["a", a], ["b", b]].forEach(([k, x]) => { if (late[k]) { loseUnits(x.army, 2); stat(x.side, "lost", 2); rec.out += " · " + T("cpLateLoss", { a: fN(x.side) }); } });
    S.battles.push(rec); log(T("cpLogBattle", { r: rec.r, a: rec.a, b: rec.b, x: sa, y: sb })); if (sa === sb) P.after(a, b, true); else P.after(sa > sb ? a : b, sa > sb ? b : a); }
  function stat(f, k, n) { if (!S.mp) return; S.stats = S.stats || {}; const x = (S.stats[f] = S.stats[f] || {}); x[k] = (x[k] || 0) + (n == null ? 1 : n); }
  // ritirata: dove era prima, altrimenti in una regione vicina propria senza nemici; se non c'è, l'esercito è distrutto
  function retreat(x, r) { const ok = (n) => !armiesIn(n).some((b) => enemy(b.side, x.side)) && (owner(n) === x.side || n === x.from);
    const dest = x.from && ok(x.from) ? x.from : nbrs(S, r, "summer").find((n) => owner(n) === x.side && ok(n));
    if (dest) x.region = dest; else { x.army.corps.forEach((c) => (c.units = [])); log(T("cpLogDestroyed", { a: armyName(x) })); } x.from = null; }
  function winner() { const th = THEMES[S.theme]; for (const f of Object.keys(th.factions)) { const foe = other(S, f); if (owner(th.factions[foe].cap) === f) return f; if (!P.on() && !S.armies.some((a) => a.side === foe) && S.turn > 0) return f; }
    if (yearOf(S) > lastYear(S)) { const n = (f) => Object.values(S.owner).filter((x) => x === f).length; return n(S.me) >= n(S.bot) ? S.me : S.bot; } return null; }
  // primavera: si ricomprano le unità perse (al loro costo) negli eserciti riforniti; il computer fa lo stesso
  function lostUnits(a) { const out = []; a.base.corps.forEach((c, ci) => (c.units || []).forEach((u) => { const cur = (a.army.corps[ci].units || []).find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.join() === u.upgrades.join());
      const miss = u.qty - (cur ? cur.qty : 0); for (let i = 0; i < miss; i++) out.push({ ci, u }); })); return out; }
  function unitCost(a, ci, u) { const one = JSON.parse(JSON.stringify(a.army)); const c0 = cost(one); const c = one.corps[ci]; const cur = c.units.find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.join() === u.upgrades.join());
    if (cur) cur.qty++; else c.units.push({ slot: u.slot, item: u.item, qty: 1, upgrades: u.upgrades.slice() }); return Math.max(1, cost(one) - c0); }
  function buyBack(a, k) { const L = lostUnits(a)[k]; if (!L) return false; const p = unitCost(a, L.ci, L.u); if (!P.pay(a.side, P.unitBill(p))) return false;
    const c = a.army.corps[L.ci]; const cur = c.units.find((v) => v.slot === L.u.slot && v.item === L.u.item && v.upgrades.join() === L.u.upgrades.join());
    if (cur) cur.qty++; else c.units.push({ slot: L.u.slot, item: L.u.item, qty: 1, upgrades: L.u.upgrades.slice() }); return true; }
  function botSpend() { S.armies.filter((a) => a.side === S.bot && supplied(a)).forEach((a) => { let g = 0; while (lostUnits(a).length && buyBack(a, 0) && g++ < 30); });
    const th = THEMES[S.theme], cap = th.factions[S.bot].cap; if (owner(cap) !== S.bot) return; // con le risorse: finché ferro e cibo bastano a mantenerli
    for (let i = 0; i < (P.eco() ? 3 : 1); i++) { if (P.eco() && (S.armies.filter((a) => a.side === S.bot).length >= 9 || (i && P.makes(S.bot).f * 3 < P.eatsAll(S.bot) * 3 + P.eatsAll(S.bot, true))) || !P.pay(S.bot, P.bill({ t: "n" }))) return;
      S.armies.push(newArmyFor(S.bot, th.factions[S.bot].lists[0], 100, cap)); } }
  // ---------- informazioni sugli eserciti nemici ----------
  // la composizione di un esercito altrui resta nascosta finché non ci si combatte, oppure se un proprio esercito con gli scout
  // è a non più di 2 città di distanza
  const SCOUT_COST = 10, SCOUT_RANGE = 2;
  function cityDist(a, b, max) { if (a === b) return 0; const seen = new Set([a]); let q = [a], d = 0;
    while (q.length && d < max) { d++; const nx = []; for (const r of q) for (const n of nbrs(S, r, "summer")) { if (seen.has(n)) continue; if (n === b) return d; seen.add(n); nx.push(n); } q = nx; } return Infinity; }
  // known: composizione completa (esercito proprio, o già affrontato in battaglia); scouted: solo la stima degli scout
  const scoutRange = (x) => (x.scout === 2 ? 3 : SCOUT_RANGE);
  const known = (b, f) => b.side === f || mates(b.side, f) || (b.seenBy || []).includes(f);
  const scouted = (b, f) => b.hid ? !!b.rep : !known(b, f) && S.armies.some((x) => x.side === f && x.scout && cityDist(x.region, b.region, scoutRange(x)) <= scoutRange(x));
  // rapporto degli scout: quota di ogni tipo di truppa, arrotondata alla decina; niente numeri, punti o lista
  const SCOUT_TYPES = ["li", "mi", "hi", "lc", "mc", "hc", "el", "ch", "art"];
  function troopType(t) { t = String(t || ""); if (/^Light infantry/.test(t)) return "li"; if (/^Light (cavalry|camelry)/.test(t)) return "lc";
    if (/artillery$|artillery integrated|War wagon/.test(t) && !/^Elephant/.test(t)) return "art"; if (/^Elephant/.test(t)) return "el"; if (/chariot/i.test(t)) return "ch";
    if (/on foot|^(½ )?Heavy (swordsmen|spearmen)|^Pikemen|^Levy/.test(t)) return "hi"; if (/^Medium (cavalry|camelry|knight)/.test(t)) return "mc"; if (/^Heavy (cavalry|knight)|^Cataphract/.test(t)) return "hc"; return "mi"; }
  // scout esperti: al 5%; se il nemico ha i suoi scout: al 20%; false informazioni: le quote sono scambiate tra i tipi di truppa
  function scoutReport(a) { if (a.rep) return a.rep; const us = unitsOf(a.army), g = {}; us.forEach((u) => { const k = troopType(u.it && u.it.type); g[k] = (g[k] || 0) + 1; });
    const best = S.armies.some((x) => x.side === S.me && x.scout === 2 && cityDist(x.region, a.region, 3) <= 3); const st = a.scout && P.on() ? 20 : best ? 5 : 10;
    if (a.fake > S.turn) { const T6 = SCOUT_TYPES.slice(0, 6), v = T6.map((k) => g[k] || 0), h = 2 + ([...a.id].reduce((t, c) => t + c.charCodeAt(0), 0) % 3); T6.forEach((k, i) => (g[k] = v[(i + h) % 6])); }
    return SCOUT_TYPES.filter((k) => g[k]).map((k) => { const v = (100 * g[k]) / us.length; return { k, p: Math.round(v / st) * st }; }).sort((x, y) => y.p - x.p); }
  const pctTxt = (p) => (p ? `~${p}%` : T("cpScoutFew"));
  const scoutBars = (a) => `<p class="small"><b>🔭 ${T("cpScoutSees")}</b></p><ul class="cpscrep">${scoutReport(a).map((x) => `<li><span>${esc(T("cpTy_" + x.k))}</span><i><b style="width:${x.p || 4}%"></b></i><em>${pctTxt(x.p)}</em></li>`).join("")}</ul>`;
  const seeEach = (a, b) => { a.seenBy = [...new Set([...(a.seenBy || []), b.side])]; b.seenBy = [...new Set([...(b.seenBy || []), a.side])]; };
  // descrizione dell'esercito per chi guarda: completa se la conosce, altrimenti solo di chi è
  const armyFor = (a) => (known(a, S.me) ? `${armyName(a)} · ${nUnits(a.army)} ${T("unitsWord")}` : `${fN(a.side)} · ${T("cpArmyUnknown")}`);
  function compo(a) { const g = {}; unitsOf(a.army).forEach((u) => { const k = AP().troopName ? AP().troopName(u.it) || u.label : u.label; g[k] = (g[k] || 0) + 1; });
    return Object.entries(g).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n}× ${k}`).join(", "); }
  const armyName = (a) => `${fN(a.side)} · #${a.list} ${AP().listName(LISTS()[a.list])} (${cost(a.army)} pt)`;

  // ---------- interfaccia ----------
  function mapSvg() { const th = THEMES[S.theme], R = REG(S); const sA = SEL ? S.armies.find((a) => a.id === SEL) : null; const fl = SELF && P.fleets().find((x) => x.id === SELF); const reach = sA ? nextSteps(sA) : fl && canOrder() ? P.fleetReach(fl) : [];
    return citySvg(th, R, sA, reach); }

  // percorsi ordinati: una freccia per ogni passo
  const pathLines = (R) => S.armies.filter((a) => pathOf(a).length).map((a) => { const pts = [a.region, ...pathOf(a)].map((r) => `${R[r].x},${R[r].y}`).join(" ");
    return `<polyline class="cporder${a.id === SEL ? " sel" : ""}" points="${pts}" marker-end="url(#cpArrow)"/>`; }).join("");
  // mappa con la costa vera: le città sono i luoghi su cui si muovono gli eserciti
  // sfondo statico della carta in stile pergamena (calcolato una volta per tema): mare con le increspature lungo la costa,
  // terra, foreste, steppe, dune, fiumi, montagne, nomi dei mari, grana della carta
  // stemmi dei regni, disegnati come motivo sopra il colore della provincia
  const EMBL = {
    crescent: `<path d="M3,-6 A6.5,6.5 0 1 0 3,6 A5,5 0 1 1 3,-6Z"/>`, tanit: `<path d="M0,-1 L5,6 H-5Z M-5,-1.6 H5 v1.2 H-5Z"/><circle cx="0" cy="-4.2" r="2.3"/>`,
    cross: `<path d="M-1.3,-6 H1.3 V-1.3 H6 V1.3 H1.3 V6 H-1.3 V1.3 H-6 V-1.3 H-1.3Z"/>`, cross2: `<path d="M-1.1,-7 H1.1 V-4.4 H3.6 V-2.4 H1.1 V-.4 H5 V1.6 H1.1 V7 H-1.1 V1.6 H-5 V-.4 H-1.1 V-2.4 H-3.6 V-4.4 H-1.1Z"/>`,
    fleur: `<path d="M0,-7 C2.6,-4 2.6,-1 0,1.5 C-2.6,-1 -2.6,-4 0,-7Z M-1.2,1 C-3,-3 -7,-2 -6,1 C-5.4,3 -3,3 -1.2,1Z M1.2,1 C3,-3 7,-2 6,1 C5.4,3 3,3 1.2,1Z M-3.2,2.6 H3.2 V4 H-3.2Z M-1,4 H1 L1.8,7 H-1.8Z"/>`,
    eagle: `<path d="M0,-6 L1.6,-3.6 L7,-5 L4.6,-1.6 L6.4,.8 L2.6,.6 L1.8,4 L3.6,6.4 H-3.6 L-1.8,4 L-2.6,.6 L-6.4,.8 L-4.6,-1.6 L-7,-5 L-1.6,-3.6Z"/>`,
    lion: `<path d="M-7,4 V1 C-7,-2 -4,-3 -1,-3 L1,-5 C3,-6.5 6,-5 5.6,-2.6 L7,-1.6 L5.4,-.4 C5,1 4,1.6 3,1.6 V4 H1.2 V1.8 H-3 V4 H-4.8 V1.4 C-5.6,1.6 -6,2.4 -5.6,4Z M-7,1 C-8.4,-1 -7.6,-3.4 -6,-3.6"/>`,
    dragon: `<path d="M-7,3 C-5,-2 -1,-3 1,-1 L3,-5 L4.4,-2 L7,-3.6 L6,.4 C5,3 2,3.6 0,2.4 C-2,4.6 -5,5 -7,3Z M-3,-1 L-4.4,-5 L-1,-2.6Z"/>`,
    crown: `<path d="M-6,4 L-6,-3 L-3,.4 L0,-5 L3,.4 L6,-3 L6,4Z"/>`, star: `<path d="M0,-7 L1.3,-2.6 L5,-5 L2.6,-1.3 L7,0 L2.6,1.3 L5,5 L1.3,2.6 L0,7 L-1.3,2.6 L-5,5 L-2.6,1.3 L-7,0 L-2.6,-1.3 L-5,-5 L-1.3,-2.6Z"/>`,
    sun: `<circle r="2.6"/><path d="M0,-7 V-4 M0,7 V4 M-7,0 H-4 M7,0 H4 M-5,-5 L-3,-3 M5,5 L3,3 M-5,5 L-3,3 M5,-5 L3,-3" class="ln"/>`,
    laurel: `<path d="M0,6 C-7,4 -7,-3 -2.4,-6 M0,6 C7,4 7,-3 2.4,-6" class="ln"/><path d="M-5,2 l-2.4,-1 M-5.4,-1 l-2.4,-.4 M-4.4,-3.8 l-2,-1.4 M5,2 l2.4,-1 M5.4,-1 l2.4,-.4 M4.4,-3.8 l2,-1.4" class="ln"/>`,
    torc: `<path d="M-3.4,5 A6,6 0 1 1 3.4,5" class="ln w"/><circle cx="-3.6" cy="5.4" r="1.6"/><circle cx="3.6" cy="5.4" r="1.6"/>`,
    keys: `<path d="M-5,6 L3,-2 M5,6 L-3,-2" class="ln w"/><circle cx="4.4" cy="-3.6" r="2.2" class="ln"/><circle cx="-4.4" cy="-3.6" r="2.2" class="ln"/>`,
    ermine: `<path d="M0,-2 C-3,2 -3,5 -4,7 H4 C3,5 3,2 0,-2Z"/><circle cx="0" cy="-4.6" r="1.2"/><circle cx="-2.6" cy="-3" r="1.1"/><circle cx="2.6" cy="-3" r="1.1"/>`,
    horse: `<path d="M-6,5 V0 C-6,-2 -3,-3 0,-2.4 L2,-6 L5,-5 L6.4,-1.6 L4.4,-1 L3.4,0 V5 H1.8 V1.4 H-3.6 V5Z"/>`,
    knot: `<path d="M0,-6 C6,-6 6,0 0,0 C-6,0 -6,6 0,6 C6,6 6,0 0,0 C-6,0 -6,-6 0,-6Z" class="ln w"/>`,
    tower: `<path d="M-5,6 V-3 H-3 V-6 H-1 V-3 H1 V-6 H3 V-3 H5 V6Z"/>`, axe: `<path d="M-1,-7 H1 V7 H-1Z M1,-6 C6,-6 7,-1 1,0Z"/>`, boar: `<path d="M-7,3 C-7,-3 0,-5 4,-2 L7,-1 L5,2 L3,3 V5 H1.4 V3 H-3.4 V5 H-5 V3Z"/>` };
  const FAC_EMBL = { R: "eagle", C: "tanit", E: "lion", F: "fleur", N: "lion", L: "cross", I: "eagle" }; // contro il computer; "E" del 1066 usa il drago
  const MP_EMBL = ["eagle", "lion", "cross", "crescent", "fleur", "crown", "tower", "star"];
  const facEmbl = (f) => { if (S.mp) return MP_EMBL[Object.keys(S.factions).indexOf(f) % MP_EMBL.length]; return S.theme === "europe1066" && f === "E" ? "dragon" : FAC_EMBL[f] || "cross"; };
  const BG = {};
  function mapBg(th) { const M = th.map; const bk = M.w + "x" + M.h + M.nodes.length + S.theme + (T("cpLang") === "en" ? "e" : "i"); if (BG[bk]) return BG[bk];
    const W = M.w, H = M.h, en = T("cpLang") === "en";
    if (M.img) { const tt = M.title ? `<text x="${M.title[0]}" y="${M.title[1]}" text-anchor="middle" class="cptitle img" style="font-size:${M.title[2]}px">${esc(themeName(S.theme).toUpperCase())}</text>` : "";
      const tx = (M.texts || []).map(([it, e2, x, y, sz]) => `<text x="${x}" y="${y}" text-anchor="middle" class="cptitle img" style="font-size:${sz}px">${esc(en ? e2 : it)}</text>`).join("");
      const ss = (M.seas || []).map(([it, e2, x, y, big]) => `<text x="${x}" y="${y}" text-anchor="middle" class="cpseaname${big ? " big" : ""}">${esc(en ? e2 : it)}</text>`).join("");
      return (BG[bk] = { html: `<image href="${M.img}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`, over: tt + tx + ss, top: "" }); }
    const use = (id, pts, cls) => (pts || []).map(([x, y]) => `<use href="#${id}" x="${x}" y="${y}"${cls ? ` class="${cls}"` : ""}/>`).join("");
    // montagne: picchi lungo la linea della catena, con il versante in ombra
    // montagne: picchi con il versante in ombra (posizioni calcolate dal generatore, in fasce lungo le catene)
    const peaks = (M.mountains || []).map(([x, y, h]) => { const w = h * .9; return `<path class="cppk" d="M${x - w},${y + 2} L${x},${y - h} L${x + w},${y + 2}"/><path class="cppks" d="M${x},${y - h} L${(x + w * .32).toFixed(1)},${y + 2} M${(x + w * .34).toFixed(1)},${(y - h * .6).toFixed(1)} L${(x + w * .66).toFixed(1)},${y + 2}"/>`; }).join("");
    const K = Math.max(1, Math.max(W, H) / 1300);
    const seas = (M.seas || []).filter(([, , x, y, big]) => big || M.nodes.every((n) => Math.abs(n[2] - x) > 95 * K || Math.abs(n[3] - y) > 26 * K)).map(([it, enN, x, y, big]) => `<text x="${x}" y="${y}" text-anchor="middle" class="cpseaname${big ? " big" : ""}">${esc(en ? enN : it)}</text>`).join("");
    const ships = (M.ships || []).map(([x, y], i) => `<use href="#cpShip" transform="translate(${x} ${y}) scale(${(i % 2 ? -1.5 : 1.5) * K} ${1.5 * K})"/>`).join("");
    // rosa dei venti nell'angolo più libero dalle città
    const cr = 46 * K, corners = [[cr + 34 * K, cr + 60 * K], [W - cr - 34 * K, cr + 60 * K], [cr + 34 * K, H - cr - 34 * K], [W - cr - 34 * K, H - cr - 34 * K]];
    const free = (c) => Math.min(...M.nodes.map((n) => Math.hypot(n[2] - c[0], n[3] - c[1])));
    const cc = corners.sort((a, b) => free(b) - free(a))[0];
    const rose = `<g class="cprose" transform="translate(${cc[0]} ${cc[1]}) scale(${K})"><circle r="40" class="ring"/><circle r="30" class="ring thin"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path transform="rotate(${a})" d="M0,${a % 90 ? -30 : -44} L${a % 90 ? 4 : 6},-6 L0,0 Z" class="pt d"/><path transform="rotate(${a})" d="M0,${a % 90 ? -30 : -44} L${a % 90 ? -4 : -6},-6 L0,0 Z" class="pt l"/>`).join("")}<circle r="5" class="hub"/><text y="-48" text-anchor="middle" class="n">N</text></g>`;
    // cornice e cartiglio con il titolo
    const title = themeName(S.theme).toUpperCase(), bw = Math.min(W * .7, (title.length * 15 + 110) * K), bh = 34 * K, bx = (W - bw) / 2;
    const frame = `<rect x="${5 * K}" y="${5 * K}" width="${W - 10 * K}" height="${H - 10 * K}" class="cpframe" style="stroke-width:${10 * K}"/><rect x="${14 * K}" y="${14 * K}" width="${W - 28 * K}" height="${H - 28 * K}" class="cpframe2"/>
      <path class="cpbanner" d="M${bx},${6 * K} H${bx + bw} L${bx + bw - 14 * K},${6 * K + bh / 2} L${bx + bw},${6 * K + bh} H${bx} L${bx + 14 * K},${6 * K + bh / 2}Z"/><text x="${W / 2}" y="${6 * K + bh * .68}" text-anchor="middle" class="cptitle" style="font-size:${17 * K}px">${esc(title)}</text>`;
    const html = `<defs>
        <symbol id="cpTree" overflow="visible"><path d="M0,-7 L4.5,1 L-4.5,1Z M0,-3.5 L5.5,4 L-5.5,4Z" fill="#cfd7a8" stroke="#5c6b3a" stroke-width=".8"/><path d="M0,4 V6.5" stroke="#5b4326" stroke-width="1"/></symbol>
        <symbol id="cpDune" overflow="visible"><path d="M-7,2 Q-2,-4 3,1 Q5,-1 8,2" fill="none" stroke="#a8824a" stroke-width="1"/></symbol>
        <symbol id="cpGrass" overflow="visible"><path d="M-3,2 L-4,-3 M0,2 L0,-4 M3,2 L4,-3" stroke="#8a9a55" stroke-width="1" fill="none"/></symbol>
        <symbol id="cpShip" overflow="visible"><g fill="#efe2c2" stroke="#4a3320" stroke-width=".9" stroke-linejoin="round"><path d="M-12,3 Q-11,8 -6,8 H7 Q11,8 13,2 Z" fill="#8a5e36"/><path d="M0,3 V-13 M-6,3 V-8" fill="none"/><path d="M0,-12 Q8,-7 1,1 Z"/><path d="M-6,-8 Q-1,-4 -5,1 Z"/><path d="M0,-13 l4,-1.5 l-4,-1.5" fill="#a3262a"/></g><path d="M-15,10 q3,-2 6,0 t6,0 t6,0 t6,0" fill="none" stroke="#6f93a6" stroke-width=".9"/></symbol>
        <filter id="cpBlot" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .38  0 0 0 0 .16  0 0 0 .8 -.32"/></filter>
        <radialGradient id="cpVig" cx="50%" cy="50%" r="75%"><stop offset="70%" stop-color="#a8742c" stop-opacity="0"/><stop offset="100%" stop-color="#8a5a22" stop-opacity=".4"/></radialGradient>
        <clipPath id="cpLandClip"><path d="${M.land}"/></clipPath></defs>
      <rect width="${W}" height="${H}" class="cpsea2"/>
      <path class="cpripple r1" d="${M.land}"/><path class="cpripple r2" d="${M.land}"/>
      <path class="cpland2" d="${M.land}"/>`;
    const over = `<g clip-path="url(#cpLandClip)">${use("cpGrass", M.grass)}${use("cpTree", M.trees)}${use("cpDune", M.dunes)}</g>
      ${(M.rivers || []).map((d) => `<path class="cpriver" d="${d}"/>`).join("")}<g clip-path="url(#cpLandClip)">${peaks}</g>
      <path class="cpcoast" d="${M.land}"/>${(M.waves || []).map(([x, y]) => `<path class="cpwave" d="M${x - 9},${y} q3,-3 6,0 t6,0 t6,0"/>`).join("")}${ships}${seas}${rose}`;
    const top = `<rect width="${W}" height="${H}" filter="url(#cpBlot)" class="cpblot"/><rect width="${W}" height="${H}" fill="url(#cpVig)" class="cpvig"/>${frame}`;
    return (BG[M.w + "x" + M.h + M.nodes.length + S.theme + (en ? "e" : "i")] = { html, over, top }); }
  // mappa in stile pergamena: territori colorati del padrone di ogni città, strade, rotte, città e eserciti
  // tre simboli: torre = città di terra, ancora = città di mare, corona = capitale
  const GLYPH = { land: '<path d="M-4.5,4.5 V-1.5 H-3 V-4 H-1.2 V-1.5 H1.2 V-4 H3 V-1.5 H4.5 V4.5 H1.3 V1.5 H-1.3 V4.5Z" class="glyph"/>',
    sea: '<g class="anchor"><circle cy="-4" r="1.35"/><path d="M0,-2.6 V5 M-2.5,-1 H2.5 M-4.6,1 C-4.4,3.6 -2.4,5 0,5 C2.4,5 4.4,3.6 4.6,1"/></g>',
    cap: '<path d="M-5,3.9 L-5.4,-3 L-2.5,-.3 L0,-4.8 L2.5,-.3 L5.4,-3 L5,3.9Z" class="glyph crown"/>' };
  // pedina: fante (elmo, scudo, lancia) oppure cavaliere; stessa base per tutti
  const pawn = (col, cav, n) => `<ellipse class="sd" cx="2" cy="12" rx="13.5" ry="4.6"/><path class="bs" d="M-12.5,7.5 V10.5 A12.5,4.6 0 0 0 12.5,10.5 V7.5Z" fill="${col}"/><ellipse class="bs" cy="7.5" rx="12.5" ry="4.4" fill="${col}"/>${cav
    ? `<g class="fig"><path d="M-10,8 L-9,-1 C-9,-4.6 -5,-5.6 -1,-5 L3.4,-5.4 L6,-12 L8.6,-13.6 L9,-11.6 L12.4,-8.2 L11.2,-6 L8.2,-6.6 L7.2,-.4 L8.2,8 H5.2 L4.2,1.8 H-4.8 L-6.4,8Z"/><path d="M-4.2,-3.6 L-3.6,-12 H2 L3,-3.6Z" fill="${col}"/><circle cx="-.8" cy="-14.8" r="2.9"/><path class="hm" d="M-4.2,-14.6 a3.4,3.8 0 0 1 6.8,0Z"/><path class="sp" d="M5,-2 L-8,-19"/></g>`
    : `<g class="fig"><path class="sp" d="M8.6,8 V-17"/><path class="tip" d="M8.6,-21.5 L10.6,-16.5 H6.6Z"/><path d="M-4.6,8 L-3.8,-6 H5 L6.4,8Z" fill="${col}"/><circle cx=".6" cy="-9" r="3.4"/><path class="hm" d="M-3.4,-8.8 a4,4.4 0 0 1 8,0Z"/><path d="M-3,-12.6 C-1.4,-17.6 4,-17.4 5.4,-11.6 C3,-13.8 0,-13.8 -3,-12.6Z" fill="${col}"/><path class="shd" d="M-9.4,-5.6 C-6.4,-5 -4.2,-5.8 -2.6,-6.8 C-1,-5.8 1.2,-5 4.2,-5.6 C4.2,.6 1.8,4.4 -2.6,6.8 C-7,4.4 -9.4,.6 -9.4,-5.6Z"/><circle cx="-2.6" cy="-.6" r="2.3" fill="${col}"/></g>`}<rect class="pl" x="-8.5" y="6.6" width="17" height="10" rx="3"/><text y="14.6" text-anchor="middle" class="cpnum">${n}</text>`;
  const markKind = (r) => (isCap(S, r.id) ? "cap" : r.port ? "sea" : "land");
  // legenda: ogni simbolo è un pulsante, toccandolo si legge la regola
  let LEGK = null, LEGO = true; try { LEGO = localStorage.getItem("adlg-cpleg") !== "0"; } catch (e) { /* resta aperta */ }
  const legIcon = (k) => { const sv = (x) => `<svg viewBox="-9.5 -9.5 19 19" aria-hidden="true">${x}</svg>`, tx = (t) => sv(`<text y="5" text-anchor="middle" class="e">${t}</text>`);
    switch (k) { case "land": case "sea": case "cap": return sv(`<g class="cptown free ${k}"><circle r="8" fill="#f3e7c8" class="disc"/>${GLYPH[k]}</g>`);
      case "river": return sv(`<g class="cpbridge">${P.BRIDGE}</g>`); case "mud": return sv('<text y="6" text-anchor="middle" class="m">≈</text>'); case "wall": return sv('<circle r="7.6" class="cpwall" style="stroke-width:2.4;stroke-dasharray:3 1.6"/>');
      case "lane": return sv('<path d="M-9,4 Q0,-7 9,4" class="lane"/>'); case "army": return `<svg viewBox="-14 -22 28 40" aria-hidden="true"><g class="cptok">${pawn("#a3231b", false, "12")}</g></svg>`;
      case "fleet": return sv('<g class="cpship"><path class="hull" d="M-8,2 H8 L5.4,7 H-5.4Z"/><path class="mast" d="M0,2 V-9"/><path class="sail" d="M.8,-8.6 C7,-7 7,-2 .8,.4Z M-.8,-8.6 C-5,-6 -5,-2 -.8,.4Z" fill="#a3231b"/></g>');
      case "siege": return tx("🔥"); case "scout": return tx("🔭"); default: return tx(P.ICON[k] || ""); } };
  const legBox = () => (LEGK ? `<b>${esc(P.tx("y_" + LEGK))}</b> ${esc(P.symRule(LEGK))}` : "");
  const markLegend = () => `<details class="cphelp cpleg"${LEGO ? " open" : ""}><summary>${P.tx("legT")}</summary><div class="cpmarks">${P.symList().map((k) => `<button type="button" data-cpleg="${k}" aria-pressed="${LEGK === k}">${legIcon(k)}${esc(P.tx("y_" + k))}</button>`).join("")}</div><p class="small cplegr" role="status"${LEGK ? "" : " hidden"}>${legBox()}</p></details>`;
  const bindLegend = (host) => { const d = host.querySelector(".cpleg"); if (!d) return; d.ontoggle = () => { LEGO = d.open; try { localStorage.setItem("adlg-cpleg", LEGO ? "1" : "0"); } catch (e) { /* vale fino alla chiusura */ } }; const q = d.querySelector(".cplegr");
    d.querySelectorAll("[data-cpleg]").forEach((b) => (b.onclick = () => { LEGK = LEGK === b.dataset.cpleg ? null : b.dataset.cpleg; d.querySelectorAll("[data-cpleg]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.cpleg === LEGK)); q.hidden = !LEGK; q.innerHTML = legBox(); })); };
  // UPP = unità della mappa per pixel dello schermo, MARK = raggio dei segnalini in pixel: i segnalini hanno la misura giusta a ogni ingrandimento
  function citySvg(th, R, sA, reach) { const M = th.map, W = M.w, H = M.h; const bg = mapBg(th); const K = (MARK * UPP) / 8.8; const px = (n) => (n * UPP).toFixed(2);
    const ids = M.nodes.map((n) => n[0]);
    // la zona da toccare non arriva oltre metà strada dalla città più vicina: così non si prende quella accanto
    const NN = (M.nn = M.nn || Object.fromEntries(M.nodes.map((a) => [a[0], Math.min(...M.nodes.map((b) => (a === b ? 1e9 : Math.hypot(a[2] - b[2], a[3] - b[3]))))])));
    // ogni territorio prende il colore di chi tiene la città
    const terr = (M.cells || []).map((pts, i) => { const f = owner(ids[i]); if (!pts) return ""; const tint = ((M.embl || [])[i] || [0, "#c9b48a"])[1];
      return `<path class="cpcell${f ? " own" : ""}" d="${pts}" style="fill:${f ? facs(S)[f].color : M.img ? "transparent" : tint}"/>`; }).join("");
    const geo = (i) => { const [a, b, sea, via] = th.edges[i]; return (sea ? M.routes && M.routes[i] : M.roads && M.roads[i]) || `M${R[a].x},${R[a].y} ${(sea && via ? via : []).map((p) => `L${p[0]},${p[1]}`).join(" ")} L${R[b].x},${R[b].y}`; };
    const between = (a, b) => { const hit = th.edges.map((e, i) => ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a) ? i : -1)).filter((i) => i >= 0); return hit.length ? hit.find((i) => !th.edges[i][2]) ?? hit[0] : -1; };
    const edges = th.edges.map((e, i) => (e[2] ? `<path class="cpedge sea" d="${geo(i)}"/>` : `<path class="cproad a" d="${geo(i)}"/><path class="cproad b" d="${geo(i)}"/>`)).join("");
    const path = sA ? [sA.region, ...pathOf(sA)] : [], end = path[path.length - 1];
    // con un esercito scelto si accendono le strade verso le città raggiungibili; gli ordini già dati restano segnati col colore dell'esercito
    const lit = (sA ? reach : []).map((r) => between(end, r)).filter((i) => i >= 0).map((i) => `<path class="cplit" d="${geo(i)}"/>`).join("");
    const goal = (r, col, cls) => `<circle class="cpgoal ${cls}" cx="${R[r].x}" cy="${R[r].y}" r="${14.5 * K}" style="stroke:${col}"/>`;
    const ordL = S.armies.filter((a) => pathOf(a).length).map((a) => { const w = [a.region, ...pathOf(a)], col = facs(S)[a.side].color;
      return w.slice(1).map((r, i) => between(w[i], r)).filter((i) => i >= 0).map((i) => `<path class="cporder o1" d="${geo(i)}"/><path class="cporder o2" style="stroke:${col}" d="${geo(i)}"/>`).join("") + goal(w[w.length - 1], col, "to"); }).join("");
    // le città raggiungibili si disegnano sopra le pedine, così si possono sempre cliccare
    const regs = (top) => Object.values(R).filter((r) => reach.includes(r.id) === top).map((r) => { const f = owner(r.id), col = f ? facs(S)[f].color : "#f3e7c8"; const cap = isCap(S, r.id); const here = PICK === r.id || (sA && sA.region === r.id), go = reach.includes(r.id);
      const mark = `<g transform="translate(${r.x} ${r.y}) scale(${K * (cap ? 1.35 : 1.1)})" class="cptown ${markKind(r)}${f ? "" : " free"}"><circle r="8" fill="${col}" class="disc"/>${GLYPH[markKind(r)]}</g>`;
      return `<g class="cpreg cpcity${INFO === r.id ? " info" : ""}${go ? " reach" : ""}${path.includes(r.id) ? " onpath" : ""}${here ? " here" : ""}" data-cpreg="${r.id}">
        <circle class="cphit" cx="${r.x}" cy="${r.y}" r="${Math.min(Math.max(15 * K, 13 * UPP), Math.max(NN[r.id] * .52, 6.5 * K))}"/>${go ? `<circle class="cpring" cx="${r.x}" cy="${r.y}" r="${13.5 * K}"/>` : ""}${here ? `<circle class="cphere" cx="${r.x}" cy="${r.y}" r="${13 * K}"/>` : ""}${mark}
        ${r.mud && season(S) === "autumn" ? `<g class="cpmudg" data-cpsy="mud" data-cpr="${r.id}" data-x="${r.x - 15 * K}" data-y="${r.y - 2 * K}"><circle class="hit" cx="${r.x - 16 * K}" cy="${r.y - 2 * K}" r="${8 * K}"/><text x="${r.x - 15 * K}" y="${r.y + 2 * K}" text-anchor="middle" class="cpmud">≈</text></g>` : ""}</g>`; }).join("");
    // pedina dell'esercito: fante o cavaliere sulla base del colore del giocatore, con il numero di unità («?» se la composizione non è nota)
    const toks = S.armies.map((a) => { const R0 = R[a.region]; const same = armiesIn(a.region); const i = same.indexOf(a), n = same.length; const st = n > 3 ? 54 / (n - 1) : 27; const x = R0.x + (i - (n - 1) / 2) * st * K, y = R0.y - 25 * K;
      const mine = a.side === S.me && !a.fresh; const kn = known(a, S.me), sc = scouted(a, S.me);
      return `<g class="cptok${mine ? " mine" : ""}${SEL === a.id ? " sel" : ""}${kn ? "" : " unk"}${sc ? " scd" : ""}${pathOf(a).length ? " sent" : ""}" ${mine ? `data-cparmy="${a.id}"` : `data-cpfoe="${a.id}"`} data-cpat="${a.region}" transform="translate(${x} ${y}) scale(${K})">${pawn(facs(S)[a.side].color, kn && moveRange(a.army) === 2, kn ? nUnits(a.army) : sc ? "%" : "?")}${a.scout && a.side === S.me ? `<text x="-9" y="-9" text-anchor="middle" class="cpsco">🔭</text>` : ""}${pathOf(a).length ? `<g class="cpok" transform="translate(9 -10)"><circle r="4.4"/><path d="M-2,0 L-.5,1.8 L2.2,-1.6"/></g>` : ""}</g>`; }).join("");
    // ultimi spostamenti degli avversari: una scia tratteggiata dalla città di partenza
    const trails = S.armies.filter((a) => a.side !== S.me && Array.isArray(a.trail) && a.trail[a.trail.length - 1] === a.region).map((a) => a.trail.slice(1).map((r, i) => between(a.trail[i], r)).filter((i) => i >= 0).map((i) => `<path class="cptrail" style="stroke:${facs(S)[a.side].color}" d="${geo(i)}"/>`).join("")).join("");
    return `<svg class="cpmap cpgeo cpparch${M.img ? " cpimg" : ""}${reach.length ? " cppick" : ""}" viewBox="0 0 ${W} ${H}" style="--px:${px(1)}px;--cpk:${K.toFixed(3)};width:${(W / UPP).toFixed(1)}px" role="img" aria-label="${esc(themeName(S.theme))}">${bg.html}
      <g${M.img ? "" : ` clip-path="url(#cpLandClip)"`}>${terr}</g>${bg.over}${edges}${trails}${lit}${ordL}${bg.top}${regs(false)}${P.marks(R, K, SELF)}${toks}${regs(true)}</svg>`; }

  function cityCard(id) { const R = REG(S), c = R[id], f = owner(id), kind = cityKind(S, c) || "city"; const arm = armiesIn(id);
    return `<b>${isCap(S, id) ? "👑 " : ""}${esc(c.name)}</b>${c.cityName && c.cityName !== c.name ? ` <span class="mut">(${esc(c.cityName)})</span>` : ""}
          <p class="cpinc">💰 <span class="lb">${T("cpIncomeL")}: </span><b>${P.blocked(id, f) ? 0 : coinsNow(id)}</b> <span class="lb">${T("cpGold")}</span></p>
          <p class="small">${esc(T("cpCity_" + kind))}${c.port ? " · ⚓ " + esc(T("cpPort")) : ""} · ${esc(T("cpTerr_" + c.terrain))}${c.mud ? " · ≈ " + esc(T("cpMud")) : ""}</p>
          <p class="small">${T("cpOwnerL")}: ${f ? `<i class="cpdot" style="background:${facs(S)[f].color}"></i> ${esc(fN(f))}` : esc(T("cpNeutral"))}</p>${P.cardHtml(id)}${arm.slice(0, 4).map((a) => `<p class="small">⚔ ${esc(fN(a.side))}: ${known(a, S.me) ? `${nUnits(a.army)} ${T("unitsWord")}, ${cost(a.army)} pt` : scouted(a, S.me) ? "" : esc(T("cpArmyUnknown"))}</p>${scouted(a, S.me) ? scoutBars(a) : ""}`).join("")}`; }
  // riquadro sopra la mappa: come si gioca (all'inizio) oppure che cosa è successo nel turno appena chiuso e che cosa si può fare adesso
  // battaglia da risolvere: chi combatte, i vantaggi, la previsione; si gioca nella Sfida o la risolve il computer
  const fieldTxt = (r) => { const g = regionOf(r); return T("cpField", { r: `<b>${esc(T("reg_" + g))}</b>`, t: esc(SF().mandOf(g)) }); };
  function fightBox() { const f = !S.mp && S.phase === "fight" && S.fight; if (!f) return ""; const a = S.armies.find((x) => x.id === f.a), b = S.armies.find((x) => x.id === f.b); if (!a || !b) return "";
    const av = (x, y) => { const L = P.advs(x, y, f.r); return L.length ? L.map((q) => `${esc(P.tx(q.k))} ${q.v > 0 ? "+" : ""}${q.v}`).join(", ") : "—"; };
    return `<div class="cpnews" role="dialog" aria-label="${esc(T("cpFightTitle"))}"><h4>⚔ ${T("cpFightTitle")}: ${esc(REG(S)[f.r].name)}</h4>
      <div class="cpvs"><div><i style="background:${facs(S)[a.side].color}"></i><b>${esc(fN(a.side))}</b><br>${nUnits(a.army)} ${T("unitsWord")} · ${cost(a.army)} pt<br><small>${av(a, b)}</small></div><span>vs</span>
        <div><i style="background:${facs(S)[b.side].color}"></i><b>${esc(fN(b.side))}</b><br>${known(b, S.me) ? `${nUnits(b.army)} ${T("unitsWord")} · ${cost(b.army)} pt` : esc(T("cpArmyUnknown"))}<br><small>${av(b, a)}</small></div></div>
      <p class="small">📍 ${fieldTxt(f.r)}</p><p class="cpfcr">🎲 ${esc(P.fcText(a, b, f.r))}</p>
      <button type="button" class="pri" id="cpFPlay">⚔ ${T("cpFightPlay")}</button><button type="button" id="cpFAuto">⚡ ${T("cpFightAuto")}</button><button type="button" class="lnk" id="cpFAll">${T("cpFightAll")}</button></div>`; }
  function newsBox() { const n = S.news; if (!n || S.mp) return "";
    return `<div class="cpnews" role="dialog" aria-label="${esc(T(n.intro ? "cpHowTitle" : "cpNewsTitle"))}"><h4>${n.intro ? "📜 " + T("cpHowTitle") : "📯 " + T("cpNewsTitle") + ": " + esc(n.t)}</h4>
      ${n.intro ? `<ol>${[1, 2, 3, 4].map((k) => `<li>${T("cpHow" + k)}</li>`).join("")}</ol>` : `<ul>${(n.lines.length ? n.lines : [T("cpNewsNone")]).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`}
      ${S.phase === "over" ? "" : `<p class="now"><span class="badge cpseason cp-${season(S)}">${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}</span> ${T("cpSeasonHelp_" + season(S)).replace(/^[^:]*: */, "").replace(/^./, (c) => c.toUpperCase())}</p>`}
      <button type="button" class="pri" id="cpNewsX">${T("cpContinue")}</button></div>`; }

  // lo schermo intero si chiude con Esc e quando si lascia la pagina della campagna
  const fullOff = () => { if (!FULL) return; FULL = false; document.documentElement.classList.remove("cpfull"); };
  window.addEventListener("hashchange", () => { REALM = false; ROPEN = {}; document.documentElement.classList.remove("cpropen"); }); window.addEventListener("hashchange", fullOff); window.addEventListener("keydown", (e) => { if (e.key === "Escape" && FULL) { fullOff(); render(); } });
  function seasonHelp() { return `<details class="cphelp"><summary>${T("cpSeasonRules")}</summary><p class="small">${T("cpSeasonHelp_" + season(S))}</p><p class="small">${T("cpCoinsLegend", COINS)}</p></details>${THEMES[S.theme].map ? markLegend() : ""}`; }

  function renderSetup(host) {
    const th = THEMES[SETUP.theme]; if (!SETUP.side || !th.factions[SETUP.side]) SETUP.side = Object.keys(th.factions)[0];
    host.insertAdjacentHTML("beforeend", `<div class="card cpsetup"><h3>🗺 ${T("cpNew")}</h3><p class="mut">${T("cpIntro")}</p>
      <p class="cpgstart"><button type="button" id="cpGuideGo">🎓 ${T("cpGuide")}</button> <span class="mut small">${T("cpGuideHelp")}</span></p>
      <div class="row wrapr"><label>${T("cpThemeL")} <select id="cpTheme">${Object.keys(THEMES).map((k) => `<option value="${k}"${k === SETUP.theme ? " selected" : ""}>${esc(themeName(k))} (${yTxt(THEMES[k].years[0])} – ${yTxt(THEMES[k].years[1])})</option>`).join("")}</select></label>
        <label>${T("cpSideL")} <select id="cpSide">${Object.keys(th.factions).map((f) => `<option value="${f}"${f === SETUP.side ? " selected" : ""}>${esc(facName(SETUP.theme, f))} (#${th.factions[f].lists.join(", #")})</option>`).join("")}</select></label>
        <label>${T("cpBudgetL")} <select id="cpBudget">${[200, 400, 600, 800].map((p) => `<option${p === SETUP.budget ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpYearsL")} <select id="cpYears"><option value="">${T("cpYearsAll")}</option>${DURATIONS.map((n) => `<option value="${n}"${n === SETUP.years ? " selected" : ""}>${yrs(n)}</option>`).join("")}</select></label></div>
      <div class="row wrapr"><label>${T("cpDiffL")} <select id="cpDiff">${[1, 2, 3].map((n) => `<option value="${n}"${n === (SETUP.diff || 2) ? " selected" : ""}>${T("cpDiff" + n)}</option>`).join("")}</select></label>
        <label><input type="checkbox" id="cpPlus"${SETUP.plus !== false ? " checked" : ""}> ${T("cpPlusL")}</label><label><input type="checkbox" id="cpEco"${SETUP.eco && SETUP.plus !== false ? " checked" : ""}> ${T("cpEcoL")}</label><label><input type="checkbox" id="cpEvents"${SETUP.events !== false ? " checked" : ""}> ${T("cpEventsL")}</label><label><input type="checkbox" id="cpAutoB"${SETUP.auto ? " checked" : ""}> ${T("cpAutoL")}</label></div>
      <p class="mut small">${T("cpRulesShort")}</p>
      <p><button type="button" class="pri" id="cpStart">▶ ${T("cpStart")}</button></p></div>`);
    host.querySelector("#cpGuideGo").onclick = () => { startGuide(); render(); };
    host.querySelector("#cpTheme").onchange = (e) => { SETUP.theme = e.target.value; SETUP.side = null; render(); };
    host.querySelector("#cpSide").onchange = (e) => { SETUP.side = e.target.value; };
    host.querySelector("#cpBudget").onchange = (e) => { SETUP.budget = +e.target.value; };
    host.querySelector("#cpDiff").onchange = (e) => { SETUP.diff = +e.target.value; }; [["#cpPlus", "plus"], ["#cpEco", "eco"], ["#cpEvents", "events"], ["#cpAutoB", "auto"]].forEach(([q, k]) => (host.querySelector(q).onchange = (e) => { SETUP[k] = e.target.checked; if (k === "eco" && SETUP.eco) { SETUP.plus = true; host.querySelector("#cpPlus").checked = true; } if (k === "plus" && !SETUP.plus) { SETUP.eco = false; host.querySelector("#cpEco").checked = false; } }));
    host.querySelector("#cpYears").onchange = (e) => { SETUP.years = e.target.value ? +e.target.value : null; };
    host.querySelector("#cpStart").onclick = () => { if (S && S.phase !== "over" && !confirm(T("cpReplaceQ"))) return; startCampaign(); render(); };
  }

  // costruzione degli eserciti: si distribuiscono i punti in uno o più eserciti (100 o 200 punti), generati o presi dalle proprie liste
  function renderBuild(host) { const th = THEMES[S.theme], f = th.factions[S.me]; const cities = th.regions.filter((r) => r[5] === S.me && r[6]).map((r) => r[0]); const R = REG(S);
    const mineL = (AP().session && window.__CP_MINE) || [];
    host.insertAdjacentHTML("beforeend", `<div class="card"><h3>⚔ ${T("cpBuildTitle")}</h3><p>${T("cpBuildLeft", { n: S.left, t: S.budget })}</p>
      ${S.left >= 100 ? `<p><button type="button" class="pri" id="cpQuick">⚡ ${T("cpQuick")}</button> <span class="mut small">${T("cpQuickHelp")}</span></p>` : ""}
      <div class="row wrapr"><label>${T("cpArmyList")} <select id="cpBL">${f.lists.map((id) => `<option value="${id}">#${id} ${esc(AP().listName(LISTS()[id]))}</option>`).join("")}</select></label>
        <label>${T("cpArmyPts")} <select id="cpBP">${[100, 200].filter((p) => p <= S.left).map((p) => `<option${p === 200 ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpArmyWhere")} <select id="cpBW">${cities.map((c) => `<option value="${c}">${esc(R[c].name)}</option>`).join("")}</select></label>
        <label>${T("cpArmyFrom")} <select id="cpBF"><option value="">🎲 ${T("cpArmyAuto")}</option>${mineL.filter((m) => f.lists.includes(m.list_id)).map((m) => `<option value="${m.id}">📋 ${esc(m.name)} (${m.total}/${m.points})</option>`).join("")}</select></label>
        <label title="${esc(T("cpScoutHelp"))}"><input type="checkbox" id="cpBS"> 🔭 ${T("cpScoutL", { p: SCOUT_COST })}</label>
        <button type="button" id="cpBAdd"${S.left >= 100 ? "" : " disabled"}>➕ ${T("cpArmyAdd")}</button></div>
      <p class="mut small">🔭 ${T("cpScoutHelp")}</p>
      <ul class="cparmies">${S.armies.filter((a) => a.side === S.me).map((a) => `<li>${esc(armyName(a))}${a.scout ? " · 🔭" : ""} · ${esc(R[a.region].name)} <button type="button" class="lnk" data-cpdel="${a.id}">✕</button></li>`).join("") || `<li class="mut">${T("cpNoArmies")}</li>`}</ul>
      <p><button type="button" class="pri" id="cpBGo"${S.armies.some((a) => a.side === S.me) ? "" : " disabled"}>▶ ${T("cpBegin")}</button></p></div>`);
    host.querySelector("#cpBAdd").onclick = async () => { const list = +host.querySelector("#cpBL").value, pts = +host.querySelector("#cpBP").value, where = host.querySelector("#cpBW").value, from = host.querySelector("#cpBF").value;
      const sc = host.querySelector("#cpBS").checked ? SCOUT_COST : 0;
      let a; if (from) { const { data } = await AP().sb.from("armylists").select("data,points,total,list_id").eq("id", from).maybeSingle(); if (!data) return;
        const ar = JSON.parse(JSON.stringify(data.data.army || data.data)); const c = cost(ar); if (c + sc > S.left) return AP().toast(T("cpTooMuch", { n: c + sc, l: S.left }));
        a = { id: "a" + Date.now().toString(36), side: S.me, region: where, army: ar, base: JSON.parse(JSON.stringify(ar)), points: ar.points, list: ar.list, order: null, from: null }; S.left -= ar.points; }
      else { if (pts + sc > S.left) return AP().toast(T("cpTooMuch", { n: pts + sc, l: S.left })); a = newArmyFor(S.me, list, pts, where); S.left -= pts; }
      if (sc) { a.scout = true; S.left -= sc; } S.armies.push(a); save(S); render(); };
    host.querySelectorAll("[data-cpdel]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpdel); S.left += a.points + (a.scout ? SCOUT_COST : 0); S.armies = S.armies.filter((x) => x !== a); save(S); render(); }));
    const begin = () => { S.phase = "play"; S.snap = []; S.film = []; snap(); S.news = { intro: true }; SEL = null; save(S); render(); };
    host.querySelector("#cpBGo").onclick = begin;
    const qk = host.querySelector("#cpQuick"); if (qk) qk.onclick = () => { while (S.left >= 100) { const p = S.left >= 200 ? 200 : 100; S.armies.push(newArmyFor(S.me, f.lists[0], p, f.cap)); S.left -= p; } begin(); };
  }

  // diario illustrato: andamento delle città, una mappa per anno e la cronaca; si stampa o si salva in PDF
  function openDiary() { const th = THEMES[S.theme], M = th.map, F = FX(), ids = CX(), y0 = S.y0 != null ? S.y0 : th.years[0]; const sn = S.snap || []; const yr = (t) => y0 + Math.floor(t / 4);
    const mapAt = (str) => `<svg viewBox="0 0 ${M.w} ${M.h}">${M.img ? `<image href="${M.img}" width="${M.w}" height="${M.h}" preserveAspectRatio="none"/>` : `<rect width="${M.w}" height="${M.h}" fill="#c6d7da"/><path d="${M.land}" fill="#f4e8c8"/>`}${(M.cells || []).map((d, i) => { const k = ids.indexOf(M.nodes[i][0]), f = F[+str[k]]; return d && str[k] !== "-" && f ? `<path d="${d}" fill="${facs(S)[f].color}" fill-opacity=".55" stroke="#fff6dc" stroke-width="${M.w / 900}"/>` : ""; }).join("")}${M.nodes.map((n) => { const c = str[ids.indexOf(n[0])], f = c !== "-" && F[+c]; return `<circle cx="${n[2]}" cy="${n[3]}" r="${M.w / 190}" fill="${f ? facs(S)[f].color : "#fff8e2"}" stroke="#1f150a" stroke-width="${M.w / 1100}"/>`; }).join("")}</svg>`;
    const cnt = sn.map(([t, str]) => F.map((_, i) => [...str].filter((c) => c === String(i)).length)), mx = Math.max(4, ...cnt.flat()), W = 640, H = 150, X = (i) => 30 + (i * (W - 40)) / Math.max(1, sn.length - 1), Y = (v) => H - 20 - (v * (H - 34)) / mx;
    const chart = sn.length > 1 ? `<svg viewBox="0 0 ${W} ${H}" class="cpdch"><path d="M30,8 V${H - 20} H${W - 8}" fill="none" stroke="#8a6a3a"/><text x="4" y="16" font-size="11">${mx}</text><text x="12" y="${H - 18}" font-size="11">0</text>${F.map((f, k) => `<polyline points="${cnt.map((c, i) => `${X(i).toFixed(1)},${Y(c[k]).toFixed(1)}`).join(" ")}" fill="none" stroke="${facs(S)[f].color}" stroke-width="3"/>`).join("")}</svg>` : "";
    const byY = {}; (S.dia || []).forEach((l) => { const i = l.indexOf(": "), d = l.slice(0, i), y = d.replace(/^\S+ /, ""); (byY[y] = byY[y] || []).push([d.split(" ")[0], l.slice(i + 2)]); });
    const snY = {}; sn.forEach(([t, str]) => (snY[yTxt(yr(Math.max(0, t - 1)))] = str));
    const el = document.createElement("div"); el.className = "cpdiary"; el.innerHTML = `<div class="cpdbar noprint"><button type="button" class="pri" data-d="p">🖨 ${T("cpDiaryPrint")}</button><button type="button" data-d="x">✕ ${T("cpDesel")}</button></div>
      <article><h1>${esc(S.mp ? MP.c.name : themeName(S.theme))}</h1><p>${esc(themeName(S.theme))} · ${yTxt(y0)} – ${yTxt(yearOf(S))}</p><p class="cplegend">${F.map((f) => `<span class="cpfac"><i style="background:${facs(S)[f].color}"></i>${esc(fN(f))}</span>`).join(" ")}</p>
      ${S.phase === "over" && S.win ? `<p class="cpdw">👑 ${esc(T("cpLogWin", { f: fN(S.win) }))}</p>` : ""}${chart ? `<h2>${T("cpDiaryCities")}</h2>${chart}` : ""}
      ${Object.entries(byY).map(([y, L]) => `<section><h2>${esc(y)}</h2>${snY[y] ? `<div class="cpdmap">${mapAt(snY[y])}</div>` : ""}<ul>${L.map(([s1, t]) => `<li><b>${esc(s1)}.</b> ${esc(t)}</li>`).join("")}</ul></section>`).join("")}</article>`;
    document.body.appendChild(el); document.documentElement.classList.add("cpdopen"); const off = () => { el.remove(); document.documentElement.classList.remove("cpdopen"); window.removeEventListener("hashchange", off); }; window.addEventListener("hashchange", off);
    el.querySelector('[data-d="x"]').onclick = off; el.querySelector('[data-d="p"]').onclick = () => window.print(); }
  const buyBtn = (a, L) => `<button type="button" data-cpbuy="${a.id}">🛒 ${P.eco() ? `${T("cpBuyOne1")} ${P.billTxt(P.unitBill(unitCost(a, L[0].ci, L[0].u)))}` : T("cpBuyOne", { p: unitCost(a, L[0].ci, L[0].u) })}${L.length > 1 ? ` (${L.length})` : ""}</button>`;
  // ---------- replay: la campagna turno per turno sulla mappa, disegnata su un canvas (così si può salvare anche come video) ----------
  const stateNow = () => S;
  async function openReplay(V) { const S = V ? V.s : stateNow(), inl = !!(V && V.host), th = THEMES[S.theme], M = th.map, F = V ? V.F : FX(), C = V ? V.C : CX(), col = V ? V.colors : F.map((f) => facs(S)[f].color), nmF = V ? V.names : F.map((f) => fN(f)), sn = S.snap || [], fm = Object.fromEntries((S.film || []).map((x) => [x.t, x])), y0 = S.y0 != null ? S.y0 : th.years[0];
    if (!M || (!V && sn.length < 2)) return AP().toast(T("cpReplayNo")); const pos = Object.fromEntries(M.nodes.map((n) => [n[0], [n[2], n[3]]])), P0 = C.map((r) => pos[r]), ttl = V ? V.title : S.mp ? MP.c.name : themeName(S.theme);
    const el = document.createElement("div"); el.className = inl ? "cpreplay cprin" : "cpdiary cpreplay"; el.setAttribute("role", inl ? "group" : "dialog"); el.setAttribute("aria-label", T("cpReplay"));
    const rec = typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
    el.innerHTML = `${inl ? "" : `<div class="cprbar"><h3>🎬 ${esc(ttl)}</h3><button type="button" data-v="x">✕ ${T("cpDesel")}</button></div>`}<canvas role="img" aria-label="${esc(ttl)}"></canvas>
      <div class="cprctl"><button type="button" class="pri" data-v="p" aria-label="${esc(T("cpRpPlay"))}">▶</button><input type="range" min="0" max="${sn.length - 1}" step="1" value="0" aria-label="${esc(T("cpRpTurn"))}"><select data-v="s" aria-label="${esc(T("cpRpSpeed"))}"><option value="0.5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>${rec ? `<button type="button" data-v="r">⬇ ${T("cpRpVideo")}</button>` : ""}</div><ul class="cprnews"></ul>`;
    if (inl) V.host.appendChild(el); else { document.body.appendChild(el); document.documentElement.classList.add("cpdopen"); }
    const cv = el.querySelector("canvas"), g = cv.getContext("2d"), W = 1280, k = W / M.w, HB = 84, H = Math.round(M.h * k / 2) * 2 + HB; cv.width = W; cv.height = H; const p2 = (d) => new Path2D(d);
    const cells = (M.cells || []).map((d) => d && p2(d)), roads = (M.roads || []).filter(Boolean).map(p2), routes = (M.routes || []).filter(Boolean).map(p2), land = M.land && p2(M.land), cIx = M.nodes.map((n) => C.indexOf(n[0])), caps = new Set(V ? V.caps : F.map((f) => C.indexOf(facs(S)[f].cap)));
    let img = null; if (M.img) { img = new Image(); img.src = M.img; try { await img.decode(); } catch (e) { img = null; } } if (!el.isConnected) return;
    // sfondo fisso, disegnato una volta sola
    const bg = document.createElement("canvas"); bg.width = W; bg.height = H - HB; { const b = bg.getContext("2d"); b.scale(k, k); if (img) b.drawImage(img, 0, 0, M.w, M.h); else { b.fillStyle = "#c6d7da"; b.fillRect(0, 0, M.w, M.h); b.fillStyle = "#f4e8c8"; if (land) { b.fill(land); b.strokeStyle = "#8a6a3a"; b.lineWidth = 1 / k; b.stroke(land); } } }
    const when = (t) => V ? V.label(t) : `${T("cpSeason_" + SEASONS[((t % 4) + 4) % 4])} ${yTxt(yearOf({ ...S, turn: t }))}`; const ease = (x) => (x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
    const along = (path, u) => { const q = path.map((i) => P0[i]), L = q.slice(1).map((z, i) => Math.hypot(z[0] - q[i][0], z[1] - q[i][1])); let d = L.reduce((a, b) => a + b, 0) * u, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const f = Math.min(1, d / (L[i] || 1)); return [q[i][0] + (q[i + 1][0] - q[i][0]) * f, q[i][1] + (q[i + 1][1] - q[i][1]) * f]; };
    // x = turno e frazione: fino al 65% gli eserciti si muovono, poi battaglie e conquiste
    function draw(x) { const i = Math.min(sn.length - 1, Math.ceil(x - 1e-6)), fr = i ? x - (i - 1) : 1, own = (fr >= .8 ? sn[i] : sn[Math.max(0, i - 1)])[1], f = fm[sn[i][0]] || { a: [], b: [] }, mvU = ease(Math.min(1, fr / .65)); const z = 11 / k * 1.25;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#2b2118"; g.fillRect(0, 0, W, HB); g.fillStyle = "#f3e6bf"; g.textBaseline = "middle"; g.textAlign = "left"; g.font = "700 30px Georgia, serif"; g.fillText(ttl, 20, 27, W * .55); g.textAlign = "right"; g.fillText(V ? when(i) : i ? when(sn[i][0] - 1) : when(0), W - 20, 27, W * .42);
      g.textAlign = "left"; g.font = "600 20px system-ui, sans-serif"; let tx = 20; const step = Math.min(300, (W - 40) / F.length); F.forEach((_, n) => { g.fillStyle = col[n]; g.fillRect(tx, 51, 18, 18); g.strokeStyle = "#f3e6bf"; g.lineWidth = 1.5; g.strokeRect(tx, 51, 18, 18); g.fillStyle = "#fff"; g.fillText(`${nmF[n]}: ${[...own].filter((c) => c === String(n)).length}`, tx + 26, 61, step - 34); tx += step; });
      g.drawImage(bg, 0, HB); g.setTransform(k, 0, 0, k, 0, HB);
      cells.forEach((c, n) => { const o = own[cIx[n]]; if (!c || o == null || o === "-") return; g.globalAlpha = .5; g.fillStyle = col[+o]; g.fill(c); }); g.globalAlpha = 1;
      g.lineCap = "round"; g.strokeStyle = "#6b4a22"; g.lineWidth = 3.4 / k; roads.forEach((r) => g.stroke(r)); g.strokeStyle = "#f6e3b0"; g.lineWidth = 1.8 / k; roads.forEach((r) => g.stroke(r)); g.setLineDash([2 / k, 5 / k]); g.strokeStyle = "#3f6f8f"; g.lineWidth = 2 / k; routes.forEach((r) => g.stroke(r)); g.setLineDash([]);
      P0.forEach((q, n) => { const o = own[n], cp = caps.has(n); g.beginPath(); g.arc(q[0], q[1], (cp ? 9 : 6) / k, 0, 7); g.fillStyle = o === "-" ? "#f6ecd2" : col[+o]; g.fill(); g.lineWidth = (cp ? 3 : 1.6) / k; g.strokeStyle = cp ? "#e0a800" : "#1f150a"; g.stroke(); });
      const at = {}; f.a.forEach((a) => { const q = a[2] ? along(a[2], mvU) : P0[a[1]]; if (!q) return; const key = q.map(Math.round).join() , n = (at[key] = (at[key] || 0) + 1) - 1; token(q[0] + n * z * 1.1, q[1] - z * 1.2, z, col[a[0]]); });
      const many = f.b.length > 4; if (many && (fr >= .62 || x === 0)) [...new Set(f.b.map((b) => b[0]))].forEach((c) => { const q = P0[c], s = z * .78; g.beginPath(); g.arc(q[0], q[1] + z * .95, s, 0, 7); g.fillStyle = "#fff8e6"; g.fill(); g.lineWidth = 1.6 / k; g.strokeStyle = "#a3231b"; g.stroke(); g.textAlign = "center"; g.font = `700 ${1.15 * s}px system-ui, sans-serif`; g.fillStyle = "#1f150a"; g.fillText("⚔", q[0], q[1] + z); });
      if (!many && (fr >= .62 || x === 0)) f.b.forEach((b) => { const q = P0[b[0]], s = (fr < .8 ? 1 + Math.sin(fr * 40) * .12 : 1) * z; g.save(); g.translate(q[0], q[1] + z * 1.3); g.fillStyle = "#fff8e6"; g.strokeStyle = "#a3231b"; g.lineWidth = 2 / k; g.beginPath(); g.roundRect(-3.1 * s, -s, 6.2 * s, 2 * s, .5 * s); g.fill(); g.stroke(); g.textAlign = "center"; g.font = `700 ${1.25 * s}px system-ui, sans-serif`; g.fillStyle = col[b[1]]; g.fillText(b[3], -1.9 * s, .06 * s); g.fillStyle = col[b[2]]; g.fillText(b[4], 1.9 * s, .06 * s); g.fillStyle = "#1f150a"; g.fillText("⚔", 0, .06 * s); g.restore(); }); }
    function token(x, y, z, c) { g.beginPath(); g.moveTo(x - z * .7, y - z * .8); g.lineTo(x + z * .7, y - z * .8); g.lineTo(x + z * .7, y + z * .15); g.quadraticCurveTo(x + z * .6, y + z * .75, x, y + z); g.quadraticCurveTo(x - z * .6, y + z * .75, x - z * .7, y + z * .15); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = z * .2; g.strokeStyle = "#fff8e6"; g.stroke(); g.lineWidth = z * .08; g.strokeStyle = "#1f150a"; g.stroke(); }
    const rng = el.querySelector("input"), bp = el.querySelector('[data-v="p"]'), ul = el.querySelector(".cprnews"); let cur = 0, play = false, last = 0, raf = 0, onEnd = null, shown = -1;
    const news = () => { const i = Math.min(sn.length - 1, Math.ceil(cur - 1e-6)); if (i === shown) return; shown = i; rng.value = i; if (V) { rng.setAttribute("aria-valuetext", when(i)); ul.innerHTML = `<li><b>${esc(when(i))}</b></li>` + V.news(i).map((l) => `<li>${esc(l)}</li>`).join(""); return; } rng.setAttribute("aria-valuetext", when(Math.max(0, sn[i][0] - 1))); const p = `${when(Math.max(0, sn[i][0] - 1))}: `; ul.innerHTML = (S.dia || []).filter((l) => l.startsWith(p)).slice(0, 12).map((l) => `<li>${esc(l.slice(p.length))}</li>`).join("") || `<li class="mut">${T("cpNewsNone")}</li>`; };
    const tick = (t) => { if (!play) return; const sp = +el.querySelector("select").value; cur = Math.min(sn.length - 1, cur + (Math.min(100, t - last) / 1600) * sp); last = t; draw(cur); news(); if (cur >= sn.length - 1) { stop(); if (onEnd) onEnd(); return; } raf = requestAnimationFrame(tick); };
    const stop = () => { play = false; cancelAnimationFrame(raf); bp.textContent = "▶"; bp.setAttribute("aria-label", T("cpRpPlay")); }, go = () => { if (cur >= sn.length - 1) cur = 0; play = true; last = performance.now(); bp.textContent = "⏸"; bp.setAttribute("aria-label", T("cpRpPause")); raf = requestAnimationFrame(tick); };
    bp.onclick = () => (play ? stop() : go()); rng.oninput = () => { stop(); cur = +rng.value; draw(cur); news(); };
    const off = () => { stop(); el.remove(); if (!inl) document.documentElement.classList.remove("cpdopen"); window.removeEventListener("hashchange", off); }; window.addEventListener("hashchange", off); if (!inl) { el.querySelector('[data-v="x"]').onclick = off; el.onkeydown = (e) => { if (e.key === "Escape") off(); }; }
    const rb = el.querySelector('[data-v="r"]'); if (rb) rb.onclick = () => { stop(); const ty = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)); let mr; try { mr = new MediaRecorder(cv.captureStream(30), { mimeType: ty, videoBitsPerSecond: 5e6 }); } catch (e) { return AP().toast(T("cpRpNoVideo")); } const ch = [];
      const lock = (b) => { [rb, bp, rng].forEach((z) => (z.disabled = b)); rb.textContent = b ? `⏺ ${T("cpRpRec")}` : `⬇ ${T("cpRpVideo")}`; };
      mr.ondataavailable = (e) => e.data.size && ch.push(e.data); mr.onstop = () => { lock(false); onEnd = null; if (!el.isConnected) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(ch, { type: ty.split(";")[0] })); a.download = `campagna-${String(ttl).normalize("NFD").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${/mp4/.test(ty) ? "mp4" : "webm"}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
      lock(true); cur = 0; draw(0); mr.start(500); onEnd = () => setTimeout(() => mr.state !== "inactive" && mr.stop(), 1200); go(); };
    if (inl) { cur = sn.length - 1; rng.value = cur; if (sn.length < 2) el.querySelector(".cprctl").hidden = true; } draw(cur); news(); if (!inl) bp.focus(); window.ADLG_CAMPAIGN._replay = { draw: (x) => { stop(); cur = x; draw(x); news(); }, n: sn.length, off }; if (!inl && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) go(); }
  const iWon = () => S.win === S.me || (S.winTeam != null && team(S.me) === S.winTeam);
  // ---------- gestione del regno: tutto ciò che è del giocatore in una pagina (conti, eserciti, città, risorse, flotte, obiettivi) ----------
  // sta dentro la scheda della campagna, quindi i suoi pulsanti (costruisci, ricompra, scout, vai sulla mappa) usano gli stessi comandi
  let REALM = false, ROPEN = {};
  const hasRealm = () => !!(facs(S) || {})[S.me] && S.phase !== "over";
  function realmHtml() { const R = REG(S), me = S.me, plus = P.on(), spring = season(S) === "spring", ord = canOrder(); const X = P.tx;
    const A = S.armies.filter((a) => a.side === me), C = Object.keys(S.owner).filter((r) => S.owner[r] === me && R[r]).sort((x, y) => (isCap(S, y) ? 1e6 : gain(y)) - (isCap(S, x) ? 1e6 : gain(x)) || R[x].name.localeCompare(R[y].name));
    function gain(r) { return P.blocked(r, me) ? 0 : coinsNow(r); }
    const merc = A.filter((a) => a.merc).length * P.UPKEEP, inc = income(me), lostAll = A.map((a) => ({ a, L: lostUnits(a) })), miss = lostAll.reduce((t, x) => t + x.L.length, 0), missC = lostAll.reduce((t, x) => t + x.L.reduce((q, l) => q + P.unitBill(unitCost(x.a, l.ci, l.u)).c, 0), 0);
    const box = (n, l, c) => `<div class="cpstat${c ? " " + c : ""}"><b>${n}</b><span>${esc(l)}</span></div>`; const cell = (k, v) => `<td data-l="${esc(T(k))}"><div>${v}</div></td>`; const go = (r, id) => `<button type="button" ${id ? `data-rgoa="${id}"` : `data-rgoc="${r}"`}>📍 ${T("cpRMap")}</button>`;
    // pericoli: eserciti nemici in una città vicina, città conquistate da poco e lasciate senza difesa
    const foes = (r) => [r, ...nbrs(S, r, "summer")].reduce((t, n) => t + armiesIn(n).filter((b) => enemy(b.side, me)).length, 0), empty = (r) => !armiesIn(r, me).length;
    const risk = (r) => plus && !(P.eco() && P.taxOf(me) === 0) && (S.taken || {})[r] != null && S.turn - S.taken[r] <= 6 && !P.gar(r) && empty(r) && !isCap(S, r);
    const fd = P.eco() ? { k: P.stock(me).f, n: P.eatsAll(me, true) } : null;
    const warn = [...(fd && fd.k < fd.n ? [`🍞 ${T("cpRWFood", { k: fd.k, n: fd.n })}`] : []), ...A.filter((a) => !supplied(a)).map((a) => `🥖 ${T("cpRWSup", { r: esc(R[a.region].name), n: winterLoss(a) })}`), ...C.filter((r) => foes(r) && empty(r)).map((r) => `⚔ ${T("cpRWFoe", { r: esc(R[r].name) })}`), ...C.filter(risk).map((r) => `🔥 ${T("cpRWRev", { r: esc(R[r].name) })}`),
      ...C.filter((r) => P.blocked(r, me)).map((r) => `⛵ ${esc(R[r].name)}: ${X("blocked")}`), ...(merc > S.treasury[me] + inc ? [`💰 ${T("cpRWMerc", { n: merc })}`] : [])];
    const army = ({ a, L }) => { const p = pathOf(a), g = P.lvl(a); return `<tr>${cell("cpRWhere", `<b>${esc(R[a.region].name)}</b>${p.length ? `<br><small>→ ${esc(R[p[p.length - 1]].name)}</small>` : ""}`)}${cell("cpRArmy", `#${a.list} ${esc(AP().listName(LISTS()[a.list]))}${a.merc ? ` <span class="badge">${X("merc")}</span>` : ""}${a.scout ? ` 🔭` : ""}`)}
      ${cell("cpRUnits", `${nUnits(a.army)}/${nUnits(a.base)}<br><small>${cost(a.army)} pt</small>`)}${plus ? cell("cpRGen", `${X("gen" + g)} ${"★".repeat(g)}${P.hurt(a) ? " 🩹" : ""}<br><small>${X("morale")}: ${a.mor > 0 ? "+" : ""}${a.mor || 0}</small>`) : ""}${cell("cpRSup", supplied(a) ? `✓ ${T("cpSupplied")}` : `⚠ ${T("cpUnsuppliedN", { n: winterLoss(a) })}`)}
      ${cell("cpRAct", `${go(a.region, a.id)}${L.length ? (spring && ord && supplied(a) ? ` ${buyBtn(a, L)}` : ` <small class="mut">${T("cpRLost", { n: L.length })}</small>`) : ""}<details data-rk="a${a.id}"${ROPEN["a" + a.id] ? " open" : ""}><summary>${T("cpRTroops")}</summary><small>${esc(compo(a))}</small></details>`)}</tr>`; };
    const city = (r) => { const c = R[r], k = cityKind(S, c) || "city", b = P.BL().filter((x) => P.bl(r, x)).map((x) => X("b_" + x) + (P.bl(r, x) > 1 ? " " + P.bl(r, x) : "")); const here = armiesIn(r, me).length, h = plus && ord ? P.cityHtml(r).replace(' id="cpCityP"', "") : "";
      return `<tr>${cell("cpRCity", `<b>${isCap(S, r) ? "👑 " : c.port ? "⚓ " : ""}${esc(c.name)}</b><br><small>${esc(T("cpCity_" + k))} · ${esc(T("cpTerr_" + c.terrain))}</small>`)}${cell("cpRCoins", `💰 <b>${gain(r)}</b>${P.bonus(r) ? `<br><small>${coinsOf(S, c)} + ${P.bonus(r)}</small>` : ""}${P.eco() ? `<br><small>${P.RK.filter((q) => P.yieldOf(r)[q]).map((q) => `${P.SIC[q]}${P.yieldOf(r)[q]}`).join(" ")}</small>` : ""}`)}${plus ? cell("cpRRes", P.res(r) ? `${P.ICON[P.res(r)]} ${X("r_" + P.res(r))}` : "—") + cell("cpRBld", b.join(", ") || "—") + cell("cpRDef", `🛡 ${P.gar(r)} · ${X("resist", { k: P.need(r) })}${here ? `<br><small>⚔ ${here}</small>` : ""}${foes(r) ? `<br><small class="err">⚠ ${T("cpRNear", { n: foes(r) })}</small>` : ""}`) : cell("cpRDef", here ? `⚔ ${here}` : "—")}
        ${cell("cpRAct", `${go(r)}${h ? `<details data-rk="c${r}"${ROPEN["c" + r] ? " open" : ""}><summary>${X("build")}</summary>${h}</details>` : ""}`)}</tr>`; };
    const tab = (heads, rows, none) => rows.length ? `<div class="tscroll"><table class="st cprt"><thead><tr>${heads.map((k) => `<th>${T(k)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : `<p class="mut">${T(none)}</p>`;
    const ress = plus ? ["mine", "grain", "horse", "eleph"].map((k) => [k, C.filter((r) => P.res(r) === k), Object.keys(R).filter((r) => P.res(r) === k).length]).filter((x) => x[2]) : []; const fl = plus ? P.fleets().filter((x) => x.side === me) : [];
    const mk = C.filter((r) => P.bl(r, "market")).length * 10, rs = C.reduce((t, r) => t + P.bonus(r), 0) - mk, tax = (S.tax || {})[me];
    return `<section class="cprealm" id="cpRealm" role="dialog" aria-label="${esc(T("cpRealm"))}"><div class="cprbar"><h3>📊 ${T("cpRealm")}: ${esc(fN(me))}</h3><button type="button" class="pri" id="cpRX">🗺 ${T("cpRBack")}</button></div>
      <p><span class="badge cpseason cp-${season(S)}">${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}</span></p>
      <div class="cpstats">${box(S.treasury[me] || 0, T("cpRCash"))}${box("+" + inc, T("cpRInc"))}${merc ? box("−" + merc, T("cpRPay")) : ""}${box(C.length, T("cpRCities"))}${box(A.length, T("cpRArmies"))}${box(A.reduce((t, a) => t + nUnits(a.army), 0), T("cpRAllU"))}${miss ? box(miss, T("cpRMiss", { n: missC }).replace(/\)$/, P.eco() ? `, ${P.SIC.i}${miss})` : ")")) : ""}${fl.length ? box(fl.length, X("fleets")) : ""}</div>
      ${warn.length ? `<h4>⚠ ${T("cpRWarn")}</h4><ul class="cprwarn">${warn.map((w) => `<li>${w}</li>`).join("")}</ul>` : `<p class="ok">✓ ${T("cpRCalm")}</p>`}
      ${P.eco() ? `<h4>📦 ${T("cpRStock")}</h4>${P.ecoHtml(ord)}` : ""}
      <h4>💰 ${T("cpRFrom")}</h4><p>${T("cpRFromT", { a: C.reduce((t, r) => t + coinsOf(S, R[r]), 0), b: mk, c: rs })}${tax && tax !== 1 ? " " + T("cpRTax", { n: Math.round(tax * 100) }) : ""}</p>
      ${ress.length ? `<h4>⛏ ${T("cpRResT")}</h4><ul class="cprres">${ress.map(([k, L, n]) => `<li class="${L.length ? "" : "mut"}"><b>${P.ICON[k]} ${X("r_" + k)}: ${L.length}/${n}</b> ${L.map((r) => esc(R[r].name)).join(", ")}<br><small>${T("cpRH_" + k)}${P.eco() && k === "mine" ? ` · +2 ${P.SIC.i}` : P.eco() && k === "grain" ? ` · +2 ${P.SIC.f}` : ""}</small></li>`).join("")}</ul>` : ""}
      <h4>⚔ ${T("cpMyArmies")}</h4>${tab(["cpRWhere", "cpRArmy", "cpRUnits", ...(plus ? ["cpRGen"] : []), "cpRSup", "cpRAct"], lostAll.map(army), "cpNoArmies")}
      <h4>🏰 ${T("cpRCitiesT")}</h4>${tab(["cpRCity", "cpRCoins", ...(plus ? ["cpRRes", "cpRBld"] : []), "cpRDef", "cpRAct"], C.map(city), "cpRNoCity")}
      ${fl.length ? `<h4>⛵ ${X("fleets")}</h4><ul>${fl.map((x) => `<li>${esc(R[x.region].name)}${x.to ? ` → ${esc(R[x.to].name)}` : ""}</li>`).join("")}</ul>` : ""}${P.objHtml().replace("<details", "<details open")}</section>`; }

  function renderPlay(host) { const th = THEMES[S.theme], R = REG(S); const sea = season(S);
    const myArmies = S.armies.filter((a) => a.side === S.me);
    const sel = SEL ? S.armies.find((a) => a.id === SEL) : null;
    const spring = sea === "spring";
    const scoutBuy = spring && canOrder() ? myArmies.filter((a) => !a.scout && !a.fresh).map((a) => `<li>${esc(armyName(a))} <button type="button" data-cpscout="${a.id}">🔭 ${T("cpScoutBuy", { p: SCOUT_COST })}</button></li>`).join("") : "";
    const idle = S.phase !== "over" && canOrder() ? myArmies.filter((a) => !a.fresh && !pathOf(a).length && nextSteps(a).length) : [];
    const foe = FOE ? S.armies.find((a) => a.id === FOE) : null;
    const buy = spring && canOrder() ? myArmies.filter((a) => supplied(a) && lostUnits(a).length).map((a) => { const L = lostUnits(a); return `<li>${esc(armyName(a))}: ${L.length} ${T("cpLost")}
        ${buyBtn(a, L)}</li>`; }).join("") : "";
    host.insertAdjacentHTML("beforeend", `<div class="card cpplay${FULL ? " full" : ""}">
      <div class="row wrapr cphead"><b>🗺 ${esc(themeName(S.theme))}</b><span class="badge cpseason cp-${sea}">${T("cpSeason_" + sea)} ${yTxt(yearOf(S))}</span>${hasRealm() ? `<button type="button" id="cpROpen">📊 ${T("cpRealm")}</button>` : ""}<span class="mut small">⏳ ${T("cpUntil", { y: yTxt(lastYear(S)) })}</span>
        <span>💰 ${S.treasury[S.me] || 0} ${T("cpGold")} (+${income(S.me)} ${T("cpPerYear")})</span>${P.ecoBar()}<span>🏰 ${Object.values(S.owner).filter((x) => x === S.me).length} ${T(th.map ? "cpCities" : "cpRegions")}</span>
        ${S.mp ? mpLegend() : `<span class="cplegend">${[S.me, S.bot].map((f) => `<span class="cpfac"><i style="background:${facs(S)[f].color}"></i>${esc(facName(S.theme, f))}${f === S.me ? " (" + T("cpYou") + ")" : " 🤖"}</span>`).join(" ")}</span>`}</div>
      ${S.mp ? mpInfo() : ""}
      ${guideBox() || seasonHelp() + P.rulesHtml() + P.ecoHelp()}
      ${S.phase === "over" ? `<p class="msg ${iWon() ? "ok" : "err"}"><b>${iWon() ? "🏆 " + T("cpYouWin") : "💀 " + T("cpYouLose")}</b></p>` : ""}
      <div class="cpgrid${th.map ? " wide" : ""}"><div class="cpmapbox"><div class="cpmapw" id="cpMapW"></div><div class="cpzoom">${[["cpZp", "+", "cpZoomIn"], ["cpZm", "−", "cpZoomOut"], ["cpZa", "🗺", "cpWhole"], ["cpZc", "🎯", "cpMine"], ["cpZf", FULL ? "✕" : "⛶", FULL ? "cpFullX" : "cpFull"]].map(([id, t, k, on]) => `<button type="button" id="${id}" class="${on ? "on" : ""}" title="${esc(T(k))}" aria-label="${esc(T(k))}">${t}</button>`).join("")}</div><div class="cpmini" id="cpMini" title="${esc(T("cpMiniT"))}"></div>${INFO && R[INFO] ? `<div class="cpinfo${sel ? " mv" : ""}" id="cpInfo"><button type="button" class="x" id="cpInfoX" aria-label="${esc(T("cpDesel"))}">✕</button>${cityCard(INFO)}</div>` : ""}<div class="cpinfo hov" id="cpHov" hidden></div>${fightBox()}${newsBox()}</div><div class="cpside">
        ${sel ? `<div class="cpsel"><b>${esc(armyName(sel))}</b><br><span class="small">${nUnits(sel.army)} ${T("unitsWord")} · ${T("cpMoves", { n: mv(sel) })} · ${supplied(sel) ? "✓ " + T("cpSupplied") : "⚠ " + T("cpUnsuppliedN", { n: winterLoss(sel) })}</span>
          <p class="small">${pathOf(sel).length ? `🧭 ${esc([sel.region, ...pathOf(sel)].map((r) => R[r].name).join(" → "))}` : ""}</p>
          <p class="small mut">${T(nextSteps(sel).length ? (pathOf(sel).length ? "cpPickMore" : "cpPickDest") : "cpNoMore")}</p>${pathOf(sel).length ? `<button type="button" class="lnk" id="cpStay">${T("cpStay")}</button>` : ""} <button type="button" class="lnk" id="cpDesel">${T("cpDesel")}</button>${canOrder() ? P.armyHtml(sel, [...new Set([pathOf(sel)[pathOf(sel).length - 1], ...nextSteps(sel)])].filter(Boolean).flatMap((r) => armiesIn(r).filter((b) => enemy(b.side, sel.side)).slice(0, 1))) : ""}</div>`
          : PICK && armiesIn(PICK, S.me).length ? `<div class="cpsel"><b>${esc(R[PICK].name)}</b><p class="small">${T("cpPickWhich")}</p><ul class="cparmies">${armiesIn(PICK, S.me).filter((a) => !a.fresh).map((a) => `<li><button type="button" data-cppick="${a.id}">⚔ ${esc(armyName(a))}</button> <small class="mut">${nUnits(a.army)} ${T("unitsWord")}${pathOf(a).length ? " · → " + esc(R[pathOf(a)[pathOf(a).length - 1]].name) : ""}</small></li>`).join("")}</ul></div>`
          : `<p class="mut small">${T("cpPickArmy")}</p>`}
        ${S.phase !== "over" && canOrder() && myArmies.length ? `<h4>⚔ ${T("cpMyArmies")}</h4><ul class="cpmine">${myArmies.map((a) => { const p = pathOf(a); return `<li><button type="button" data-cpgo="${a.id}"${a.fresh ? " disabled" : ""} class="${SEL === a.id ? "on" : ""}"><span class="n" style="background:${facs(S)[S.me].color}">${nUnits(a.army)}</span><span><b>${esc(R[a.region].name)}</b>${p.length ? ` → <b>${esc(R[p[p.length - 1]].name)}</b>` : ""}<br><small>${cost(a.army)} pt · ${T("cpMoves", { n: mv(a) })}${supplied(a) ? "" : " · ⚠ " + T("cpUnsuppliedN", { n: winterLoss(a) })}</small></span></button></li>`; }).join("")}</ul>` : ""}
        ${canOrder() && S.phase !== "over" ? (INFO && !sel ? P.cityHtml(INFO) : "") + P.fleetsHtml(SELF) : ""}${P.objHtml()}
        ${foe ? `<div class="cpsel cpfoe"><b>${esc(R[foe.region].name)}: ${esc(fN(foe.side))}</b>${known(foe, S.me) ? `<p class="small">${esc(armyName(foe))} · ${nUnits(foe.army)} ${T("unitsWord")}</p><p class="small">${esc(compo(foe))}</p>` : scouted(foe, S.me) ? `${scoutBars(foe)}<p class="small mut">${T("cpScoutApprox")}</p>` : `<p class="small">❔ ${T("cpArmyUnknownHelp", { n: SCOUT_RANGE })}</p>`} <button type="button" class="lnk" id="cpFoeX">${T("cpDesel")}</button></div>` : ""}
        ${buy ? `<h4>🛒 ${T("cpSpringBuy")}</h4><ul class="cparmies">${buy}</ul>` : ""}
        ${scoutBuy ? `<details><summary>🔭 ${T("cpScoutTitle")}</summary><p class="mut small">${T("cpScoutHelp")}</p><ul class="cparmies">${scoutBuy}</ul></details>` : ""}
        ${spring && canOrder() && !P.eco() && S.treasury[S.me] >= 100 && owner(capOf(S.me)) === S.me ? `<p><button type="button" id="cpNewArmy">➕ ${T("cpNewArmy", { p: 100 })}</button></p>` : ""}
        ${S.battles.length ? `<h4>⚔ ${T("cpBattles")}</h4><ul class="cpbat">${S.battles.map((b) => `<li><b>${esc(b.r)}</b>: ${esc(b.a)} – ${esc(b.b)} <b>${b.sa}–${b.sb}</b><br><span class="small">${esc(b.out)}</span></li>`).join("")}</ul>` : ""}
        <div class="cpend">${idle.length ? `<button type="button" id="cpNext">➡ ${T("cpNextArmy", { n: idle.length })}</button>` : S.phase !== "over" && canOrder() && myArmies.length ? `<p class="small ok">✓ ${T("cpAllSet")}</p>` : ""}${S.mp ? mpSideButtons() : S.phase === "over" || S.phase === "fight" ? "" : `<p><button type="button" class="pri" id="cpEnd">⏭ ${T("cpEndTurn")}</button></p>`}</div>
        ${(S.dia || []).length ? `<p><button type="button" id="cpDiary">📖 ${T("cpDiary")}</button> ${th.map && (S.snap || []).length > 1 ? `<button type="button" id="cpReplay">🎬 ${T("cpReplay")}</button>` : ""}</p>` : ""}
        <details><summary>${T("cpLog")}</summary><ul class="cplog small">${S.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>
        ${S.mp ? `<p><a href="#sfida-camp">← ${T("cpBackList")}</a></p>` : `<p><button type="button" class="lnk" id="cpQuit">${T("cpQuit")}</button></p>`}</div></div>${REALM && hasRealm() ? realmHtml() : ""}</div>`);
    // clic su una città: senza esercito scelto si scelgono i propri eserciti che sono lì; con l'esercito scelto si aggiunge un passo
    // verso una città adiacente (finché ha passi), si torna indietro cliccando una città già nel percorso o la città di partenza
    const setPath = (a, p) => { a.path = p.length ? p : null; a.order = p.length ? p[p.length - 1] : null; };
    // ---------- vista: ingrandimento 1 = mappa intera nel riquadro; all'inizio si parte dai propri eserciti, a una misura in cui i segnalini si toccano bene ----------
    const M = th.map || { w: 900, h: 680, nodes: th.regions.map((r) => [r[0], r[1], r[2], r[3]]) }; const mw = host.querySelector("#cpMapW"), box0 = host.querySelector(".cpmapbox");
    const near = M.nodes.map((a) => Math.min(...M.nodes.map((b) => (a === b ? 1e9 : Math.hypot(a[2] - b[2], a[3] - b[3]))))).sort((a, b) => a - b)[Math.floor(M.nodes.length * .15)];
    const fitW = () => Math.min(mw.clientWidth, (mw.clientHeight * M.w) / M.h) || 300;
    // quanto si può ingrandire: fino a tenere ben separate anche le città più vicine, senza disegnare una mappa troppo grande per il telefono
    const zMax = () => Math.max(6, Math.min(14, 5200 / fitW()));
    const playZ = () => Math.max(1, Math.min(2, mw.clientWidth / fitW()), Math.min(mw.clientWidth < 600 ? 5 : 4, ((mw.clientWidth < 600 ? 34 : 30) * M.w) / (near * fitW())));
    const focus = () => { const sp = sel ? [R[sel.region]] : myArmies.length ? myArmies.map((a) => R[a.region]) : S.owner && facs(S)[S.me] ? [R[capOf(S.me)]] : []; if (!sp.length) return [M.w / 2, M.h / 2];
      const c = sp[0], g = sp.filter((r) => Math.hypot(r.x - c.x, r.y - c.y) < M.w * .22); return [g.reduce((t, r) => t + r.x, 0) / g.length, g.reduce((t, r) => t + r.y, 0) / g.length]; };
    const vk = S.theme + (S.mp ? MP.c.id : ""); if (VIEW !== vk) { VIEW = vk; setTimeout(() => { const c = document.querySelector(".cpplay"); if (c) c.scrollIntoView({ block: "start" }); }, 60); // si parte con la mappa già in vista
      ZOOM = 0; ZAUTO = true; CENTER = null; }
    if (S.guide && S.guide.at !== S.guide.i) { S.guide.at = S.guide.i; const h = (GUIDE[S.guide.i].hl || []).filter((x) => R[x]).pop(); if (h) CENTER = [R[h].x, R[h].y]; }
    if (!ZOOM) ZOOM = playZ(); if (!CENTER) CENTER = focus();
    let busy = false; // mentre si ridisegna, lo scorrimento non sposta il centro
    const keep = () => { if (!busy) CENTER = [(mw.scrollLeft + mw.clientWidth / 2) * UPP, (mw.scrollTop + mw.clientHeight / 2) * UPP]; };
    const aim = () => { mw.scrollLeft = CENTER[0] / UPP - mw.clientWidth / 2; mw.scrollTop = CENTER[1] / UPP - mw.clientHeight / 2; };
    const mini = host.querySelector("#cpMini");
    const drawMini = () => { if (!th.map || ZOOM < 1.08) { mini.innerHTML = ""; mini.hidden = true; return; } mini.hidden = false; const u = M.w / 100;
      mini.innerHTML = `<svg viewBox="0 0 ${M.w} ${M.h}">${M.img ? `<image href="${M.img}" width="${M.w}" height="${M.h}" preserveAspectRatio="none"/>` : `<rect width="${M.w}" height="${M.h}" fill="#c6d7da"/><path d="${M.land}" fill="#f4e8c8"/>`}${M.nodes.map((n) => { const f = owner(n[0]); return f ? `<circle cx="${n[2]}" cy="${n[3]}" r="${1.7 * u}" fill="${facs(S)[f].color}"/>` : ""; }).join("")}<rect class="v" style="stroke-width:${1.6 * u}px"/></svg>`; miniView(); };
    const miniView = () => { const v = mini.querySelector(".v"); if (!v) return; const x = mw.scrollLeft * UPP, y = mw.scrollTop * UPP; v.setAttribute("x", x); v.setAttribute("y", y); v.setAttribute("width", Math.min(M.w, mw.clientWidth * UPP)); v.setAttribute("height", Math.min(M.h, mw.clientHeight * UPP)); };
    const draw = () => { busy = true; UPP = M.w / (fitW() * ZOOM); MARK = Math.max(6.5, Math.min(14, (.44 * near) / UPP)); mw.innerHTML = mapSvg(); aim(); bindMap(); drawMini(); place(); guideMark(host); requestAnimationFrame(() => (busy = false)); };
    // ingrandisce tenendo fermo il punto sotto il dito o il puntatore
    const zoomTo = (z, cx, cy) => { keep(); ZAUTO = false; z = Math.max(1, Math.min(zMax(), z)); const b = mw.getBoundingClientRect(), dx = cx == null ? 0 : cx - b.left - b.width / 2, dy = cy == null ? 0 : cy - b.top - b.height / 2; const f = UPP - (UPP * ZOOM) / z;
      CENTER = [CENTER[0] + dx * f, CENTER[1] + dy * f]; ZOOM = z; draw(); };
    // la scheda sta sopra la mappa accanto alla città cliccata (sotto se c'è posto, altrimenti sopra) e la segue quando si scorre
    const pop = host.querySelector("#cpInfo");
    const put = (el, id, c) => { c = c || host.querySelector(`[data-cpreg="${id}"] .disc`); if (!c) return;
      const b = box0.getBoundingClientRect(), q = c.getBoundingClientRect(), v = mw.getBoundingClientRect(); const cx = q.left + q.width / 2, cy = q.top + q.height / 2;
      el.style.visibility = cx < v.left || cx > v.right || cy < v.top || cy > v.bottom ? "hidden" : "visible";
      const w = el.offsetWidth, h = el.offsetHeight, gap = 8; const below = q.bottom - b.top + gap, above = q.top - b.top - gap - h;
      const fits = below + h <= b.height || above >= 0; // scheda alta (scout): di fianco alla città, sempre dentro il riquadro
      const side = q.right - b.left + gap + w <= b.width ? q.right - b.left + gap : q.left - b.left - gap - w;
      el.style.left = Math.max(4, Math.min(b.width - w - 4, fits ? cx - b.left - w / 2 : side)) + "px"; el.style.top = (fits ? (below + h <= b.height ? below : above) : Math.max(4, Math.min(b.height - h - 4, cy - b.top - h / 2))) + "px"; };
    // scheda con la regola di un simbolo toccato sulla mappa (ponte o fango): c'è una sola scheda per volta
    let sym = null; const symOff = () => { if (sym) sym.el.remove(); sym = null; if (pop) pop.hidden = false; };
    const symAt = () => (sym ? host.querySelector(sym.q) : null);
    const symOn = (g) => { const d = g.dataset, k = d.cpsy, q = k === "river" ? `[data-cpe="${d.cpe}"]` : `[data-cpsy="mud"][data-cpr="${d.cpr}"]`; if (sym && sym.q === q) return symOff(); symOff(); hovOff(); if (pop) pop.hidden = true;
      const e = k === "river" ? th.edges[+d.cpe] : null; const el = document.createElement("div"); el.className = "cpinfo cpsym"; el.setAttribute("role", "status");
      el.innerHTML = `<button type="button" class="x" aria-label="${esc(T("cpDesel"))}">✕</button><b>${esc(e ? P.tx("bridgeB", { a: R[e[0]].name, b: R[e[1]].name }) : P.tx("mudB", { a: R[d.cpr].name }))}</b><p class="small">${esc(P.symRule(k))}</p>`;
      box0.appendChild(el); el.querySelector(".x").onclick = symOff; sym = { q, el }; put(el, null, g.querySelector(".hit")); };
    const place = () => { if (sym) { const c = symAt(); if (c) put(sym.el, null, c.querySelector(".hit")); else symOff(); return; } if (pop && INFO) put(pop, INFO); };
    // con il mouse la scheda si apre già passando sulla città o su una pedina; il clic la lascia aperta
    const hov = host.querySelector("#cpHov");
    const hovOff = () => { hov.hidden = true; if (pop && !sym) pop.hidden = false; };
    const hovOn = (id) => { if (drag || sym) return; const go = sel && canOrder() && nextSteps(sel).includes(id); hov.innerHTML = cityCard(id) + (go ? `<p class="act">👆 ${T(armiesIn(id).some((a) => enemy(a.side, S.me)) ? "cpClickAttack" : "cpClickMove")}${P.on() && P.riverEdge(pathOf(sel)[pathOf(sel).length - 1] || sel.region, id) ? `<br><small>${T("cpOverRiver")}</small>` : ""}</p>` : ""); hov.classList.toggle("mv", !!sel); hov.hidden = false; if (pop) pop.hidden = true; put(hov, id); };
    const ix = host.querySelector("#cpInfoX"); if (ix) ix.onclick = () => { INFO = null; render(); };
    const on = (id, f) => { host.querySelector(id).onclick = f; };
    on("#cpZp", () => zoomTo(ZOOM * 1.5)); on("#cpZm", () => zoomTo(ZOOM / 1.5)); on("#cpZa", () => { ZAUTO = false; ZOOM = 1; draw(); });
    on("#cpZc", () => { ZOOM = Math.max(ZOOM, playZ()); CENTER = focus(); draw(); });
    on("#cpZf", () => { FULL = !FULL; document.documentElement.classList.toggle("cpfull", FULL); if (ZAUTO) ZOOM = 0; render(); });
    mw.onscroll = () => { keep(); hovOff(); place(); miniView(); };
    mw.onwheel = (e) => { if (!FULL && !e.ctrlKey) return; e.preventDefault(); zoomTo(ZOOM * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); };
    // trascinamento con il mouse (con il dito scorre da sé) e pizzico con due dita
    let drag = null, moved = false; mw.onpointerdown = (e) => { moved = false; if (e.pointerType === "mouse" && e.button === 0) drag = [e.clientX, e.clientY, mw.scrollLeft, mw.scrollTop]; };
    mw.onpointermove = (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (!moved && Math.hypot(dx, dy) < 5) return; if (!moved) { moved = true; mw.setPointerCapture(e.pointerId); mw.classList.add("drag"); } mw.scrollLeft = drag[2] - dx; mw.scrollTop = drag[3] - dy; };
    mw.onpointerup = mw.onpointercancel = () => { drag = null; mw.classList.remove("drag"); };
    mw.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    let pin = null; const two = (e) => [Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2];
    mw.addEventListener("touchstart", (e) => { if (e.touches.length === 2) { e.preventDefault(); const [d, x, y] = two(e); pin = { d, x, y, k: 1 }; } }, { passive: false });
    mw.addEventListener("touchmove", (e) => { if (!pin || e.touches.length !== 2) return; e.preventDefault(); const b = mw.getBoundingClientRect(); pin.k = Math.max(1 / ZOOM, Math.min(zMax() / ZOOM, two(e)[0] / pin.d)); const g = mw.firstElementChild;
      g.style.transformOrigin = `${pin.x - b.left + mw.scrollLeft}px ${pin.y - b.top + mw.scrollTop}px`; g.style.transform = `scale(${pin.k})`; }, { passive: false });
    mw.addEventListener("touchend", () => { if (!pin) return; const q = pin; pin = null; mw.firstElementChild.style.transform = ""; zoomTo(ZOOM * q.k, q.x, q.y); });
    const jump = (e) => { const b = mini.getBoundingClientRect(); CENTER = [((e.clientX - b.left) / b.width) * M.w, ((e.clientY - b.top) / b.height) * M.h]; aim(); };
    mini.onpointerdown = (e) => { mini.setPointerCapture(e.pointerId); jump(e); mini.onpointermove = jump; }; mini.onpointerup = mini.onpointercancel = () => (mini.onpointermove = null);
    host.querySelectorAll("[data-cpgo]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpgo); PICK = null; INFO = null; SEL = SEL === a.id ? null : a.id; if (SEL) { ZOOM = Math.max(ZOOM, playZ()); CENTER = [R[a.region].x, R[a.region].y]; } render(); }));
    const nx = host.querySelector("#cpNext"); if (nx) nx.onclick = () => { const k = idle.findIndex((a) => a.id === SEL), a = idle[(k + 1) % idle.length]; PICK = null; INFO = null; SEL = a.id; ZOOM = Math.max(ZOOM, playZ()); CENTER = [R[a.region].x, R[a.region].y]; render(); };
    const doAct = (o) => { const keep = o.t === "ca" || o.t === "fo" || o.t === "h" || o.t === "s2" || o.t === "fk"; if (!P.act(S.me, o, !!S.mp)) return AP().toast(P.tx(P.eco() ? "noRes" : "noCoin")); if (S.mp) MPO.acts.push(o); if (!keep) SEL = o.t === "sp" || o.t === "mg" ? null : SEL; save(S); render(); };
    host.querySelectorAll("[data-cpact]").forEach((b) => (b.onclick = () => doAct(JSON.parse(b.dataset.cpact))));
    host.querySelectorAll("[data-cpfc]").forEach((el) => (el.querySelector("button").onclick = () => { const [x, y] = el.dataset.cpfc.split("|").map((id) => S.armies.find((q) => q.id === id)); el.innerHTML = "⏳"; if (y.hid) { if (!y.rep) { el.innerHTML = `🎲 ${esc(P.fcText(x, y, y.region))}`; return; } srv({ id: MP.c.id, action: "fc", a: x.id, b: y.id }).then((r) => { el.innerHTML = `🎲 ${esc(R[y.region].name)}: <b>${esc(r.text || "?")}</b>`; }); return; } setTimeout(() => { const from = x.from; x.from = x.region; el.innerHTML = `🎲 ${esc(R[y.region].name)}: <b>${esc(P.fcText(x, y, y.region))}</b>`; x.from = from; }, 20); }));
    host.querySelectorAll("[data-cpfl]").forEach((b) => (b.onclick = () => { const x = P.fleets().find((q) => q.id === b.dataset.cpfl); SEL = PICK = null; INFO = null; SELF = SELF === x.id ? null : x.id; if (SELF) CENTER = [R[x.region].x, R[x.region].y]; render(); }));
    const fp = host.querySelector("#cpFPlay"); if (fp) { const f = S.fight, get = (id) => S.armies.find((x) => x.id === id);
      const wait = (b, fn) => { b.disabled = true; b.textContent = "⏳ " + T("cpResolving"); setTimeout(() => { fn(); render(); }, 30); };
      fp.onclick = () => { fullOff(); SF().campBattle(get(f.a), get(f.b), regionOf(f.r), { title: R[f.r].name, a: fN(get(f.a).side), b: fN(get(f.b).side) }); };
      host.querySelector("#cpFAuto").onclick = (e) => wait(e.target, () => { resolveFight(f); stepFights(); }); host.querySelector("#cpFAll").onclick = (e) => wait(e.target, () => stepFights(true)); }
    const nw = host.querySelector("#cpNewsX"); if (nw) nw.onclick = () => { S.news = null; save(S); render(); };
    bindLegend(host);
    const bindMap = () => { hovOff();
      host.querySelectorAll("[data-cpsy]").forEach((g) => (g.onclick = (e) => { e.stopPropagation(); // se il simbolo copre una città, il tocco dentro il cerchio vale per la città
        const c = [...host.querySelectorAll("[data-cpreg]")].find((x) => { const q = x.querySelector(".disc").getBoundingClientRect(); return Math.hypot(e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2) < q.width / 2; }); if (c) c.onclick(); else symOn(g); }));
      host.querySelectorAll("[data-cpreg],[data-cpat]").forEach((g) => { const id = g.dataset.cpreg || g.dataset.cpat; g.onpointerenter = (e) => { if (e.pointerType === "mouse") hovOn(id); }; g.onpointerleave = hovOff; });
      const cityClick = (r) => { const g = host.querySelector(`[data-cpreg="${r}"]`); if (g) g.onclick(); };
      host.querySelectorAll("[data-cparmy]").forEach((g) => (g.onclick = (e) => { e.stopPropagation(); PICK = null; SELF = null; SEL = SEL === g.dataset.cparmy ? null : g.dataset.cparmy; render(); }));
      // con un proprio esercito scelto, toccare lo stendardo nemico in una città raggiungibile vale come toccare la città
      host.querySelectorAll("[data-cpfoe]").forEach((g) => (g.onclick = (e) => { e.stopPropagation(); const a = S.armies.find((x) => x.id === g.dataset.cpfoe); if (sel && canOrder() && nextSteps(sel).includes(a.region)) return cityClick(a.region); FOE = FOE === a.id ? null : a.id; render(); }));
      host.querySelectorAll("[data-cpship]").forEach((g) => (g.onclick = (e) => { e.stopPropagation(); const x = P.fleets().find((q) => q.id === g.dataset.cpship); if (x.side !== S.me || x.fresh || !canOrder()) return cityClick(x.region); SEL = PICK = INFO = null; SELF = SELF === x.id ? null : x.id; render(); }));
    host.querySelectorAll("[data-cpreg]").forEach((g) => (g.onclick = () => { const r = g.dataset.cpreg; INFO = r; if (S.phase === "over" || !canOrder()) { render(); return; }
      if (SELF && !sel) { const x = P.fleets().find((q) => q.id === SELF); if (x && (P.fleetReach(x).includes(r) || r === x.region)) { const o = { t: "fm", id: x.id, r }; P.act(S.me, o, !!S.mp); if (S.mp) MPO.acts.push(o); } SELF = null; save(S); render(); return; }
      if (!sel) { const mine = armiesIn(r, S.me).filter((a) => !a.fresh); if (!mine.length) { PICK = null; render(); return; }
        if (mine.length === 1) { SEL = mine[0].id; PICK = null; } else { PICK = r; SEL = null; } render(); return; }
      const p = pathOf(sel).slice();
      if (r === sel.region) { if (!p.length) { const mine = armiesIn(r, S.me).filter((a) => !a.fresh); if (mine.length > 1) { PICK = r; SEL = null; render(); return; } } setPath(sel, []); save(S); render(); return; }
      const k = p.indexOf(r); if (k >= 0) { setPath(sel, p.slice(0, k + 1)); save(S); render(); return; }
      if (!nextSteps(sel).includes(r)) { render(); return AP().toast(T(sea === "winter" && owner(r) !== S.me ? "cpNoWinter" : pathLeft(sel, p) <= 0 ? "cpNoMore" : "cpTooFar")); }
      p.push(r); setPath(sel, p); if (!nextSteps(sel).length) SEL = null; save(S); render(); })); };
    draw(); if (window.ResizeObserver) { let w0 = box0.clientWidth, h0 = box0.clientHeight; new ResizeObserver(() => { if (!mw.isConnected || (Math.abs(box0.clientWidth - w0) < 2 && Math.abs(box0.clientHeight - h0) < 2)) return; w0 = box0.clientWidth; h0 = box0.clientHeight; if (ZAUTO) ZOOM = playZ(); draw(); }).observe(box0); }
    const fx = host.querySelector("#cpFoeX"); if (fx) fx.onclick = () => { FOE = null; render(); };
    host.querySelectorAll("[data-cpscout]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpscout); if ((S.treasury[S.me] || 0) < SCOUT_COST) return AP().toast(T("cpNoGold"));
      a.scout = true; S.treasury[S.me] -= SCOUT_COST; if (S.mp) MPO.scout.push(a.id); save(S); render(); }));
    host.querySelectorAll("[data-cppick]").forEach((b) => (b.onclick = () => { SEL = b.dataset.cppick; PICK = null; render(); }));
    const st = host.querySelector("#cpStay"); if (st) st.onclick = () => { setPath(sel, []); save(S); render(); };
    const dsl = host.querySelector("#cpDesel"); if (dsl) dsl.onclick = () => { SEL = null; PICK = null; render(); };
    host.querySelectorAll("[data-cpbuy]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpbuy); if (P.eco()) return doAct({ t: "rb", id: a.id }); if (!buyBack(a, 0)) return AP().toast(T("cpNoGold")); if (S.mp) MPO.buy.push(a.id); save(S); render(); }));
    const na = host.querySelector("#cpNewArmy"); if (na) na.onclick = () => { const x = newArmyFor(S.me, S.mp ? S.factions[S.me].list : th.factions[S.me].lists[0], 100, capOf(S.me)); if (S.mp) { x.fresh = true; MPO.newArmy++; }
      S.armies.push(x); S.treasury[S.me] -= 100; save(S); render(); };
    const gn = host.querySelector("#cpGN"); if (gn) gn.onclick = () => { S.guide.i++; save(S); render(); };
    const gx = host.querySelector("#cpGX"); if (gx) gx.onclick = () => { endGuide(); location.hash = "#sfida-camp-solo"; render(); };
    const gg = host.querySelector("#cpGGo"); if (gg) gg.onclick = () => { endGuide(true); render(); };
    const ro = host.querySelector("#cpROpen"); if (ro) ro.onclick = () => { REALM = true; render(); const q = document.getElementById("cpRX"); if (q) q.focus(); };
    document.documentElement.classList.toggle("cpropen", REALM && hasRealm()); const rl = host.querySelector("#cpRealm"); if (rl) { const shut = () => { REALM = false; document.documentElement.classList.remove("cpropen"); }; rl.scrollTop = ROPEN.y || 0; rl.onscroll = () => (ROPEN.y = rl.scrollTop); rl.onkeydown = (e) => { if (e.key === "Escape") { shut(); render(); } };
      const show = (r) => { shut(); ZOOM = Math.max(ZOOM, playZ()); CENTER = [R[r].x, R[r].y]; render(); }; rl.querySelector("#cpRX").onclick = () => { shut(); render(); };
      rl.querySelectorAll("[data-rk]").forEach((d) => (d.ontoggle = () => (ROPEN[d.dataset.rk] = d.open))); rl.querySelectorAll("[data-rgoa]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.rgoa); PICK = INFO = null; SEL = a.fresh ? null : a.id; show(a.region); }));
      rl.querySelectorAll("[data-rgoc]").forEach((b) => (b.onclick = () => { SEL = PICK = null; INFO = b.dataset.rgoc; show(INFO); })); }
    const dy = host.querySelector("#cpDiary"); if (dy) dy.onclick = openDiary; const rp = host.querySelector("#cpReplay"); if (rp) rp.onclick = () => openReplay();
    if (S.mp) mpBind(host);
    const en = host.querySelector("#cpEnd"); if (en) en.onclick = () => { en.disabled = true; en.textContent = "⏳ " + T("cpResolving"); setTimeout(() => { endTurn(); SEL = SELF = PICK = INFO = null; render(); }, 30); };
    if (!S.mp) host.querySelector("#cpQuit").onclick = () => { if (!confirm(T("cpQuitQ"))) return; if (S.guide) { endGuide(); return render(); } S = null; try { localStorage.removeItem(KEY); } catch (e) {} render(); };
  }

  // =====================================================================================
  // ---------- campagne a più giocatori: tutti contro tutti, ordini segreti con scadenza, battaglie come partite della Sfida ----------
  // Lo stato vive nel database (adlg_campaign.state); a risolvere il turno è il sito di uno dei giocatori quando tutti hanno dato gli ordini
  // o è scaduto il tempo (con controllo di versione). Le battaglie diventano partite della Sfida con 2 giorni di tempo: se non vengono
  // giocate, il sistema le gioca da solo e chi era in ritardo (non aveva completato la preparazione) subisce 2 perdite in più.
  const ARMY_SIZES = [100, 200, 300]; // i formati del regolamento
  const rulesTxt = (c) => { const r = c.rules || {}; return [r.year != null ? `${T("cpYearL")}: ${yTxt(r.year)}` : "", `${T("cpYearsL")}: ${r.years ? yrs(r.years) + (r.year != null ? ` (${T("cpUntil", { y: yTxt(endOf(r.year, r.years)) })})` : "") : T("cpYearsAll")}`, r.armyMax ? `${T("cpArmyMaxL")}: ${r.armyMax}` : "", `${T("cpAlliesL")}: ${T("cpAllies_" + (r.allies || "any"))}`, r.plus ? T("cpPlusL") : "", r.eco ? T("cpEcoL") : "", r.diplo ? T("cpDiploL") : "", r.teams ? T("cpTeamsL") : "", r.live ? T("cpLiveL") : ""].filter(Boolean).join(" · "); };
  const COLORS = ["#a3262a", "#2b5a8a", "#2f7d3a", "#c07a12", "#6b3fa0", "#1f8a8a", "#8a5a2b", "#c2417a"];
  const sb = () => AP().sb, uid = () => (AP().session ? AP().session.user.id : null);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  let MP = null, MPFRESH = false, MPO = { buy: [], newArmy: 0, scout: [], acts: [] }, JOIN = null, CPNEW = null, BUSY = false;
  const cpErr = (e) => { const m = (e && e.message) || String(e || ""); const k = (m.match(/adlg_[a-z_]+/) || [])[0]; return k ? T("cpErr_" + k.slice(5)) : T("error", { e: m }); };
  const canOrder = () => (!S.mp && S.phase !== "fight") || (!!S.mp && S.phase === "orders" && !!S.factions[S.me] && !S.factions[S.me].out && !(MP && MP.c.status !== "play"));
  const fmtD = (d) => (d ? new Date(d).toLocaleString(T("cpLang") === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
  const listLbl = (id) => `#${id} ${AP().listName(LISTS()[id]) || ""}`;
  const cities = (th) => THEMES[th].regions.filter((r) => r[6]);
  const stName = (c) => T("cpSt_" + c.status);

  function mpLegend() { return `<span class="cplegend">${Object.entries(S.factions).map(([f, x]) => `<span class="cpfac${x.out ? " out" : ""}"><i style="background:${x.color}"></i>${esc(x.name)}${f === S.me ? " (" + T("cpYou") + ")" : ""}${x.team != null && S.teams ? ` <small>${T("cpTeamN", { n: x.team + 1 })}</small>` : ""}${x.out ? " ✝" : ""}</span>`).join(" ")}</span>`; }
  function mpInfo() { const c = MP.c, who = MP.who || [];
    if (S.phase === "orders") return `<p class="small">⏳ ${T("cpOrdersDeadline", { d: fmtD(c.deadline) })} · ${T("cpOrdersWho")}: ${Object.entries(S.factions).filter(([, x]) => !x.out).map(([f, x]) => `${who.includes(f) ? "✅" : "⌛"} ${esc(x.name)}`).join(" · ")}</p>`;
    if (S.phase === "battles") return `<p class="small">⚔ ${T("cpBattlesWait", { d: fmtD(c.deadline) })}</p>`;
    return ""; }
  // tavolo dal vivo: il sistema tira i dadi e prepara il terreno come da regolamento; i due giocatori vedono lo stesso tavolo
  const fieldOf = (p) => { const a = S.armies.find((y) => y.id === p.a.id), b = S.armies.find((y) => y.id === p.b.id); if (!a || !b || !a.army || !b.army) return null;
    const seed = 1 + [...`${MP.c.id}|${S.turn}|${p.r}`].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 999983, 7); return SF().ruleTerrain(a.army, b.army, regionOf(p.r), seed, { A: esc(fN(p.a.f)), B: esc(fN(p.b.f)) }, REG(S)[p.r].name); };
  const fieldBtn = (p) => { const a = S.armies.find((y) => y.id === p.a.id), b = S.armies.find((y) => y.id === p.b.id); return a && b && a.army && b.army ? `<details class="cpfield" data-cpfield="${p.r}"><summary>🎲 ${T("cpFieldBtn")}</summary><div></div></details>` : ""; };
  function mpSideButtons() { if (S.phase === "over") return "";
    const meF = S.factions[S.me]; if (!meF) return `<p class="mut small">${T("cpSpectator")}</p>`;
    if (meF.out) return `<p class="msg err">✝ ${T("cpYouOut")}</p>`;
    if (S.phase === "battles") { const pend = S.pending || [], R = REG(S);
      const live = (p) => { const x = (MP.live || []).find((q) => q.region === p.r), iA = p.a.f === S.me, mine = iA || p.b.f === S.me, boss = MP.c.created_by === S.me; const a = S.armies.find((y) => y.id === p.a.id), b = S.armies.find((y) => y.id === p.b.id); const ok = x && (iA ? x.ok_a : x.ok_b);
        const opt = (v) => Array.from({ length: 11 }, (_, n) => `<option${n === v ? " selected" : ""}>${n}</option>`).join("");
        return `${x ? `<p class="small">📝 ${x.sa}–${x.sb} ${x.ok_a && x.ok_b ? "✅" : "· " + T("cpLiveWait", { n: esc(fN(x.ok_a ? p.b.f : p.a.f)) })}</p>` : ""}${mine && a && b ? `<details><summary class="small">${T("cpLiveArmies")}</summary>${[a, b].map((y) => `<p class="small"><b>${esc(fN(y.side))}</b>: ${esc(armyName(y))}<br>${esc(compo(y))}</p>`).join("")}</details>` : ""}
          ${(mine || boss) && !(x && x.ok_a && x.ok_b) ? `<div class="row wrapr cplive" data-cplive="${p.r}"><label>${esc(fN(p.a.f))} <select data-k="a">${opt(x ? x.sa : 5)}</select></label><label>${esc(fN(p.b.f))} <select data-k="b">${opt(x ? x.sb : 5)}</select></label><button type="button" class="pri">${T(x && !ok ? "cpLiveConfirm" : "cpLiveSend")}</button></div>` : ""}`; };
      return `<h4>⚔ ${T("cpPendTitle")}</h4><ul class="cpbat">${pend.map((p) => { const mine = p.a.f === S.me || p.b.f === S.me;
        return `<li><b>${esc(R[p.r].name)}</b>: ${esc(fN(p.a.f))} – ${esc(fN(p.b.f))}${p.match && mine ? ` <a class="btn pri" href="#sfida-m-${p.match}">⚔ ${T("cpPlayBattle")}</a>` : ""}<br><small>📍 ${fieldTxt(p.r)}</small>${S.live ? live(p) + fieldBtn(p) : ""}</li>`; }).join("")}</ul>
        <p class="mut small">${T(S.live ? "cpLiveHelp" : "cpPendHelp")}</p>`; }
    const sent = (MP.who || []).includes(S.me);
    return `<p><button type="button" class="pri" id="cpSend">📨 ${T(sent ? "cpOrdersResend" : "cpOrdersSend")}</button></p>${sent ? `<p class="small ok">✅ ${T("cpOrdersSentNote")}</p>` : ""}`; }
  function mpBind(host) {
    host.querySelectorAll("[data-cpfield]").forEach((d) => (d.ontoggle = () => { const box = d.querySelector("div"); if (!d.open || box.innerHTML) return; const p = (S.pending || []).find((q) => q.r === d.dataset.cpfield), f = p && fieldOf(p); if (!f) { box.textContent = T("cpFieldNo"); return; }
      box.innerHTML = `<p class="small">${T("cpFieldWho", { a: `<b>${esc(fN(p[f.att.toLowerCase()].f))}</b>`, d: `<b>${esc(fN(p[f.def.toLowerCase()].f))}</b>`, s: `<b>${esc(fN(p.a.f))}</b>` })}</p>${SF().fieldSvg(f)}<details><summary class="small">${T("prLog")} (${f.log.length})</summary><ol class="small">${f.log.map((l) => `<li>${l}</li>`).join("")}</ol></details>`; }));
    host.querySelectorAll("[data-cplive]").forEach((el) => (el.querySelector("button").onclick = async () => { const v = (k) => +el.querySelector(`[data-k="${k}"]`).value; const { error } = await sb().rpc("adlg_campaign_live_set", { p_id: MP.c.id, p_region: el.dataset.cplive, p_sa: v("a"), p_sb: v("b") }); if (error) return AP().toast(cpErr(error)); AP().toast(T("cpLiveSaved")); MPFRESH = true; render(); }));
    const b = host.querySelector("#cpSend"); if (!b) return;
    b.onclick = async () => { b.disabled = true; const o = { moves: {}, buy: MPO.buy.slice(), newArmy: MPO.newArmy, scout: MPO.scout.slice(), acts: MPO.acts.slice() };
      S.armies.filter((a) => a.side === S.me && pathOf(a).length && !a.fresh).forEach((a) => (o.moves[a.id] = pathOf(a)));
      const { error } = await sb().rpc("adlg_campaign_orders_set", { p_id: MP.c.id, p_turn: S.turn, p_orders: o });
      if (error) { b.disabled = false; return AP().toast(cpErr(error)); } AP().toast(T("cpOrdersSent")); MPFRESH = true; render(); }; }

  // ---------- regole della partita a più giocatori ----------
  function mpInitial(c, ps) { const th = THEMES[c.theme];
    const y0 = (c.rules && c.rules.year != null) ? c.rules.year : th.years[0];
    const st = { v: 1, mp: true, theme: c.theme, y0, yEnd: c.rules && c.rules.years ? endOf(y0, c.rules.years) : null, turn: 0, phase: "orders", owner: {}, armies: [], treasury: {}, factions: {}, log: [], pending: [], battles: [], stats: {}, plus: !!(c.rules && c.rules.plus), eco: !!(c.rules && c.rules.plus && c.rules.eco), events: !(c.rules && c.rules.events === false), armyMax: c.rules && c.rules.armyMax, teams: !!(c.rules && c.rules.teams), live: !!(c.rules && c.rules.live), diplo: !!(c.rules && c.rules.diplo) };
    th.regions.forEach((r) => (st.owner[r[0]] = null));
    const tm = {}; ps.forEach((p) => { if (p.team === 0 || p.team === 1) tm[p.user_id] = p.team; }); ps.forEach((p) => { if (tm[p.user_id] == null) { const n = (t) => Object.values(tm).filter((x) => x === t).length; tm[p.user_id] = n(0) <= n(1) ? 0 : 1; } }); // chi non ha scelto va nella squadra più piccola
    ps.forEach((p, i) => { st.factions[p.user_id] = { name: p.name, list: p.list_id, cap: p.cap, color: COLORS[i % COLORS.length] }; if (st.teams) st.factions[p.user_id].team = tm[p.user_id]; st.owner[p.cap] = p.user_id; st.treasury[p.user_id] = 0;
      (p.armies || []).forEach((x, k) => st.armies.push({ id: `a${i}x${k}${rnd(1e6).toString(36)}`, side: p.user_id, region: p.cap, army: x.army, base: clone(x.army), points: x.points, list: p.list_id, scout: !!x.scout, order: null, from: null })); });
    S = st; snap(); if (P.on()) P.start(); log(T("cpLogStart", { t: themeName(c.theme) })); return st; }
  // ordini di tutti: acquisti di primavera, poi movimenti (calcolati sulle posizioni di partenza), poi le battaglie da giocare
  function mpResolveOrders(st, orders) { S = st; const R = REG(S); const alive = Object.keys(S.factions).filter((f) => !S.factions[f].out);
    if (season(S) === "spring") alive.forEach((f) => { const o = orders[f] || {};
      (o.buy || []).forEach((id) => { const a = S.armies.find((x) => x.id === id && x.side === f); if (a && supplied(a)) buyBack(a, 0); });
      (o.scout || []).forEach((id) => { const a = S.armies.find((x) => x.id === id && x.side === f); if (a && !a.scout && S.treasury[f] >= SCOUT_COST) { a.scout = true; S.treasury[f] -= SCOUT_COST; } });
      for (let i = 0; i < Math.min(3, +o.newArmy || 0); i++) if (!P.eco() && S.treasury[f] >= 100 && owner(capOf(f)) === f) { S.armies.push(newArmyFor(f, S.factions[f].list, 100, capOf(f))); S.treasury[f] -= 100; } });
    alive.forEach((f) => (((orders[f] || {}).acts) || []).slice(0, 200).forEach((o) => { if (o && typeof o === "object") { if (DIPT.includes(o.t)) dipAct(f, o, false); else P.act(f, o, false); } }));
    const dest = S.armies.map((a) => { const d = ((orders[a.side] || {}).moves || {})[a.id]; if (!d || a.hold) return null;
      if (Array.isArray(d)) return pathOk(a, d) ? d : null; return reachable(a).includes(d) ? [d] : null; });
    P.moveFleets();
    S.armies.forEach((a, i) => { const d = dest[i]; if (d && P.marching(a, d)) { a.trail = trailOf(a, d); a.from = a.region; a.region = d[d.length - 1]; } else { a.from = null; a.trail = null; } a.order = null; });
    S.armies = S.armies.filter((a) => nUnits(a.army) >= 3); P.ambushes();
    S.battles = []; S.pending = [];
    for (const r of Object.keys(R)) { const L = armiesIn(r).sort((x, y) => cost(y.army) - cost(x.army)); let a = L.find((x) => L.some((y) => enemy(x.side, y.side))); if (!a) continue; let b = L.find((y) => enemy(a.side, y.side));
      if (!a.from && b.from) [a, b] = [b, a]; // il giocatore A della partita è chi è arrivato
      S.pending.push({ r, reg: regionOf(r), place: REG(S)[r].name, a: { f: a.side, id: a.id, army: a.army }, b: { f: b.side, id: b.id, army: b.army } });
      log(T("cpLogPend", { r: R[r].name, a: fN(a.side), b: fN(b.side) })); }
    if (S.pending.length) S.phase = "battles"; else mpFinish([]);
    return S; }
  // esiti delle battaglie, conquiste, logoramento invernale, nuova stagione, eliminazioni, vittoria
  function mpFinish(results) { const R = REG(S);
    results.forEach((x) => { const a = S.armies.find((y) => y.id === x.p.a.id), b = S.armies.find((y) => y.id === x.p.b.id);
      if (a && b && a.region === x.p.r && b.region === x.p.r) applyBattle(a, b, x.p.r, x.sa, x.sb, { a: x.lateA, b: x.lateB, auto: x.auto, played: !x.auto }); });
    S.pending = []; S.armies = S.armies.filter(alive);
    for (const r of Object.keys(R)) { const fs = [...new Set(armiesIn(r).sort((x, y) => cost(y.army) - cost(x.army)).map((a) => a.side))]; if (fs.length && !fs.some((x) => fs.some((y) => enemy(x, y))) && !fs.includes(owner(r)) && (!owner(r) || enemy(owner(r), fs[0])) && P.conquer(r, fs[0])) { S.owner[r] = fs[0]; stat(fs[0], "conq"); log(T("cpLogConq", { f: fN(fs[0]), r: R[r].name })); } }
    P.sweepSieges(); P.feed(Object.keys(S.factions).filter((f) => !S.factions[f].out && owner(S.factions[f].cap) === f)); S.armies = S.armies.filter(alive);
    if (season(S) === "winter") { S.armies.forEach((a) => { if (!supplied(a) && !P.winterSafe(a)) { const n = winterLoss(a); loseUnits(a.army, n); stat(a.side, "lost", n); log(T("cpLogAttr", { a: armyName(a), n })); } }); S.armies = S.armies.filter(alive); }
    // chi perde la capitale è eliminato: i suoi eserciti si sciolgono, le sue regioni tornano neutrali
    Object.entries(S.factions).forEach(([f, x]) => { if (x.out || owner(x.cap) === f) return; x.out = true; x.outTurn = S.turn; stat(owner(x.cap), "elim");
      S.armies = S.armies.filter((a) => a.side !== f); S.fleets = P.fleets().filter((x) => x.side !== f); Object.keys(S.owner).forEach((r) => { if (S.owner[r] === f) S.owner[r] = null; }); log(T("cpLogOut", { f: x.name })); });
    S.turn++; snap();
    const alive2 = Object.keys(S.factions).filter((f) => !S.factions[f].out);
    if (season(S) === "spring") { alive2.forEach((f) => (S.treasury[f] = (S.treasury[f] || 0) + income(f))); log(T("cpLogIncomeAll")); }
    P.newSeason(alive2); S.armies = S.armies.filter(alive);
    if (S.dipEnd) { S.dipEnd.forEach((k) => { if (S.dip) delete S.dip[k]; }); delete S.dipEnd; }
    const cityN = (f) => Object.values(S.owner).filter((x) => x === f).length, teamsN = [...new Set(alive2.map((f) => team(f)))];
    let win = null; if (alive2.length <= 1) win = alive2[0] || "";
    else if (S.teams && (teamsN.length === 1 || yearOf(S) > lastYear(S))) { const tot = (t) => alive2.filter((f) => team(f) === t).reduce((n, f) => n + cityN(f), 0); S.winTeam = teamsN.sort((x, y) => tot(y) - tot(x))[0]; win = alive2.filter((f) => team(f) === S.winTeam).sort((x, y) => cityN(y) - cityN(x))[0]; }
    else if (yearOf(S) > lastYear(S)) { const n = (f) => Object.values(S.owner).filter((x) => x === f).length; win = alive2.sort((x, y) => n(y) - n(x))[0]; }
    if (win !== null) { S.phase = "over"; S.win = win; if (win) log(T("cpLogWin", { f: S.winTeam != null ? Object.keys(S.factions).filter((f) => team(f) === S.winTeam).map(fN).join(", ") : fN(win) })); } else S.phase = "orders";
    return S; }
  // le partite della Sfida del turno: si chiude il turno quando tutte hanno un risultato o è passato il tempo (allora si giocano d'ufficio)
  async function mpTryBattles(c) { const { data: bs } = await sb().rpc("adlg_campaign_battles", { p_id: c.id }); const st = clone(c.state); const now = Date.now(); const res = [], close = [];
    if (st.live) { const { data: lv } = await sb().from("adlg_campaign_live").select("*").eq("campaign_id", c.id).eq("turn", st.turn); const late = new Date(c.deadline).getTime() <= now; S = st;
      for (const p of st.pending || []) { const x = (lv || []).find((q) => q.region === p.r); if (x && ((x.ok_a && x.ok_b) || late)) { res.push({ p, sa: x.sa, sb: x.sb }); continue; } if (!late) return null;
        const a = S.armies.find((y) => y.id === p.a.id), b = S.armies.find((y) => y.id === p.b.id); if (a && b) { const o = P.fight(a, b, p.r); res.push({ p, sa: o[0], sb: o[1], auto: true }); } }
      mpFinish(res); return { st: S, close }; }
    for (const p of st.pending || []) { const m = (bs || []).find((x) => x.id === p.match);
      if (m && m.result && m.result.score) { res.push({ p, sa: m.result.score[0], sb: m.result.score[1] }); continue; }
      if (m && m.status !== "expired" && new Date(m.deadline).getTime() > now) return null; // si aspetta la partita
      S = st; const a = S.armies.find((y) => y.id === p.a.id), b = S.armies.find((y) => y.id === p.b.id); if (!a || !b) continue;
      let out; out = { score: P.fight(a, b, p.r) };
      res.push({ p, sa: out.score[0], sb: out.score[1], lateA: !!(m && m.lateA), lateB: !!(m && m.lateB), auto: true }); if (m) close.push(m.id); }
    S = st; mpFinish(res); return { st: S, close }; }
  async function mpCommit(c, st, close) { const out = clone(st); delete out.me;
    const { error } = await sb().rpc("adlg_campaign_commit", { p_id: c.id, p_ver: c.ver, p_state: out, p_close: close || [] }); if (error && !/conflict/.test(error.message)) AP().toast(cpErr(error)); return !error; }
  // risoluzione automatica quando un giocatore apre la campagna
  async function mpAutoResolve(c) { if (SRV() && !window.__CP_SRV) return false; if (c.status !== "play" || !c.state || BUSY) return false; BUSY = true;
    try { if (c.state.phase === "orders") { const { data: ord } = await sb().rpc("adlg_campaign_orders_all", { p_id: c.id }); if (!ord) return false;
        const st = mpResolveOrders(clone(c.state), ord); return await mpCommit(c, st, []); }
      if (c.state.phase === "battles") { const r = await mpTryBattles(c); if (!r) return false; return await mpCommit(c, r.st, r.close); }
      return false; } finally { BUSY = false; } }

  // ---------- dati e statistiche del giocatore ----------
  async function mpData() { const me = uid();
    const { data: cs } = await sb().from("adlg_campaign").select("id,name,theme,open,has_pass,status,budget,max_players,created_by,winner,created_at,deadline,turn_hours").neq("status", "cancelled").order("created_at", { ascending: false }).limit(150);
    const { data: br } = await sb().rpc("adlg_campaign_brief"); (cs || []).forEach((c) => (c.state = (br || {})[c.id] || c.state || null)); // solo il riassunto: niente eserciti altrui
    const ids = (cs || []).map((c) => c.id);
    const { data: ps } = ids.length ? await sb().from("adlg_campaign_player").select("campaign_id,user_id,name,list_id,cap").in("campaign_id", ids) : { data: [] };
    const { data: inv } = await sb().from("adlg_campaign_invite").select("campaign_id").eq("user_id", me);
    const { data: vm } = await sb().from("adlg_vmatch").select("id,status,result,player_a,player_b,campaign_id").or(`player_a.eq.${me},player_b.eq.${me}`).limit(1000);
    return { me, cs: cs || [], ps: ps || [], inv: (inv || []).map((x) => x.campaign_id), vm: vm || [] }; }
  function mpStats(D) { const me = D.me; const mine = D.cs.filter((c) => D.ps.some((p) => p.campaign_id === c.id && p.user_id === me));
    const out = (c) => c.state && c.state.factions && c.state.factions[me] && c.state.factions[me].out;
    const st = { active: mine.filter((c) => (c.status === "signup" || c.status === "play") && !out(c)).length, won: mine.filter((c) => c.status === "over" && c.winner === me).length,
      lost: mine.filter((c) => (c.status === "over" && c.winner !== me) || (c.status === "play" && out(c))).length,
      invites: D.inv.filter((id) => { const c = D.cs.find((x) => x.id === id); return c && c.status === "signup" && !D.ps.some((p) => p.campaign_id === id && p.user_id === me); }).length,
      played: 0, open: 0, w: 0, d: 0, l: 0, cw: 0, cd: 0, cl: 0, auto: 0, regions: 0, armies: 0, gold: 0, conq: 0, elim: 0, lostU: 0 };
    D.vm.forEach((m) => { if (m.status === "setup" || m.status === "invited") st.open++; if (m.status === "expired") st.auto++;
      const sc = m.result && m.result.score; if (!sc) return; st.played++; const iA = m.player_a === me; const [x, y] = iA ? sc : [sc[1], sc[0]]; const k = x > y ? "w" : x < y ? "l" : "d"; st[k]++; if (m.campaign_id) st["c" + k]++; });
    mine.forEach((c) => { const s0 = c.state; if (!s0) return; const x = (s0.stats || {})[me] || {}; st.conq += x.conq || 0; st.elim += x.elim || 0; st.lostU += x.lost || 0;
      if (c.status === "play" && !out(c)) { st.regions += Object.values(s0.owner || {}).filter((o) => o === me).length; st.armies += typeof s0.armies === "number" ? s0.armies : (s0.armies || []).filter((a) => a.side === me).length; st.gold += (s0.treasury || {})[me] || 0; } });
    return st; }
  function statsHtml(st) { const box = (n, l) => `<div class="cpstat"><b>${n}</b><span>${esc(l)}</span></div>`;
    return `<div class="cpstats">${box(st.active, T("cpStActive"))}${box(st.won, T("cpStWon"))}${box(st.lost, T("cpStLost"))}${box(st.invites, T("cpStInv"))}
      ${box(st.played, T("cpStPlayed"))}${box(st.open, T("cpStOpen"))}${box(`${st.w}/${st.d}/${st.l}`, T("cpStWDL"))}${box(`${st.cw}/${st.cd}/${st.cl}`, T("cpStCWDL"))}
      ${box(st.auto, T("cpStAuto"))}${box(st.regions, T("cpStRegions"))}${box(st.armies, T("cpStArmies"))}${box(st.gold, T("cpStGold"))}${box(st.conq, T("cpStConq"))}${box(st.elim, T("cpStElim"))}${box(st.lostU, T("cpStLostU"))}</div>`; }
  function campRow(c, D) { const n = D.ps.filter((p) => p.campaign_id === c.id).length; const s0 = c.state;
    const when = c.status === "play" && s0 ? `${T("cpSeason_" + SEASONS[s0.turn % 4])} ${yTxt((s0.y0 != null ? s0.y0 : THEMES[c.theme].years[0]) + Math.floor(s0.turn / 4))}` : "";
    const res = c.status === "over" ? (c.winner === D.me ? "🏆" : "") : "";
    return `<tr><td><a href="#sfida-camp-${c.id}">${esc(c.name)}</a> ${c.open ? "" : "🔒"}</td><td>${esc(themeName(c.theme))}</td><td><span class="vmst cp-${c.status}">${esc(stName(c))}</span> ${res}${when ? `<br><small class="mut">${esc(when)}</small>` : ""}</td><td>${n}/${c.max_players}</td></tr>`; }
  const campTable = (rows, D) => (rows.length ? `<div class="tscroll"><table class="st"><thead><tr><th>${T("cpName")}</th><th>${T("cpThemeL")}</th><th>${T("vmStatus")}</th><th>${T("cpPlayers")}</th></tr></thead><tbody>${rows.map((c) => campRow(c, D)).join("")}</tbody></table></div>` : `<p class="mut">${T("cpNone")}</p>`);

  // riquadro nell'area personale (solo per chi ha accesso alla Sfida)
  async function mineBox(W, B) { if (!W || !B) return; W.hidden = true; if (!uid()) return;
    const { data: ok } = await sb().rpc("adlg_sfida_ok"); if (!ok && (await sb().rpc("adlg_campaign_guest_any")).data !== true) return;
    const D = await mpData(); const st = mpStats(D); const mine = D.cs.filter((c) => D.ps.some((p) => p.campaign_id === c.id && p.user_id === D.me));
    const inv = D.cs.filter((c) => D.inv.includes(c.id) && c.status === "signup" && !mine.includes(c));
    W.hidden = false; B.innerHTML = statsHtml(st) + (inv.length ? `<h3>✉ ${T("cpInvites")}</h3><ul>${inv.map((c) => `<li><a href="#sfida-camp-${c.id}">${esc(c.name)}</a> · ${esc(themeName(c.theme))}</li>`).join("")}</ul>` : "")
      + `<h3>🗺 ${T("cpMineList")}</h3>${campTable(mine, D)}<p><a class="btn" href="#sfida-camp">🗺 ${T("cpGoCamps")}</a>${ok ? ` <a class="btn" href="#sfida-mine">📋 ${T("vmTabMine")}</a>` : ""}</p>`; }

  // ---------- elenco delle campagne, creazione ----------
  // chi è stato invitato senza avere accesso alla Sfida: gli inviti e le campagne a cui partecipa, nient'altro
  async function renderGuest(box) { const D = await mpData(); const mine = D.cs.filter((c) => D.ps.some((p) => p.campaign_id === c.id && p.user_id === D.me)); const inv = D.cs.filter((c) => D.inv.includes(c.id) && c.status === "signup" && !mine.includes(c));
    box.insertAdjacentHTML("beforeend", `${inv.length ? `<div class="card vminv"><h3>✉ ${T("cpInvites")}</h3>${campTable(inv, D)}</div>` : ""}<div class="card"><h3>🗺 ${T("cpMineList")}</h3>${campTable(mine, D)}</div>`); }
  async function renderHub(box) {
    if (!uid()) { box.insertAdjacentHTML("beforeend", `<div class="card"><p>${T("saveLogin")}</p></div>`); return; }
    const D = await mpData(); const me = D.me; const st = mpStats(D);
    const mine = D.cs.filter((c) => D.ps.some((p) => p.campaign_id === c.id && p.user_id === me) || c.created_by === me);
    const inv = D.cs.filter((c) => D.inv.includes(c.id) && c.status === "signup" && !mine.includes(c));
    const open = D.cs.filter((c) => c.open && c.status === "signup" && !mine.includes(c) && !inv.includes(c));
    const others = D.cs.filter((c) => !mine.includes(c) && !inv.includes(c) && !open.includes(c) && c.status !== "signup");
    box.insertAdjacentHTML("beforeend", `<div class="card"><div class="row wrapr"><h3>📊 ${T("cpMyStats")}</h3><a class="btn" href="#sfida-camp-solo">🤖 ${T("cpSolo")}</a><button type="button" id="cpHubG">🎓 ${T("cpGuide")}</button></div>${statsHtml(st)}</div>
      ${inv.length ? `<div class="card vminv"><h3>✉ ${T("cpInvites")}</h3>${campTable(inv, D)}</div>` : ""}
      <div class="card"><h3>🗺 ${T("cpMineList")}</h3>${campTable(mine, D)}</div>
      <div class="card"><h3>🔓 ${T("cpOpenList")}</h3>${campTable(open, D)}</div>
      ${others.length ? `<div class="card"><h3>👁 ${T("cpOthers")}</h3>${campTable(others, D)}</div>` : ""}
      <div class="card" id="cpNewBox"></div>`);
    renderCreate(box.querySelector("#cpNewBox")); if (window.ADLG_CPTOUR) window.ADLG_CPTOUR.hub(box).catch((e) => console.error(e)); box.querySelector("#cpHubG").onclick = () => { startGuide(); location.hash = "#sfida-camp-solo"; };
    const { data: H } = await sb().rpc("adlg_campaign_hall"); if (H && H.players && H.players.length) box.insertAdjacentHTML("beforeend", `<div class="card"><h3>🏆 ${T("cpHallTitle")}</h3><div class="tscroll"><table class="st"><thead><tr><th>#</th><th>${T("cpPlayer")}</th><th>${T("cpHallWon")}</th><th>${T("cpHallPlayed")}</th><th>${T("cpStConq")}</th><th>${T("cpHallBat")}</th></tr></thead><tbody>${H.players.slice(0, 30).map((p, i) => `<tr><td>${["🥇", "🥈", "🥉"][i] || i + 1}</td><td>${esc(p.name)}</td><td><b>${p.won}</b></td><td>${p.played}</td><td>${p.conq}</td><td>${p.bw}–${p.bl}</td></tr>`).join("")}</tbody></table></div>
      ${(H.last || []).length ? `<h4>${T("cpHallLast")}</h4><ul class="small">${H.last.map((c) => `<li><b>${esc(c.name)}</b> (${esc(themeName(c.theme))}): 👑 ${esc(c.winner || "—")}</li>`).join("")}</ul>` : ""}</div>`); }
  function renderCreate(el) { if (!CPNEW) CPNEW = { name: "", theme: "punic", open: true, pass: "", budget: 400, max: 4, hours: 48, lists: null, q: "", armyMax: 200, allies: "any", year: null, years: 5, plus: true, eco: false, events: true, diplo: true, teams: false, live: false };
    const C = CPNEW, th = THEMES[C.theme]; const y = th.years; if (C.year == null || C.year < y[0] || C.year > y[1]) C.year = y[0];
    // liste proposte: quelle che esistono nell'anno della campagna (gli eserciti devono essere validi in quella data)
    const period = Object.values(LISTS()).filter((L) => L && L.years && L.years[0] <= C.year && L.years[1] >= C.year).map((L) => L.id);
    const years = []; for (let k = y[0]; k <= y[1]; k++) if (k !== 0) years.push(k);
    if (!C.lists) C.lists = period.slice();
    const shown = Object.values(LISTS()).filter((L) => L && L.id && (!C.q ? period.includes(L.id) || C.lists.includes(L.id) : (`#${L.id} ${AP().listName(L)}`).toLowerCase().includes(C.q.toLowerCase()))).sort((a, b) => a.id - b.id);
    el.innerHTML = `<h3>➕ ${T("cpCreate")}</h3>
      <div class="row wrapr"><label>${T("cpName")} <input id="cnName" maxlength="80" value="${esc(C.name)}"></label>
        <label>${T("cpThemeL")} <select id="cnTheme">${Object.keys(THEMES).map((k) => `<option value="${k}"${k === C.theme ? " selected" : ""}>${esc(themeName(k))} (${yTxt(THEMES[k].years[0])} – ${yTxt(THEMES[k].years[1])})</option>`).join("")}</select></label>
        <label>${T("cpBudgetL")} <select id="cnBudget">${[200, 300, 400, 600, 800].map((p) => `<option${p === C.budget ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpMaxP")} <select id="cnMax">${[2, 3, 4, 5, 6, 7, 8].filter((n) => n <= cities(C.theme).length).map((n) => `<option${n === C.max ? " selected" : ""}>${n}</option>`).join("")}</select></label>
        <label>${T("cpYearL")} <select id="cnYear">${years.map((k) => `<option value="${k}"${k === C.year ? " selected" : ""}>${yTxt(k)}</option>`).join("")}</select></label>
        <label>${T("cpYearsL")} <select id="cnYears"><option value="">${T("cpYearsAll")}</option>${DURATIONS.map((n) => `<option value="${n}"${n === C.years ? " selected" : ""}>${yrs(n)}</option>`).join("")}</select></label>
        <label>${T("cpArmyMaxL")} <select id="cnAMax">${ARMY_SIZES.map((p) => `<option${p === C.armyMax ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpAlliesL")} <select id="cnAllies">${["any", "free", "none"].map((k) => `<option value="${k}"${k === C.allies ? " selected" : ""}>${T("cpAllies_" + k)}</option>`).join("")}</select></label>
        <label>${T("cpHours")} <select id="cnHours">${[12, 24, 48, 72, 168].map((h) => `<option value="${h}"${h === C.hours ? " selected" : ""}>${T("cpHoursN", { n: h })}</option>`).join("")}</select></label></div>
      <div class="row wrapr">${[["plus", "cpPlusL"], ["eco", "cpEcoL"], ["events", "cpEventsL"], ["diplo", "cpDiploL"], ["teams", "cpTeamsL"], ["live", "cpLiveL"]].map(([k, t]) => `<label><input type="checkbox" data-cnr="${k}"${C[k] ? " checked" : ""}> ${T(t)}</label>`).join("")}</div>
      <div class="row wrapr"><label><input type="radio" name="cnOpen" value="1"${C.open ? " checked" : ""}> 🔓 ${T("cpOpenL")}</label><label><input type="radio" name="cnOpen" value="0"${C.open ? "" : " checked"}> 🔒 ${T("cpClosedL")}</label>
        ${C.open ? "" : `<label>${T("cpPassL")} <input id="cnPass" type="text" autocomplete="off" value="${esc(C.pass)}"></label>`}</div>
      <p class="mut small">${T(C.open ? "cpOpenHelp" : "cpClosedHelp")}</p>
      <h4>${T("cpListsL", { n: C.lists.length })}</h4><p class="mut small">${T("cpListsHelp")}</p>
      <p class="row wrapr"><input id="cnQ" type="search" placeholder="${esc(T("cpListsSearch"))}" value="${esc(C.q)}"><button type="button" id="cnAll">${T("cpListsPeriod")}</button><button type="button" id="cnNone">${T("cpListsNone")}</button></p>
      <div class="cplists">${shown.map((L) => `<label class="cpli"><input type="checkbox" data-cnl="${L.id}"${C.lists.includes(L.id) ? " checked" : ""}> #${L.id} ${esc(AP().listName(L))} <small class="mut">${esc(L.dates || "")}</small></label>`).join("") || `<p class="mut">—</p>`}</div>
      <p><button type="button" class="pri" id="cnGo">🗺 ${T("cpCreateGo")}</button></p>`;
    const q = (s) => el.querySelector(s);
    el.querySelectorAll("[data-cnr]").forEach((i) => (i.onchange = () => { C[i.dataset.cnr] = i.checked; }));
    q("#cnName").oninput = (e) => (C.name = e.target.value);
    q("#cnTheme").onchange = (e) => { C.theme = e.target.value; C.lists = null; C.max = Math.min(C.max, cities(C.theme).length); renderCreate(el); };
    q("#cnYear").onchange = (e) => { C.year = +e.target.value; C.lists = null; renderCreate(el); }; q("#cnAMax").onchange = (e) => (C.armyMax = +e.target.value); q("#cnYears").onchange = (e) => (C.years = e.target.value ? +e.target.value : null); q("#cnAllies").onchange = (e) => (C.allies = e.target.value);
    q("#cnBudget").onchange = (e) => (C.budget = +e.target.value); q("#cnMax").onchange = (e) => (C.max = +e.target.value); q("#cnHours").onchange = (e) => (C.hours = +e.target.value);
    el.querySelectorAll("[name=cnOpen]").forEach((r) => (r.onchange = () => { C.open = r.value === "1"; renderCreate(el); }));
    const pw = q("#cnPass"); if (pw) pw.oninput = (e) => (C.pass = e.target.value);
    let tq = null; q("#cnQ").oninput = (e) => { C.q = e.target.value; clearTimeout(tq); tq = setTimeout(() => { renderCreate(el); const i = el.querySelector("#cnQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    q("#cnAll").onclick = () => { C.lists = period.slice(); C.q = ""; renderCreate(el); }; q("#cnNone").onclick = () => { C.lists = []; renderCreate(el); };
    el.querySelectorAll("[data-cnl]").forEach((cb) => (cb.onchange = () => { const id = +cb.dataset.cnl; C.lists = cb.checked ? [...new Set([...C.lists, id])] : C.lists.filter((x) => x !== id); el.querySelector("h4").textContent = T("cpListsL", { n: C.lists.length }); }));
    q("#cnGo").onclick = async () => { if (!C.name.trim()) return AP().toast(T("cpNeedName")); if (C.lists.length < Math.max(2, C.max)) return AP().toast(T("cpNeedLists", { n: Math.max(2, C.max) }));
      if (!C.open && !C.pass.trim()) return AP().toast(T("cpErr_cp_pass"));
      const { data: id, error } = await sb().rpc("adlg_campaign_create", { p_name: C.name.trim(), p_theme: C.theme, p_open: C.open, p_pass: C.open ? null : C.pass.trim(), p_budget: C.budget, p_lists: C.lists, p_max: C.max, p_hours: C.hours, p_rules: { armyMax: C.armyMax, allies: C.allies, year: C.year, years: C.years, plus: C.plus, eco: C.plus && C.eco, events: C.events, diplo: C.diplo, teams: C.teams, live: C.live } });
      if (error) return AP().toast(cpErr(error)); CPNEW = null; JOIN = null; location.hash = "#sfida-camp-" + id; }; }

  // iscritti: degli altri giocatori si conoscono solo i punti degli eserciti e le liste alleate usate
  async function mpPlayers(id) { if (!SRV()) return (await sb().from("adlg_campaign_player").select("*").eq("campaign_id", id).order("joined_at")).data || [];
    const { data: ps } = await sb().from("adlg_campaign_player").select("campaign_id,user_id,name,list_id,cap,joined_at,team").eq("campaign_id", id).order("joined_at"); const { data: ar } = await sb().rpc("adlg_campaign_armies", { p_id: id }); return (ps || []).map((p) => Object.assign(p, (ar || {})[p.user_id] || { armies: [] })); }
  // ---------- una campagna ----------
  async function renderCamp(box, id) { const me = uid(); if (!me) { box.insertAdjacentHTML("beforeend", `<div class="card"><p>${T("saveLogin")}</p></div>`); return; }
    let { data: c } = await sb().from("adlg_campaign").select(SRV() ? "id,created_at,created_by,name,theme,open,has_pass,budget,lists,max_players,turn_hours,status,rules,ver,deadline,winner,ended_at" : "*").eq("id", id).maybeSingle();
    if (!c) { const { data: pv } = await sb().rpc("adlg_campaign_preview", { p_id: id }); if (!pv) { box.insertAdjacentHTML("beforeend", `<div class="card"><p class="err">${T("cpNotFound")}</p><p><a href="#sfida-camp">← ${T("cpBackList")}</a></p></div>`); return; }
      return renderSignup(box, Object.assign({ preview: true }, pv), [], me); }
    if (SRV() && (c.status === "play" || c.status === "over")) { const r = await srv({ id, action: "open" }); if (r.error) { box.insertAdjacentHTML("beforeend", `<div class="card"><p class="err">${esc(cpErr(r.error))}</p><p><a href="#sfida-camp">← ${T("cpBackList")}</a></p></div>`); return; } c = r.c; }
    else if (c.status === "play" && await mpAutoResolve(c)) { const r = await sb().from("adlg_campaign").select("*").eq("id", id).maybeSingle(); c = r.data; }
    const ps = await mpPlayers(id);
    if (c.status === "signup" || c.status === "cancelled" || !c.state) return renderSignup(box, c, ps || [], me);
    // la partita: stato condiviso, gli ordini già dati da me (per vederli sulla mappa) e chi ha già mandato gli ordini
    const { data: who } = await sb().rpc("adlg_campaign_orders_who", { p_id: id });
    const lv = c.rules && c.rules.live && c.state.phase === "battles" ? (await sb().from("adlg_campaign_live").select("*").eq("campaign_id", id).eq("turn", c.state.turn)).data : []; const msgs = (await sb().from("adlg_campaign_msg").select("*").eq("campaign_id", id).order("created_at", { ascending: false }).limit(60)).data;
    MP = { c, ps: ps || [], who: who || [], live: lv || [], msgs: msgs || [] }; S = clone(c.state); S.mp = true; S.me = me; MPO = { buy: [], newArmy: 0, scout: [], acts: [] }; SEL = SEL && S.armies.some((a) => a.id === SEL && a.side === me) ? SEL : null;
    if (S.phase === "orders" && S.factions[me]) { const { data: mo } = await sb().from("adlg_campaign_orders").select("orders").eq("campaign_id", id).eq("user_id", me).eq("turn", S.turn).maybeSingle();
      const o = mo && mo.orders; if (o) { const moves = () => Object.entries(o.moves || {}).forEach(([aid, r]) => { const a = S.armies.find((x) => x.id === aid && x.side === me); if (a) { a.path = Array.isArray(r) ? r : [r]; a.order = a.path[a.path.length - 1]; } });
        (o.buy || []).forEach((aid) => { const a = S.armies.find((x) => x.id === aid); if (a && buyBack(a, 0)) MPO.buy.push(aid); });
        (o.scout || []).forEach((aid) => { const a = S.armies.find((x) => x.id === aid && x.side === me); if (a && !a.scout && S.treasury[me] >= SCOUT_COST) { a.scout = true; S.treasury[me] -= SCOUT_COST; MPO.scout.push(aid); } });
        for (let i = 0; i < (o.newArmy || 0); i++) if (S.treasury[me] >= 100) { const x = newArmyFor(me, S.factions[me].list, 100, capOf(me)); x.fresh = true; S.armies.push(x); S.treasury[me] -= 100; MPO.newArmy++; }
        (o.acts || []).forEach((x) => { if (DIPT.includes(x.t) ? dipAct(me, x, true) : P.act(me, x, true)) MPO.acts.push(x); }); moves(); } }
    drawCamp(box); }
  // la partita a più giocatori disegnata dallo stato in memoria (gli ordini non ancora inviati restano finché non si ricarica)
  function drawCamp(box) { const c = MP.c, me = uid();
    box.insertAdjacentHTML("beforeend", `<div class="card cpmphead"><h3>🗺 ${esc(c.name)} ${c.open ? "" : "🔒"} <span class="vmst cp-${c.status}">${esc(stName(c))}</span></h3></div>`);
    renderPlay(box); if (S.factions[me]) box.insertAdjacentHTML("beforeend", dipHtml() + msgHtml()); dipBind(box);
    if (c.created_by === me && c.status === "play") { box.insertAdjacentHTML("beforeend", `<p><button type="button" class="lnk" id="cpCancel">✕ ${T("cpCancel")}</button></p>`); box.querySelector("#cpCancel").onclick = () => cancelCamp(c.id); } }
  function dipHtml() { const me = S.me, fs = Object.keys(S.factions).filter((f) => f !== me && !S.factions[f].out); if (!fs.length || S.phase === "over") return ""; const can = canOrder();
    const off = (a, b) => (S.off || {})[a + ">" + b];
    return `<div class="card"><h3>🤝 ${T("cpDipTitle")}</h3><p class="mut small">${T("cpDipHelp")}</p><div class="tscroll"><table class="st"><tbody>${fs.map((f) => { const t = treaty(me, f), tm = team(f) != null && team(f) === team(me); const st = tm ? T("cpDipTeam") : t ? T("cpDip_" + t.k) + ((S.dipEnd || []).includes(pair(me, f)) ? " · " + T("cpDipEnding") : "") : T("cpDipWar");
      return `<tr><td><i class="cpdot" style="background:${S.factions[f].color}"></i> ${esc(fN(f))}</td><td><b>${st}</b>${off(f, me) ? `<br><small>📩 ${T("cpDipOffers", { k: T("cpDip_" + off(f, me)) })}</small>` : ""}${off(me, f) ? `<br><small class="mut">⌛ ${T("cpDipOffered", { k: T("cpDip_" + off(me, f)) })}</small>` : ""}</td>
        <td>${can ? `${S.diplo && !tm ? (t ? `<button type="button" data-cpdip="dx|${f}">💔 ${T("cpDipBreak")}</button>` : ["truce", "ally"].map((k) => `<button type="button" data-cpdip="do|${f}|${k}">${k === "ally" ? "🤝" : "🕊"} ${T(off(f, me) === k ? "cpDipAccept" : "cpDipAsk", { k: T("cpDip_" + k) })}</button>`).join(" ")) : ""} <button type="button" data-cpdip="gv|${f}">💰 ${T("cpDipGive", { n: 25 })}</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div></div>`; }
  function msgHtml() { const me = S.me, nm = (u) => (MP.ps.find((p) => p.user_id === u) || {}).name || "?";
    return `<div class="card"><h3>✉ ${T("cpMsgTitle")}</h3><div class="row wrapr"><select id="cpMsgTo"><option value="">${T("cpMsgAll")}</option>${MP.ps.filter((p) => p.user_id !== me).map((p) => `<option value="${esc(p.user_id)}">🔒 ${esc(p.name)}</option>`).join("")}</select><input id="cpMsgT" maxlength="500" placeholder="${esc(T("cpMsgPh"))}"><button type="button" class="pri" id="cpMsgGo">${T("cpMsgSend")}</button></div>
      <ul class="cpmsgs">${MP.msgs.map((m) => `<li><b>${esc(nm(m.from_user))}</b>${m.to_user ? ` 🔒 → ${esc(nm(m.to_user))}` : ""} <small class="mut">${esc(fmtD(m.created_at))}</small><br>${esc(m.body)}</li>`).join("") || `<li class="mut">${T("cpMsgNone")}</li>`}</ul></div>`; }
  function dipBind(box) { box.querySelectorAll("[data-cpdip]").forEach((b) => (b.onclick = () => { const [t, to, k] = b.dataset.cpdip.split("|"); const o = t === "gv" ? { t, to, n: 25 } : t === "do" ? { t, to, k } : { t, to }; if (!dipAct(S.me, o, true)) return AP().toast(T(t === "gv" ? "cpNoGold" : "cpDipNo")); MPO.acts.push(o); AP().toast(T("cpDipSent")); render(); }));
    const g = box.querySelector("#cpMsgGo"); if (g) g.onclick = async () => { const v = box.querySelector("#cpMsgT").value.trim(); if (!v) return; g.disabled = true; const { error } = await sb().rpc("adlg_campaign_msg_send", { p_id: MP.c.id, p_to: box.querySelector("#cpMsgTo").value || null, p_body: v }); g.disabled = false; if (error) return AP().toast(cpErr(error));
      const { data } = await sb().from("adlg_campaign_msg").select("*").eq("campaign_id", MP.c.id).order("created_at", { ascending: false }).limit(60); MP.msgs = data || []; render(); }; }
  // proposte e trattati: viaggiano negli ordini; un accordo nasce quando entrambi lo hanno proposto, la rottura vale dal turno dopo
  function dipAct(f, o, local) { const to = o.to; if (!S.mp || !S.factions[to] || to === f || S.factions[to].out || S.factions[f].out) return false;
    if (o.t === "gv") { const n = Math.round(+o.n); if (!(n > 0) || (S.treasury[f] || 0) < n) return false; S.treasury[f] -= n; if (!local) { S.treasury[to] = (S.treasury[to] || 0) + n; log(T("cpLogGive", { a: fN(f), b: fN(to), n })); } return true; }
    if (!S.diplo) return false;
    if (o.t === "dx") { if (!treaty(f, to)) return false; (S.dipEnd = S.dipEnd || []).includes(pair(f, to)) || S.dipEnd.push(pair(f, to)); if (!local) log(T("cpLogBreak", { a: fN(f), b: fN(to) })); return true; }
    if (o.t === "do") { if (!["truce", "ally"].includes(o.k) || treaty(f, to)) return false; S.off = S.off || {}; S.off[f + ">" + to] = o.k; if (!local && S.off[to + ">" + f] === o.k) { S.dip = S.dip || {}; S.dip[pair(f, to)] = { k: o.k, t: S.turn }; delete S.off[f + ">" + to]; delete S.off[to + ">" + f]; log(T("cpLogTreaty", { a: fN(f), b: fN(to), k: T("cpDip_" + o.k) })); } return true; }
    return false; }
  const DIPT = ["do", "dx", "gv"];
  async function cancelCamp(id) { if (!confirm(T("cpCancelQ"))) return; const { error } = await sb().rpc("adlg_campaign_cancel", { p_id: id }); if (error) return AP().toast(cpErr(error)); location.hash = "#sfida-camp"; }

  // iscrizioni: elenco degli iscritti, iscrizione (lista libera, capitale libera, eserciti), inviti e avvio per il creatore
  async function renderSignup(box, c, ps, me) { const th = THEMES[c.theme], R0 = Object.fromEntries(th.regions.map((r) => [r[0], r]));
    const meP = ps.find((p) => p.user_id === me); const isCreator = c.created_by === me;
    const takenL = c.preview ? c.taken || [] : ps.filter((p) => p.user_id !== me).map((p) => p.list_id), takenC = c.preview ? c.caps || [] : ps.filter((p) => p.user_id !== me).map((p) => p.cap);
    let invited = false; if (!c.preview) { const { data: iv } = await sb().from("adlg_campaign_invite").select("user_id").eq("campaign_id", c.id).eq("user_id", me).maybeSingle(); invited = !!iv; }
    const needPass = !c.open && !meP && !isCreator && !invited; const nPl = c.preview ? c.players : ps.length;
    box.insertAdjacentHTML("beforeend", `<div class="card"><h3>🗺 ${esc(c.name)} ${c.open ? "🔓" : "🔒"} <span class="vmst cp-${c.status}">${esc(stName(c))}</span></h3>
      <p class="mut">${esc(themeName(c.theme))} (${yTxt(th.years[0])} – ${yTxt(th.years[1])}) · ${T("cpBudgetL")}: ${c.budget} · ${T("cpPlayers")}: ${nPl}/${c.max_players || c.max}${c.turn_hours ? ` · ${T("cpHours")}: ${T("cpHoursN", { n: c.turn_hours })}` : ""}</p><p class="small">📜 ${esc(rulesTxt(c))}</p>
      ${c.preview ? "" : `<table class="st"><thead><tr><th>${T("cpPlayer")}</th><th>${T("cpArmyList")}</th><th>${T("cpCapital")}</th><th>${T("cpArmiesN")}</th>${(c.rules || {}).teams ? `<th>${T("cpTeamCol")}</th>` : ""}</tr></thead><tbody>${ps.map((p) => `<tr><td>${esc(p.name)}${p.user_id === c.created_by ? " 👑" : ""}</td><td>${esc(listLbl(p.list_id))}</td><td>👑 ${esc(R0[p.cap] ? R0[p.cap][8] || R0[p.cap][1] : p.cap)}</td><td>${(p.armies || []).map((a) => a.points).join(" + ")} pt</td>${(c.rules || {}).teams ? `<td>${c.status === "signup" && (p.user_id === me || isCreator) ? `<select data-cpteam="${esc(p.user_id)}"><option value="">${T("cpTeamAuto")}</option>${[0, 1].map((n) => `<option value="${n}"${p.team === n ? " selected" : ""}>${T("cpTeamN", { n: n + 1 })}</option>`).join("")}</select>` : p.team == null ? T("cpTeamAuto") : T("cpTeamN", { n: p.team + 1 })}</td>` : ""}</tr>`).join("") || `<tr><td colspan="5" class="mut">${T("cpNoPlayers")}</td></tr>`}</tbody></table>`}
      ${c.status === "cancelled" ? `<p class="msg err">${T("cpCancelled")}</p>` : ""}
      <p><a href="#sfida-camp">← ${T("cpBackList")}</a></p></div>`);
    box.querySelectorAll("[data-cpteam]").forEach((i) => (i.onchange = async () => { if (i.value === "") return; const { error } = await sb().rpc("adlg_campaign_team_set", { p_id: c.id, p_user: i.dataset.cpteam, p_team: +i.value }); if (error) return AP().toast(cpErr(error)); AP().toast(T("cpTeamSaved")); render(); }));
    if (c.status !== "signup") return;
    if (invited && !meP && !isCreator) { box.insertAdjacentHTML("beforeend", `<div class="card vminv"><p>✉ ${T("cpInvYou")} <button type="button" class="lnk" id="cpInvNo">${T("cpInvNo")}</button></p></div>`);
      box.querySelector("#cpInvNo").onclick = async () => { if (!confirm(T("cpInvNoQ"))) return; const { error } = await sb().rpc("adlg_campaign_uninvite", { p_id: c.id }); if (error) return AP().toast(cpErr(error)); location.hash = "#home"; }; }
    if (isCreator) { const link = location.origin + location.pathname + "#sfida-camp-" + c.id;
      box.insertAdjacentHTML("beforeend", `<div class="card"><h3>👑 ${T("cpCreatorBox")}</h3><p class="row wrapr"><input type="text" readonly value="${esc(link)}" class="vmlink" id="cpLink"><button type="button" id="cpCopy">📋 ${T("vmCopy")}</button></p>
        ${c.open ? "" : `<p class="mut small">${T("cpClosedShare")}</p>`}
        <div id="cpInvBox"></div>
        <p><button type="button" class="pri" id="cpStartGo"${ps.length >= 2 ? "" : " disabled"}>▶ ${T("cpStartMp", { n: ps.length })}</button> <button type="button" class="lnk" id="cpCancel">✕ ${T("cpCancel")}</button></p></div>`);
      box.querySelector("#cpCopy").onclick = () => { const i = box.querySelector("#cpLink"); i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand("copy"); } AP().toast(T("vmCopied")); };
      inviteBox(box.querySelector("#cpInvBox"), c).catch((e) => console.error(e));
      box.querySelector("#cpStartGo").onclick = async () => { if ((c.rules || {}).teams && ps.every((p) => p.team != null && p.team === ps[0].team)) return AP().toast(T("cpErr_cp_oneteam")); if (!confirm(T("cpStartQ"))) return; if (SRV()) { const r = await srv({ id: c.id, action: "start" }); if (r.error) return AP().toast(cpErr(r.error)); S = null; render(); return; } const { data: fresh } = await sb().from("adlg_campaign_player").select("*").eq("campaign_id", c.id).order("joined_at");
        const st = mpInitial(c, fresh || []); const out = clone(st); const { error } = await sb().rpc("adlg_campaign_start", { p_id: c.id, p_state: out }); if (error) return AP().toast(cpErr(error)); S = null; render(); };
      box.querySelector("#cpCancel").onclick = () => cancelCamp(c.id); }
    if (meP) box.insertAdjacentHTML("beforeend", `<p><button type="button" class="lnk" id="cpLeave">${T("cpLeave")}</button></p>`);
    const lv = box.querySelector("#cpLeave"); if (lv) lv.onclick = async () => { if (!confirm(T("cpLeaveQ"))) return; await sb().rpc("adlg_campaign_leave", { p_id: c.id }); JOIN = null; render(); };
    if (!meP && nPl >= (c.max_players || c.max)) { box.insertAdjacentHTML("beforeend", `<div class="card"><p class="mut">${T("cpErr_cp_full")}</p></div>`); return; }
    const allyUsed = c.preview ? c.allyUsed || [] : [...new Set(ps.filter((p) => p.user_id !== me).flatMap((p) => p.allies || (p.armies || []).flatMap((a) => (a.army.corps || []).filter((k) => k.ally).map((k) => k.ally.list))))];
    // con «alleati solo da liste libere» non si può scegliere una lista che un altro usa già come alleato
    renderJoin(box, c, meP, (c.rules || {}).allies === "free" ? [...new Set([...takenL, ...allyUsed])] : takenL, takenC, needPass, takenL); }

  // inviti: elenco dei giocatori con la ricerca, se ne spuntano quanti se ne vuole; sotto, chi è già stato invitato
  async function inviteBox(el, c) { const { data, error } = await sb().rpc("adlg_campaign_invitable", { p_id: c.id }); if (error) { el.innerHTML = `<p class="err">${esc(cpErr(error))}</p>`; return; }
    const L = data || [], sel = new Set(); let q = ""; const byId = (id) => L.find((u) => u.id === id); const lbl = (u) => `${esc(u.name)}${u.club ? ` <small class="mut">${esc(u.club)}</small>` : ""}`;
    const plain = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    el.innerHTML = `<h4>✉ ${T("cpInvTitle")}</h4><p class="mut small">${T("cpInvHelp")}</p><p><input type="search" id="cpInvQ" placeholder="${esc(T("cpInvSearch"))}" aria-label="${esc(T("cpInvSearch"))}"></p><div class="cplists" id="cpInvRes"></div>
      <p><button type="button" class="pri" id="cpInvGo" disabled></button></p><div id="cpInvDone"></div>`;
    const go = el.querySelector("#cpInvGo"); const btn = () => { go.disabled = !sel.size; go.textContent = "✉ " + T("cpInvGo", { n: sel.size }); };
    const list = () => { const w = plain(q).split(/\s+/).filter(Boolean); const R = L.filter((u) => !u.invited && !u.joined && w.every((x) => plain(u.name + " " + (u.club || "")).includes(x)));
      el.querySelector("#cpInvRes").innerHTML = R.map((u) => `<label class="cpli"><input type="checkbox" data-cpinv="${esc(u.id)}"${sel.has(u.id) ? " checked" : ""}> ${lbl(u)}</label>`).join("") || `<p class="mut">${T("vmOppNone")}</p>`;
      el.querySelectorAll("[data-cpinv]").forEach((b) => (b.onchange = () => { b.checked ? sel.add(b.dataset.cpinv) : sel.delete(b.dataset.cpinv); btn(); })); };
    const done = () => { const I = L.filter((u) => u.invited); el.querySelector("#cpInvDone").innerHTML = I.length ? `<h4>${T("cpInvList", { n: I.length })}</h4><ul class="small">${I.map((u) => `<li>${lbl(u)} · ${u.joined ? `✅ ${T("cpInvJoined")}` : `⏳ ${T("cpInvWait")} <button type="button" class="lnk" data-cpuninv="${esc(u.id)}">✕ ${T("cpInvRemove")}</button>`}</li>`).join("")}</ul>` : "";
      el.querySelectorAll("[data-cpuninv]").forEach((b) => (b.onclick = async () => { b.disabled = true; const { error: e } = await sb().rpc("adlg_campaign_uninvite", { p_id: c.id, p_user: b.dataset.cpuninv }); if (e) { b.disabled = false; return AP().toast(cpErr(e)); } byId(b.dataset.cpuninv).invited = false; list(); done(); })); };
    el.querySelector("#cpInvQ").oninput = (e) => { q = e.target.value; list(); };
    go.onclick = async () => { go.disabled = true; const names = []; let err = null; for (const id of [...sel]) { const { error: e } = await sb().rpc("adlg_campaign_invite_user", { p_id: c.id, p_user: id }); if (e) { err = e; break; } const u = byId(id); u.invited = true; sel.delete(id); names.push(u.name); }
      btn(); list(); done(); AP().toast(err ? cpErr(err) : T("cpInvited", { n: names.length > 3 ? T("cpInvNPl", { n: names.length }) : names.join(", ") })); };
    btn(); list(); done(); }

  function renderJoin(box, c, meP, takenL, takenC, needPass, otherL) { const th = THEMES[c.theme]; const RU = c.rules || {}; const yr = RU.year != null ? RU.year : null;
    const lists = (c.lists || []).filter((id) => LISTS()[id]); const freeL = lists.filter((id) => !takenL.includes(id)); const freeC = cities(c.theme).filter((r) => !takenC.includes(r[0]));
    if (!JOIN || JOIN.id !== c.id) JOIN = { id: c.id, list: meP ? meP.list_id : freeL[0], cap: meP ? meP.cap : null, armies: meP ? clone(meP.armies) : [], pass: "" };
    const J = JOIN; if (!freeL.includes(J.list)) { J.list = freeL[0]; J.armies = []; J.cap = null; }
    // ogni lista parte dalla sua capitale storica; si sceglie solo se la sua terra non è su questa mappa
    const own = {}; Object.values(th.factions).forEach((f) => f.lists.forEach((l) => (own[l] = own[l] || f.cap))); const HM = window.ADLG_CPHOMES(c.theme, lists, own), hm = HM[J.list] || {}; const kept = new Set(Object.entries(HM).filter(([l, h]) => h.near && +l !== J.list).map(([, h]) => h.id));
    const isFree = (r) => freeC.some((x) => x[0] === r), open1 = freeC.filter((r) => !kept.has(r[0])), choice = open1.length ? open1 : freeC; const home = hm.id && isFree(hm.id) ? hm.id : (hm.next || []).find((r) => choice.some((x) => x[0] === r)) || (choice[0] || [])[0];
    if (hm.near || !J.cap || !choice.some((r) => r[0] === J.cap)) J.cap = home; const R0 = Object.fromEntries(th.regions.map((r) => [r[0], r])), cName = (id) => (R0[id] ? esc(R0[id][8] || R0[id][1]) : "?");
    const used = J.armies.reduce((t, a) => t + a.points + (a.scout ? SCOUT_COST : 0), 0), left = c.budget - used; const mineL = (window.__CP_MINE || []).filter((m) => m.list_id === J.list && m.points <= left && m.points <= (RU.armyMax || 1000));
    const el = document.createElement("div"); el.className = "card cpjoin"; box.appendChild(el);
    el.innerHTML = `<h3>${meP ? "✏ " + T("cpEditJoin") : "✍ " + T("cpJoin")}</h3>
      <div class="row wrapr"><label>${T("cpArmyList")} <select id="cjL">${lists.map((id) => `<option value="${id}"${id === J.list ? " selected" : ""}${takenL.includes(id) ? " disabled" : ""}>${esc(listLbl(id))}${takenL.includes(id) ? " — " + T("cpTaken") : HM[id] && HM[id].near ? " · 👑 " + cName(HM[id].id) : ""}</option>`).join("")}</select></label>
        ${hm.near ? `<span id="cjCap">👑 ${T("cpCapital")}: <b>${cName(J.cap)}</b></span>` : `<label>${T("cpCapital")} <select id="cjC">${choice.map((r) => `<option value="${r[0]}"${r[0] === J.cap ? " selected" : ""}>${cName(r[0])}</option>`).join("")}</select></label>`}</div>
      <p class="small mut">${T(!hm.near ? "cpHomeFree" : J.cap === hm.id ? "cpHomeOwn" : "cpHomeTaken")}</p>${meP && meP.list_id === J.list && meP.cap !== J.cap ? `<p class="msg err">${T("cpHomeFix", { a: R0[meP.cap] ? R0[meP.cap][8] || R0[meP.cap][1] : meP.cap })}</p>` : ""}
      <p>${T("cpBuildLeft", { n: left, t: c.budget })}</p>
      <p class="small">📜 ${esc(rulesTxt(c))}</p>
      <div class="row wrapr"><label>${T("cpArmyPts")} <select id="cjP">${ARMY_SIZES.filter((p) => p <= left && p <= (RU.armyMax || 1000)).map((p) => `<option${p === 200 ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpArmyFrom")} <select id="cjF"><option value="">🎲 ${T("cpArmyAuto")}</option>${mineL.map((m) => `<option value="${m.id}">📋 ${esc(m.name)} (${m.total}/${m.points})</option>`).join("")}</select></label>
        <label title="${esc(T("cpScoutHelp"))}"><input type="checkbox" id="cjS"> 🔭 ${T("cpScoutL", { p: SCOUT_COST })}</label>
        <button type="button" id="cjAdd"${left >= 100 && J.list && (RU.armyMax || 1000) >= 100 ? "" : " disabled"}>➕ ${T("cpArmyAdd")}</button></div>
      <ul class="cparmies">${J.armies.map((a, i) => `<li>#${a.army.list} ${esc(AP().listName(LISTS()[a.army.list]))} · ${a.points} pt${a.scout ? ` · 🔭 +${SCOUT_COST}` : ""} · ${nUnits(a.army)} ${T("unitsWord")} <button type="button" class="lnk" data-cjdel="${i}">✕</button></li>`).join("") || `<li class="mut">${T("cpNoArmies")}</li>`}</ul>
      ${needPass ? `<label>🔒 ${T("cpPassL")} <input id="cjPass" type="password" autocomplete="off"></label>` : ""}
      <p><button type="button" class="pri" id="cjGo"${J.armies.length && J.list && J.cap ? "" : " disabled"}>✅ ${T(meP ? "cpJoinSave" : "cpJoinGo")}</button></p>`;
    const q = (s) => el.querySelector(s); const redraw = () => { el.remove(); renderJoin(box, c, meP, takenL, takenC, needPass); };
    q("#cjL").onchange = (e) => { J.list = +e.target.value; J.armies = []; J.cap = null; redraw(); }; if (q("#cjC")) q("#cjC").onchange = (e) => (J.cap = e.target.value);
    q("#cjAdd").onclick = async () => { const from = q("#cjF").value; let ar, pts;
      if (from) { const { data } = await sb().from("armylists").select("data,points,total,list_id").eq("id", from).maybeSingle(); if (!data) return; ar = clone(data.data.army || data.data); pts = ar.points || data.points;
        if (cost(ar) > ar.points) return AP().toast(T("cpTooMuch", { n: cost(ar), l: ar.points })); ar.year = yr;
        const allies = (ar.corps || []).filter((k) => k.ally).map((k) => k.ally.list);
        if (RU.allies === "none" && allies.length) return AP().toast(T("cpErr_cp_noally"));
        if (RU.allies === "free" && allies.some((l) => (otherL || []).includes(l))) return AP().toast(T("cpErr_cp_allytaken"));
        const er = SF().errsOf(ar); if (er.length) return AP().toast(T("cpArmyBad", { e: er[0].msg || er[0].text || "" })); }
      else { pts = +q("#cjP").value; // generato: si riprova finché l'esercito è valido nell'anno della campagna
        for (let k = 0; k < 12; k++) { ar = SF().botBuild(LISTS()[J.list], pts, Math.random); ar.year = yr; (ar.corps || []).forEach((x) => { if (RU.allies === "none") delete x.ally; }); if (!SF().errsOf(ar).length) break; } }
      const sc = q("#cjS").checked; if (pts + (sc ? SCOUT_COST : 0) > left || pts > (RU.armyMax || 1000)) return AP().toast(T("cpTooMuch", { n: pts + (sc ? SCOUT_COST : 0), l: Math.min(left, RU.armyMax || 1000) }));
      J.armies.push(sc ? { points: pts, army: ar, scout: true } : { points: pts, army: ar }); redraw(); };
    el.querySelectorAll("[data-cjdel]").forEach((b) => (b.onclick = () => { J.armies.splice(+b.dataset.cjdel, 1); redraw(); }));
    q("#cjGo").onclick = async () => { const pw = q("#cjPass"); const { data, error } = await sb().rpc("adlg_campaign_join", { p_id: c.id, p_list: J.list, p_cap: J.cap, p_armies: J.armies, p_pass: pw ? pw.value : null });
      if (error) return AP().toast(cpErr(error)); if (data === false) return AP().toast(T("regPassBad")); AP().toast(T("cpJoined")); render(); }; }

  // ---------- eserciti nascosti: il server risolve i turni e manda a ogni giocatore solo ciò che può vedere ----------
  // In locale (prove automatiche) si lavora direttamente sulle tabelle, come prima.
  const SRV = () => !/^(localhost|127\.0\.0\.1)$/.test(location.hostname || "");
  async function srv(body) { const { data, error } = await sb().functions.invoke("campaign-run", { body }); if (error || !data || data.error) { let m = data && data.error; if (!m && error && error.context && error.context.json) { try { m = (await error.context.json()).error; } catch (e) {} } return { error: { message: m || (error && error.message) || "?" } }; } return data; }
  // stato per un giocatore: degli eserciti sconosciuti restano posizione e fazione, più le percentuali se li vedono gli scout
  function redact(st, me) { S = clone(st); S.mp = true; S.me = me; const full = S;
    const facing = new Set((full.pending || []).filter((p) => p.a.f === me || p.b.f === me).flatMap((p) => [p.a.id, p.b.id])); // chi si affronta conosce l'avversario
    const armies = full.armies.map((a) => { if (known(a, me) || facing.has(a.id)) return a; const o = { id: a.id, side: a.side, region: a.region, hid: true, from: a.from || null, trail: a.trail || null }; if (scouted(a, me)) o.rep = scoutReport(a); return o; });
    const out = Object.assign({}, full, { armies, treasury: { [me]: (full.treasury || {})[me] || 0 }, ...(full.stock ? { stock: { [me]: full.stock[me] || { w: 0, i: 0, f: 0 } }, taxl: { [me]: (full.taxl || {})[me] == null ? 1 : full.taxl[me] } } : {}) }); delete out.me; delete out.mp; out.mp = true;
    out.off = Object.fromEntries(Object.entries(full.off || {}).filter(([k]) => k.split(">").includes(me))); return out; }
  // previsione a parole per un esercito visto solo dagli scout (la calcola il server, che conosce l'esercito vero)
  function srvForecast(st, me, x, y) { S = clone(st); S.mp = true; S.me = me; const a = S.armies.find((q) => q.id === x && q.side === me), b = S.armies.find((q) => q.id === y); if (!a || !b || !(known(b, me) || scouted(b, me))) return null; a.from = a.region; return P.fcText(a, b, b.region); }
  let HOST = null;
  async function render(host) { const fresh = !!host; if (host) HOST = host; host = HOST; if (!host) return;
    const api = SF(); if (!api || !(api.unlocked() || (api.guest && api.guest()))) { host.insertAdjacentHTML("beforeend", `<div class="card"><p>🔒 ${T("sfRestricted")}</p></div>`); return; }
    // il contenuto della scheda va ridisegnato senza toccare l'intestazione della Sfida
    let box = host.querySelector("#cpBox"); if (!box) { host.insertAdjacentHTML("beforeend", `<div id="cpBox"></div>`); box = host.querySelector("#cpBox"); } box.innerHTML = "";
    if (AP().session && !window.__CP_MINE) { const { data } = await AP().sb.from("armylists").select("id,name,list_id,points,total").eq("owner", AP().session.user.id).order("updated_at", { ascending: false }).limit(200); window.__CP_MINE = data || []; }
    // #sfida-camp: elenco delle campagne a più giocatori; #sfida-camp-solo: contro il computer; #sfida-camp-<id>: una campagna
    const hv = location.hash.replace(/^#sfida-camp-?/, "");
    if (/^t-/.test(hv) && window.ADLG_CPTOUR) { MP = null; S = null; return window.ADLG_CPTOUR.page(box, hv.slice(2)); }
    if (!api.unlocked() && !/^[0-9a-f]{8}-/.test(hv)) { MP = null; S = null; return renderGuest(box); } // invitato: solo le sue campagne
    if (hv && hv !== "solo") { if (!fresh && !MPFRESH && S && S.mp && MP && MP.c.id === hv) return drawCamp(box); MPFRESH = false; if (S && !S.mp) S = null; return renderCamp(box, hv); }
    if (!hv) { MP = null; if (S && S.mp) S = null; return renderHub(box); }
    if (S && S.mp) S = null; MP = null; if (!S) S = load();
    box.insertAdjacentHTML("beforeend", `<p><a href="#sfida-camp">← ${T("cpBackList")}</a></p>`);
    if (!S) return renderSetup(box);
    if (S.phase === "build") return renderBuild(box);
    renderPlay(box); if (S.phase === "over") renderSetup(box);
  }
  // risultato di una battaglia giocata nella Sfida: si registra subito e si torna alla campagna
  function fightDone(score) { if (!S) S = load(); if (!S || S.mp || S.phase !== "fight" || !S.fight) return false; resolveFight(S.fight, score); stepFights(); return true; }
  window.ADLG_CAMPAIGN = { _srv: { redact, forecast: srvForecast, initial: mpInitial, resolve: mpAutoResolve, build: (l, p) => SF().botBuild(LISTS()[l], p, Math.random) }, render, fightDone, _plus: P, _endTurn: endTurn, _dip: dipAct, _enemy: (a, b) => enemy(a, b), _diary: openDiary, _openReplay: openReplay, THEMES, mineBox, _known: (id, f) => known(S.armies.find((a) => a.id === id), f), _scouted: (id, f) => scouted(S.armies.find((a) => a.id === id), f), _report: (id) => scoutReport(S.armies.find((a) => a.id === id)), _type: troopType, _mpInitial: mpInitial, _mpResolve: mpResolveOrders, _mpFinish: mpFinish, _S: () => S, _setS: (x) => { S = x; }, _income: (f) => income(f), _state: () => S, _setState: (x) => { S = x; }, _supplied: (id) => supplied(S.armies.find((a) => a.id === id)), _winterLoss: (id) => winterLoss(S.armies.find((a) => a.id === id)), _endTurn: () => endTurn(), _reachable: (id) => reachable(S.armies.find((a) => a.id === id)) };
})();
