// Classifica del torneo nel foglio Excel ufficiale ADLG ("Result Sheet" V4, unità fisse o variabili).
// Il modello (assets/) si apre così com'è con JSZip e si compilano solo le celle di inserimento:
// dati del torneo, giocatori e, turno per turno, avversario, risultato, unità e perdite.
// Le formule del foglio ricalcolano i punteggi all'apertura in Excel o LibreOffice.
(function () {
  "use strict";
  const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const colNum = (ref) => ref.replace(/\d+/g, "").split("").reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
  const rowNum = (ref) => +ref.replace(/[A-Z]+/g, "");
  function setCell(doc, ref, value) {
    const sd = doc.getElementsByTagNameNS(NS, "sheetData")[0]; const r = rowNum(ref);
    let row = [...sd.getElementsByTagNameNS(NS, "row")].find((x) => +x.getAttribute("r") === r);
    if (!row) { row = doc.createElementNS(NS, "row"); row.setAttribute("r", r); const next = [...sd.getElementsByTagNameNS(NS, "row")].find((x) => +x.getAttribute("r") > r); sd.insertBefore(row, next || null); }
    let c = [...row.getElementsByTagNameNS(NS, "c")].find((x) => x.getAttribute("r") === ref);
    if (!c) { c = doc.createElementNS(NS, "c"); c.setAttribute("r", ref); const next = [...row.getElementsByTagNameNS(NS, "c")].find((x) => colNum(x.getAttribute("r")) > colNum(ref)); row.insertBefore(c, next || null); }
    if (c.getElementsByTagNameNS(NS, "f").length) return; // mai sovrascrivere una formula
    while (c.firstChild) c.removeChild(c.firstChild);
    if (value === null || value === undefined || value === "") { c.removeAttribute("t"); return; }
    if (typeof value === "number") { c.removeAttribute("t"); const v = doc.createElementNS(NS, "v"); v.textContent = String(value); c.appendChild(v); return; }
    c.setAttribute("t", "inlineStr");
    const is = doc.createElementNS(NS, "is"), t = doc.createElementNS(NS, "t"); t.textContent = String(value); is.appendChild(t); c.appendChild(is);
  }
  // colonne di ogni turno: avversario, risultato, unità (solo variabili), perdite
  const LAYOUT = {
    fixed: { file: "assets/ADLG_torneo_unita_fisse.xlsx", max: 65, rounds: [["I", "L", null, "N"], ["P", "S", null, "U"], ["W", "Z", null, "AB"], ["AD", "AG", null, "AI"], ["AK", "AN", null, "AP"], ["AR", "AU", null, "AW"]], exaequo: "BA", adjust: "BB" },
    variable: { file: "assets/ADLG_torneo_unita_variabili.xlsx", max: 80, rounds: [["I", "L", "N", "O"], ["Q", "T", "V", "W"], ["Y", "AB", "AD", "AE"], ["AG", "AJ", "AL", "AM"], ["AO", "AR", "AT", "AU"], ["AW", "AZ", "BB", "BC"]], exaequo: "BG", adjust: "BH" },
  };
  const RES = { W: "Victoire", L: "Défaite", D: "Nul" };

  // t: torneo; players: giocatori in ordine di classifica; games: partite; opts: { mode, byePts }
  async function exportStandings({ t, players, games, opts }) {
    const lay = LAYOUT[opts.mode === "variable" ? "variable" : "fixed"]; const warn = [];
    const buf = await (await fetch(lay.file)).arrayBuffer();
    const zip = await window.JSZip.loadAsync(buf);
    const wbXml = new DOMParser().parseFromString(await zip.file("xl/workbook.xml").async("string"), "application/xml");
    const rels = new DOMParser().parseFromString(await zip.file("xl/_rels/workbook.xml.rels").async("string"), "application/xml");
    const sheet = [...wbXml.getElementsByTagNameNS(NS, "sheet")].find((s) => s.getAttribute("name") === "Results");
    const rid = sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const path = "xl/" + [...rels.getElementsByTagName("Relationship")].find((r) => r.getAttribute("Id") === rid).getAttribute("Target").replace(/^\/?xl\//, "");
    const doc = new DOMParser().parseFromString(await zip.file(path).async("string"), "application/xml");

    const list = players.slice(0, lay.max); if (players.length > lay.max) warn.push(`max ${lay.max}`);
    const rounds = Math.min(6, Math.max(0, ...games.map((g) => g.round)));
    if (Math.max(0, ...games.map((g) => g.round)) > 6) warn.push("rounds > 6");
    setCell(doc, "B3", t.name || ""); setCell(doc, "E3", t.event_date || ""); setCell(doc, "H3", list.length);
    setCell(doc, "B4", t.location || ""); setCell(doc, "E4", "Italy"); setCell(doc, "H4", Math.max(3, rounds));
    // identificativi: l'ID ADLG del giocatore (ranking ufficiale) se c'è; altrimenti N101, N102… come dicono le istruzioni del foglio
    let nNext = 101;
    const idOf = new Map(list.map((p) => [p.id, p.elo_no ? +p.elo_no : "N" + nNext++]));
    list.forEach((p, i) => {
      const r = 8 + i; const parts = String(p.name || "").trim().split(/\s+/);
      setCell(doc, "A" + r, idOf.get(p.id));
      const sur = p.last_name || (parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || ""), fst = p.last_name ? p.first_name || "" : parts.length > 1 ? parts[0] : "";
      setCell(doc, "B" + r, sur); setCell(doc, "C" + r, fst);
      setCell(doc, "D" + r, p.club || ""); setCell(doc, "F" + r, p.list_id || ""); setCell(doc, "H" + r, p.units || "");
      let adj = +p.adjust || 0;
      for (let k = 1; k <= rounds; k++) {
        const [cOpp, cRes, cUnits, cLoss] = lay.rounds[k - 1];
        const g = games.find((x) => x.round === k && (x.p1 === p.id || x.p2 === p.id));
        if (!g) continue;
        if (!g.p2) { adj += g.bye_pts != null ? +g.bye_pts : +opts.byePts || 0; continue; } // il foglio non ha il riposo: punti nella colonna rettifiche
        const me1 = g.p1 === p.id; const op = me1 ? g.p2 : g.p1;
        if (idOf.has(op)) setCell(doc, cOpp + r, idOf.get(op));
        if (g.r1) { const res = me1 ? g.r1 : ({ W: "L", L: "W", D: "D" })[g.r1]; setCell(doc, cRes + r, RES[res]); }
        const loss = me1 ? g.loss1 : g.loss2, units = me1 ? g.units1 : g.units2;
        if (loss != null && g.r1) setCell(doc, cLoss + r, +loss);
        if (cUnits && (units || p.units)) setCell(doc, cUnits + r, +(units || p.units));
      }
      if (adj) setCell(doc, lay.adjust + r, adj);
      if (p.tiebreak != null && p.tiebreak !== "") setCell(doc, lay.exaequo + r, +p.tiebreak);
    });
    // valori calcolati del modello: si tolgono, così all'apertura si ricalcola tutto
    [...doc.getElementsByTagNameNS(NS, "c")].forEach((c) => { if (!c.getElementsByTagNameNS(NS, "f").length) return; [...c.getElementsByTagNameNS(NS, "v")].forEach((v) => c.removeChild(v)); if (c.getAttribute("t") === "str" || c.getAttribute("t") === "e") c.removeAttribute("t"); });
    zip.file(path, new XMLSerializer().serializeToString(doc));
    let calc = wbXml.getElementsByTagNameNS(NS, "calcPr")[0];
    if (!calc) { calc = wbXml.createElementNS(NS, "calcPr"); wbXml.documentElement.appendChild(calc); }
    calc.setAttribute("fullCalcOnLoad", "1");
    zip.file("xl/workbook.xml", new XMLSerializer().serializeToString(wbXml));
    if (zip.file("xl/calcChain.xml")) {
      zip.remove("xl/calcChain.xml");
      let ct = await zip.file("[Content_Types].xml").async("string"); zip.file("[Content_Types].xml", ct.replace(/<Override[^>]*calcChain[^>]*\/>/, ""));
      let wr = await zip.file("xl/_rels/workbook.xml.rels").async("string"); zip.file("xl/_rels/workbook.xml.rels", wr.replace(/<Relationship[^>]*calcChain[^>]*\/>/, ""));
    }
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
    return { blob, warn };
  }
  window.ADLG_TOURXLS = { exportStandings };
})();
