// Esporta l'armata nel foglio Excel "Army_list_spreadsheet_V4.xlsx".
// Il file modello viene aperto così com'è (JSZip) e si scrivono solo le celle da compilare:
// formattazione, elenchi a tendina e formule restano intatti; Excel ricalcola i totali all'apertura.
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

    // intestazione: lista, data/opzioni, terreni, giocatore
    setCell(doc, "C3", L.id);
    const opts = (army.options || []).map((si) => L.sections[si] && L.sections[si].title).filter(Boolean);
    // data dell'esercito (anno) e opzioni: «275 BC · Legioni di reclute»
    const yr = army.year != null && army.year !== "" ? (army.year < 0 ? `${Math.abs(army.year)} BC` : `AD ${army.year}`) : "";
    setCell(doc, "G3", [yr, ctx.armyName, opts.join(", ")].filter(Boolean).join(" · ") || "");
    const regions = [...new Set((L.terrain || []).map((t) => REGION[t.split(/[\s(]/)[0].toLowerCase()]).filter(Boolean))];
    ["C6", "E6", "C7", "E7"].forEach((ref, i) => setCell(doc, ref, regions[i] || "----------"));
    if (ctx.player) setCell(doc, lay.player, ctx.player);

    // campo e difese
    let camp = "Standard", fort = 0, obst = 0;
    army.corps.forEach((c) => { const CL = ctx.listOf(c); (c.units || []).forEach((u) => {
      const x = A.slotById(CL, u.slot); const tr = (x && x.slot.items[u.item].troop) || "";
      if (/campo sacro/i.test(tr)) camp = "Sacred"; else if (/^(campo fortificato|accampamento fortificato)/i.test(tr)) camp = "Fortified";
      else if (/^(fortificaz|fortificationi)/i.test(tr)) fort += u.qty || 1; else if (/^ostacol/i.test(tr)) obst += u.qty || 1; }); });
    setCell(doc, "F6", camp); setCell(doc, "I6", fort); setCell(doc, "I7", obst);

    // corpi: il primo è quello del generale in capo; gli alleati vanno nei riquadri con la voce "Ally"
    const blocks = lay.blocks.map((b, i) => ({ ...b, i, used: false }));
    const place = [];
    army.corps.forEach((c, ci) => {
      let b = ci === 0 ? blocks[0] : null;
      if (!b && c.ally) b = blocks.slice().reverse().find((x) => !x.used && x.ally && x.i > 0);
      if (!b) b = blocks.find((x) => !x.used && x.i > 0 && !x.ally) || blocks.find((x) => !x.used && x.i > 0);
      if (!b) { warn.push(ctx.T("xlTooManyCorps")); return; }
      b.used = true; place.push({ c, b });
    });
    blocks.forEach((b) => { // svuota i riquadri
      setCell(doc, b.gen, "---------"); setCell(doc, b.type, "----------"); if (b.ally) setCell(doc, b.ally, ""); setCell(doc, b.cmd, "");
      for (let r = b.rows[0]; r <= b.rows[1]; r++) { setCell(doc, "A" + r, ""); setCell(doc, "B" + r, ""); setCell(doc, "E" + r, "-----------------"); setCell(doc, "G" + r, "----------"); }
    });
    place.forEach(({ c, b }) => {
      setCell(doc, b.gen, GEN[c.general.quality] || "Ordinary");
      // il corpo del generale in capo è sempre il primo: lo si segna nella casella «Commander name»
      if (c === army.corps[0]) setCell(doc, b.cmd, "C-in-C");
      setCell(doc, b.type, generalType(c));
      if (c.ally) { const AL = LISTS[c.ally.list]; const nm = `#${AL.id} ${ctx.listName(AL)}`; if (b.ally) setCell(doc, b.ally, nm); else warn.push(ctx.T("xlAllyName", { a: nm })); }
      const { rows, notes } = buildRows(ctx, c);
      notes.forEach((n) => { if (!warn.includes(n)) warn.push(n); });
      const cap = b.rows[1] - b.rows[0] + 1;
      if (rows.length > cap) warn.push(ctx.T("xlTooManyRows", { n: rows.length, m: cap }));
      rows.slice(0, cap).forEach((g, k) => {
        const r = b.rows[0] + k;
        setCell(doc, "A" + r, g.qty); setCell(doc, "B" + r, g.desc.join(" / ")); setCell(doc, "E" + r, g.type); setCell(doc, "G" + r, g.quality === "Ordinary" ? "----------" : g.quality);
      });
    });
    dropCachedFormulaValues(doc);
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
