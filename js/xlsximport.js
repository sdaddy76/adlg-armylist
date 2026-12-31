// Importa un'armata dal foglio Excel ufficiale delle liste (formati V3.1 e V4, inglese o francese).
// Legge il foglio compilato (100/200/300 punti), riconosce lista, corpi, generali, unità e campo,
// e abbina ogni riga del foglio a una voce della lista del libro (con migliorie di qualità o di tipo).
(function () {
  "use strict";

  // confronto per insieme di parole, indipendente dall'ordine e dalle abbreviazioni del foglio
  const FR = { lourde: "heavy", lourds: "heavy", lourd: "heavy", moyenne: "medium", moyens: "medium", moyen: "medium", "légère": "light", "légers": "light", "léger": "light", legere: "light",
    infanterie: "infantry", cavalerie: "cavalry", chevaliers: "knights", piquiers: "pikemen", lanciers: "spearmen", "épéistes": "swordsmen", epeistes: "swordsmen", archers: "bowmen",
    "arbalétriers": "crossbowmen", "éléphant": "elephant", "éléphants": "elephant", elephants: "elephant", char: "chariot", chars: "chariot", javelot: "javelin", javelots: "javelin", arc: "bow",
    "impétueux": "impetuous", "impétueuse": "impetuous", artillerie: "artillery", "légère_": "light", pavois: "pavise", soutien: "support", "arme": "", "d'hast": "polearm",
    "à": "", deux: "", mains: "2hw", "2m": "2hw", "a2m": "2hw", armure: "armour", "javelinmen": "javelin", warband: "warband", "bande": "warband", guerriere: "warband", "guerrière": "warband",
    "élite": "", tirailleurs: "light infantry", "chameaux": "camelry", chameliers: "camelry", "milice": "levy", "levée": "levy", plastron: "", piquets: "stakes" };
  // nomi dei tipi di truppa del foglio francese V4 («Fantassin moyen impétueux», «Chameau moyen»…) tradotti a frasi, prima del dizionario
  const FRP = [["chariot de guerre", "war wagon"], ["à faux", "scythed"], ["char à faux", "scythed chariot"], ["arme à feu", "firearm"], ["arme d'hast", "polearm"], ["avec lames", "with blades"], ["à pied", "on foot"], ["archer arc long", "longbowmen"], ["arc long", "longbow"],
    ["infanterie légère", "light infantry"], ["arquebusier", "handgunner"], ["javelinier", "javelinmen"], ["arbalétrier", "crossbowmen"], ["arbalète", "crossbow"], ["archer", "bowmen"], ["arc", "bow"], ["fronde", "sling"], ["javelot", "javelin"], ["incendiaire", "incendiary"],
    ["fantassin", "swordsmen"], ["fant.", "swordsmen"], ["lancier", "spearmen"], ["phalange", "pikemen"], ["levée", "levy"], ["sacrifiable", "expendable"], ["chevalier", "knight"], ["cataphracte", "cataphract"], ["chameau", "camelry"], ["éléphant", "elephant"], ["eléphant", "elephant"],
    ["cavalerie", "cavalry"], ["char", "chariot"], ["artillerie", "artillery"], ["intégrée", "integrated"], ["impétueuse", "impetuous"], ["impétueux", "impetuous"], ["armure", "armour"], ["pavois", "pavise"], ["pieux", "stakes"], ["a2m", "2hw"],
    ["légère", "light"], ["léger", "light"], ["moyenne", "medium"], ["moyen", "medium"], ["lourde", "heavy"], ["lourd", "heavy"]].sort((a, b) => b[0].length - a[0].length);
  const FRW = new RegExp("(^|[^\\p{L}])(" + FRP.map((x) => x[0].replace(/[.]/g, "\\.")).join("|") + ")(?![\\p{L}])", "gu"); const FRM = Object.fromEntries(FRP);
  const isFr = (s) => /[éèêà]|de guerre|fantassin|lancier|chameau|lourd|moyen|cavalerie|arme d|artillerie|chevalier|cataphracte|phalange|arquebusier|javelinier|^archer( |$)|^char /i.test(s);
  const fr2en = (s) => (isFr(s) ? s.replace(/’/g, "'").toLowerCase().replace(FRW, (m, a, b) => a + FRM[b]) : s);
  const words = (s) => fr2en(String(s || "").trim()).toLowerCase().split(/\s+/).map((w) => (w in FR ? FR[w] : w)).join(" ")
    .replace(/swords\./g, "swordsmen").replace(/spear\./g, "spearmen").replace(/xbowmen/g, "crossbowmen")
    .replace(/missile support/g, "support").replace(/pavois/g, "pavise").replace(/armor\b/g, "armour")
    .replace(/[+/(),]/g, " ").replace(/\belephants\b/g, "elephant").replace(/\bjavelins\b/g, "javelin").replace(/\bbows\b/g, "bow").split(/\s+/).filter(Boolean).sort().join(" ");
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
  function matchRow(cands, type, quality, enabled, desc) {
    const k = words(type);
    const hits = cands.filter((c) => c.key === k && c.q === quality);
    if (!hits.length) return fuzzy(cands, k, quality, enabled);
    // più voci con lo stesso tipo: decide il nome scritto nella descrizione della riga («Cavalleria tematica – …»)
    const dw = new Set(words(String(desc || "").split(/\s[–-]\s/)[0]).split(" ").filter((w) => w.length > 2));
    const nameScore = (c) => { if (!dw.size) return 0; const tw = words(c.troop || c.slot.replace(/-/g, " ")).split(" ").filter((w) => w.length > 2); return tw.filter((w) => dw.has(w)).length; };
    hits.sort((a, b) => (nameScore(b) - nameScore(a)) || (a.ups.length - b.ups.length) || ((a.optional && !enabled.has(a.si)) - (b.optional && !enabled.has(b.si))) || (a.si - b.si));
    return hits[0];
  }


  // nessuna voce identica: la più simile (parole in comune), segnalata come approssimata nell'anteprima
  function fuzzy(cands, k, quality, enabled) {
    const a = new Set(k.split(" ").filter((w) => w !== "½"));
    let best = null, bs = 0;
    for (const c of cands) {
      const b = new Set(c.key.split(" ").filter((w) => w !== "½")); let n = 0; a.forEach((w) => b.has(w) && n++);
      if (n < Math.min(2, a.size, b.size)) continue;
      const sc = n / (a.size + b.size - n) + (c.q === quality ? .25 : 0) - c.ups.length * .03 - (c.optional && !enabled.has(c.si) ? .02 : 0);
      if (sc > bs) { bs = sc; best = c; }
    }
    return best && bs >= .55 ? { ...best, approx: true } : null;
  }

  function cellOf(ws, ref) { const c = ws[ref]; return c ? (c.v !== undefined ? c.v : c.w) : null; }
  const num = (v) => typeof v === "number" ? v : /^\s*\d+(\.\d+)?\s*$/.test(String(v ?? "")) ? +v : null;

  // legge un foglio del modello: blocchi dei corpi, generali, righe di unità, campo e difese
  const QWORD = /^(quality|value|valeur|qualité|qualità|valore|valor|wert|qualidade)$/i;
  function readSheet(ws) {
    const XLSX = window.XLSX; const range = XLSX.utils.decode_range(ws["!ref"] || "A1:P1");
    const V = (c, r) => cellOf(ws, XLSX.utils.encode_cell({ c, r: r - 1 }));
    const S = (c, r) => String(V(c, r) ?? "").trim();
    const last = Math.min(range.e.r + 1, 120); const maxC = Math.min(range.e.c, 14);
    // colonne di quantità, tipo di truppa e qualità dall'intestazione della tabella delle unità
    let QC = 0, TC = 4, KC = 6;
    for (let r = 1; r <= last; r++) {
      let t = -1; for (let c = 0; c <= maxC; c++) if (/^(troop type|type de troupe|type de troupes|tipo di truppa|tipo de tropa|truppentyp)$/i.test(S(c, r))) t = c;
      if (t < 0) continue;
      TC = t;
      for (let c = 0; c <= maxC; c++) { const x = S(c, r); if (/^(quantity|quantité|qty|nb|nombre|quantità|cantidad|anzahl)$/i.test(x)) QC = c; if (c > t && /^(quality|qualité|qualità|calidad|qualität)$/i.test(x)) { KC = c; break; } }
      break;
    }
    const isCorps = (r) => /^(corps|corpo|cuerpo|korps)\s+([ivx]+|\d)\b/i.test(S(0, r)) || (QWORD.test(S(6, r)) && /^type$/i.test(S(7, r)));
    const blocks = []; let cur = null; let camp = null, fort = 0, obst = 0;
    for (let r = 1; r <= last; r++) {
      const a = V(0, r), b = V(1, r), f = V(5, r), g = V(6, r), i = V(8, r);
      if (/units in the army|unités dans l'armée|^units$|^unités$/i.test(String(b ?? "").trim())) break;
      // campo e difese (V3.1: "Fortified camp" + quantità; V4: tipo di campo in F6, quantità in I)
      if (r < 9) {
        if (/fortified camp|camp fortifi/i.test(String(f || "")) && num(g) > 0) camp = "fort";
        if (/^fortifications?$/i.test(String(f || "").trim()) && num(g) > 0) fort = num(g);
        if (/^fortified$|^fortifié$/i.test(String(f || "").trim())) camp = "fort";
        if (/^sacred$|^sacré$/i.test(String(f || "").trim())) camp = "sacred";
        if (/^fortifications?$/i.test(String(g || "").trim()) && num(i) > 0) fort = num(i);
        if (/^obstacles?$/i.test(String(g || "").trim()) && num(i) > 0) obst = num(i);
      }
      if (isCorps(r)) {
        // riga del generale: la prima riga sotto l'intestazione con una qualità o un tipo
        let gr = r + 1; if (!S(6, gr) && !S(7, gr) && (S(6, r + 2) || S(7, r + 2))) gr = r + 2;
        const ga = S(0, gr), gb = S(1, gr);
        const isAlly = /^(ally|allié|alleato|aliado|verbündet)/i.test(ga);
        // nome dell'alleato: dopo «Ally :» nella stessa cella o nelle celle accanto (B, C, D)
        const allyTxt = isAlly ? (String(ga.split(":")[1] || "").trim() || gb || S(2, gr) || S(3, gr)) : "";
        cur = { quality: GQ(S(6, gr)), type: S(7, gr), allyTxt, cmd: S(4, gr), rows: [] };
        blocks.push(cur); r = gr; continue;
      }
      if (!cur) continue;
      const q = num(V(QC, r)), e = V(TC, r);
      if (q > 0 && !isDash(e) && !/^(troop type|type de troupe)/i.test(String(e).trim())) cur.rows.push({ r, qty: q, type: String(e).trim(), quality: QX(isDash(V(KC, r)) ? "" : String(V(KC, r))), desc: String(b || "").trim() });
    }
    return { blocks, camp, fort, obst };
  }

  // sceglie il foglio compilato: numero di lista in C3 e il maggior numero di unità
  function pickSheet(wb) {
    let best = null;
    wb.SheetNames.forEach((n) => {
      const ws = wb.Sheets[n]; if (!ws || !ws["!ref"]) return;
      const id = num(cellOf(ws, "C3")) || 0; if (!id && !String(cellOf(ws, "D3") || "").trim()) return;
      const m = n.match(/(\d{3})\s*p/i); const points = m ? +m[1] : null;
      const data = readSheet(ws); const units = data.blocks.reduce((s, b) => s + b.rows.reduce((t, x) => t + x.qty, 0), 0);
      if (!best || units > best.units) best = { name: n, ws, id, points, data, units, date: cellOf(ws, "G3") ?? cellOf(ws, "E3") ?? cellOf(ws, "F3"), listName: cellOf(ws, "D3") };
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


  // la lista del sito: i fogli vecchi usano la numerazione V3, quindi conta il nome in D3;
  // senza nome riconoscibile, la lista (numero del foglio o altra) in cui si ritrovano più unità
  const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  function resolveList(sh, LISTS, A, notes) {
    const all = Object.values(LISTS); const n = norm(sh.listName);
    let L = null;
    if (n.length >= 3) {
      const names = (x) => [x.name_en, x.name].filter(Boolean).map(norm);
      const exact = all.filter((x) => names(x).includes(n));
      const part = exact.length ? exact : all.filter((x) => names(x).some((y) => y.includes(n) || (n.includes(y) && y.length > 4)));
      L = part.sort((a, b) => Math.abs(a.id - sh.id) - Math.abs(b.id - sh.id))[0] || null;
    }
    if (!L) {
      // solo i corpi non alleati: le truppe dell'alleato vengono da un'altra lista
      const rows = sh.data.blocks.filter((b, i) => !(i > 0 && (b.allyTxt || /alli|allié|allea|aliad|verbünd/i.test(b.type)))).flatMap((b) => b.rows);
      const score = (X) => { const c = candidates(X, A); return rows.reduce((t, r) => t + (c.some((k) => k.key === words(r.type) && k.q === r.quality) ? r.qty : 0), 0); };
      const own = LISTS[sh.id] ? score(LISTS[sh.id]) : -1;
      const tot = rows.reduce((t, r) => t + r.qty, 0);
      if (own < tot * .8) { let best = null, bs = own; for (const X of all) { const v = score(X); if (v > bs) { bs = v; best = X; } } if (best) L = best; }
      if (!L) L = LISTS[sh.id] || null;
    }
    if (L && L.id !== sh.id) notes.push({ k: "xiRenum", p: { a: sh.id, b: L.id, n: L.name_en || L.name } });
    return L;
  }

  // anno dal testo: negativo = a.C.; un numero senza indicazione si interpreta con il periodo della lista
  function parseYear(txt, years) {
    const t = String(txt || "").replace(/\u2013|\u2212/g, "-");
    if (typeof txt === "number" && Number.isFinite(txt)) return Math.round(txt);
    let m = t.match(/(\d{1,4})\s*(?:bc|bce|b\.c\.?|av\.?\s*j\.?\s*-?\s*c|a\.?\s*c\.?(?![a-z])|a\.?\s*de\s*c|v\.?\s*chr)/i); if (m) return years && !(-m[1] >= years[0] && -m[1] <= years[1]) && +m[1] >= years[0] && +m[1] <= years[1] ? +m[1] : -(+m[1]); // «637AC» in una lista del VII secolo d.C.
    m = t.match(/(?:ad|a\.d\.|ap\.?\s*j\.?\s*-?\s*c|d\.?\s*c\.?(?![a-z])|n\.?\s*chr)\s*(\d{1,4})/i) || t.match(/(\d{1,4})\s*(?:ad|a\.d\.|ce|ap\.?\s*j\.?\s*-?\s*c|d\.?\s*c\.?(?![a-z])|n\.?\s*chr)/i); if (m) return +m[1];
    m = t.match(/(^|[^\d])-\s*(\d{1,4})\b/); if (m) return -(+m[2]);
    m = t.match(/\b(\d{2,4})\b/); if (!m) return null;
    const n = +m[1]; if (!years) return n;
    const inR = (y) => y >= years[0] && y <= years[1];
    return inR(-n) && !inR(n) ? -n : inR(n) ? n : years[1] < 0 ? -n : n;
  }

  // dal file al modello dell'armata del sito
  function parseWorkbook(wb, ctx) {
    const { LISTS, A } = ctx; const notes = [];
    const sh = pickSheet(wb);
    if (!sh) return { error: "noSheet" };
    const L = resolveList(sh, LISTS, A, notes); if (!L) return { error: "noList", id: sh.id };
    const points = [100, 200, 300].includes(sh.points) ? sh.points : 200;
    const army = A.newArmy(L.id, points, LISTS); army.tournament = null;
    const enabled = new Set(); const mainC = candidates(L, A);
    const used = sh.data.blocks.filter((b, i) => i === 0 || b.rows.length);
    // lo Stratega è per forza il generale in capo: se nel foglio è in un altro corpo, quel corpo diventa il primo (come sul sito)
    const si = used.findIndex((b) => b.quality === "Stratega"); if (si > 0 && !used[si].allyTxt && used[0].quality !== "Stratega") used.unshift(used.splice(si, 1)[0]);
    if (used.length > army.corps.length) notes.push({ k: "xiTooMany", p: { n: used.length, m: army.corps.length } });
    let skipped = 0, imported = 0;
    used.slice(0, army.corps.length).forEach((b, bi) => {
      const c = army.corps[bi];
      let CL = L, cands = mainC, en = enabled;
      // corpo alleato: dal nome scritto nel foglio; se il tipo di generale dice «Allied» ma il nome manca,
      // dal nome del comandante o, in ultimo, dall'alleato permesso alla lista in cui si ritrovano le unità del corpo
      const alliedType = /alli|allié|allea|aliad|verbünd/i.test(b.type);
      if (bi > 0 && !b.allyTxt && alliedType) {
        const byName = b.cmd ? allyList(b.cmd, LISTS, L) : null;
        if (byName && byName.id !== L.id) b.allyTxt = "#" + byName.id;
        else {
          const score = (X) => { const c = candidates(X, A); return b.rows.reduce((t, r) => t + (c.some((k) => k.key === words(r.type) && k.q === r.quality) ? r.qty : 0), 0); };
          let best = null, bs = 0; ((L.allies || []).map((a) => LISTS[a.list]).filter(Boolean)).forEach((X) => { const v = score(X); if (v > bs) { bs = v; best = X; } });
          if (best) { b.allyTxt = "#" + best.id; notes.push({ k: "xiAllyGuess", p: { a: best.name_en || best.name, n: best.id } }); }
          else notes.push({ k: "xiAllyUnknown", p: { a: "?" } });
        }
      }
      if (bi > 0 && b.allyTxt) {
        const AL = allyList(b.allyTxt, LISTS, L);
        if (AL && AL.id !== L.id) { c.ally = { list: AL.id, options: [] }; CL = AL; cands = candidates(AL, A); en = new Set(); }
        else notes.push({ k: "xiAllyUnknown", p: { a: b.allyTxt } });
      }
      c.general.quality = c.ally && b.quality === "Stratega" ? "Ordinario" : b.quality;
      c.general.unreliable = !c.ally && /unr|peu fiable|unreliable|inaffidab|poco fiab|unzuverl/i.test(b.type);
      const incl = /incl|inclu|enthalt/i.test(b.type);
      b.rows.forEach((row) => {
        const m = matchRow(cands, row.type, row.quality, en, row.desc);
        if (!m) { skipped += row.qty; notes.push({ k: "xiNoMatch", p: { t: row.type + (row.quality !== "O" ? " (" + (row.quality === "E" ? "Elite" : "Mediocre") + ")" : ""), n: row.qty, c: bi + 1 } }); return; }
        if (m.approx) notes.push({ k: "xiApprox", p: { c: bi + 1, t: row.type, u: A.unitLabel(CL, { slot: m.slot, item: m.item, qty: 1, upgrades: m.ups }) } });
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
    // data dell'esercito e opzioni dalla cella «Date / option» (G3): «275 BC», «-275», «AD 1066», «275 a.C.», «1066 d.C.»…
    const dtxt = String(sh.date ?? "").trim();
    const year = parseYear(dtxt, L.years);
    if (year != null) army.year = year; else if (dtxt && /\d{2,4}/.test(dtxt)) notes.push({ k: "xiYearBad", p: { d: dtxt } });
    if (year != null && L.years && (year < L.years[0] || year > L.years[1])) notes.push({ k: "xiYearOut", p: { d: dtxt } });
    const nd = norm(dtxt);
    (L.sections || []).forEach((S, si) => { if (S.optional && S.title && nd && nd.includes(norm(S.title)) && !enabled.has(si)) { enabled.add(si); notes.push({ k: "xiOption", p: { o: S.title } }); } });
    army.options = [...enabled];
    const approx = notes.filter((n) => n.k === "xiApprox").length;
    return { army, list: L, points, sheet: sh.name, date: sh.date, year, notes, imported, skipped, approx, sheetUnits: sh.units };
  }

  window.ADLG_XLSX_IMPORT = { parseWorkbook, words, upgradeEffect, parseYear };
})();
