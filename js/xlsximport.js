// Importa un'armata dal foglio Excel ufficiale delle liste (formati V3.1 e V4, inglese o francese).
// Legge il foglio compilato (100/200/300 punti), riconosce lista, corpi, generali, unità e campo,
// e abbina ogni riga del foglio a una voce della lista del libro (con migliorie di qualità o di tipo).
(function () {
  "use strict";

  // confronto per insieme di parole, indipendente dall'ordine e dalle abbreviazioni del foglio
  const words = (s) => String(s || "").toLowerCase()
    .replace(/swords\./g, "swordsmen").replace(/spear\./g, "spearmen").replace(/xbowmen/g, "crossbowmen")
    .replace(/missile support/g, "support").replace(/pavois/g, "pavise").replace(/armor\b/g, "armour")
    .replace(/[+/]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
  const isDash = (v) => v == null || /^\s*-*\s*$/.test(String(v));

  // migliorie del libro -> parola del tipo di truppa nel foglio, oppure qualità
  function upgradeEffect(name) {
    const n = String(name || "").toLowerCase();
    if (/élite|elite/.test(n)) return { quality: "E" };
    if (/mediocre/.test(n)) return { quality: "M" };
    if (/ordinari/.test(n)) return { quality: "O" };
    if (/a2m/.test(n)) return { mod: "2HW" };
    if (/arma ad asta/.test(n)) return { mod: "polearm" };
    if (/armatura|\barm\./.test(n)) return { mod: "armour" };
    if (/pavese/.test(n)) return { mod: "pavise" };
    if (/supporto/.test(n)) return { mod: "support" };
    if (/impatto/.test(n)) return { mod: "impact" };
    if (/pali|palizzat/.test(n)) return { mod: "stakes" };
    if (/atlatl/.test(n)) return { mod: "atlatl" };
    if (/impetuos/.test(n)) return { mod: "impetuous" };
    return null;
  }
  const QX = (q) => /elit/i.test(q || "") ? "E" : /m[ée]diocre/i.test(q || "") ? "M" : "O";
  const GQ = (q) => /strat/i.test(q || "") ? "Stratega" : /brill/i.test(q || "") ? "Brillante" : /comp[ée]t/i.test(q || "") ? "Competente" : "Ordinario";

  // tutte le combinazioni (voce + fino a 2 migliorie) di una lista, con il tipo e la qualità risultanti
  function candidates(L, A) {
    const out = [];
    (L.sections || []).forEach((S, si) => (S.slots || []).forEach((sl) => sl.items.forEach((it, ii) => {
      if (!it.type) return;
      const ups = A.upgradesFor(sl, ii).map((u) => ({ name: u.name, e: upgradeEffect(u.name) })).filter((u) => u.e);
      const sets = [[]]; ups.forEach((u, a) => { sets.push([u]); ups.slice(a + 1).forEach((v) => sets.push([u, v])); });
      sets.forEach((set) => {
        let q = it.quality || "O"; const mods = [];
        set.forEach((u) => { if (u.e.quality) q = u.e.quality; if (u.e.mod) mods.push(u.e.mod); });
        out.push({ si, optional: !!S.optional, slot: sl.id, item: ii, ups: set.map((u) => u.name), q, key: words([it.type, ...mods].join(" ")), base: words(it.type), general: !!it.general, troop: it.troop });
      });
    })));
    return out;
  }
  // la voce migliore per una riga del foglio: tipo e qualità uguali, meno migliorie, sezione base prima di quelle opzionali
  function matchRow(cands, type, quality, enabled) {
    const k = words(type);
    const hits = cands.filter((c) => c.key === k && c.q === quality);
    if (!hits.length) return null;
    hits.sort((a, b) => (a.ups.length - b.ups.length) || ((a.optional && !enabled.has(a.si)) - (b.optional && !enabled.has(b.si))) || (a.si - b.si));
    return hits[0];
  }

  function cellOf(ws, ref) { const c = ws[ref]; return c ? (c.v !== undefined ? c.v : c.w) : null; }
  const num = (v) => typeof v === "number" ? v : /^\s*\d+(\.\d+)?\s*$/.test(String(v ?? "")) ? +v : null;

  // legge un foglio del modello: blocchi dei corpi, generali, righe di unità, campo e difese
  function readSheet(ws) {
    const XLSX = window.XLSX; const range = XLSX.utils.decode_range(ws["!ref"] || "A1:P1");
    const V = (c, r) => cellOf(ws, XLSX.utils.encode_cell({ c, r: r - 1 }));
    const C = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6, H: 7, I: 8 };
    const last = Math.min(range.e.r + 1, 90);
    const blocks = []; let cur = null; let camp = null, fort = 0, obst = 0;
    for (let r = 1; r <= last; r++) {
      const a = V(C.A, r), b = V(C.B, r), e = V(C.E, r), f = V(C.F, r), g = V(C.G, r), h = V(C.H, r), i = V(C.I, r);
      if (/units in the army|unités dans l'armée|^data$/i.test(String(b || a || ""))) break;
      // campo e difese (V3.1: "Fortified camp" + quantità; V4: "Fortified"/"Sacred" e quantità in I)
      if (/fortified camp|camp fortifi/i.test(String(f || "")) && num(g) > 0) camp = "fort";
      if (/^fortifications?$/i.test(String(f || "").trim()) && num(g) > 0) fort = num(g);
      if (r === 6 && /^fortified$/i.test(String(f || "").trim())) camp = "fort";
      if (r === 6 && /^sacred$/i.test(String(f || "").trim())) camp = "sacred";
      if (r === 6 && num(i) > 0 && !/camp/i.test(String(f || ""))) fort = num(i);
      if (r === 7 && num(i) > 0) obst = num(i);
      // intestazione del generale di un corpo: "Quality/Valeur" e "Type" nella stessa riga
      if (/^(quality|valeur|qualité)$/i.test(String(g || "").trim()) && /^type$/i.test(String(h || "").trim())) {
        const gr = r + 1; const ga = String(V(C.A, gr) || ""), gb = V(C.B, gr);
        const allyTxt = /all(y|i[ée])/i.test(ga) ? String(gb ?? "").trim() || String(ga.split(":")[1] || "").trim() : "";
        cur = { quality: GQ(V(C.G, gr)), type: String(V(C.H, gr) || ""), allyTxt, allyFlag: /all(y|i[ée])/i.test(ga) || /allied|alli[ée]/i.test(String(V(C.H, gr) || "")), rows: [] };
        blocks.push(cur); r = gr; continue;
      }
      if (!cur) continue;
      const q = num(a);
      if (q > 0 && !isDash(e) && !/^(troop type|type de troupe)$/i.test(String(e).trim())) cur.rows.push({ r, qty: q, type: String(e).trim(), quality: QX(isDash(g) ? "" : g), desc: String(b || "").trim() });
    }
    return { blocks, camp, fort, obst };
  }

  // sceglie il foglio compilato: numero di lista in C3 e il maggior numero di unità
  function pickSheet(wb) {
    let best = null;
    wb.SheetNames.forEach((n) => {
      const ws = wb.Sheets[n]; if (!ws || !ws["!ref"]) return;
      const id = num(cellOf(ws, "C3")); if (!id) return;
      const m = n.match(/(\d{3})\s*p/i); const points = m ? +m[1] : null;
      const data = readSheet(ws); const units = data.blocks.reduce((s, b) => s + b.rows.reduce((t, x) => t + x.qty, 0), 0);
      if (!best || units > best.units) best = { name: n, ws, id, points, data, units, date: cellOf(ws, "G3") };
    });
    return best;
  }

  // individua la lista alleata dal testo del foglio ("#45 …", "45", oppure il nome)
  function allyList(txt, LISTS, main) {
    if (!txt) return null;
    const m = String(txt).match(/#?\s*(\d{1,3})\b/); if (m && LISTS[+m[1]]) return LISTS[+m[1]];
    const t = String(txt).toLowerCase().replace(/[^a-zà-ÿ0-9 ]/g, " ").replace(/\s+/g, " ").trim(); if (!t) return null;
    const pool = Object.values(LISTS); const allowed = new Set(((main && main.allies) || []).map((a) => a.list));
    const hit = (L) => [L.name, L.name_en].filter(Boolean).some((n) => { const x = n.toLowerCase(); return x === t || x.includes(t) || t.includes(x); });
    return pool.filter(hit).sort((a, b) => allowed.has(b.id) - allowed.has(a.id))[0] || null;
  }

  // dal file al modello dell'armata del sito
  function parseWorkbook(wb, ctx) {
    const { LISTS, A } = ctx; const notes = [];
    const sh = pickSheet(wb);
    if (!sh) return { error: "noSheet" };
    const L = LISTS[sh.id]; if (!L) return { error: "noList", id: sh.id };
    const points = [100, 200, 300].includes(sh.points) ? sh.points : 200;
    const army = A.newArmy(L.id, points, LISTS); army.tournament = null;
    const enabled = new Set(); const mainC = candidates(L, A);
    const used = sh.data.blocks.filter((b, i) => i === 0 || b.rows.length);
    if (used.length > army.corps.length) notes.push({ k: "xiTooMany", p: { n: used.length, m: army.corps.length } });
    let skipped = 0, imported = 0;
    used.slice(0, army.corps.length).forEach((b, bi) => {
      const c = army.corps[bi];
      let CL = L, cands = mainC, en = enabled;
      if (bi > 0 && b.allyTxt) {
        const AL = allyList(b.allyTxt, LISTS, L);
        if (AL && AL.id !== L.id) { c.ally = { list: AL.id, options: [] }; CL = AL; cands = candidates(AL, A); en = new Set(); }
        else notes.push({ k: "xiAllyUnknown", p: { a: b.allyTxt } });
      }
      c.general.quality = c.ally && b.quality === "Stratega" ? "Ordinario" : b.quality;
      c.general.unreliable = !c.ally && /unr|peu fiable|unreliable/i.test(b.type);
      const incl = /incl/i.test(b.type);
      b.rows.forEach((row) => {
        const m = matchRow(cands, row.type, row.quality, en);
        if (!m) { skipped += row.qty; notes.push({ k: "xiNoMatch", p: { t: row.type + (row.quality !== "O" ? " (" + (row.quality === "E" ? "Elite" : "Mediocre") + ")" : ""), n: row.qty, c: bi + 1 } }); return; }
        if (m.optional && !en.has(m.si)) { en.add(m.si); notes.push({ k: "xiOption", p: { o: CL.sections[m.si].title || "" } }); }
        const ex = c.units.find((u) => u.slot === m.slot && u.item === m.item && u.upgrades.slice().sort().join() === m.ups.slice().sort().join());
        if (ex) ex.qty += row.qty; else c.units.push({ slot: m.slot, item: m.item, qty: row.qty, upgrades: m.ups.slice() });
        imported += row.qty;
      });
      if (incl) {
        const gi = c.units.findIndex((u) => { const x = A.slotById(CL, u.slot); return x && x.slot.items[u.item].general; });
        if (gi >= 0) { c.general.included = true; c.general.includedIn = gi; } else notes.push({ k: "xiNoIncl", p: { c: bi + 1 } });
      }
      if (c.ally) c.ally.options = [...en];
    });
    // campo e difese, nel corpo del generale in capo
    const addSpecial = (re, qty, label) => {
      if (!qty) return;
      const hit = mainC.find((x) => re.test(x.troop || "")) || (() => { let r = null; (L.sections || []).forEach((S, si) => S.slots.forEach((sl) => sl.items.forEach((it, ii) => { if (!r && re.test(it.troop || "")) r = { si, optional: !!S.optional, slot: sl.id, item: ii }; }))); return r; })();
      if (!hit) { notes.push({ k: "xiNoSpecial", p: { t: label } }); return; }
      if (hit.optional && !enabled.has(hit.si)) { enabled.add(hit.si); notes.push({ k: "xiOption", p: { o: L.sections[hit.si].title || "" } }); }
      army.corps[0].units.push({ slot: hit.slot, item: hit.item, qty, upgrades: [] });
    };
    if (sh.data.camp === "fort") addSpecial(/^(campo fortificato|accampamento fortificato)/i, 1, "Fortified camp");
    if (sh.data.camp === "sacred") addSpecial(/campo sacro/i, 1, "Sacred camp");
    addSpecial(/^(fortificaz|fortificationi)/i, sh.data.fort, "Fortifications");
    addSpecial(/^ostacol/i, sh.data.obst, "Obstacles");
    army.options = [...enabled];
    return { army, list: L, points, sheet: sh.name, date: sh.date, notes, imported, skipped };
  }

  window.ADLG_XLSX_IMPORT = { parseWorkbook, words, upgradeEffect };
})();
