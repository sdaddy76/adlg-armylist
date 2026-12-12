// Assistente di partita ADLG: motore a regole.
// Usa il simulatore (js/sim.js) per stimare ogni scontro tra i tipi di truppa dei due eserciti
// e ne ricava piano di gioco, schieramento consigliato, consigli turno per turno e analisi finale.
// Restituisce dati strutturati: le frasi sono chiavi di traduzione (co*) con i loro parametri.
(function (root) {
  "use strict";
  const S = root.ADLG_SIM || (typeof require !== "undefined" ? require("./sim.js") : null);

  // ---------- gruppi di unità uguali (stessa voce, tipo e qualità) ----------
  function groups(SX) {
    const m = new Map();
    SX.units.forEach((u) => {
      const k = (u.troop || u.label) + "|" + u.p.q + "|" + u.p.type;
      let g = m.get(k);
      if (!g) { g = { key: k, label: u.troop || u.label, labels: [], type: u.p.type, q: u.p.q, p: u.p, it: u.it, list: u.list, n: 0, corps: {} }; m.set(k, g); }
      if (u.label && !g.labels.includes(u.label)) g.labels.push(u.label);
      g.n++; g.corps[u.corps] = (g.corps[u.corps] || 0) + 1;
    });
    return [...m.values()];
  }
  const role = (p) => (p.light ? "light" : p.mounted ? "mounted" : "foot");

  // ---------- duello: Monte Carlo di uno scontro tra due unità ----------
  // opt: { rounds, first, terr (0 aperto, 1 accidentato, 2 difficile), supA, supB, flankA (A preso sul fianco), flankB, n, seed }
  function duel(pa, pb, opt) {
    opt = opt || {}; const N = opt.n || 600, R = opt.rounds || 3; const rnd = S.rng(opt.seed || 4242);
    let winA = 0, winB = 0, lossA = 0, lossB = 0, firstA = 0, firstB = 0;
    for (let i = 0; i < N; i++) {
      const a = { p: pa, coh: pa.coh }, b = { p: pb, coh: pb.coh };
      for (let r = 0; r < R; r++) {
        const res = S.melee(a, b, { first: opt.first !== false && r === 0, terr: opt.terr || 0, supA: opt.supA || 0, supB: opt.supB || 0, flankA: !!opt.flankA && r === 0, flankB: !!opt.flankB && r === 0 }, rnd);
        if (r === 0) { if (res.lossB > res.lossA) firstA++; else if (res.lossA > res.lossB) firstB++; }
        a.coh -= Math.min(res.lossA, 99); b.coh -= Math.min(res.lossB, 99);
        if (a.coh <= 0 || b.coh <= 0) break;
      }
      const la = pa.coh - Math.max(0, a.coh), lb = pb.coh - Math.max(0, b.coh);
      lossA += la; lossB += lb;
      if (b.coh <= 0 && a.coh > 0) winA++; else if (a.coh <= 0 && b.coh > 0) winB++;
    }
    return { pDestroyB: winA / N, pDestroyA: winB / N, lossA: lossA / N, lossB: lossB / N, pFirstA: firstA / N, pFirstB: firstB / N, net: (lossB - lossA) / N };
  }

  // vantaggio atteso di a contro b in punti coesione (due turni di mischia, il primo con le cariche), con cache
  const CACHE = new Map();
  function edge(pa, pb, terr) {
    const k = JSON.stringify([pa.type, pa.q, pa.cat, pa.sub, pa.armour, pa.impact, pa.imp, pb.type, pb.q, pb.cat, pb.sub, pb.armour, pb.impact, pb.imp, terr || 0]);
    if (!CACHE.has(k)) CACHE.set(k, duel(pa, pb, { rounds: 2, n: 300, terr: terr || 0 }).net);
    return CACHE.get(k);
  }
  // le leggere non tengono la linea: contro di loro conta poco lo scontro frontale
  const weightOf = (g) => (g.p.light ? 0.3 : g.p.expendable ? 0.5 : 1);
  function avgEdge(ga, pool, terr) {
    let s = 0, w = 0;
    pool.forEach((gb) => { const ww = gb.n * weightOf(gb); s += edge(ga.p, gb.p, terr) * ww; w += ww; });
    return w ? s / w : 0;
  }

  // probabilità di colpire con un tiro (per scegliere i bersagli)
  function hitChance(ps, pt) {
    const rnd = S.rng(777); let h = 0; const N = 400;
    for (let i = 0; i < N; i++) h += S.shoot({ p: ps, coh: ps.coh }, { p: pt, coh: pt.coh }, rnd, 0);
    return h / N;
  }

  // ---------- piano di gioco ----------
  function plan(SA, SB, est) {
    const GA = groups(SA), GB = groups(SB);
    const F = est ? est.factors : null, fa = F ? F.A : null, fb = F ? F.B : null;
    const pairs = [];
    GA.filter((a) => !a.p.light).forEach((a) => GB.filter((b) => !b.p.light && !b.p.expendable).forEach((b) => pairs.push({ a, b, e: edge(a.p, b.p, 0), w: Math.min(a.n, b.n) })));
    const seek = pairs.filter((x) => x.e >= 0.35).sort((x, y) => y.e * Math.sqrt(y.w) - x.e * Math.sqrt(x.w)).slice(0, 5);
    const avoid = pairs.filter((x) => x.e <= -0.35).sort((x, y) => x.e * Math.sqrt(x.w) - y.e * Math.sqrt(y.w)).slice(0, 5);
    // per ogni tipo: il bersaglio migliore e quello da evitare
    const best = GA.filter((a) => !a.p.light).map((a) => {
      const row = GB.filter((b) => !b.p.light).map((b) => ({ b, e: edge(a.p, b.p, 0) })).sort((x, y) => y.e - x.e);
      return { a, top: row[0] || null, worst: row[row.length - 1] || null };
    });
    const keys = [];
    const add = (k, p, w) => keys.push({ k, p: p || {}, w: w || 1 });
    if (F) {
      if (F.lineEdge > 0.3) add("coPlanLine+", { v: F.lineEdge.toFixed(1) }, 3); else if (F.lineEdge < -0.3) add("coPlanLine-", { v: (-F.lineEdge).toFixed(1) }, 3);
      if (fa.shooters - fb.shooters >= 4) add("coPlanShoot", { a: fa.shooters, b: fb.shooters }, 2);
      if (fb.shooters - fa.shooters >= 4) add("coPlanCloseFast", { a: fa.shooters, b: fb.shooters }, 2);
      if (fa.mounted - fb.mounted >= 3) add("coPlanWings", { a: fa.mounted, b: fb.mounted }, 2);
      if (fb.mounted - fa.mounted >= 3) add("coPlanAnchor", { a: fa.mounted, b: fb.mounted }, 2);
      if (fa.cohesion - fb.cohesion >= 3) add("coPlanAttrition", { a: fa.cohesion, b: fb.cohesion }, 2);
      if (fb.cohesion - fa.cohesion >= 3) add("coPlanPick", { a: fa.cohesion, b: fb.cohesion }, 2);
      if (fa.light >= 4) add("coPlanScreen", { n: fa.light }, 1);
      if (fb.light >= 4 && fa.light < 2) add("coPlanNoScreen", { n: fb.light }, 1);
      if (fa.gens + 1 < fb.gens) add("coPlanCmd-", { a: fa.gens, b: fb.gens }, 1);
      if (fa.gens > fb.gens + 1) add("coPlanCmd+", { a: fa.gens, b: fb.gens }, 1);
    }
    if (est) {
      if (est.pAinit >= 0.6) add("coPlanIni+", { p: Math.round(est.pAinit * 100), t: est.terrainB }, 2);
      else if (est.pAinit <= 0.4) add("coPlanIni-", { p: Math.round((1 - est.pAinit) * 100), t: est.terrainA }, 2);
      else add("coPlanIni=", { p: Math.round(est.pAinit * 100) }, 1);
    }
    // terreno che conviene: confronto in terreno aperto e accidentato tra le linee principali
    const lineA = GA.filter((g) => !g.p.light), lineB = GB.filter((g) => !g.p.light);
    let open = 0, rough = 0, w = 0;
    lineA.forEach((a) => lineB.forEach((b) => { const ww = a.n * b.n; open += edge(a.p, b.p, 0) * ww; rough += edge(a.p, b.p, 1) * ww; w += ww; }));
    const terrPref = w ? (rough - open) / w : 0;
    if (terrPref > 0.25) add("coTerrRough", { v: terrPref.toFixed(1) }, 2); else if (terrPref < -0.25) add("coTerrOpen", { v: (-terrPref).toFixed(1) }, 2);
    keys.sort((x, y) => y.w - x.w);
    return { GA, GB, seek, avoid, best, keys, terrPref };
  }

  // ---------- schieramento consigliato ----------
  // settori dal punto di vista del giocatore: L (sinistra), C (centro), C2, R (destra)
  function deploy(SA, SB) {
    const GA = groups(SA), GB = groups(SB);
    const nC = Math.max(1, SA.gens.length || 1);
    const mountedB = GB.filter((g) => g.p.mounted && !g.p.light), footB = GB.filter((g) => !g.p.mounted && !g.p.light), lightB = GB.filter((g) => g.p.light);
    const flankPool = mountedB.length ? mountedB.concat(lightB.filter((g) => g.p.mounted)) : footB;
    const centrePool = footB.length ? footB : mountedB;
    // unità del giocatore per corpo
    const corps = Array.from({ length: nC }, (_, ci) => ({ ci, gen: SA.gens[ci] || {}, units: [] }));
    SA.units.forEach((u) => { const c = corps[u.corps] || corps[0]; c.units.push(u); });
    const score = (c, pool) => { const line = c.units.filter((u) => !u.p.light); if (!line.length || !pool.length) return 0;
      let s = 0; line.forEach((u) => (s += avgEdge({ p: u.p }, pool, 0))); return s / line.length; };
    corps.forEach((c) => { c.sC = score(c, centrePool); c.sF = score(c, flankPool); c.mountedShare = c.units.length ? c.units.filter((u) => u.p.mounted && !u.p.light).length / c.units.length : 0; });
    const live = corps.filter((c) => c.units.length);
    const order = nC >= 4 ? ["L", "C", "C2", "R"] : nC === 3 ? ["L", "C", "R"] : nC === 2 ? ["C", "R"] : ["C"];
    const nCentre = order.filter((x) => x[0] === "C").length;
    // al centro i corpi che rendono di più contro la fanteria rispetto alle ali (e con meno montati)
    const byCentre = live.slice().sort((x, y) => (y.sC - y.sF - y.mountedShare * 0.4) - (x.sC - x.sF - x.mountedShare * 0.4));
    const centre = byCentre.slice(0, nCentre), wings = byCentre.slice(nCentre).sort((x, y) => y.sF - x.sF);
    const sectors = [];
    const wingSlots = order.filter((x) => x[0] !== "C");
    // l'ala più forte a destra (convenzione), l'altra a sinistra
    const assign = {}; centre.forEach((c, i) => (assign[c.ci] = i === 0 ? "C" : "C2"));
    if (wingSlots.length === 1 && wings[0]) assign[wings[0].ci] = "R";
    if (wingSlots.length === 2) { if (wings[0]) assign[wings[0].ci] = "R"; if (wings[1]) assign[wings[1].ci] = "L"; }
    order.forEach((sec) => {
      const c = live.find((x) => assign[x.ci] === sec); if (!c) return;
      const pool = sec[0] === "C" ? centrePool : flankPool;
      const line = c.units.filter((u) => !u.p.light), light = c.units.filter((u) => u.p.light);
      // seconda linea: le unità che rendono peggio contro chi avranno davanti, se il corpo è numeroso
      const scored = line.map((u) => ({ u, e: avgEdge({ p: u.p }, pool, 0) })).sort((x, y) => y.e - x.e);
      const nRes = line.length >= 7 ? Math.min(2, scored.filter((x) => x.e < -0.4).length) : 0;
      const reserve = nRes ? scored.slice(-nRes).map((x) => x.u) : [];
      let front = scored.slice(0, scored.length - nRes).map((x) => x.u);
      // sull'ala: i montati verso l'esterno, i fanti (lancieri e picche prima) verso il centro
      const isOut = (u) => (u.p.mounted ? 1 : 0);
      if (sec === "L") front.sort((x, y) => isOut(y) - isOut(x));
      if (sec === "R") front.sort((x, y) => isOut(x) - isOut(y));
      if (sec[0] === "C") { const m = front.filter((u) => u.p.mounted), f = front.filter((u) => !u.p.mounted); const h = Math.ceil(m.length / 2); front = [...m.slice(0, h), ...f, ...m.slice(h)]; }
      const sScore = line.length ? scored.reduce((a, x) => a + x.e, 0) / line.length : 0;
      sectors.push({ sec, ci: c.ci, gen: c.gen, front, reserve, light, vs: pool.slice().sort((x, y) => y.n - x.n).slice(0, 3), score: sScore });
    });
    const tips = [];
    const weak = sectors.slice().sort((x, y) => x.score - y.score)[0], strong = sectors.slice().sort((x, y) => y.score - x.score)[0];
    if (strong && strong.score > 0.2) tips.push({ k: "coDepStrong", p: { s: strong.sec, v: strong.score.toFixed(1) } });
    if (weak && weak !== strong && weak.score < -0.2) tips.push({ k: weak.sec[0] === "C" ? "coDepWeakC" : "coDepRefuse", p: { s: weak.sec } });
    if (mountedB.reduce((a, g) => a + g.n, 0) >= 4) tips.push({ k: "coDepAnchor", p: { n: mountedB.reduce((a, g) => a + g.n, 0) } });
    const myLight = GA.filter((g) => g.p.light).reduce((a, g) => a + g.n, 0);
    if (myLight) tips.push({ k: "coDepLight", p: { n: myLight } });
    if (SA.camp) tips.push({ k: "coDepCamp", p: { s: weak ? weak.sec : "C" } });
    tips.push({ k: "coDepCinC", p: { s: (sectors.find((x) => x.ci === 0) || {}).sec || "C" } });
    return { sectors, tips, enemy: { mounted: mountedB, foot: footB, light: lightB } };
  }

  // ---------- consigli per il turno ----------
  // inp: { turn, pip, myLoss, theirLoss, fights: [{ a: key, b: key, flankA, flankB, first }] }
  function turn(SA, SB, est, inp) {
    const GA = groups(SA), GB = groups(SB);
    // punti di rottura veri (dall'esercito) se il sito li passa, altrimenti la stima del simulatore
    const brkA = inp.brkA || (est ? est.factors.A.cohesion : SA.units.length), brkB = inp.brkB || (est ? est.factors.B.cohesion : SB.units.length);
    const leftA = brkA - (inp.myLoss || 0), leftB = brkB - (inp.theirLoss || 0);
    const tips = []; const add = (k, p) => tips.push({ k, p: p || {} });
    if (leftA <= 0) add("coTurnBroken");
    else if (leftB <= 0) add("coTurnWon");
    else {
      if (leftA <= 2) add("coTurnDanger", { n: leftA });
      if (leftB <= 2) add("coTurnKill", { n: leftB });
      if (leftA - leftB >= 3) add("coTurnPress", { a: leftA, b: leftB });
      if (leftB - leftA >= 3) add("coTurnRisk", { a: leftA, b: leftB });
      const t = +inp.turn || 1;
      if (t <= 2) add("coTurnEarly"); else if (t >= 6) add("coTurnLate");
      const pip = +inp.pip || 0;
      if (pip && pip <= 2) add("coPipLow", { n: pip }); else if (pip >= 5) add("coPipHigh", { n: pip });
    }
    // scontri in corso indicati dal giocatore
    const fights = (inp.fights || []).map((f) => {
      const a = GA.find((g) => g.key === f.a), b = GB.find((g) => g.key === f.b); if (!a || !b) return null;
      const d = duel(a.p, b.p, { rounds: 2, n: 800, first: !!f.first, flankA: !!f.flankA, flankB: !!f.flankB, terr: +f.terr || 0, supA: +f.supA || 0, supB: +f.supB || 0 });
      const k = d.net > 0.4 ? "coFightGood" : d.net < -0.4 ? "coFightBad" : "coFightEven";
      return { a, b, d, k };
    }).filter(Boolean);
    // cariche da cercare (le migliori coppie) e bersagli per il tiro
    const charges = [];
    GA.filter((a) => !a.p.light).forEach((a) => GB.filter((b) => !b.p.expendable && b.p.sub !== "levy").forEach((b) => { const e = edge(a.p, b.p, 0); if (e > 0.5) charges.push({ a, b, e, w: Math.min(a.n, b.n) }); }));
    charges.sort((x, y) => y.e * Math.sqrt(y.w) - x.e * Math.sqrt(x.w));
    const shots = [];
    GA.filter((a) => a.p.shoot && a.p.shoot !== "javelin").forEach((a) => {
      const row = GB.map((b) => ({ b, h: hitChance(a.p, b.p) })).sort((x, y) => y.h - x.h);
      if (row[0] && row[0].h > 0.2) shots.push({ a, b: row[0].b, h: row[0].h });
    });
    return { tips, leftA, leftB, brkA, brkB, fights, charges: charges.slice(0, 4), shots: shots.slice(0, 4) };
  }

  // ---------- analisi dopo la partita ----------
  // res: { outcome: W|D|L, myLoss, theirLoss, genKilled, campLost, enemyGenKilled, enemyCampTaken }
  function review(SA, SB, est, res, P) {
    const tips = []; const add = (k, p) => tips.push({ k, p: p || {} });
    const pw = est ? Math.round(est.W * 100) : null;
    if (est) {
      if (res.outcome === "W" && est.W < 0.35) add("coRevUpset+", { p: pw });
      else if (res.outcome === "L" && est.W > 0.55) add("coRevUpset-", { p: pw });
      else add("coRevExpected", { p: pw, d: Math.round(est.D * 100), l: Math.round(est.L * 100) });
    }
    const ml = +res.myLoss || 0, tl = +res.theirLoss || 0;
    if (ml > tl + 2) add("coRevTrade-", { a: ml, b: tl }); else if (tl > ml + 2) add("coRevTrade+", { a: ml, b: tl });
    if (res.genKilled) add("coRevGen");
    if (res.campLost) add("coRevCamp");
    if (res.enemyGenKilled) add("coRevGenKill");
    if (res.enemyCampTaken) add("coRevCampTake");
    if (res.outcome !== "W" && P && P.avoid.length) add("coRevAvoid", { n: P.avoid.length });
    if (res.outcome === "W" && P && P.seek.length) add("coRevSeek");
    if (res.outcome === "D") add("coRevDraw");
    // dal diario: il turno in cui sono arrivate più perdite
    const D = (res.diary || []).slice().sort((a, b) => a.turn - b.turn);
    let worst = null, prev = 0;
    D.forEach((d) => { const inc = (d.myLoss || 0) - prev; prev = d.myLoss || 0; if (inc > 0 && (!worst || inc > worst.n)) worst = { t: d.turn, n: inc }; });
    if (worst && worst.n >= 3) add("coRevSwing", { r: worst.t, n: worst.n });
    if (D.length) add("coRevDiary", { n: D.length });
    return { tips };
  }

  // ---------- testo per l'assistente AI (descrizione compatta dei due eserciti) ----------
  function describe(SX, gensNames) {
    const G = groups(SX);
    const gens = SX.gens.map((g, i) => `${i === 0 ? "C-in-C" : "corps " + (i + 1)}: ${gensNames[g.value] || g.value}${g.ally ? " (ally)" : ""}${g.unreliable ? " (unreliable)" : ""}`).join("; ");
    return `${G.map((g) => `${g.n}× ${g.label} [${g.type}${g.q === "E" ? ", elite" : g.q === "M" ? ", mediocre" : ""}]`).join(", ")}. Generals: ${gens}. Camp: ${SX.camp ? "fortified/sacred" : "normal"}. Initiative modifier: ${SX.initiative}.`;
  }

  // ---------- schema del tavolo: valutazione settore per settore ----------
  // board = { units: { "A|chiave": { L, C, R }, "B|chiave": {...} }, terr: { L: [tipi], C: [...], R: [...] } }
  const TERR = { wood: 2, marsh: 2, village: 2, steep: 2, gentle: 0, fields: 1, rough: 1, river: 0 };
  function boardEval(SA, SB, board) {
    const GA = groups(SA), GB = groups(SB); const out = [];
    ["L", "C", "R"].forEach((z) => {
      const mine = GA.map((g) => ({ g, n: +((board.units["A|" + g.key] || {})[z] || 0) })).filter((x) => x.n > 0);
      const theirs = GB.map((g) => ({ g, n: +((board.units["B|" + g.key] || {})[z] || 0) })).filter((x) => x.n > 0);
      const terr = Math.max(0, ...((board.terr && board.terr[z]) || []).map((k) => TERR[k] || 0));
      let s = 0, w = 0;
      mine.forEach((a) => theirs.forEach((b) => { const ww = a.n * b.n * weightOf(a.g) * weightOf(b.g); s += edge(a.g.p, b.g.p, terr) * ww; w += ww; }));
      const nA = mine.reduce((t, x) => t + x.n, 0), nB = theirs.reduce((t, x) => t + x.n, 0);
      const e = w ? s / w : 0;
      const tips = [];
      if (nA && nB) { if (e > 0.4) tips.push("coBdGood"); else if (e < -0.4) tips.push("coBdBad"); else tips.push("coBdEven"); }
      if (nB >= nA + 3) tips.push("coBdOutnum"); if (nA >= nB + 3 && nB) tips.push("coBdMore");
      if (!nA && nB) tips.push("coBdEmpty"); if (nA && !nB) tips.push("coBdFree");
      if (terr === 2 && mine.some((x) => x.g.p.mounted && !x.g.p.light)) tips.push("coBdTerrMounted");
      if (terr >= 1 && mine.filter((x) => !x.g.p.mounted && !x.g.p.light && /^medium/i.test(x.g.type || "")).length) tips.push("coBdTerrMedium");
      out.push({ z, mine, theirs, nA, nB, e, terr, tips });
    });
    return out;
  }

  const api = { groups, duel, edge, plan, deploy, turn, review, describe, hitChance, boardEval, TERR };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_COACH = api;
})(typeof window !== "undefined" ? window : globalThis);
