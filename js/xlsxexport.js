// Esporta l'armata nel foglio Excel "Army_list_spreadsheet_V4.xlsx".
// Il file modello viene aperto così com'è (JSZip) e si scrivono solo le celle da compilare:
// formattazione, elenchi a tendina e formule restano intatti; i risultati delle formule si scrivono già nel file (visibili anche dove non si ricalcola).
(function () {
  "use strict";
  const TEMPLATE = "assets/Army_list_spreadsheet_V4.xlsx";
  const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

  // posizione delle celle da compilare in ciascun foglio
  const LAYOUT = {
    200: { sheet: "Standard format (200 pts)", player: "D44", blocks: [
      { gen: "G10", type: "H10", cmd: "E10", rows: [12, 18] }, { gen: "G22", type: "H22", cmd: "E22", rows: [24, 30] }, { gen: "G34", type: "H34", cmd: "E34", ally: "B34", rows: [36, 41] }] },
    100: { sheet: "Reduced format (100 pts)", player: "D34", blocks: [
      { gen: "G10", type: "H10", cmd: "E10", rows: [12, 18] }, { gen: "G22", type: "H22", cmd: "E22", ally: "B22", rows: [24, 30] }] },
    300: { sheet: "Big battles (300 pts)", player: "D55", blocks: [
      { gen: "G10", type: "H10", cmd: "E10", rows: [12, 18] }, { gen: "G22", type: "H22", cmd: "E22", rows: [24, 30] },
      { gen: "G34", type: "H34", cmd: "E34", ally: "B34", rows: [36, 41] }, { gen: "G45", type: "H45", cmd: "E45", ally: "B45", rows: [47, 52] }] },
  };
  // tipi di truppa del foglio (colonna "Type" della tabella dei costi), scritti esattamente come nel file
  const XL_TYPES = ["Light infantry bow", "Light infantry crossbow", "Light infantry sling", "Light infantry javelin", "Light infantry incendiary", "Light infantry firearm", "Bowmen", "Bowmen pavise", "Bowmen stakes", "Crossbowmen", "Crossbowmen pavise", "Longbowmen", "Longbowmen stakes", "Longbowmen pavise", "Longbowmen stakes pavise", "Handgunner", "Javelinmen", "½ Medium spearmen ½ Bowmen", "½ Medium spearmen ½ Crossbowmen", "½ Medium swordsmen ½ Bowmen", "½ Medium swordsmen ½ Crossbowmen", "½ Heavy spearmen ½ Bowmen", "½ Heavy spearmen ½ Crossbowmen", "½ Heavy spear. ½ Xbowmen + Pavise", "½ Heavy spearmen ½ Longbowmen", "½ Heavy swordsmen ½ Bowmen", "½ Heavy swordsmen ½ Crossbowmen", "½ Heavy swords. ½ Xbowmen + Pavise", "Medium swordsmen", "Medium swordsmen armour", "Medium swordsmen impact", "Medium swordsmen armour impact", "Medium swords. armour impact support", "Medium swordsmen 2HW", "Medium swordsmen support", "Medium swordsmen 2HW armour", "Medium swordsmen 2HW support", "Medium swords. armour 2HW support", "Medium swordsmen polearm", "Medium swordsmen polearm support", "Medium swordsmen armour support", "Medium swordsmen impact support", "Medium swordsmen impetuous", "Medium swordsmen bow", "Medium swordsmen longbow", "Medium swordsmen longbow stakes", "Medium swordsmen stakes", "Medium swordsmen atlatl", "Medium spearmen", "Medium spearmen pavise", "Medium spearmen support", "Medium spearmen support pavise", "Medium spearmen armour", "Medium spearmen impact", "Heavy swordsmen", "Heavy swordsmen impact", "Heavy swordsmen impact support", "Heavy swordsmen 2HW", "Heavy swordsmen 2HW support", "Heavy swordsmen polearm", "Heavy swordsmen polearm support", "Heavy swordsmen polearm armour ", "Heavy swords. polearm armour support", "Heavy swordsmen missile support ", "Heavy swordsmen armour", "Heavy swordsmen armour impact", "Heavy swordsmen armour 2HW", "Heavy swordsmen armour support", "Heavy swords. armour impact support", "Heavy swords. armour 2HW support", "Heavy swordsmen impetuous", "Heavy swordsmen impetuous armour", "Heavy spearmen", "Heavy spearmen pavise", "Heavy spearmen support pavise", "Heavy spearmen armour", "Heavy spearmen support", "Heavy spearmen armour support", "Heavy spearmen armour pavise", "Heavy spearmen armour pavise support", "Knight on foot", "Pikemen", "Pikemen pavise", "Levy", "Levy expendable", "Levy impetuous", "War wagon bow", "War wagon crossbow", "War wagon firearm", "War wagon with blades", "War wagon artillery", "Light artillery ", "Light artillery integrated", "Medium artillery ", "Heavy artillery ", "Light cavalry bow", "Light cavalry crossbow", "Light cavalry javelin", "Light cavalry impact", "Light cavalry firearm", "Medium cavalry", "Medium cavalry bow", "Medium cavalry crossbow", "Medium cavalry firearm", "Medium cavalry javelin", "Medium cavalry impact", "Medium cavalry impetuous", "Medium cavalry impact/½ bow", "Heavy cavalry", "Heavy cavalry bow", "Heavy cavalry crossbow", "Heavy cavalry firearm", "Heavy cavalry impact", "Heavy cavalry impetuous", "Heavy cavalry impact/½ bow", "Heavy cavalry impact bow", "Light camelry bow", "Light camelry impact", "Medium camelry", "Medium camelry bow", "Medium camelry impetuous", "Light chariot", "Light chariot bow", "Light chariot javelin", "Light chariot impact", "Light chariot armour", "Light chariot armour bow", "Light chariot armour javelin", "Light chariot armour impact", "Heavy chariot", "Heavy chariot impact", "Heavy chariot impetuous", "Medium knight", "Medium knight impact", "Medium knight impetuous", "Heavy knight", "Heavy knight impact", "Heavy knight impetuous", "Cataphract", "Cataphract camelry", "Elephant ", "Elephant armour", "Elephant artillery", "Scythed chariot"];
  // confronto per insieme di parole, indipendente dall'ordine e dalle abbreviazioni del foglio
  const words = (s) => s.toLowerCase().replace(/swords\./g, "swordsmen").replace(/spear\./g, "spearmen").replace(/xbowmen/g, "crossbowmen").replace(/[+]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
  const BY_WORDS = Object.fromEntries(XL_TYPES.map((t) => [words(t), t]));
  const XL_EXACT = Object.fromEntries(XL_TYPES.map((t) => [t.trim().toLowerCase(), t]));

  // migliorie del libro -> parola del tipo di truppa nel foglio, oppure qualità
  function upgradeEffect(name) {
    const n = name.toLowerCase();
    if (/élite|elite/.test(n)) return { quality: "Elite" };
    if (/mediocre/.test(n)) return { quality: "Mediocre" };
    if (/ordinario/.test(n)) return { quality: "Ordinary" };
    if (/a2m/.test(n)) return { mod: "2HW" };
    if (/arma ad asta/.test(n)) return { mod: "polearm" };
    if (/armatura|\barm\./.test(n)) return { mod: "armour" };
    if (/pavese/.test(n)) return { mod: "pavise" };
    if (/supporto/.test(n)) return { mod: "support" };
    if (/impatto/.test(n)) return { mod: "impact" };
    if (/pali|palizzat/.test(n)) return { mod: "stakes" };
    if (/atlatl/.test(n)) return { mod: "atlatl" };
    if (/impetuos/.test(n)) return { mod: "impetuous" };
    return {};
  }
  // combinazioni che nel foglio hanno un nome diverso
  const ALIAS = { [words("Heavy swordsmen support")]: "Heavy swordsmen missile support " };
  function excelType(baseType, mods) {
    const base = (baseType || "").trim();
    const full = BY_WORDS[words([base, ...mods].join(" "))] || ALIAS[words([base, ...mods].join(" "))];
    if (full) return { type: full, exact: true };
    return { type: XL_EXACT[base.toLowerCase()] || BY_WORDS[words(base)] || null, exact: !mods.length };
  }

  const GEN = { Ordinario: "Ordinary", Competente: "Competent", Brillante: "Brilliant", Stratega: "Strategist" };
  const REGION = { pianura: "Plain", foresta: "Forest", montagna: "Mountain", steppa: "Steppes", deserto: "Desert" };

  // ---------- scrittura delle celle nell'XML del foglio ----------
  const colNum = (ref) => ref.replace(/\d+/g, "").split("").reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
  const rowNum = (ref) => +ref.replace(/[A-Z]+/g, "");
  function setCell(doc, ref, value) {
    const sd = doc.getElementsByTagNameNS(NS, "sheetData")[0];
    const r = rowNum(ref);
    let row = [...sd.getElementsByTagNameNS(NS, "row")].find((x) => +x.getAttribute("r") === r);
    if (!row) {
      row = doc.createElementNS(NS, "row"); row.setAttribute("r", r);
      const next = [...sd.getElementsByTagNameNS(NS, "row")].find((x) => +x.getAttribute("r") > r);
      sd.insertBefore(row, next || null);
    }
    let c = [...row.getElementsByTagNameNS(NS, "c")].find((x) => x.getAttribute("r") === ref);
    if (!c) {
      c = doc.createElementNS(NS, "c"); c.setAttribute("r", ref);
      const next = [...row.getElementsByTagNameNS(NS, "c")].find((x) => colNum(x.getAttribute("r")) > colNum(ref));
      row.insertBefore(c, next || null);
    }
    while (c.firstChild) c.removeChild(c.firstChild);
    if (value === null || value === undefined || value === "") { c.removeAttribute("t"); return; }
    if (typeof value === "number") { c.removeAttribute("t"); const v = doc.createElementNS(NS, "v"); v.textContent = String(value); c.appendChild(v); return; }
    c.setAttribute("t", "inlineStr");
    const is = doc.createElementNS(NS, "is"), t = doc.createElementNS(NS, "t");
    t.textContent = String(value); if (/^\s|\s$/.test(t.textContent)) t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    is.appendChild(t); c.appendChild(is);
  }
  // i valori calcolati salvati nel modello non valgono più: si tolgono, così Excel e LibreOffice ricalcolano
  function dropCachedFormulaValues(doc) {
    [...doc.getElementsByTagNameNS(NS, "c")].forEach((c) => {
      if (!c.getElementsByTagNameNS(NS, "f").length) return;
      [...c.getElementsByTagNameNS(NS, "v")].forEach((v) => c.removeChild(v));
      if (c.getAttribute("t") === "str" || c.getAttribute("t") === "e") c.removeAttribute("t");
    });
  }

  // ---------- righe in più nei corpi ----------
  // il foglio ufficiale ha 7 righe di truppe per corpo (6 per il terzo): se un corpo ne ha di più si inseriscono righe vere,
  // come farebbe Excel, prima dell'ultima riga del riquadro: somme, elenchi a tendina, celle unite e area di stampa si allargano
  function insertRows(doc, wbXml, sheetIdx, sheetName, at, n) {
    const mv = (r) => (r >= at ? r + n : r);
    const ref = (x) => x.replace(/(\$?[A-Z]{1,3}\$?)(\d+)/g, (m, c, r) => c + mv(+r));
    // riferimenti dentro una formula di questo foglio: non si toccano i testi e i riferimenti ad altri fogli
    const inF = (f) => f.split(/("[^"]*")/).map((part, i) => i % 2 ? part
      : part.replace(/((?:'[^']+'|[A-Za-z_][\w.]*)!)?(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)(?![\w(])/g, (m, sh, x) => sh ? m : ref(x))).join("");
    const sd = doc.getElementsByTagNameNS(NS, "sheetData")[0];
    // formule condivise: prima diventano formule normali
    const shared = {}; const fs = [...sd.getElementsByTagNameNS(NS, "f")];
    fs.forEach((f) => { if (f.getAttribute("t") === "shared" && f.textContent) shared[f.getAttribute("si")] = { f: f.textContent, at: f.parentNode.getAttribute("r") }; });
    fs.forEach((f) => { if (f.getAttribute("t") !== "shared") return; const m = shared[f.getAttribute("si")], r = f.parentNode.getAttribute("r");
      if (m && !f.textContent) f.textContent = shiftFormula(m.f, rowNum(r) - rowNum(m.at), colNum(r) - colNum(m.at)); ["t", "si", "ref"].forEach((k) => f.removeAttribute(k)); });
    fs.forEach((f) => { f.textContent = inF(f.textContent); });
    const rows = [...sd.getElementsByTagNameNS(NS, "row")];
    rows.forEach((row) => { const r = +row.getAttribute("r"); if (r < at) return; row.setAttribute("r", r + n); [...row.getElementsByTagNameNS(NS, "c")].forEach((c) => c.setAttribute("r", ref(c.getAttribute("r")))); });
    const src = rows.find((x) => +x.getAttribute("r") === at - 1), next = rows.find((x) => +x.getAttribute("r") >= at + n) || null;
    for (let k = 0; k < n; k++) { const row = src.cloneNode(true); row.setAttribute("r", at + k);
      [...row.getElementsByTagNameNS(NS, "c")].forEach((c) => c.setAttribute("r", c.getAttribute("r").replace(/\d+/, at + k)));
      [...row.getElementsByTagNameNS(NS, "f")].forEach((f) => { f.textContent = shiftFormula(f.textContent, k + 1, 0); }); sd.insertBefore(row, next); }
    // celle unite: si spostano e si ripetono nelle righe nuove
    const mc = doc.getElementsByTagNameNS(NS, "mergeCells")[0];
    if (mc) { const list = [...mc.getElementsByTagNameNS(NS, "mergeCell")];
      list.forEach((m) => { const o = m.getAttribute("ref"); const [a, b] = o.split(":"); m.setAttribute("ref", ref(o));
        if (rowNum(a) === at - 1 && rowNum(b || a) === at - 1) for (let k = 0; k < n; k++) { const x = m.cloneNode(true); x.setAttribute("ref", o.replace(/\d+/g, at + k)); mc.appendChild(x); } });
      mc.setAttribute("count", mc.getElementsByTagNameNS(NS, "mergeCell").length); }
    // elenchi a tendina, formattazione condizionale, zone modificabili: gli intervalli del riquadro si allungano; le celle singole si ripetono
    const sq = (v) => v.split(/\s+/).flatMap((x) => { const [a, b] = x.split(":"); const out = [ref(x)]; if (rowNum(a) <= at - 1 && rowNum(b || a) === at - 1) out.push(a.replace(/\d+/, at) + ":" + (b || a).replace(/\d+/, at + n - 1)); return out; }).join(" ");
    ["dataValidation", "conditionalFormatting", "protectedRange", "ignoredError"].forEach((t) => [...doc.getElementsByTagNameNS(NS, t)].forEach((e) => e.setAttribute("sqref", sq(e.getAttribute("sqref")))));
    ["formula1", "formula2", "formula"].forEach((t) => [...doc.getElementsByTagNameNS(NS, t)].forEach((e) => { e.textContent = inF(e.textContent); }));
    ["dimension", "autoFilter"].forEach((t) => [...doc.getElementsByTagNameNS(NS, t)].forEach((e) => e.setAttribute("ref", ref(e.getAttribute("ref")))));
    [...doc.getElementsByTagNameNS(NS, "brk")].forEach((e) => { if (e.parentNode.localName === "rowBreaks") e.setAttribute("id", mv(+e.getAttribute("id"))); });
    // nomi definiti nel file (elenchi e area di stampa) che puntano a questo foglio
    [...wbXml.getElementsByTagNameNS(NS, "definedName")].forEach((e) => { if (e.textContent.startsWith("'" + sheetName + "'!")) e.textContent = "'" + sheetName + "'!" + ref(e.textContent.slice(sheetName.length + 3)); });
  }

  // ---------- calcolo delle formule del foglio ----------
  // le formule restano nel file, ma accanto si scrive anche il risultato: così punti e totali si vedono pure nelle anteprime
  // (mail, telefono, visualizzatori) che non ricalcolano. Funzioni usate dal modello: IF, SUM, VLOOKUP, ROUNDDOWN.
  const colName = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  function shiftFormula(f, dr, dc) { // formula condivisa: i riferimenti relativi si spostano come la cella
    return f.split(/("[^"]*"|'[^']*')/).map((part, i) => i % 2 ? part : part.replace(/(^|[^A-Za-z0-9_.])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(A-Za-z_])/g,
      (m, pre, d1, col, d2, row) => pre + d1 + (d1 ? col : colName(colNum(col) + dc)) + d2 + (d2 ? row : +row + dr))).join("");
  }
  function readSheet(doc, sst) {
    const cells = new Map(), shared = {};
    [...doc.getElementsByTagNameNS(NS, "c")].forEach((c) => { const ref = c.getAttribute("r"), t = c.getAttribute("t");
      const fe = c.getElementsByTagNameNS(NS, "f")[0], ve = c.getElementsByTagNameNS(NS, "v")[0];
      let v = null; if (t === "inlineStr") v = [...c.getElementsByTagNameNS(NS, "t")].map((x) => x.textContent).join("");
      else if (ve) v = t === "s" ? sst[+ve.textContent] : t === "str" ? ve.textContent : t === "b" ? ve.textContent === "1" : t === "e" ? { err: ve.textContent } : +ve.textContent;
      const cell = { v, el: c };
      if (fe) { const txt = fe.textContent; if (fe.getAttribute("t") === "shared") { const si = fe.getAttribute("si");
          if (txt) { shared[si] = { f: txt, r: rowNum(ref), c: colNum(ref) }; cell.f = txt; } else cell.si = si; } else if (txt) cell.f = txt; }
      cells.set(ref, cell); });
    cells.forEach((cell, ref) => { if (cell.si != null && shared[cell.si]) { const m = shared[cell.si]; cell.f = shiftFormula(m.f, rowNum(ref) - m.r, colNum(ref) - m.c); } });
    return cells;
  }
  function makeCalc(sheets, main) {
    const memo = new Map(), ERR = (e) => ({ err: e }), isErr = (x) => x && typeof x === "object" && "err" in x;
    const raw = (sh, ref) => { const c = sheets[sh] && sheets[sh].get(ref); if (!c) return null; if (c.f) return cellVal(sh, ref); return c.v; };
    function cellVal(sh, ref) { const k = sh + "!" + ref; if (memo.has(k)) return memo.get(k); memo.set(k, ERR("#REF!")); // niente cicli
      const c = sheets[sh] && sheets[sh].get(ref); let v = null; if (c) v = c.f ? evalF(c.f, sh) : c.v; memo.set(k, v); return v; }
    function tokens(f) { const out = []; let i = 0;
      while (i < f.length) { const ch = f[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (ch === '"') { let j = i + 1, s = ""; while (j < f.length) { if (f[j] === '"' && f[j + 1] === '"') { s += '"'; j += 2; continue; } if (f[j] === '"') break; s += f[j++]; } out.push({ k: "str", v: s }); i = j + 1; continue; }
        let m = /^(?:'([^']+)'|([A-Za-z_][\w .]*?))!(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/.exec(f.slice(i));
        if (m) { out.push({ k: "ref", sh: m[1] || m[2], a: m[3].replace(/\$/g, ""), b: m[4] && m[4].replace(/\$/g, "") }); i += m[0].length; continue; }
        m = /^(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?(?![\w(])/.exec(f.slice(i));
        if (m) { out.push({ k: "ref", a: m[1].replace(/\$/g, ""), b: m[2] && m[2].replace(/\$/g, "") }); i += m[0].length; continue; }
        m = /^\d+(\.\d+)?/.exec(f.slice(i)); if (m) { out.push({ k: "num", v: +m[0] }); i += m[0].length; continue; }
        m = /^(TRUE|FALSE)(?![\w(])/i.exec(f.slice(i)); if (m) { out.push({ k: "bool", v: /true/i.test(m[1]) }); i += m[0].length; continue; }
        m = /^[A-Za-z_][\w.]*(?=\()/.exec(f.slice(i)); if (m) { out.push({ k: "fn", v: m[0].toUpperCase() }); i += m[0].length; continue; }
        m = /^(<>|<=|>=|[-+*/&=<>(),:^])/.exec(f.slice(i)); if (m) { out.push({ k: "op", v: m[0] }); i += m[0].length; continue; }
        throw new Error("formula: " + f); }
      return out; }
    const num = (x) => isErr(x) ? x : x == null || x === "" ? 0 : typeof x === "boolean" ? +x : typeof x === "number" ? x : isNaN(+x) ? ERR("#VALUE!") : +x;
    const scal = (x) => (x && x.range ? (x.cells.length ? x.cells[0] : null) : x);
    function cmp(a, b, op) { a = scal(a); b = scal(b); if (isErr(a)) return a; if (isErr(b)) return b;
      const s = typeof a === "string" || typeof b === "string"; let x = a == null ? (s ? "" : 0) : a, y = b == null ? (s ? "" : 0) : b;
      if (s) { x = String(x).toLowerCase(); y = String(y).toLowerCase(); }
      return { "=": x === y, "<>": x !== y, "<": x < y, ">": x > y, "<=": x <= y, ">=": x >= y }[op]; }
    function evalF(f, sh) { const tk = tokens(f); let p = 0; const peek = () => tk[p], eat = () => tk[p++];
      const rangeOf = (t) => { const s2 = t.sh || sh; if (!t.b) return null; const r1 = rowNum(t.a), r2 = rowNum(t.b), c1 = colNum(t.a), c2 = colNum(t.b); const rows = [];
        for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(raw(s2, colName(c) + r)); rows.push(row); } return { range: true, rows, cells: rows.flat() }; };
      function primary() { const t = eat(); if (!t) return ERR("#VALUE!");
        if (t.k === "num" || t.k === "str" || t.k === "bool") return t.v;
        if (t.k === "ref") return t.b ? rangeOf(t) : raw(t.sh || sh, t.a);
        if (t.k === "op" && t.v === "(") { const v = expr(); eat(); return v; }
        if (t.k === "op" && t.v === "-") { const v = num(scal(unary())); return isErr(v) ? v : -v; }
        if (t.k === "op" && t.v === "+") return unary();
        if (t.k === "fn") { eat(); const args = []; if (!(peek() && peek().v === ")")) { args.push(expr()); while (peek() && peek().v === ",") { eat(); args.push(expr()); } } eat(); return call(t.v, args); }
        return ERR("#VALUE!"); }
      function unary() { return primary(); }
      function mul() { let a = unary(); while (peek() && (peek().v === "*" || peek().v === "/")) { const o = eat().v, b = unary(); const x = num(scal(a)), y = num(scal(b)); if (isErr(x)) a = x; else if (isErr(y)) a = y; else a = o === "*" ? x * y : y === 0 ? ERR("#DIV/0!") : x / y; } return a; }
      function add() { let a = mul(); while (peek() && (peek().v === "+" || peek().v === "-")) { const o = eat().v, b = mul(); const x = num(scal(a)), y = num(scal(b)); a = isErr(x) ? x : isErr(y) ? y : o === "+" ? x + y : x - y; } return a; }
      function cat() { let a = add(); while (peek() && peek().v === "&") { eat(); const b = add(); a = String(scal(a) ?? "") + String(scal(b) ?? ""); } return a; }
      function expr() { let a = cat(); while (peek() && ["=", "<>", "<", ">", "<=", ">="].includes(peek().v)) { const o = eat().v; a = cmp(a, cat(), o); } return a; }
      function call(fn, a) {
        if (fn === "IF") { const c = scal(a[0]); if (isErr(c)) return c; const t = typeof c === "string" ? c !== "" : !!num(c); return t ? (a.length > 1 ? scal(a[1]) : true) : (a.length > 2 ? scal(a[2]) : false); }
        if (fn === "SUM") { let s = 0; for (const x of a) { const vals = x && x.range ? x.cells.filter((v) => typeof v === "number" || isErr(v)) : [num(x)]; for (const v of vals) { if (isErr(v)) return v; s += v; } } return s; }
        if (fn === "ROUNDDOWN") { const x = num(scal(a[0])), n = num(scal(a[1] ?? 0)); if (isErr(x)) return x; const k = Math.pow(10, n); return Math.trunc(x * k) / k; }
        if (fn === "VLOOKUP") { const key = scal(a[0]), rg = a[1], col = num(scal(a[2])); if (isErr(key)) return key; if (!rg || !rg.range) return ERR("#N/A");
          const kk = typeof key === "string" ? key.toLowerCase() : key;
          const row = rg.rows.find((r) => { const v = r[0]; return typeof v === "string" && typeof kk === "string" ? v.toLowerCase() === kk : v === kk || (v != null && kk != null && +v === +kk && v !== "" && kk !== ""); });
          if (!row) return ERR("#N/A"); const v = row[col - 1]; return v == null ? 0 : v; }
        return ERR("#NAME?"); }
      try { const v = scal(expr()); return v; } catch (e) { return ERR("#VALUE!"); } }
    return { cellVal, main };
  }
  // scrive il risultato di ogni formula del foglio compilato
  function writeCached(doc, sheets, main) { const calc = makeCalc(sheets, main);
    sheets[main].forEach((cell, ref) => { if (!cell.f) return; const v = calc.cellVal(main, ref); const c = cell.el;
      [...c.getElementsByTagNameNS(NS, "v")].forEach((x) => c.removeChild(x)); const ve = doc.createElementNS(NS, "v");
      if (v && typeof v === "object" && "err" in v) { c.setAttribute("t", "e"); ve.textContent = v.err; }
      else if (typeof v === "string") { c.setAttribute("t", "str"); ve.textContent = v; }
      else if (typeof v === "boolean") { c.setAttribute("t", "b"); ve.textContent = v ? "1" : "0"; }
      else { c.removeAttribute("t"); ve.textContent = String(v == null ? 0 : Math.round(v * 1e9) / 1e9); }
      c.appendChild(ve); });
    return calc; }

  // ---------- dal modello del sito alle righe del foglio ----------
  function buildRows(ctx, c) {
    const { A } = ctx; const L = ctx.listOf(c); const groups = new Map(); const notes = [];
    (c.units || []).forEach((u) => {
      const x = A.slotById(L, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
      const tr = it.troop || "";
      if (/^(campo|accampamento|fortificaz|fortificationi|ostacol)/i.test(tr)) return; // gestiti a parte (campo e difese)
      let quality = it.quality === "E" ? "Elite" : it.quality === "M" ? "Mediocre" : "Ordinary"; const mods = [];
      (u.upgrades || []).forEach((n) => { const e = upgradeEffect(n); if (e.quality) quality = e.quality; if (e.mod) mods.push(e.mod); });
      const xt = excelType(it.type, mods);
      if (!xt.type) { notes.push(ctx.T("xlNoType", { t: ctx.troopName(it) })); return; }
      if (!xt.exact) notes.push(ctx.T("xlCostDiff", { t: ctx.troopName(it) + " + " + (u.upgrades || []).map(ctx.upName).join(", ") }));
      const desc = [it.label, ctx.troopName(it)].filter(Boolean).join(" – ") + ((u.upgrades || []).length && !xt.exact ? " (" + u.upgrades.map(ctx.upName).join(", ") + ")" : "");
      const key = xt.type + "|" + quality;
      const g = groups.get(key) || { qty: 0, type: xt.type, quality, desc: [] };
      g.qty += u.qty || 1; if (!g.desc.includes(desc)) g.desc.push(desc); groups.set(key, g);
    });
    return { rows: [...groups.values()], notes };
  }
  function generalType(c) {
    const g = c.general || {};
    if (c.ally) return g.included ? "Incl. & Allied" : "Allied";
    if (g.unreliable) return g.included ? "Incl.& Unr." : "Unreliable";
    return g.included ? "Included" : "----------";
  }

  async function exportArmy(ctx) {
    const { army, LISTS, A } = ctx;
    const lay = LAYOUT[army.points] || LAYOUT[200];
    const L = LISTS[army.list];
    if (!window.JSZip) throw new Error("JSZip");
    const buf = await (await fetch(TEMPLATE, { cache: "force-cache" })).arrayBuffer();
    const zip = await window.JSZip.loadAsync(buf);
    // individua il file XML del foglio giusto
    const wbXml = new DOMParser().parseFromString(await zip.file("xl/workbook.xml").async("string"), "application/xml");
    const rels = new DOMParser().parseFromString(await zip.file("xl/_rels/workbook.xml.rels").async("string"), "application/xml");
    const sheets = [...wbXml.getElementsByTagNameNS(NS, "sheet")];
    const idx = sheets.findIndex((s) => s.getAttribute("name") === lay.sheet);
    const rid = sheets[idx].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const target = [...rels.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === rid).getAttribute("Target");
    const path = "xl/" + target.replace(/^\/?xl\//, "");
    const doc = new DOMParser().parseFromString(await zip.file(path).async("string"), "application/xml");
    const warn = [];

    // corpi: il primo è quello del generale in capo; gli alleati vanno nei riquadri con la voce "Ally"
    const blocks = lay.blocks.map((b, i) => ({ ...b, rows: b.rows.slice(), i, used: false }));
    const place = [];
    army.corps.forEach((c, ci) => {
      let b = ci === 0 ? blocks[0] : null;
      if (!b && c.ally) b = blocks.slice().reverse().find((x) => !x.used && x.ally && x.i > 0);
      if (!b) b = blocks.find((x) => !x.used && x.i > 0 && !x.ally) || blocks.find((x) => !x.used && x.i > 0);
      if (!b) { warn.push(ctx.T("xlTooManyCorps")); return; }
      b.used = true; place.push({ c, b, ...buildRows(ctx, c) });
    });
    // nessuna unità va persa: se un corpo ha più righe del riquadro, si aggiungono al foglio
    let playerCell = lay.player;
    place.slice().sort((x, y) => x.b.i - y.b.i).forEach(({ b, rows }) => { const n = rows.length - (b.rows[1] - b.rows[0] + 1); if (n <= 0) return;
      const at = b.rows[1]; insertRows(doc, wbXml, idx, lay.sheet, at, n); b.rows[1] += n;
      const down = (r) => r && r.replace(/\d+$/, (x) => (+x >= at ? +x + n : +x)); playerCell = down(playerCell);
      blocks.forEach((o) => { if (o.i <= b.i) return; ["gen", "type", "cmd", "ally"].forEach((k) => { o[k] = down(o[k]); }); o.rows = o.rows.map((r) => r + n); }); });

    // intestazione: lista, data/opzioni, terreni, giocatore
    setCell(doc, "C3", L.id);
    const opts = (army.options || []).map((si) => L.sections[si] && L.sections[si].title).filter(Boolean);
    // data dell'esercito (anno) e opzioni: «275 BC · Legioni di reclute»
    const yr = army.year != null && army.year !== "" ? (army.year < 0 ? `${Math.abs(army.year)} BC` : `AD ${army.year}`) : "";
    // nella cella «Date / option» solo anno e opzioni: il nome della lista sta in «Name» (D3), calcolato dal foglio
    setCell(doc, "G3", [yr, opts.join(", ")].filter(Boolean).join(" · ") || "");
    if (!yr) warn.push(ctx.T("xlNoYear"));
    const regions = [...new Set((L.terrain || []).map((t) => REGION[t.split(/[\s(]/)[0].toLowerCase()]).filter(Boolean))];
    ["C6", "E6", "C7", "E7"].forEach((ref, i) => setCell(doc, ref, regions[i] || "----------"));
    if (ctx.player) setCell(doc, playerCell, ctx.player);

    // campo e difese
    let camp = "Standard", fort = 0, obst = 0;
    army.corps.forEach((c) => { const CL = ctx.listOf(c); (c.units || []).forEach((u) => {
      const x = A.slotById(CL, u.slot); const tr = (x && x.slot.items[u.item].troop) || "";
      if (/campo sacro/i.test(tr)) camp = "Sacred"; else if (/^(campo fortificato|accampamento fortificato)/i.test(tr)) camp = "Fortified";
      else if (/^(fortificaz|fortificationi)/i.test(tr)) fort += u.qty || 1; else if (/^ostacol/i.test(tr)) obst += u.qty || 1; }); });
    setCell(doc, "F6", camp); setCell(doc, "I6", fort); setCell(doc, "I7", obst);

    blocks.forEach((b) => { // svuota i riquadri
      setCell(doc, b.gen, "---------"); setCell(doc, b.type, "----------"); if (b.ally) setCell(doc, b.ally, ""); setCell(doc, b.cmd, "");
      for (let r = b.rows[0]; r <= b.rows[1]; r++) { setCell(doc, "A" + r, ""); setCell(doc, "B" + r, ""); setCell(doc, "E" + r, "-----------------"); setCell(doc, "G" + r, "----------"); }
    });
    place.forEach(({ c, b, rows, notes }) => {
      setCell(doc, b.gen, GEN[c.general.quality] || "Ordinary");
      // il corpo del generale in capo è sempre il primo: lo si segna nella casella «Commander name»
      if (c === army.corps[0]) setCell(doc, b.cmd, "C-in-C");
      setCell(doc, b.type, generalType(c));
      if (c.ally) { const AL = LISTS[c.ally.list]; const nm = `#${AL.id} ${ctx.listName(AL)}`; if (b.ally) setCell(doc, b.ally, nm); else warn.push(ctx.T("xlAllyName", { a: nm })); }
      notes.forEach((n) => { if (!warn.includes(n)) warn.push(n); });
      rows.forEach((g, k) => {
        const r = b.rows[0] + k;
        setCell(doc, "A" + r, g.qty); setCell(doc, "B" + r, g.desc.join(" / ")); setCell(doc, "E" + r, g.type); setCell(doc, "G" + r, g.quality === "Ordinary" ? "----------" : g.quality);
      });
    });
    dropCachedFormulaValues(doc);
    // risultati delle formule (punti per unità, totali dei corpi, totale generale, iniziativa) scritti nel file
    try {
      const sstF = zip.file("xl/sharedStrings.xml"); const sst = sstF ? [...new DOMParser().parseFromString(await sstF.async("string"), "application/xml").getElementsByTagNameNS(NS, "si")].map((si) => [...si.getElementsByTagNameNS(NS, "t")].map((x) => x.textContent).join("")) : [];
      const sheetsData = {};
      for (const sh of sheets) { const nm = sh.getAttribute("name");
        const rr = [...rels.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
        const pth = "xl/" + rr.getAttribute("Target").replace(/^\/?xl\//, "");
        sheetsData[nm] = readSheet(pth === path ? doc : new DOMParser().parseFromString(await zip.file(pth).async("string"), "application/xml"), sst); }
      const calc = writeCached(doc, sheetsData, lay.sheet);
      const tot = calc.cellVal(lay.sheet, "J" + rowNum(playerCell));
      if (typeof tot === "number" && Math.round(tot) !== Math.round(A.armyCost ? (typeof A.armyCost(army, LISTS) === "number" ? A.armyCost(army, LISTS) : A.armyCost(army, LISTS).total) : tot)) warn.push(ctx.T("xlTotalDiff", { x: tot }));
    } catch (e) { console.warn("calcolo formule", e); }
    zip.file(path, new XMLSerializer().serializeToString(doc));

    // apre il file sul foglio compilato e chiede il ricalcolo completo
    const views = wbXml.getElementsByTagNameNS(NS, "workbookView");
    if (views[0]) { views[0].setAttribute("activeTab", idx); views[0].setAttribute("firstSheet", 0); }
    let calc = wbXml.getElementsByTagNameNS(NS, "calcPr")[0];
    if (!calc) { calc = wbXml.createElementNS(NS, "calcPr"); wbXml.documentElement.appendChild(calc); }
    calc.setAttribute("fullCalcOnLoad", "1");
    zip.file("xl/workbook.xml", new XMLSerializer().serializeToString(wbXml));
    for (const s of sheets) { // un solo foglio selezionato
      const rr = [...rels.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
      const p = "xl/" + rr.getAttribute("Target").replace(/^\/?xl\//, "");
      if (!zip.file(p)) continue;
      let x = await zip.file(p).async("string");
      x = x.replace(/(<sheetView\b[^>]*?)\stabSelected="1"/, "$1");
      if (p === path) x = x.replace(/<sheetView\b/, '<sheetView tabSelected="1"');
      zip.file(p, x);
    }
    if (zip.file("xl/calcChain.xml")) { // la catena di calcolo verrà ricostruita da Excel
      zip.remove("xl/calcChain.xml");
      let ct = await zip.file("[Content_Types].xml").async("string"); ct = ct.replace(/<Override[^>]*calcChain[^>]*\/>/, ""); zip.file("[Content_Types].xml", ct);
      let wr = await zip.file("xl/_rels/workbook.xml.rels").async("string"); wr = wr.replace(/<Relationship[^>]*calcChain[^>]*\/>/, ""); zip.file("xl/_rels/workbook.xml.rels", wr);
    }
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
    return { blob, warn };
  }
  window.ADLG_XLSX = { exportArmy, excelType, upgradeEffect, XL_TYPES };
})();
