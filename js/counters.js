// Contromosse: quali truppe (e quali eserciti) battono meglio un certo tipo di unità nemica.
// Usa le regole di tiro e mischia di js/sim.js, ma calcola i valori attesi esatti (tutti i dadi), senza sorteggi.
(function (root) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const S = root.ADLG_SIM || (node ? require("./sim.js") : null), K = root.ADLG_KIND || (node ? require("./kinds.js") : null), A = root.ADLG || (node ? require("./engine.js") : null);
  const DIE = [1, 2, 3, 4, 5, 6].map((d) => (d - 0.5) / 6);
  const fixed = (list) => { let i = 0; return () => list[i++]; };

  // probabilità di colpire con un tiro
  function hit(ps, pt) {
    if (!ps.shoot) return 0; let h = 0; const jav = ps.shoot === "javelin"; // giavellotto: metà delle volte fuori portata, come nel simulatore
    for (const x of DIE) for (const y of DIE) h += S.shoot({ p: ps, coh: ps.coh }, { p: pt, coh: pt.coh }, fixed(jav ? [0.9, x, y] : [x, y]), 0);
    return h / 36 * (jav ? 0.5 : 1);
  }
  // mischia frontale uno contro uno, tre turni: perdite attese e probabilità di distruggere il nemico
  // carica la nostra unità; i montati nemici però caricano sempre i nostri fanti, che sono più lenti
  const chgOf = (a, b) => (b.mounted && !a.mounted ? -1 : 1);
  function melee3(pa, pb, terr) {
    const chg = chgOf(pa, pb);
    let st = new Map([[pa.coh + "," + pb.coh, 1]]); let killB = 0, killA = 0, la = 0, lb = 0;
    for (let r = 0; r < 3; r++) {
      const nx = new Map();
      st.forEach((pr, k) => { const [ca, cb] = k.split(",").map(Number);
        for (const x of DIE) for (const y of DIE) {
          const q = pr / 36, m = S.melee({ p: pa, coh: ca }, { p: pb, coh: cb }, { first: r === 0, terr, supA: 0, supB: 0, chg }, fixed([x, y]));
          const a = Math.max(0, ca - m.lossA), b = Math.max(0, cb - m.lossB); la += q * (ca - a); lb += q * (cb - b);
          if (b <= 0 && a > 0) killB += q; else if (a <= 0 && b > 0) killA += q; else if (a > 0 && b > 0) { const kk = a + "," + b; nx.set(kk, (nx.get(kk) || 0) + q); }
        } });
      st = nx;
    }
    return { la, lb, killA, killB };
  }
  const CACHE = new Map();
  const pkey = (p) => { const { type, ...x } = p; return JSON.stringify(x); };
  // a contro b: done = coesione tolta al nemico, taken = coesione persa, net = differenza
  function duel(pa, pb, terr) {
    const k = pkey(pa) + "|" + pkey(pb) + "|" + (terr || 0); if (CACHE.has(k)) return CACHE.get(k);
    const m = melee3(pa, pb, terr || 0), vol = (p) => (p.shoot === "art" ? 2 : 1); // una salva prima del contatto (due l'artiglieria)
    const sA = hit(pa, pb) * vol(pa), sB = hit(pb, pa) * vol(pb);
    const r = { done: Math.min(pb.coh, m.lb + sA), taken: Math.min(pa.coh, m.la + sB), kill: m.killB, die: m.killA, shot: sA }; r.net = r.done - r.taken;
    CACHE.set(k, r); return r;
  }
  // perché funziona: chiavi di testo
  function reasons(a, b, terr) {
    const R = [], t = terr || 0, c = chgOf(a, b);
    if (a.cat === "El") R.push("elep"); else if (S.furious(a, b, t, c)) R.push("fury");
    if (S.steady(b, a, -c) < 0 && a.cat !== "El") R.push(a.stakes ? "stakes" : "panic");
    if (S.cf(a, b, !t) > S.cf(b, a, !t)) R.push("factor");
    if (S.firstTurn(a, b, t, c) > S.firstTurn(b, a, t, -c)) R.push("charge");
    if (a.armour > b.armour && b.cat !== "El" && !S.furious(b, a, t, -c)) R.push("armour");
    if (a.a2m || (a.polearm && b.mounted)) R.push("heavyw");
    if (a.support && c === -1) R.push("support");
    if (a.q === "E") R.push("elite");
    if (hit(a, b) >= 0.25) R.push("shoot");
    if (S.terrPen(a, t) > S.terrPen(b, t)) R.push("terrain");
    return R;
  }

  // ---------- varianti di una voce della lista: base, ogni miglioria, qualità + una miglioria ----------
  const num = (v) => (v === "all" || v == null ? 99 : +v || 0);
  function variants(sl, ii, points) {
    const it = sl.items[ii]; if (!it || !it.type || /^(campo|accampamento|fortificazion|ostacol)/i.test(it.troop || "")) return [];
    const mk = (ups) => { let q = it.quality || "O"; const mods = []; ups.forEach((u) => { const e = S.upgradeEffect(u.name); if (e.quality) q = e.quality; if (e.mod) mods.push(e.mod); });
      return { type: it.type.trim(), it, ups, q, p: S.profile(it.type.trim(), q, mods), cost: (+it.cost || 0) + ups.reduce((a, u) => a + (+u.cost || 0), 0) }; };
    const sc = (v) => num(v == null || v === "all" ? v : A.scaleMain ? A.scaleMain(+v, points || 200, it.troop) : v);
    const ups = (sl.upgrades || []).filter((u) => { const e = S.upgradeEffect(u.name); return (e.quality || e.mod) && (!Array.isArray(u.appliesTo) || u.appliesTo.includes(ii)); });
    const out = [mk([])]; ups.forEach((u) => out.push(mk([u])));
    ups.filter((u) => S.upgradeEffect(u.name).quality).forEach((q) => ups.filter((u) => S.upgradeEffect(u.name).mod).forEach((m) => out.push(mk([q, m]))));
    out.forEach((v) => (v.max = Math.min(sc(it.max), ...v.ups.map((u) => sc(u.max)))));
    return out;
  }
  const slotsOf = (L) => (L.sections || []).flatMap((sec, si) => (sec.allyTable ? [] : sec.slots.map((sl) => ({ sec, si, sl }))));

  // ---------- il nemico: «t:tipo» oppure famiglia «f:…» ----------
  const FAM = { a2mh: (p) => p.cat === "HI" && p.a2m, a2m: (p) => p.a2m, pole: (p) => p.polearm, spear: (p) => p.sub === "spear", pike: (p) => p.sub === "pike", impf: (p) => p.foot && p.imp, impm: (p) => p.mounted && (p.impact || p.imp) };
  const GRP = ["hi", "mi", "sh", "li", "kn", "cv", "lh", "ch", "el", "art"];
  function matcher(key) {
    const k = key.slice(2); if (key[0] === "t") return (v) => v.type === k && !v.ups.length;
    if (FAM[k]) return (v) => FAM[k](v.p);
    return (v) => !v.ups.length && K.unitGroup(v.type) === k;
  }
  // profili nemici con il loro peso (quante liste li hanno) e liste che li schierano
  function enemies(lists, key, points) {
    const ok = matcher(key), M = new Map(), who = new Set();
    lists.forEach((L) => { const seen = new Set(); slotsOf(L).forEach(({ sl }) => sl.items.forEach((_, ii) => variants(sl, ii, points).forEach((v) => {
      if (!ok(v)) return; who.add(L.id); const k = pkey(v.p); if (seen.has(k)) return; seen.add(k); const e = M.get(k) || { p: v.p, type: v.type, w: 0 }; e.w++; M.set(k, e); }))); });
    return { list: [...M.values()].sort((a, b) => b.w - a.w), who: [...who] };
  }
  // tipi e famiglie presenti nelle liste date
  function enemyKeys(lists) {
    const T = new Set(), F = new Set();
    lists.forEach((L) => slotsOf(L).forEach(({ sl }) => sl.items.forEach((_, ii) => variants(sl, ii, 200).forEach((v) => {
      if (!v.ups.length) { T.add(v.type); const g = K.unitGroup(v.type); if (GRP.includes(g)) F.add(g); } Object.keys(FAM).forEach((f) => { if (FAM[f](v.p)) F.add(f); }); }))));
    return { types: [...T], fams: [...Object.keys(FAM), ...GRP].filter((f) => F.has(f)) };
  }

  // media pesata contro tutti i profili nemici
  function versus(p, E, terr) {
    const o = { done: 0, taken: 0, kill: 0, die: 0, net: 0 }; let w = 0;
    E.forEach((e) => { const d = duel(p, e.p, terr); w += e.w; for (const k in o) o[k] += d[k] * e.w; });
    for (const k in o) o[k] /= w || 1; return o;
  }

  // ---------- classifica ----------
  // opt: { lists (ammesse), foe (chiave), foeLists (liste avversarie), terr, points, by: "net"|"value", exclude:Set, maxOf:{tipo:n}, block }
  function rank(opt) {
    const terr = opt.terr || 0, block = opt.block || 4, en = enemies(opt.foeLists || opt.lists, opt.foe, opt.points); if (!en.list.length) return { foe: en, units: [], armies: [] };
    const lightFoe = en.list.every((e) => e.p.light); const ex = opt.exclude || new Set(), cap = opt.maxOf || {};
    const VS = new Map(); const vs = (p) => { const k = pkey(p); if (!VS.has(k)) VS.set(k, versus(p, en.list, terr)); return VS.get(k); };
    const score = (d, c) => (opt.by === "value" ? d.net / Math.max(1, c) * 10 : d.net);
    const U = new Map(), armies = [];
    opt.lists.forEach((L) => {
      const rows = [];
      slotsOf(L).forEach(({ sec, si, sl }) => { const smax = num(sl.max === "all" || sl.max == null ? sl.max : A.scaleMain ? A.scaleMain(+sl.max, opt.points || 200, "") : sl.max);
        sl.items.forEach((_, ii) => variants(sl, ii, opt.points).forEach((v) => {
          if (ex.has(v.type) || (v.p.cat === "LI" && !lightFoe) || v.p.cat === "WWg") return; // la fanteria leggera non attacca; i carriaggi non caricano
          const d = vs(v.p), n = Math.min(smax, v.max, cap[v.type] == null ? 99 : cap[v.type]); if (!n) return;
          rows.push({ ...v, d, s: score(d, v.cost), n, sl, si, opt: !!sec.optional, sec, list: L.id }); })); });
      // migliori unità: una riga per tipo di truppa + qualità + migliorie
      const best = new Map(); rows.forEach((r) => { const k = pkey(r.p); if (!best.has(k)) best.set(k, r); });
      best.forEach((r, k) => { const u = U.get(k) || { ...r, lists: [], min: r.cost, maxc: r.cost }; u.lists.push(L.id); if (r.cost < u.min) { u.min = r.cost; } u.maxc = Math.max(u.maxc, r.cost); u.s = score(u.d, u.min); U.set(k, u); });
      // blocco d'attacco: le migliori unità schierabili insieme (parte base + al più una sezione a scelta)
      const secs = [null, ...new Set(rows.filter((r) => r.opt).map((r) => r.si))]; let top = null;
      secs.forEach((os) => { const pool = rows.filter((r) => !r.opt || r.si === os).sort((a, b) => b.s - a.s || a.cost - b.cost); if (!pool.length) return;
        let left = block, tot = 0; const used = new Map(), pick = [];
        for (const r of pool) { if (!left || (r.s <= 0 && pick.length)) break;
          const ks = r.sl, ki = r.it, kt = "T" + r.type, free = Math.min(num(ks.max === "all" ? "all" : A.scaleMain ? A.scaleMain(+ks.max || 0, opt.points || 200, "") : ks.max) - (used.get(ks) || 0), num(r.it.max) - (used.get(ki) || 0), (cap[r.type] == null ? 99 : cap[r.type]) - (used.get(kt) || 0), ...r.ups.map((u) => num(u.max) - (used.get(u) || 0)));
          const n = Math.min(left, r.n, free); if (n <= 0) continue;
          [ks, ki, kt, ...r.ups].forEach((x) => used.set(x, (used.get(x) || 0) + n)); left -= n; tot += r.s > 0 ? r.s * n : 0; pick.push({ ...r, take: n }); }
        const s = tot > 0 ? tot / block : pool[0].s; if (!top || s > top.s + 1e-9) top = { s, pick }; });
      if (top) { const M = new Map(); top.pick.forEach((r) => { const k = pkey(r.p) + "|" + r.it.label; const e = M.get(k); if (e) { e.take += r.take; e.n += r.n; } else M.set(k, { ...r }); }); const pick = [...M.values()]; armies.push({ list: L.id, s: top.s, pick, n: pick[0].n }); }
    });
    const units = [...U.values()].sort((a, b) => b.s - a.s || b.lists.length - a.lists.length);
    armies.sort((a, b) => Math.round((b.s - a.s) * 100) || b.n - a.n || a.list - b.list); // a parità, chi può schierarne di più
    return { foe: en, units, armies, why: (p) => reasons(p, en.list[0].p, terr) };
  }
  const api = { duel, hit, rank, enemies, enemyKeys, reasons, variants };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_COUNTER = api;
})(typeof window !== "undefined" ? window : globalThis);
