// Basette viste dall'alto: un piccolo disegno per ogni famiglia di truppa (viewBox 40×20)
(function (root) {
  "use strict";
  const CORPS = ["#9a3b2b", "#2f6a5c", "#a07a2e", "#5b4c86"]; // colori dei corpi
  const ALLY = "#356f9a";

  function family(it) {
    const t = ((it && it.type) || "").toLowerCase(), tr = ((it && it.troop) || "").toLowerCase();
    if (!t) {
      if (/fortific|palizz/.test(tr)) return "fort";
      if (/ostacol/.test(tr)) return "obst";
      if (/campo|accampament/.test(tr)) return "camp";
      return "inf";
    }
    if (t.startsWith("½")) return "mix";
    if (/elephant/.test(t)) return "eleph";
    if (/artillery/.test(t)) return "art";
    if (/war wagon/.test(t)) return "wagon";
    if (/chariot/.test(t)) return "chariot";
    if (/knight on foot/.test(t)) return "heavy";
    if (/knight|cataphract/.test(t)) return "knight";
    if (/light cavalry|light camel/.test(t)) return "lh";
    if (/cavalry|camel/.test(t)) return "cav";
    if (/light infantry/.test(t)) return "li";
    if (/pikemen/.test(t)) return "pike";
    if (/spearmen/.test(t)) return "spear";
    if (/bowmen|crossbow|handgun|longbow/.test(t)) return "bow";
    if (/javelinmen/.test(t)) return "jav";
    if (/levy/.test(t)) return "levy";
    return "heavy";
  }

  // figure (in colore scuro) dentro la basetta
  function figures(f, ink) {
    const sq = (x, y, w = 3, h = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".6" fill="${ink}"/>`;
    const dot = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/>`;
    const horse = (x, y, l = 7) => `<ellipse cx="${x}" cy="${y}" rx="1.7" ry="${l / 2}" fill="${ink}"/>`;
    let s = "";
    const row = (y, n, fn, x0 = 5, x1 = 35) => { for (let i = 0; i < n; i++) s += fn(x0 + (x1 - x0) * (n === 1 ? .5 : i / (n - 1)), y); };
    switch (f) {
      case "heavy": row(5, 6, (x, y) => sq(x - 1.5, y)); row(11, 6, (x, y) => sq(x - 1.5, y)); break;
      case "spear": row(6, 6, (x, y) => sq(x - 1.5, y)); row(12, 6, (x, y) => sq(x - 1.5, y)); row(2, 6, (x) => `<line x1="${x}" y1="1" x2="${x}" y2="6" stroke="${ink}" stroke-width=".9"/>`); break;
      case "pike": [4, 9, 14].forEach((y) => row(y, 6, (x) => sq(x - 1.3, y, 2.6, 2.6))); row(1, 6, (x) => `<line x1="${x}" y1="0" x2="${x}" y2="5" stroke="${ink}" stroke-width=".9"/>`); break;
      case "bow": row(8, 6, (x, y) => dot(x, y)); row(4, 6, (x) => `<path d="M${x - 2.4} 5.2 Q${x} 2 ${x + 2.4} 5.2" fill="none" stroke="${ink}" stroke-width=".8"/>`); row(14, 5, (x, y) => dot(x, y, 1.3), 8, 32); break;
      case "jav": row(6, 5, (x, y) => dot(x, y)); row(13, 5, (x, y) => dot(x, y), 8, 32); break;
      case "li": s += dot(8, 6) + dot(19, 12) + dot(31, 7) + dot(13, 15, 1.4) + dot(27, 15, 1.4); break;
      case "levy": [[6, 5], [12, 9], [18, 4], [23, 11], [29, 6], [34, 12], [9, 14], [16, 15], [27, 15]].forEach(([x, y]) => (s += dot(x, y, 1.4))); break;
      case "lh": s += horse(11, 10) + horse(29, 10); break;
      case "cav": row(10, 3, (x, y) => horse(x, y), 9, 31); break;
      case "knight": row(9, 4, (x, y) => horse(x, y, 8), 8, 32); s += `<path d="M14 2 L20 0.6 L26 2" fill="none" stroke="${ink}" stroke-width="1"/>`; break;
      case "chariot": s += `<rect x="13" y="5" width="14" height="7" rx="1" fill="${ink}"/><rect x="10" y="12.5" width="20" height="1.4" fill="${ink}"/>` + horse(16, 3, 5) + horse(24, 3, 5); break;
      case "eleph": s += `<ellipse cx="20" cy="10" rx="9" ry="6" fill="${ink}"/><path d="M20 4 Q22 1 25 2" fill="none" stroke="${ink}" stroke-width="1.4"/>`; break;
      case "art": s += `<circle cx="20" cy="12" r="4" fill="none" stroke="${ink}" stroke-width="1.4"/><rect x="18.8" y="2" width="2.4" height="9" fill="${ink}"/>` + dot(10, 14, 1.3) + dot(30, 14, 1.3); break;
      case "wagon": s += `<rect x="6" y="5" width="28" height="9" rx="1" fill="none" stroke="${ink}" stroke-width="1.4"/>`; row(9.5, 5, (x, y) => dot(x, y, 1.2), 10, 30); break;
      case "mix": row(6, 6, (x, y) => sq(x - 1.5, y - 1.5)); row(13, 6, (x, y) => dot(x, y)); break;
      case "fort": s += `<path d="M3 13 L6 6 L9 13 L12 6 L15 13 L18 6 L21 13 L24 6 L27 13 L30 6 L33 13 L36 6 L37 13" fill="none" stroke="${ink}" stroke-width="1.3"/>`; break;
      case "obst": [8, 20, 32].forEach((x) => (s += `<path d="M${x - 3} 7 L${x + 3} 13 M${x + 3} 7 L${x - 3} 13" stroke="${ink}" stroke-width="1.3"/>`)); break;
      case "camp": [11, 20, 29].forEach((x) => (s += `<path d="M${x - 4} 15 L${x} 5 L${x + 4} 15 Z" fill="${ink}"/>`)); break;
    }
    return s;
  }

  // basetta: fondo nel colore del corpo, figure scure; w/h = dimensione in px
  function glyph(it, color, w = 34, h = 17, title) {
    const f = family(it);
    const base = color || "#8a8f84";
    return `<svg class="glyph" width="${w}" height="${h}" viewBox="0 0 40 20" role="img" aria-label="${title || f}">${title ? `<title>${title}</title>` : ""}` +
      `<rect x=".5" y=".5" width="39" height="19" rx="1.6" fill="${base}" stroke="rgba(0,0,0,.35)"/>` +
      `<rect x=".5" y=".5" width="39" height="19" rx="1.6" fill="url(#gl-sheen)"/>` + figures(f, "rgba(20,24,22,.82)") + `</svg>`;
  }
  // gradiente condiviso (inserito una volta nel documento)
  function defs() {
    return `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="gl-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient></defs></svg>`;
  }
  root.GLYPHS = { glyph, family, defs, CORPS, ALLY };
})(typeof window !== "undefined" ? window : globalThis);
