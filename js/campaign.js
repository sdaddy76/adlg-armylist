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
  const themeName = (id) => T("cpTheme_" + id);
  const facName = (th, f) => { const x = THEMES[th].factions[f]; return T("cpLang") === "en" && x.name_en ? x.name_en : x.name; };
  const REG = (S) => Object.fromEntries(THEMES[S.theme].regions.map(([id, name, x, y, terrain, owner, city, mud, cityName, rich]) => [id, { id, name, x, y, terrain, owner, city: !!city, mud: !!mud, cityName: cityName || "", rich: !!rich }]));
  // monete in primavera: regione senza città 5, città 10, città costiera 15, capitale e città ricche 25
  const COINS = { land: 5, city: 10, coast: 15, cap: 25, rich: 25 };
  const coastal = (S, r) => THEMES[S.theme].edges.some((e) => e[2] && (e[0] === r || e[1] === r));
  const isCap = (S, r) => Object.values(THEMES[S.theme].factions).some((f) => f.cap === r);
  const coinsOf = (S, R) => !R.city ? COINS.land : isCap(S, R.id) ? COINS.cap : R.rich ? COINS.rich : coastal(S, R.id) ? COINS.coast : COINS.city;
  const cityKind = (S, R) => !R.city ? "" : isCap(S, R.id) ? "cap" : R.rich ? "rich" : coastal(S, R.id) ? "coast" : "city";
  const nbrs = (S, r, season) => THEMES[S.theme].edges.filter((e) => (e[0] === r || e[1] === r) && !(e[2] && season === "winter")).map((e) => (e[0] === r ? e[1] : e[0]));
  const isSea = (S, a, b) => THEMES[S.theme].edges.some((e) => e[2] && ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)));
  const other = (S, f) => Object.keys(THEMES[S.theme].factions).find((x) => x !== f);
  const season = (S) => SEASONS[S.turn % 4];
  const yearOf = (S) => THEMES[S.theme].years[0] + Math.floor(S.turn / 4);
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
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  const save = (S) => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { AP().toast(T("cpNoSave")); } };
  let S = null, SEL = null, SETUP = { theme: "punic", side: null, budget: 400 };
  const owner = (r) => S.owner[r];
  const armiesIn = (r, f) => S.armies.filter((a) => a.region === r && (!f || a.side === f));
  const income = (f) => Object.values(REG(S)).reduce((t, r) => t + (owner(r.id) === f ? coinsOf(S, r) : 0), 0);
  // rifornito: si traccia una linea lungo le strade (non il mare) dall'esercito alla propria capitale senza passare per territori nemici
  // le rotte per mare contano come strada solo tra due regioni proprie (porti tenuti dalla stessa fazione: es. Inghilterra–Calais)
  const supplyNbrs = (r, f) => THEMES[S.theme].edges.filter((e) => (e[0] === r || e[1] === r) && (!e[2] || (owner(e[0]) === f && owner(e[1]) === f))).map((e) => (e[0] === r ? e[1] : e[0]));
  const capOf = (f) => THEMES[S.theme].factions[f].cap;
  function supplied(a) { const cap = capOf(a.side), foe = other(S, a.side); if (owner(cap) !== a.side) return false; if (a.region === cap) return true;
    const seen = new Set([a.region]); let q = [a.region];
    while (q.length) { const nx = []; for (const r of q) for (const n of supplyNbrs(r, a.side)) { if (seen.has(n) || owner(n) === foe) continue; if (n === cap) return true; seen.add(n); nx.push(n); } q = nx; }
    return false; }
  // distanza dalla capitale in spazi (anche per mare): più si è lontani, più unità si perdono d'inverno senza rifornimenti
  function capDist(a) { const cap = capOf(a.side); if (a.region === cap) return 0; const seen = new Set([a.region]); let q = [a.region], d = 0;
    while (q.length) { d++; const nx = []; for (const r of q) for (const n of nbrs(S, r, "summer")) { if (seen.has(n)) continue; if (n === cap) return d; seen.add(n); nx.push(n); } q = nx; }
    return 6; }
  const winterLoss = (a) => Math.min(5, Math.max(1, capDist(a)));
  const log = (m) => { S.log.unshift(`${T("cpSeason_" + season(S))} ${yTxt(yearOf(S))}: ${m}`); S.log = S.log.slice(0, 80); };

  function startCampaign() {
    const th = THEMES[SETUP.theme]; const me = SETUP.side || Object.keys(th.factions)[0], bot = Object.keys(th.factions).find((x) => x !== me);
    S = { v: 1, theme: SETUP.theme, me, bot, turn: 0, owner: {}, armies: [], treasury: { [me]: 0, [bot]: 0 }, log: [], budget: SETUP.budget, phase: "build", left: SETUP.budget, battles: [] };
    th.regions.forEach((r) => (S.owner[r[0]] = r[5]));
    // il computer divide i suoi punti in eserciti da 200 (o 100 per il resto) nella capitale e nelle città
    let left = S.budget; const cities = th.regions.filter((r) => r[5] === bot && r[6]).map((r) => r[0]); let k = 0;
    while (left >= 100) { const p = left >= 200 ? 200 : 100; S.armies.push(newArmyFor(bot, th.factions[bot].lists[0], p, k === 0 ? th.factions[bot].cap : cities[k % cities.length])); left -= p; k++; }
    log(T("cpLogStart", { t: themeName(S.theme) })); save(S); SEL = null;
  }

  // ---------- movimento ----------
  // raggiungibili: uno spazio (due con il 70% di cavalleria); non si attraversa una regione con eserciti nemici;
  // inverno: niente invasioni (solo regioni proprie) e niente mare; autunno: nelle zone fangose ci si ferma
  function reachable(a) { const sea = season(S), R = REG(S); const out = new Set(); let front = [[a.region, moveRange(a.army)]]; const seen = { [a.region]: moveRange(a.army) };
    while (front.length) { const nx = [];
      for (const [r, mv] of front) { if (mv <= 0) continue;
        for (const n of nbrs(S, r, sea)) {
          if (sea === "winter" && owner(n) !== a.side) continue;
          let left = mv - 1; if (sea === "autumn" && R[n].mud) left = 0; if (isSea(S, r, n)) left = 0; // dal mare si sbarca e ci si ferma
          if (armiesIn(n).some((b) => b.side !== a.side)) left = 0; // incontro con il nemico: ci si ferma per la battaglia
          if (!out.has(n) || (seen[n] || -1) < left) { out.add(n); if ((seen[n] || -1) < left) { seen[n] = left; nx.push([n, left]); } } } }
      front = nx; }
    out.delete(a.region); return [...out]; }

  function botOrders() { const R = REG(S), f = S.bot, foe = S.me, sea = season(S);
    S.armies.filter((a) => a.side === f).forEach((a) => { const reach = reachable(a); a.order = null; if (!reach.length) return;
      const str = cost(a.army); const foeIn = (r) => armiesIn(r, foe).reduce((t, b) => t + cost(b.army), 0);
      // inverno: torna verso una regione propria se non è rifornito; altrimenti resta
      if (sea === "winter") { if (!supplied(a)) a.order = reach.find((r) => owner(r) === f) || null; return; }
      const score = (r) => { const fs = foeIn(r); let s = 0; if (R[r].id === THEMES[S.theme].factions[foe].cap) s += 6; if (owner(r) !== f) s += R[r].city ? 4 : 2;
        if (fs) s += str >= fs * 1.1 ? 3 : -8; return s + Math.random(); };
      const best = reach.map((r) => [r, score(r)]).sort((x, y) => y[1] - x[1])[0]; if (best && best[1] > 1) a.order = best[0]; }); }

  // ---------- fine del turno: movimenti, battaglie, conquiste, logoramento invernale, stagione successiva ----------
  function endTurn() {
    botOrders();
    S.armies.forEach((a) => { if (a.order && reachable(a).includes(a.order)) { a.from = a.region; a.region = a.order; } else a.from = null; a.order = null; });
    S.battles = [];
    const R = REG(S);
    for (const r of Object.keys(R)) {
      let guard = 0;
      while (guard++ < 6) { const mine = armiesIn(r, S.me), theirs = armiesIn(r, S.bot); if (!mine.length || !theirs.length) break;
        const a = mine.sort((x, y) => cost(y.army) - cost(x.army))[0], b = theirs.sort((x, y) => cost(y.army) - cost(x.army))[0];
        battle(a, b, r); }
    }
    S.armies = S.armies.filter(alive);
    // conquista: una regione con eserciti di una sola fazione passa a quella fazione
    for (const r of Object.keys(R)) { const fs = [...new Set(armiesIn(r).map((a) => a.side))]; if (fs.length === 1 && owner(r) !== fs[0]) { S.owner[r] = fs[0]; log(T("cpLogConq", { f: facName(S.theme, fs[0]), r: R[r].name })); } }
    if (season(S) === "winter") { // le armate non rifornite perdono unità a caso
      S.armies.forEach((a) => { if (!supplied(a)) { const n = winterLoss(a); loseUnits(a.army, n); log(T("cpLogAttr", { a: armyName(a), n })); } });
      S.armies = S.armies.filter(alive); }
    S.turn++;
    if (season(S) === "spring") { [S.me, S.bot].forEach((f) => (S.treasury[f] += income(f))); botSpend(); log(T("cpLogIncome", { n: S.treasury[S.me] })); }
    const win = winner(); if (win) { S.phase = "over"; S.win = win; log(T("cpLogWin", { f: facName(S.theme, win) })); }
    save(S); }

  function battle(a, b, r) { const R = REG(S); const reg = REGION_BATTLE[R[r].terrain] || "Pianura"; const seed = 1 + rnd(999999);
    let out; try { out = SF().quickBattle(a.army, b.army, seed, reg); } catch (e) { console.error(e); out = { res: { result: "D" }, score: [5, 5] }; }
    const [sa, sb] = out.score; const diff = Math.abs(sa - sb);
    const rec = { r: R[r].name, a: armyName(a), b: armyName(b), sa, sb, res: out.res.result };
    if (sa === sb) { // pareggio: chi è arrivato torna da dove veniva, tutti e due perdono un'unità
      loseUnits(a.army, 1); loseUnits(b.army, 1); const mover = a.from ? a : b.from ? b : b; retreat(mover, r); rec.out = T("cpDraw");
    } else { const [w, l] = sa > sb ? [a, b] : [b, a]; const n = Math.max(1, Math.round(diff / 2)); loseUnits(l.army, n); retreat(l, r);
      rec.out = T("cpWon", { w: armyName(w), n, l: armyName(l) }); }
    S.battles.push(rec); log(T("cpLogBattle", { r: rec.r, a: rec.a, b: rec.b, x: sa, y: sb })); }
  // ritirata: dove era prima, altrimenti in una regione vicina propria senza nemici; se non c'è, l'esercito è distrutto
  function retreat(x, r) { const ok = (n) => !armiesIn(n).some((b) => b.side !== x.side) && (owner(n) === x.side || n === x.from);
    const dest = x.from && ok(x.from) ? x.from : nbrs(S, r, "summer").find((n) => owner(n) === x.side && ok(n));
    if (dest) x.region = dest; else { x.army.corps.forEach((c) => (c.units = [])); log(T("cpLogDestroyed", { a: armyName(x) })); } x.from = null; }
  function winner() { const th = THEMES[S.theme]; for (const f of Object.keys(th.factions)) { const foe = other(S, f); if (owner(th.factions[foe].cap) === f) return f; if (!S.armies.some((a) => a.side === foe) && S.turn > 0) return f; }
    if (yearOf(S) > th.years[1]) { const n = (f) => Object.values(S.owner).filter((x) => x === f).length; return n(S.me) >= n(S.bot) ? S.me : S.bot; } return null; }
  // primavera: si ricomprano le unità perse (al loro costo) negli eserciti riforniti; il computer fa lo stesso
  function lostUnits(a) { const out = []; a.base.corps.forEach((c, ci) => (c.units || []).forEach((u) => { const cur = (a.army.corps[ci].units || []).find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.join() === u.upgrades.join());
      const miss = u.qty - (cur ? cur.qty : 0); for (let i = 0; i < miss; i++) out.push({ ci, u }); })); return out; }
  function unitCost(a, ci, u) { const one = JSON.parse(JSON.stringify(a.army)); const c0 = cost(one); const c = one.corps[ci]; const cur = c.units.find((v) => v.slot === u.slot && v.item === u.item && v.upgrades.join() === u.upgrades.join());
    if (cur) cur.qty++; else c.units.push({ slot: u.slot, item: u.item, qty: 1, upgrades: u.upgrades.slice() }); return Math.max(1, cost(one) - c0); }
  function buyBack(a, k) { const L = lostUnits(a)[k]; if (!L) return false; const p = unitCost(a, L.ci, L.u); if (S.treasury[a.side] < p) return false;
    const c = a.army.corps[L.ci]; const cur = c.units.find((v) => v.slot === L.u.slot && v.item === L.u.item && v.upgrades.join() === L.u.upgrades.join());
    if (cur) cur.qty++; else c.units.push({ slot: L.u.slot, item: L.u.item, qty: 1, upgrades: L.u.upgrades.slice() }); S.treasury[a.side] -= p; return true; }
  function botSpend() { S.armies.filter((a) => a.side === S.bot && supplied(a)).forEach((a) => { let g = 0; while (lostUnits(a).length && buyBack(a, 0) && g++ < 30); });
    const th = THEMES[S.theme]; if (S.treasury[S.bot] >= 100 && owner(th.factions[S.bot].cap) === S.bot) { S.armies.push(newArmyFor(S.bot, th.factions[S.bot].lists[0], 100, th.factions[S.bot].cap)); S.treasury[S.bot] -= 100; } }
  const armyName = (a) => `${facName(S.theme, a.side)} · #${a.list} ${AP().listName(LISTS()[a.list])} (${cost(a.army)} pt)`;

  // ---------- interfaccia ----------
  function mapSvg() { const th = THEMES[S.theme], R = REG(S); const reach = SEL ? reachable(S.armies.find((a) => a.id === SEL)) : [];
    const edges = th.edges.map(([a, b, sea]) => `<line class="cpedge${sea ? " sea" : ""}" x1="${R[a].x}" y1="${R[a].y}" x2="${R[b].x}" y2="${R[b].y}"/>`).join("");
    const orders = S.armies.filter((a) => a.order).map((a) => `<line class="cporder" x1="${R[a.region].x}" y1="${R[a.region].y}" x2="${R[a.order].x}" y2="${R[a.order].y}" marker-end="url(#cpArrow)"/>`).join("");
    const regs = Object.values(R).map((r) => { const f = owner(r.id), col = f ? th.factions[f].color : "#b9ad8f";
      const isCap = Object.values(th.factions).some((x) => x.cap === r.id);
      return `<g class="cpreg${reach.includes(r.id) ? " reach" : ""}" data-cpreg="${r.id}"><circle cx="${r.x}" cy="${r.y}" r="${r.city ? 30 : 24}" fill="${col}" fill-opacity=".28" stroke="${col}" stroke-width="${isCap ? 5 : 2.5}"/>
        <text x="${r.x}" y="${r.y + (r.city ? 46 : 40)}" text-anchor="middle" class="cpname">${isCap ? "★ " : r.rich ? "◆ " : r.city ? "● " : ""}${esc(r.name)}</text>
        <g class="cpcoing"><circle cx="${r.x - (r.city ? 26 : 21)}" cy="${r.y - (r.city ? 24 : 19)}" r="11" fill="#f2c94c" stroke="#8a6a1c" stroke-width="1.5"/><text x="${r.x - (r.city ? 26 : 21)}" y="${r.y - (r.city ? 24 : 19) + 4.5}" text-anchor="middle" class="cpcoin">${coinsOf(S, r)}</text></g>${r.mud ? `<text x="${r.x + 26}" y="${r.y - 20}" class="cpmud" title="${esc(T("cpMud"))}">≈</text>` : ""}
        <title>${esc(r.name)}${r.cityName ? " (" + esc(r.cityName) + ")" : ""} · ${esc(T("cpTerr_" + r.terrain))}${r.city ? " · " + esc(T("cpCity_" + cityKind(S, r))) : ""} · ${coinsOf(S, r)} ${esc(T("cpGold"))}${r.mud ? " · " + esc(T("cpMud")) : ""}</title></g>`; }).join("");
    const toks = S.armies.map((a) => { const R0 = R[a.region]; const same = armiesIn(a.region); const i = same.indexOf(a), n = same.length; const x = R0.x + (i - (n - 1) / 2) * 26, y = R0.y - 4;
      const col = th.factions[a.side].color, mine = a.side === S.me; const cav = moveRange(a.army) === 2;
      return `<g class="cptok${mine ? " mine" : ""}${SEL === a.id ? " sel" : ""}" ${mine ? `data-cparmy="${a.id}"` : ""}><rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="4" fill="${col}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="cptoktxt">${cav ? "🐎" : "⚔"}</text><title>${esc(armyName(a))} · ${nUnits(a.army)} ${esc(T("unitsWord"))}</title></g>`; }).join("");
    return `<svg class="cpmap" viewBox="0 0 900 680" role="img" aria-label="${esc(themeName(S.theme))}"><defs><marker id="cpArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#1d1d1d"/></marker></defs>
      <rect width="900" height="680" fill="#dfe8ee"/>${edges}${regs}${orders}${toks}</svg>`; }

  function seasonHelp() { return `<p class="mut small">${T("cpSeasonHelp_" + season(S))}</p><p class="mut small">${T("cpCoinsLegend", COINS)}</p>`; }

  function renderSetup(host) {
    const th = THEMES[SETUP.theme]; if (!SETUP.side || !th.factions[SETUP.side]) SETUP.side = Object.keys(th.factions)[0];
    host.insertAdjacentHTML("beforeend", `<div class="card cpsetup"><h3>🗺 ${T("cpNew")}</h3><p class="mut">${T("cpIntro")}</p>
      <div class="row wrapr"><label>${T("cpThemeL")} <select id="cpTheme">${Object.keys(THEMES).map((k) => `<option value="${k}"${k === SETUP.theme ? " selected" : ""}>${esc(themeName(k))} (${yTxt(THEMES[k].years[0])} – ${yTxt(THEMES[k].years[1])})</option>`).join("")}</select></label>
        <label>${T("cpSideL")} <select id="cpSide">${Object.keys(th.factions).map((f) => `<option value="${f}"${f === SETUP.side ? " selected" : ""}>${esc(facName(SETUP.theme, f))} (#${th.factions[f].lists.join(", #")})</option>`).join("")}</select></label>
        <label>${T("cpBudgetL")} <select id="cpBudget">${[200, 400, 600, 800].map((p) => `<option${p === SETUP.budget ? " selected" : ""}>${p}</option>`).join("")}</select></label></div>
      <p class="mut small">${T("cpRulesShort")}</p>
      <p><button type="button" class="pri" id="cpStart">▶ ${T("cpStart")}</button></p></div>`);
    host.querySelector("#cpTheme").onchange = (e) => { SETUP.theme = e.target.value; SETUP.side = null; render(); };
    host.querySelector("#cpSide").onchange = (e) => { SETUP.side = e.target.value; };
    host.querySelector("#cpBudget").onchange = (e) => { SETUP.budget = +e.target.value; };
    host.querySelector("#cpStart").onclick = () => { if (S && S.phase !== "over" && !confirm(T("cpReplaceQ"))) return; startCampaign(); render(); };
  }

  // costruzione degli eserciti: si distribuiscono i punti in uno o più eserciti (100 o 200 punti), generati o presi dalle proprie liste
  function renderBuild(host) { const th = THEMES[S.theme], f = th.factions[S.me]; const cities = th.regions.filter((r) => r[5] === S.me && r[6]).map((r) => r[0]); const R = REG(S);
    const mineL = (AP().session && window.__CP_MINE) || [];
    host.insertAdjacentHTML("beforeend", `<div class="card"><h3>⚔ ${T("cpBuildTitle")}</h3><p>${T("cpBuildLeft", { n: S.left, t: S.budget })}</p>
      <div class="row wrapr"><label>${T("cpArmyList")} <select id="cpBL">${f.lists.map((id) => `<option value="${id}">#${id} ${esc(AP().listName(LISTS()[id]))}</option>`).join("")}</select></label>
        <label>${T("cpArmyPts")} <select id="cpBP">${[100, 200].filter((p) => p <= S.left).map((p) => `<option${p === 200 ? " selected" : ""}>${p}</option>`).join("")}</select></label>
        <label>${T("cpArmyWhere")} <select id="cpBW">${cities.map((c) => `<option value="${c}">${esc(R[c].name)}</option>`).join("")}</select></label>
        <label>${T("cpArmyFrom")} <select id="cpBF"><option value="">🎲 ${T("cpArmyAuto")}</option>${mineL.filter((m) => f.lists.includes(m.list_id)).map((m) => `<option value="${m.id}">📋 ${esc(m.name)} (${m.total}/${m.points})</option>`).join("")}</select></label>
        <button type="button" id="cpBAdd"${S.left >= 100 ? "" : " disabled"}>➕ ${T("cpArmyAdd")}</button></div>
      <ul class="cparmies">${S.armies.filter((a) => a.side === S.me).map((a) => `<li>${esc(armyName(a))} · ${esc(R[a.region].name)} <button type="button" class="lnk" data-cpdel="${a.id}">✕</button></li>`).join("") || `<li class="mut">${T("cpNoArmies")}</li>`}</ul>
      <p><button type="button" class="pri" id="cpBGo"${S.armies.some((a) => a.side === S.me) ? "" : " disabled"}>▶ ${T("cpBegin")}</button></p></div>`);
    host.querySelector("#cpBAdd").onclick = async () => { const list = +host.querySelector("#cpBL").value, pts = +host.querySelector("#cpBP").value, where = host.querySelector("#cpBW").value, from = host.querySelector("#cpBF").value;
      let a; if (from) { const { data } = await AP().sb.from("armylists").select("data,points,total,list_id").eq("id", from).maybeSingle(); if (!data) return;
        const ar = JSON.parse(JSON.stringify(data.data.army || data.data)); const c = cost(ar); if (c > S.left) return AP().toast(T("cpTooMuch", { n: c, l: S.left }));
        a = { id: "a" + Date.now().toString(36), side: S.me, region: where, army: ar, base: JSON.parse(JSON.stringify(ar)), points: ar.points, list: ar.list, order: null, from: null }; S.left -= ar.points; }
      else { if (pts > S.left) return; a = newArmyFor(S.me, list, pts, where); S.left -= pts; }
      S.armies.push(a); save(S); render(); };
    host.querySelectorAll("[data-cpdel]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpdel); S.left += a.points; S.armies = S.armies.filter((x) => x !== a); save(S); render(); }));
    host.querySelector("#cpBGo").onclick = () => { S.phase = "play"; save(S); render(); };
  }

  function renderPlay(host) { const th = THEMES[S.theme], R = REG(S); const sea = season(S);
    const myArmies = S.armies.filter((a) => a.side === S.me);
    const sel = SEL ? S.armies.find((a) => a.id === SEL) : null;
    const spring = sea === "spring";
    const buy = spring ? myArmies.filter((a) => supplied(a) && lostUnits(a).length).map((a) => { const L = lostUnits(a); return `<li>${esc(armyName(a))}: ${L.length} ${T("cpLost")}
        <button type="button" data-cpbuy="${a.id}">🛒 ${T("cpBuyOne", { p: unitCost(a, L[0].ci, L[0].u) })}</button></li>`; }).join("") : "";
    host.insertAdjacentHTML("beforeend", `<div class="card cpplay">
      <div class="row wrapr cphead"><b>🗺 ${esc(themeName(S.theme))}</b><span class="badge cpseason cp-${sea}">${T("cpSeason_" + sea)} ${yTxt(yearOf(S))}</span>
        <span>💰 ${S.treasury[S.me]} ${T("cpGold")} (+${income(S.me)} ${T("cpPerYear")})</span><span>🏰 ${Object.values(S.owner).filter((x) => x === S.me).length} ${T("cpRegions")}</span>
        <span class="mut">${esc(facName(S.theme, S.me))} vs ${esc(facName(S.theme, S.bot))} 🤖</span></div>
      ${seasonHelp()}
      ${S.phase === "over" ? `<p class="msg ${S.win === S.me ? "ok" : "err"}"><b>${S.win === S.me ? "🏆 " + T("cpYouWin") : "💀 " + T("cpYouLose")}</b></p>` : ""}
      <div class="cpgrid"><div class="cpmapw">${mapSvg()}</div><div class="cpside">
        ${sel ? `<div class="cpsel"><b>${esc(armyName(sel))}</b><br><span class="small">${nUnits(sel.army)} ${T("unitsWord")} · ${T("cpMoves", { n: moveRange(sel.army) })} · ${supplied(sel) ? "✓ " + T("cpSupplied") : "⚠ " + T("cpUnsuppliedN", { n: winterLoss(sel) })}</span>
          <p class="small mut">${T("cpPickDest")}</p>${sel.order ? `<button type="button" class="lnk" id="cpStay">${T("cpStay")}</button>` : ""}</div>` : `<p class="mut small">${T("cpPickArmy")}</p>`}
        ${buy ? `<h4>🛒 ${T("cpSpringBuy")}</h4><ul class="cparmies">${buy}</ul>` : ""}
        ${spring && S.treasury[S.me] >= 100 && owner(th.factions[S.me].cap) === S.me ? `<p><button type="button" id="cpNewArmy">➕ ${T("cpNewArmy", { p: 100 })}</button></p>` : ""}
        ${S.battles.length ? `<h4>⚔ ${T("cpBattles")}</h4><ul class="cpbat">${S.battles.map((b) => `<li><b>${esc(b.r)}</b>: ${esc(b.a)} – ${esc(b.b)} <b>${b.sa}–${b.sb}</b><br><span class="small">${esc(b.out)}</span></li>`).join("")}</ul>` : ""}
        ${S.phase === "over" ? "" : `<p><button type="button" class="pri" id="cpEnd">⏭ ${T("cpEndTurn")}</button></p>`}
        <details><summary>${T("cpLog")}</summary><ul class="cplog small">${S.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>
        <p><button type="button" class="lnk" id="cpQuit">${T("cpQuit")}</button></p></div></div></div>`);
    host.querySelectorAll("[data-cparmy]").forEach((g) => (g.onclick = (e) => { e.stopPropagation(); SEL = SEL === g.dataset.cparmy ? null : g.dataset.cparmy; render(); }));
    host.querySelectorAll("[data-cpreg]").forEach((g) => (g.onclick = () => { if (!sel || S.phase === "over") return; const r = g.dataset.cpreg;
      if (r === sel.region) { sel.order = null; save(S); render(); return; }
      if (!reachable(sel).includes(r)) return AP().toast(T(sea === "winter" && owner(r) !== S.me ? "cpNoWinter" : "cpTooFar"));
      sel.order = r; SEL = null; save(S); render(); }));
    const st = host.querySelector("#cpStay"); if (st) st.onclick = () => { sel.order = null; save(S); render(); };
    host.querySelectorAll("[data-cpbuy]").forEach((b) => (b.onclick = () => { const a = S.armies.find((x) => x.id === b.dataset.cpbuy); if (!buyBack(a, 0)) return AP().toast(T("cpNoGold")); save(S); render(); }));
    const na = host.querySelector("#cpNewArmy"); if (na) na.onclick = () => { S.armies.push(newArmyFor(S.me, th.factions[S.me].lists[0], 100, th.factions[S.me].cap)); S.treasury[S.me] -= 100; save(S); render(); };
    const en = host.querySelector("#cpEnd"); if (en) en.onclick = () => { en.disabled = true; en.textContent = "⏳ " + T("cpResolving"); setTimeout(() => { endTurn(); SEL = null; render(); }, 30); };
    host.querySelector("#cpQuit").onclick = () => { if (!confirm(T("cpQuitQ"))) return; S = null; try { localStorage.removeItem(KEY); } catch (e) {} render(); };
  }

  let HOST = null;
  async function render(host) { if (host) HOST = host; host = HOST; if (!host) return;
    const api = SF(); if (!api || !api.unlocked()) { host.insertAdjacentHTML("beforeend", `<div class="card"><p>🔒 ${T("sfRestricted")}</p></div>`); return; }
    // il contenuto della scheda va ridisegnato senza toccare l'intestazione della Sfida
    let box = host.querySelector("#cpBox"); if (!box) { host.insertAdjacentHTML("beforeend", `<div id="cpBox"></div>`); box = host.querySelector("#cpBox"); } box.innerHTML = "";
    if (!S) S = load();
    if (AP().session && !window.__CP_MINE) { const { data } = await AP().sb.from("armylists").select("id,name,list_id,points,total").eq("owner", AP().session.user.id).order("updated_at", { ascending: false }).limit(200); window.__CP_MINE = data || []; }
    if (!S) return renderSetup(box);
    if (S.phase === "build") return renderBuild(box);
    renderPlay(box); if (S.phase === "over") renderSetup(box);
  }
  window.ADLG_CAMPAIGN = { render, THEMES, _income: (f) => income(f), _state: () => S, _setState: (x) => { S = x; }, _supplied: (id) => supplied(S.armies.find((a) => a.id === id)), _winterLoss: (id) => winterLoss(S.armies.find((a) => a.id === id)), _endTurn: () => endTurn(), _reachable: (id) => reachable(S.armies.find((a) => a.id === id)) };
})();
