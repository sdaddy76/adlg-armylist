// Punteggi, classifica e abbinamenti dei tornei ADLG.
// Le formule dei punti sono quelle del foglio ufficiale "Result Sheet V4.0"
// (versioni a unità fisse e a unità variabili); la classifica usa lo stesso spareggio
// (somma dei punti degli avversari, poi ex-aequo deciso dall'arbitro).
(function (root) {
  "use strict";
  const inv = (r) => (r === "W" ? "L" : r === "L" ? "W" : r);
  const fl = Math.floor;

  // punti di una partita dal punto di vista di chi ha ottenuto "res"
  // ownU/oppU = unità (coesione) dei due eserciti, ownL/oppL = perdite
  function points(res, ownU, ownL, oppU, oppL) {
    if (!res || !ownU || !oppU) return 0;
    if (res === "W") return 100 - fl((20 * ownL) / ownU);
    if (res === "L") return 10 + fl((20 * oppL) / oppU);
    if (res === "D") return ownL !== ownU ? 40 + (2 * fl((10 * oppL) / oppU) - fl((10 * ownL) / ownU)) : 58;
    return 0;
  }

  // dati di una partita visti da un giocatore (side 1 o 2)
  function view(g, side, P, opts) {
    const me = side === 1 ? g.p1 : g.p2, op = side === 1 ? g.p2 : g.p1;
    const pm = P[me] || {}, po = P[op] || {};
    const variable = opts.mode === "variable";
    const ownU = (variable && (side === 1 ? g.units1 : g.units2)) || pm.units || 0;
    const oppU = (variable && (side === 1 ? g.units2 : g.units1)) || po.units || 0;
    const res = g.r1 ? (side === 1 ? g.r1 : inv(g.r1)) : null;
    // perdite non indicate: un esercito sconfitto è in rotta, quindi ha perso tutta la coesione
    const raw = (v, r, u) => (v == null || v === "" ? (r === "L" ? u : 0) : Math.min(+v, u));
    const ownL = raw(side === 1 ? g.loss1 : g.loss2, res, ownU), oppL = raw(side === 1 ? g.loss2 : g.loss1, inv(res), oppU);
    return { me, op, res, ownU, oppU, ownL, oppL,
      genLost: +(side === 1 ? g.gen1 : g.gen2) || 0, genKilled: +(side === 1 ? g.gen2 : g.gen1) || 0,
      campLost: !!(side === 1 ? g.camp1 : g.camp2), campTaken: !!(side === 1 ? g.camp2 : g.camp1) };
  }

  // problemi di una partita (risultato mancante, perdite del vincitore assenti, unità mancanti)
  function issues(g, P, opts) {
    const out = [];
    if (!g.p2) return out;
    if (!g.r1) { out.push("noResult"); return out; }
    const a = view(g, 1, P, opts), b = view(g, 2, P, opts);
    if (!a.ownU || !b.ownU) out.push("noUnits");
    if ((a.res === "W" && (g.loss1 == null || g.loss1 === "")) || (b.res === "W" && (g.loss2 == null || g.loss2 === ""))) out.push("noWinnerLoss");
    if (a.res === "D" && ((g.loss1 == null || g.loss1 === "") || (g.loss2 == null || g.loss2 === ""))) out.push("noDrawLoss");
    return out;
  }

  // classifica: punti (con aggiustamenti), poi somma dei punti degli avversari, poi ex-aequo
  function standings(players, games, opts) {
    opts = opts || {}; const byePts = opts.byePts == null ? 60 : +opts.byePts;
    const P = {}; players.forEach((p) => (P[p.id] = p));
    const S = {}; players.forEach((p) => (S[p.id] = { id: p.id, p, pts: 0, games: 0, W: 0, D: 0, L: 0, byes: 0, opps: [], rounds: {}, genKilled: 0, genLost: 0, campsTaken: 0, campsLost: 0, lossInflicted: 0 }));
    games.forEach((g) => {
      // turno di riposo: punti scelti dall'organizzatore per quella partita, altrimenti quelli del torneo
      if (!g.p2) { const s = S[g.p1]; const bp = g.bye_pts != null ? +g.bye_pts : g.pts1 != null ? +g.pts1 : byePts; if (s) { s.pts += bp; s.byes++; s.rounds[g.round] = { bye: true, pts: bp }; } return; }
      if (!g.r1) { [1, 2].forEach((sd) => { const v = view(g, sd, P, opts); if (S[v.me]) { S[v.me].opps.push(v.op); S[v.me].rounds[g.round] = { op: v.op, pending: true, table: g.table_no }; } }); return; }
      [1, 2].forEach((sd) => {
        const v = view(g, sd, P, opts); const s = S[v.me]; if (!s) return;
        // vista pubblica: punti già calcolati dal server (le unità non sono visibili)
        const pre = sd === 1 ? g.pts1 : g.pts2;
        const pt = pre != null ? +pre : points(v.res, v.ownU, v.ownL, v.oppU, v.oppL);
        s.pts += pt; s.games++; s[v.res]++; s.opps.push(v.op);
        s.genKilled += v.genKilled; s.genLost += v.genLost; s.campsTaken += v.campTaken ? 1 : 0; s.campsLost += v.campLost ? 1 : 0; s.lossInflicted += v.oppL;
        s.rounds[g.round] = { op: v.op, res: v.res, pts: pt, table: g.table_no, ownL: v.ownL, oppL: v.oppL, genKilled: v.genKilled, campTaken: v.campTaken };
      });
    });
    Object.values(S).forEach((s) => (s.total = s.pts + (+s.p.adjust || 0)));
    Object.values(S).forEach((s) => (s.oppScore = s.opps.reduce((a, o) => a + (S[o] ? S[o].total : 0), 0)));
    const rows = Object.values(S).sort((a, b) => b.total - a.total || b.oppScore - a.oppScore ||
      (a.p.tiebreak == null ? 1e9 : a.p.tiebreak) - (b.p.tiebreak == null ? 1e9 : b.p.tiebreak) || String(a.p.name).localeCompare(String(b.p.name)));
    let rank = 0, prev = null;
    rows.forEach((r, i) => { const key = r.total + "|" + r.oppScore + "|" + (r.p.tiebreak == null ? "" : r.p.tiebreak); if (key !== prev) rank = i + 1; r.rank = rank; prev = key; });
    return rows;
  }

  // ---------- abbinamenti (sistema svizzero) ----------
  function rng(seed) { let s = seed >>> 0 || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const norm = (c) => String(c || "").trim().toLowerCase().replace(/\s+/g, " ");

  // players: iscritti; games: partite dei turni precedenti; round: turno da abbinare
  // opts.avoidClub: true se in questo turno non devono giocare tra loro giocatori dello stesso club/città
  // opts.clubFreeTop: i primi N della classifica sono esenti (possono incontrare uno del proprio club)
  function pair(players, games, round, opts) {
    opts = opts || {};
    const active = players.filter((p) => !p.dropped);
    const met = new Set(); const hadBye = new Set();
    games.filter((g) => g.round < round).forEach((g) => { if (!g.p2) hadBye.add(g.p1); else { met.add(g.p1 + "|" + g.p2); met.add(g.p2 + "|" + g.p1); } });
    let order;
    if (round === 1) { const r = rng(opts.seed || Date.now()); order = active.slice(); for (let i = order.length - 1; i > 0; i--) { const j = fl(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } }
    else { const st = standings(players, games.filter((g) => g.round < round), opts); const pos = {}; st.forEach((s, i) => (pos[s.id] = i)); order = active.slice().sort((a, b) => pos[a.id] - pos[b.id]); }
    // turno di riposo: l'ultimo in classifica che non l'ha ancora avuto
    let bye = null;
    if (order.length % 2) { for (let i = order.length - 1; i >= 0; i--) if (!hadBye.has(order[i].id)) { bye = order[i]; break; } if (!bye) bye = order[order.length - 1]; order = order.filter((p) => p !== bye); }
    const sameClub = (a, b) => norm(a.club) && norm(a.club) === norm(b.club);
    const top = new Set(round > 1 && opts.clubFreeTop ? order.slice(0, opts.clubFreeTop).map((p) => p.id) : []);
    const clubBlock = (a, b) => sameClub(a, b) && !(top.has(a.id) && top.has(b.id)); // esenti solo se entrambi tra i primi N
    let steps = 0;
    function solve(list, clubStrict, allowRematch) {
      if (!list.length) return [];
      if (++steps > 400000) return null;
      const a = list[0];
      for (let k = 1; k < list.length; k++) {
        const b = list[k];
        if (!allowRematch && met.has(a.id + "|" + b.id)) continue;
        if (clubStrict && clubBlock(a, b)) continue;
        const rest = list.slice(1, k).concat(list.slice(k + 1));
        const sub = solve(rest, clubStrict, allowRematch);
        if (sub) return [[a, b]].concat(sub);
      }
      return null;
    }
    const tries = opts.avoidClub ? [[true, false], [false, false], [false, true]] : [[false, false], [false, true]];
    let pairs = null, relaxed = [];
    for (const [c, r] of tries) { steps = 0; pairs = solve(order, c, r); if (pairs) { if (opts.avoidClub && !c) relaxed.push("club"); if (r) relaxed.push("rematch"); break; } }
    if (!pairs) pairs = [];
    const out = pairs.map(([a, b], i) => ({ table_no: i + 1, p1: a.id, p2: b.id, sameClub: !!sameClub(a, b), rematch: met.has(a.id + "|" + b.id) }));
    if (bye) out.push({ table_no: null, p1: bye.id, p2: null });
    return { games: out, relaxed };
  }

  // controlli su un abbinamento modificato a mano
  function checkPairs(list, players, games, round) {
    const P = {}; players.forEach((p) => (P[p.id] = p));
    const met = new Set(); games.filter((g) => g.round < round && g.p2).forEach((g) => { met.add(g.p1 + "|" + g.p2); met.add(g.p2 + "|" + g.p1); });
    const seen = {}; list.forEach((g) => [g.p1, g.p2].filter(Boolean).forEach((id) => (seen[id] = (seen[id] || 0) + 1)));
    return list.map((g) => ({ dup: (seen[g.p1] > 1) || (g.p2 && seen[g.p2] > 1), self: g.p1 === g.p2,
      rematch: !!(g.p2 && met.has(g.p1 + "|" + g.p2)), sameClub: !!(g.p2 && P[g.p1] && P[g.p2] && norm(P[g.p1].club) && norm(P[g.p1].club) === norm(P[g.p2].club)) }));
  }

  const api = { points, view, issues, standings, pair, checkPairs };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_TOURNEY = api;
})(typeof window !== "undefined" ? window : globalThis);
