// Stendardi, bandiere e insegne tipiche di ogni esercito (SVG, viewBox 40×48: asta a sinistra, drappo in alto)
// Solo simboli storici: aquile, croci, leoni, draghi, mezzelune, code di cavallo, ventagli, ombrelli...
(function (root) {
  "use strict";
  const GOLD = "#d9b13a", RED = "#b3261e", WHITE = "#f2eee2", BLACK = "#222", BLUE = "#1f4f9a", GREEN = "#2f6b3a", PURPLE = "#5b2f6e",
    YELLOW = "#e8c547", SILVER = "#e9e6dc", BRONZE = "#b08a3a", SAFFRON = "#e08a2a", BROWN = "#7a4a2a", TEAL = "#2a8a8a", MURREY = "#7a2040";
  const POLE = "#6b4a2a", OUT = "rgba(25,20,15,.55)";

  // ---------- emblemi, disegnati in un quadrato 10×10 e poi scalati nel riquadro ----------
  const P = {
    eagle: "M5 1 l.75 1 -.3.7 2.7-1.3 1.6 1.4-1.4.3 1.2 1-1.5.2.9.9-2.4.3-.4 1.4 1.4 1.7h-1.3L5 6.3 3.8 7.6H2.5l1.4-1.7-.4-1.4-2.4-.3.9-.9-1.5-.2 1.2-1-1.4-.3 1.6-1.4 2.7 1.3-.3-.7z",
    eagle2: "M3.3 1.2l.7.9L5 2.9l1-.8.7-.9.7 1-.5.7 2.4-.8 1.2 1.3-1.3.3 1 .9-1.4.3.8.9-2.3.3-.4 1.4 1.4 1.6H6.3L5 6.5 3.7 7.7H2.4l1.4-1.6-.4-1.4-2.3-.3.8-.9-1.4-.3 1-.9-1.3-.3 1.2-1.3 2.4.8-.5-.7z",
    raven: "M1 6.4c1.2-.4 2.2-1.6 3-3.1.5-1 1.6-1.6 2.6-1.3l.9-.6.1.9c.7.6.6 1.8-.3 2.4l1.6 1.9-2-.8c-.6 1.3-1.9 2.1-3.4 2.1L2.4 9l.3-1.6z",
    lion: "M3.2 1.4c1-.6 2.2-.3 2.6.6l.5 1c.9.1 1.4.7 1.3 1.4l-.9.1.4 1.3c1.3.5 1.7 1.9 1.6 2.9l-.8-.5-.1 1.3H6.7l-.3-1.3-1.1.5.4 1.3H4.6l-.5-2c-.9-.9-.8-2.3-.4-3.2l-1.1-.4.2-.9 1.1.3.2-.9-1.1-.6zM8.3 6c.9-1 .9-2.4.1-3.3l.4-.4c1.1 1 1.1 2.9-.1 4z",
    dragon: "M1.2 7.2c1.5.2 2.7-.5 3.4-1.7L3.6 3.9l1.6.6.6-1.7.8 1.4 1.7-.9-.4 1.8 1.6.4-1.5 1c-.2 1.4-1.4 2.4-2.9 2.5l.9 1.2-1.6-.5-.8.9-.3-1.3c-.9.2-1.8 0-2.1-.5zM7.6 2.1l1.2-1 .1 1.5z",
    boar: "M1 5.4c.3-1.6 1.8-2.7 3.7-2.7h2.1l1.2-.9.3 1 1.2.9-.6.8.4.8-1.2.3-.4.9H7.3l-.3 1.5h-.9l-.2-1.4H3.6l-.4 1.4h-.9l-.1-1.5C1.5 6.7 1 6.1 1 5.4zM9.1 4.4l.8.2-.6.5z",
    wolf: "M2 8.5l1-3.2L2 2.2l1.8 1.2L5 1.2l.9 1.9 1.8-.4-.4 1.6 1.9 1.1-1.9.6.5 1.5-1.8-.5-1.1 1.9-.7-1.6z",
    falcon: "M5 1.5c.6 0 1 .5.9 1.1l-.3.6 3.4-.9-1.6 1.4 1.5-.1-1.7 1.2 1-.1-2.3 1.1L6 7.2l1 1.5H3l1-1.5-.9-1.4-2.3-1.1 1 .1-1.7-1.2 1.5.1L1 2.3l3.4.9-.3-.6c-.1-.6.3-1.1.9-1.1z",
    fleur: "M5 .8c1.1 1.2 1.2 2.8.4 4.4h-.8C3.8 3.6 3.9 2 5 .8zM4.6 5.3C4 3.6 2.2 3.1 1.2 4c.9.1 1.4.8 1.2 1.8.6-.5 1.4-.6 2.2-.5zm.8 0c.6-1.7 2.4-2.2 3.4-1.3-.9.1-1.4.8-1.2 1.8-.6-.5-1.4-.6-2.2-.5zM2.9 5.6h4.2v.8H2.9zM4.6 6.4h.8l.2 2.8H4.4z",
    tanit: "M5 1.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zM2 4.6h6v.7H5.6L8 9H2l2.4-3.7H2z",
    chalice: "M2.3 1.5h5.4c0 2.2-1 3.6-2.2 3.9v2.4l1.8 1H2.7l1.8-1V5.4C3.3 5.1 2.3 3.7 2.3 1.5z",
    tower: "M2 9V3.6h.9v-1h1v1h.6v-1h1v1h.6v-1h1v1H8V9H5.9V7.2a.9.9 0 0 0-1.8 0V9z",
    trident: "M4.6 9V4.4C3 4.2 2 3 2 1.3l.8-.2c0 1.1.6 1.9 1.8 2V1l.4-.5.4.5v2.1c1.2-.1 1.8-.9 1.8-2l.8.2C8 3 7 4.2 5.4 4.4V9z",
    axe: "M4.6 9V1h.8v8zM5.4 2.1c1.6-.6 3-.6 3.6.2-.4 1.4-.4 2.6 0 3.6-.6.8-2 .8-3.6.2zm-.8 0C3 1.5 1.6 1.5 1 2.3c.4 1.4.4 2.6 0 3.6.6.8 2 .8 3.6.2z",
    anchor: "M4.6 1.8a.9.9 0 1 1 .8 0V3h1.4v.7H5.4v4.4c1.3-.2 2.2-1 2.4-2.2l-.6.1.9-1.3.6 1.4-.5-.1c-.2 1.8-1.6 3-3.6 3S1.6 7.8 1.4 6l-.5.1.6-1.4.9 1.3-.6-.1c.2 1.2 1.1 2 2.4 2.2V3.7H3.2V3h1.4z",
    sword2: "M4.7 9V8H3.6v-.7h1.1V2.6L4 1.2l.6-.4.4.9.4-.9.6.4-.7 1.4v4.7h1.1V8H5.3v1z",
  };
  const path = (k, x, y, w, h, c) => `<path transform="translate(${x} ${y}) scale(${w / 10} ${h / 10})" d="${P[k]}" fill="${c}"/>`;
  const star = (cx, cy, r, n, c, inner = .45) => { let d = ""; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r; d += (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(2) + " " + (cy + Math.sin(a) * rr).toFixed(2); } return `<path d="${d}z" fill="${c}"/>`; };
  function emblem(k, x, y, w, h, c, bg, alt) {
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2, sw = Math.min(w, h) * .2;
    switch (k) {
      case "none": return "";
      case "cross": return `<path d="M${cx} ${y + h * .08}V${y + h * .92}M${x + w * .12} ${cy}H${x + w * .88}" stroke="${c}" stroke-width="${sw}"/>`;
      case "fullcross": return `<path d="M${cx} ${y}V${y + h}M${x} ${cy}H${x + w}" stroke="${c}" stroke-width="${sw}"/>`;
      case "nordic": return `<path d="M${x + w * .36} ${y}V${y + h}M${x} ${cy}H${x + w}" stroke="${c}" stroke-width="${sw * .9}"/>`;
      case "saltire": return `<path d="M${x} ${y}L${x + w} ${y + h}M${x + w} ${y}L${x} ${y + h}" stroke="${c}" stroke-width="${sw}"/>`;
      case "ragged": return `<path d="M${x + w * .1} ${y + h * .08}L${x + w * .9} ${y + h * .92}M${x + w * .9} ${y + h * .08}L${x + w * .1} ${y + h * .92}" stroke="${c}" stroke-width="${sw * .8}" stroke-dasharray="${sw * .9} ${sw * .25}"/>`;
      case "jerus": { const s = r * .22; return emblem("cross", cx - r * .55, cy - r * .55, r * 1.1, r * 1.1, c) + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => emblem("cross", cx + a * r * .8 - s, cy + b * r * .8 - s, s * 2, s * 2, c)).join(""); }
      case "tetragram": return emblem("cross", x, y, w, h, c) + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<text x="${cx + a * w * .26}" y="${cy + b * h * .26 + h * .1}" font-size="${h * .3}" font-family="Georgia,serif" font-weight="700" text-anchor="middle" fill="${c}">B</text>`).join("");
      case "chirho": return `<path d="M${cx} ${y + h * .1}V${y + h * .9}M${x + w * .2} ${y + h * .3}L${x + w * .8} ${y + h * .75}M${x + w * .8} ${y + h * .3}L${x + w * .2} ${y + h * .75}" stroke="${c}" stroke-width="${sw * .6}" fill="none"/><path d="M${cx} ${y + h * .1}h${w * .14}a${w * .14} ${h * .13} 0 0 1 0 ${h * .26}H${cx}" stroke="${c}" stroke-width="${sw * .6}" fill="none"/>`;
      case "crescent": { const id = "bm" + (++UID); return `<mask id="${id}"><rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="#fff"/><circle cx="${cx + r * .25}" cy="${cy}" r="${r * .5}" fill="#000"/></mask><circle cx="${cx}" cy="${cy}" r="${r * .62}" fill="${c}" mask="url(#${id})"/>`; }
      case "crescentstar": return emblem("crescent", x - w * .08, y, w, h, c, bg) + star(cx + r * .42, cy, r * .2, 5, c);
      case "crescentdisc": return `<circle cx="${cx}" cy="${cy + r * .1}" r="${r * .32}" fill="${c}"/><path d="M${cx - r * .62} ${cy - r * .5}a${r * .62} ${r * .62} 0 0 0 ${r * 1.24} 0a${r * .62} ${r * .4} 0 0 1 ${-r * 1.24} 0z" fill="${c}"/>`;
      case "sun": { let s = `<circle cx="${cx}" cy="${cy}" r="${r * .22}" fill="${c}"/>`; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = a + .1; s += `<path d="M${(cx + Math.cos(a - .1) * r * .28).toFixed(2)} ${(cy + Math.sin(a - .1) * r * .28).toFixed(2)}L${(cx + Math.cos(a) * r * (i % 2 ? .62 : .82)).toFixed(2)} ${(cy + Math.sin(a) * r * (i % 2 ? .62 : .82)).toFixed(2)}L${(cx + Math.cos(b) * r * .28).toFixed(2)} ${(cy + Math.sin(b) * r * .28).toFixed(2)}z" fill="${c}"/>`; } return s; }
      case "star8": return star(cx, cy, r * .75, 8, c, .5);
      case "disc": return `<circle cx="${cx}" cy="${cy}" r="${r * .4}" fill="${c}"/><path d="M${cx - r * .38} ${cy}q${-r * .4} ${-r * .3} ${-r * .62} ${-r * .05}q.1 ${r * .25} ${r * .62} ${r * .2}zM${cx + r * .38} ${cy}q${r * .4} ${-r * .3} ${r * .62} ${-r * .05}q-.1 ${r * .25} ${-r * .62} ${r * .2}z" fill="${c}"/>`;
      case "lattice": { let s = `<path d="M${cx - r * .7} ${cy + r * .5}A${r * .75} ${r * .75} 0 1 1 ${cx + r * .7} ${cy + r * .5}z" fill="none" stroke="${c}" stroke-width="${sw * .35}"/>`; for (let i = -2; i <= 2; i++) s += `<path d="M${cx + i * r * .28} ${cy - r * .6}V${cy + r * .5}" stroke="${c}" stroke-width="${sw * .25}"/>`; return s + `<path d="M${cx - r * .7} ${cy}H${cx + r * .7}" stroke="${c}" stroke-width="${sw * .25}"/>`; }
      case "aspis": return `<circle cx="${cx}" cy="${cy}" r="${r * .8}" fill="${BRONZE}" stroke="${OUT}" stroke-width=".3"/><circle cx="${cx}" cy="${cy}" r="${r * .62}" fill="${bg}"/><path d="M${cx - r * .32} ${cy + r * .32}L${cx} ${cy - r * .35}L${cx + r * .32} ${cy + r * .32}" fill="none" stroke="${c}" stroke-width="${sw * .5}"/>`;
      case "triskele": { let s = `<circle cx="${cx}" cy="${cy}" r="${r * .18}" fill="${c}"/>`; for (let i = 0; i < 3; i++) s += `<path transform="rotate(${i * 120} ${cx} ${cy})" d="M${cx} ${cy}l${r * .05} ${-r * .62}l${r * .34} ${-r * .1}" fill="none" stroke="${c}" stroke-width="${sw * .4}" stroke-linecap="round"/>`; return s; }
      case "chakra": { let s = `<circle cx="${cx}" cy="${cy}" r="${r * .7}" fill="none" stroke="${c}" stroke-width="${sw * .35}"/><circle cx="${cx}" cy="${cy}" r="${r * .12}" fill="${c}"/>`; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * r * .7).toFixed(2)}" y2="${(cy + Math.sin(a) * r * .7).toFixed(2)}" stroke="${c}" stroke-width="${sw * .15}"/>`; } return s; }
      case "tomoe": { let s = `<circle cx="${cx}" cy="${cy}" r="${r * .78}" fill="none" stroke="${c}" stroke-width="${sw * .3}"/>`; for (let i = 0; i < 3; i++) s += `<g transform="rotate(${i * 120} ${cx} ${cy})"><circle cx="${cx}" cy="${cy - r * .32}" r="${r * .2}" fill="${c}"/><path d="M${cx + r * .2} ${cy - r * .32}q${r * .05} ${r * .45} ${-r * .38} ${r * .55}q${r * .3} ${-r * .25} ${r * .18} ${-r * .55}" fill="${c}"/></g>`; return s; }
      case "kamon": return `<circle cx="${cx}" cy="${cy}" r="${r * .72}" fill="none" stroke="${c}" stroke-width="${sw * .35}"/><path d="M${cx} ${cy - r * .72}V${cy + r * .72}M${cx - r * .72} ${cy}H${cx + r * .72}" stroke="${c}" stroke-width="${sw * .35}"/>`;
      case "hinomaru": return `<circle cx="${cx}" cy="${cy}" r="${r * .55}" fill="${c}"/>`;
      case "yinyang": return `<circle cx="${cx}" cy="${cy}" r="${r * .6}" fill="${alt || BLUE}"/><path d="M${cx - r * .6} ${cy}a${r * .6} ${r * .6} 0 0 1 ${r * 1.2} 0a${r * .3} ${r * .3} 0 0 1 ${-r * .6} 0a${r * .3} ${r * .3} 0 0 0 ${-r * .6} 0z" fill="${c}"/>`;
      case "rose": { let s = ""; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; s += `<circle cx="${(cx + Math.cos(a) * r * .32).toFixed(2)}" cy="${(cy + Math.sin(a) * r * .32).toFixed(2)}" r="${r * .3}" fill="${c}" stroke="${OUT}" stroke-width=".15"/>`; } return s + `<circle cx="${cx}" cy="${cy}" r="${r * .18}" fill="${GOLD}"/>`; }
      case "rings3": return [[-.32, -.22], [.32, -.22], [0, .3]].map(([a, b]) => `<circle cx="${cx + a * r}" cy="${cy + b * r}" r="${r * .22}" fill="${c}"/>`).join("");
      case "columns": return `<path d="M${cx - r * .6} ${cy + r * .5}h${r * 1.2}M${cx - r * .45} ${cy + r * .5}v${-r * .6}h${r * .9}v${r * .6}M${cx} ${cy - r * .1}v${-r * .5}M${cx - r * .3} ${cy - r * .6}h${r * .6}" stroke="${c}" stroke-width="${sw * .4}" fill="none"/>`;
      case "chains": { let s = `<rect x="${x + w * .1}" y="${y + h * .1}" width="${w * .8}" height="${h * .8}" fill="none" stroke="${c}" stroke-width="${sw * .3}"/>`; s += `<path d="M${x + w * .1} ${y + h * .1}L${x + w * .9} ${y + h * .9}M${x + w * .9} ${y + h * .1}L${x + w * .1} ${y + h * .9}M${cx} ${y + h * .1}V${y + h * .9}M${x + w * .1} ${cy}H${x + w * .9}" stroke="${c}" stroke-width="${sw * .25}" stroke-dasharray="${sw * .35} ${sw * .15}"/>`; return s + `<circle cx="${cx}" cy="${cy}" r="${r * .15}" fill="${GREEN}"/>`; }
      case "chequy": { let s = ""; const n = 4, cw = w * .5 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2) s += `<rect x="${cx - w * .25 + i * cw}" y="${cy - h * .25 + j * cw}" width="${cw}" height="${cw}" fill="${c}"/>`; return `<rect x="${cx - w * .25}" y="${cy - h * .25}" width="${w * .5}" height="${h * .5}" fill="${alt || WHITE}"/>` + s; }
      case "script": return [-.35, 0, .35].map((b, i) => `<path d="M${x + w * .15} ${cy + b * h}q${w * .12} ${-h * .12} ${w * .24} 0t${w * .24} 0t${w * .2} 0" fill="none" stroke="${c}" stroke-width="${sw * .22}"/>`).join("");
      case "band": return `<rect x="${x}" y="${cy - h * .12}" width="${w}" height="${h * .24}" fill="${c}"/>` + emblem("script", x, cy - h * .12, w, h * .24, alt || RED);
      case "border": return `<rect x="${x + w * .06}" y="${y + h * .06}" width="${w * .88}" height="${h * .88}" fill="none" stroke="${c}" stroke-width="${sw * .4}"/>`;
      case "bars": { let s = ""; for (let i = 1; i < 8; i += 2) s += `<rect x="${x}" y="${y + i * h / 8}" width="${w}" height="${h / 8}" fill="${c}"/>`; return s; }
      case "halves": return `<rect x="${x}" y="${cy}" width="${w}" height="${h / 2}" fill="${c}"/>`;
      case "pales": { let s = ""; for (let i = 1; i < 9; i += 2) s += `<rect x="${x + i * w / 9}" y="${y}" width="${w / 9}" height="${h}" fill="${c}"/>`; return s; }
      case "lilies": { let s = ""; [[.2, .2], [.6, .2], [.4, .55], [.8, .55], [0, .55], [.2, .88], [.6, .88]].forEach(([a, b]) => { s += path("fleur", x + a * w - w * .02, y + b * h - h * .22, w * .26, h * .3, c); }); return s; }
      case "fleurs3": return [[.12, .08], [.52, .08], [.32, .5]].map(([a, b]) => path("fleur", x + a * w, y + b * h, w * .36, h * .42, c)).join("");
      case "lions3": return [0, 1, 2].map((i) => path("lion", x + w * .3, y + i * h * .33, w * .4, h * .33, c)).join("");
      case "castleon": return `<rect x="${x}" y="${y}" width="${w / 2}" height="${h / 2}" fill="${RED}"/><rect x="${cx}" y="${cy}" width="${w / 2}" height="${h / 2}" fill="${RED}"/>` + path("tower", x + w * .05, y + h * .05, w * .4, h * .4, GOLD) + path("tower", cx + w * .05, cy + h * .05, w * .4, h * .4, GOLD) + path("lion", cx + w * .05, y + h * .05, w * .4, h * .4, PURPLE) + path("lion", x + w * .05, cy + h * .05, w * .4, h * .4, PURPLE);
      case "spqr": return `<text x="${cx}" y="${cy + h * .14}" font-size="${h * .36}" font-family="Georgia,serif" font-weight="700" text-anchor="middle" fill="${c}" textLength="${w * .86}" lengthAdjust="spacingAndGlyphs">SPQR</text>`;
      case "char": return `<text x="${cx}" y="${cy + h * .3}" font-size="${h * .78}" font-family="'Noto Serif CJK SC','Songti SC','SimSun','PMingLiU',serif" font-weight="700" text-anchor="middle" fill="${c}">${alt}</text>`;
      default: return P[k] ? path(k, x + w * .1, y + h * .1, w * .8, h * .8, c) : "";
    }
  }

  // ---------- forme dell'insegna ----------
  // varianti per esercito: nastri, frange e puntale cambiano da lista a lista (due eserciti con la stessa insegna storica restano distinguibili)
  const RIB = [RED, BLUE, GOLD, WHITE, GREEN, PURPLE, BLACK, SAFFRON, TEAL, MURREY];
  function draw(sp, v) {
    const [kind, field, em, ec, alt, fieldEm, fieldEc] = sp;
    v = v || { rib: -1, fringe: false, fin: "spear" };
    let s = "";
    const pole = (top = 2, x = 6) => `<line x1="${x}" y1="${top}" x2="${x}" y2="47" stroke="${POLE}" stroke-width="1.6" stroke-linecap="round"/>`;
    const finial = (x = 6, y = 2) => {
      const st = `fill="${GOLD}" stroke="${OUT}" stroke-width=".25"`;
      let f = v.fin === "cross" ? `<path d="M${x} ${y - 2}V${y + 1.6}M${x - 1.3} ${y - .7}H${x + 1.3}" stroke="${GOLD}" stroke-width=".8"/>`
        : v.fin === "crescent" ? `<path d="M${x - 1.5} ${y - 1.6}a1.6 1.6 0 1 0 3 0a1.2 1.2 0 1 1 -3 0z" ${st}/><line x1="${x}" y1="${y}" x2="${x}" y2="${y + 1.6}" stroke="${GOLD}" stroke-width=".7"/>`
        : v.fin === "ball" ? `<circle cx="${x}" cy="${y}" r="1.3" ${st}/>`
        : `<path d="M${x - 1.2} ${y + 1.6}L${x} ${y - 1.5}L${x + 1.2} ${y + 1.6}z" ${st}/>`;
      if (v.rib >= 0) { const c = RIB[v.rib % RIB.length], c2 = RIB[(v.rib + 3) % RIB.length];
        f = `<path d="M${x} ${y + 1.8}q-2.2 3 -1.2 6.5l.6-.4q-.6-3 1.1-5.4z" fill="${c}" stroke="${OUT}" stroke-width=".2"/><path d="M${x} ${y + 1.8}q-3.4 2.4 -3.6 5.4l.7-.1q.4-2.6 3-4.6z" fill="${c2}" stroke="${OUT}" stroke-width=".2"/>` + f; }
      return f; };
    const fringe = (x1, x2, y) => v.fringe ? `<g stroke="${GOLD}" stroke-width=".55">${Array.from({ length: Math.floor((x2 - x1) / 1.3) }, (_, i) => `<line x1="${(x1 + .6 + i * 1.3).toFixed(1)}" y1="${y}" x2="${(x1 + .6 + i * 1.3).toFixed(1)}" y2="${y + 1.6}"/>`).join("")}</g><line x1="${x1}" y1="${y + .2}" x2="${x2}" y2="${y + .2}" stroke="${GOLD}" stroke-width=".7"/>` : "";
    const cloth = (d, bx, by, bw, bh) => `<path d="${d}" fill="${field}" stroke="${OUT}" stroke-width=".4"/>` +
      `<clipPath id="bc${++UID}"><path d="${d}"/></clipPath><g clip-path="url(#bc${UID})">${fieldEm ? emblem(fieldEm, bx - 4, by - 4, bw + 8, bh + 8, fieldEc || WHITE, field) : ""}${emblem(em, bx, by, bw, bh, ec, field, alt)}${v.rib >= 0 ? `<path d="${d}" fill="none" stroke="${RIB[(v.rib + 1) % RIB.length] === field ? RIB[(v.rib + 2) % RIB.length] : RIB[(v.rib + 1) % RIB.length]}" stroke-width="2.4"/>` : ""}<rect x="0" y="0" width="40" height="48" fill="url(#bn-folds)"/></g>` +
      `<path d="${d}" fill="url(#bn-sheen)"/>`;
    switch (kind) {
      case "flag": s += pole(1) + cloth("M7 4Q15 2.6 22.5 4T38 4.2V25Q30.5 26.6 22.5 25T7 25z", 9, 5.5, 27, 18) + fringe(7, 38, 25.4) + finial(6, 2); break;
      case "swallow": s += pole(1) + cloth("M7 4Q15 2.6 22.5 4T38 4.2L32 14.5L38 25Q30.5 26.6 22.5 25T7 25z", 9, 6, 20, 17) + finial(6, 2); break;
      case "pennon": s += pole(1) + cloth("M7 4Q22 6.5 38 12Q22 16 7 21z", 8.5, 6.5, 14, 12) + finial(6, 2); break;
      case "gonf": s += pole(1) + finial(6, 2) + `<line x1="5" y1="5" x2="34" y2="5" stroke="${POLE}" stroke-width="1.1"/>` + cloth("M7 5H33V24L29 31L25 24L21 31L17 24L13 31L9 24H7z", 9, 7, 22, 16); break;
      case "vex": { const top = alt === "aquila" ? 11 : 7;
        s += `<line x1="20" y1="${top - 4}" x2="20" y2="47" stroke="${POLE}" stroke-width="1.6"/><line x1="8" y1="${top}" x2="32" y2="${top}" stroke="${POLE}" stroke-width="1.1"/>`;
        s += cloth(`M9 ${top}H31V${top + 20}H9z`, 11, top + 2, 18, 16);
        for (let i = 9.8; i < 31; i += 1.6) s += `<line x1="${i}" y1="${top + 20}" x2="${i}" y2="${top + 22.5}" stroke="${GOLD}" stroke-width=".6"/>`;
        if (v.rib >= 0) { const c = RIB[v.rib % RIB.length]; s += [8, 32].map((x) => `<path d="M${x} ${top}q${x < 20 ? -1.5 : 1.5} 6 0 12l.7.1q1.3-6 0-12z" fill="${c}" stroke="${OUT}" stroke-width=".2"/>`).join(""); }
        s += alt === "aquila" ? path("eagle", 13, 0, 14, 10, GOLD) : finial(20, top - 4); break; }
      case "labarum": s += `<line x1="20" y1="9" x2="20" y2="47" stroke="${POLE}" stroke-width="1.6"/><line x1="9" y1="12" x2="31" y2="12" stroke="${POLE}" stroke-width="1.1"/>` + `<circle cx="20" cy="5" r="4" fill="none" stroke="${GOLD}" stroke-width="1"/>` + emblem("chirho", 16.5, 1.5, 7, 7, GOLD) + cloth("M10 12H30V32H10z", 12, 14, 16, 16); break;
      case "nobori": s += `<line x1="9" y1="1" x2="9" y2="47" stroke="${POLE}" stroke-width="1.4"/><line x1="9" y1="3" x2="25" y2="3" stroke="${POLE}" stroke-width="1"/>` + cloth("M10 3H25V40H10z", 11, 6, 13, 13); break;
      case "pole": s += pole(18, 20) + (v.rib >= 0 ? `<path d="M20 19q-2.6 4 -1.6 9l.7-.3q-.8-4.3 1.3-7.8zM20 19q2.6 4 1.6 9l-.7-.3q.8-4.3-1.3-7.8z" fill="${RIB[v.rib % RIB.length]}" stroke="${OUT}" stroke-width=".2"/>` : "") + `<rect x="17" y="17" width="6" height="2" rx=".6" fill="${GOLD}"/>` + emblem(em, 3, -1, 34, 19, ec, field || "#efe6d0", alt); break;
      case "fan": s += pole(14, 20) + `<path d="M20 15L8 6A13 13 0 0 1 32 6z" fill="${field}" stroke="${OUT}" stroke-width=".4"/>` + [10, 14, 18, 22, 26, 30].map((x) => `<line x1="20" y1="15" x2="${x}" y2="3.5" stroke="${ec}" stroke-width=".6"/>`).join("") + `<circle cx="20" cy="15" r="1.6" fill="${GOLD}"/>`; break;
      case "draco": s += pole(9, 8) + `<path d="M5 8q0-5 4-5.5l5 .5 1.3 1.6-1.3 1.2-4.2.5z" fill="${GOLD}" stroke="${OUT}" stroke-width=".35"/><circle cx="10" cy="4.6" r=".6" fill="${RED}"/>` +
        `<path d="M13.5 3.6q6 -.5 10 3t10 2.5q-4 3-10 .5t-10 -1.4z" fill="${field}" stroke="${OUT}" stroke-width=".35"/><path d="M14 4.5q6 .5 10 3t9 2" fill="none" stroke="${ec}" stroke-width=".7"/>`; break;
      case "tug": { s += pole(8, 20) + `<circle cx="20" cy="6" r="2.2" fill="${GOLD}" stroke="${OUT}" stroke-width=".3"/><path d="M17.6 3.5L20 .5L22.4 3.5z" fill="${GOLD}"/>`;
        const n = alt || 5; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 2.4; s += `<path d="M20 8q${a * .8} 6 ${a * 1.6} 16" stroke="rgba(25,20,15,.6)" stroke-width="3.1" fill="none" stroke-linecap="round"/><path d="M20 8q${a * .8} 6 ${a * 1.6} 16" stroke="${field}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`; }
        s += `<rect x="17.5" y="7.4" width="5" height="1.6" rx=".6" fill="${ec || RED}"/>`; break; }
      case "parasol": s += pole(10, 20) + `<path d="M5 12Q20 -1 35 12z" fill="${field}" stroke="${OUT}" stroke-width=".4"/><path d="M5 12q3.75 2.5 7.5 0t7.5 0t7.5 0t7.5 0" fill="none" stroke="${ec}" stroke-width="1"/><path d="M8 10Q20 3 32 10" fill="none" stroke="${ec}" stroke-width=".5"/><path d="M20 3.5V0" stroke="${GOLD}" stroke-width="1"/>` + [9, 15, 25, 31].map((x) => `<line x1="${x}" y1="13" x2="${x}" y2="17" stroke="${ec}" stroke-width=".5"/>`).join(""); break;
      case "feather": s += pole(14, 20) + [-5, -2.5, 0, 2.5, 5].map((a, i) => `<path d="M20 15q${a} -7 ${a * 2.2} -13" stroke="${[field, ec, field, ec, field][i]}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`).join("") + `<circle cx="20" cy="15" r="2.4" fill="${alt || GOLD}" stroke="${OUT}" stroke-width=".3"/>`; break;
      case "kavian": s += pole(4, 20) + finial(20, 3) + `<path d="M20 6L31 15L20 24L9 15z" fill="${field}" stroke="${OUT}" stroke-width=".4"/>` + star(20, 15, 4.5, 4, ec, .35) + `<circle cx="20" cy="15" r="1.2" fill="${alt || RED}"/>` + [9, 14, 26, 31].map((x, i) => `<path d="M${x} ${i % 3 ? 21 : 16}v${i % 3 ? 9 : 12}" stroke="${[RED, GOLD, PURPLE, RED][i]}" stroke-width="1.2"/>`).join(""); break;
    }
    return s;
  }
  let UID = 0;

  // ---------- quale insegna per quale esercito ----------
  // [forma, colore del drappo, emblema, colore dell'emblema, extra, sfondo del drappo, colore dello sfondo]
  const BY_ID = {
    1: ["pole", null, "disc", GOLD], 2: ["pole", null, "disc", BRONZE], 3: ["pennon", BROWN, "none", GOLD], 4: ["pole", null, "star8", GOLD], 5: ["pole", null, "disc", GOLD], 6: ["pole", null, "star8", BRONZE], 7: ["pole", null, "disc", GOLD], 8: ["pole", null, "star8", GOLD], 9: ["pole", null, "disc", GOLD],
    10: ["fan", WHITE, "none", GOLD], 13: ["pennon", RED, "none", GOLD], 14: ["fan", WHITE, "none", BLUE], 15: ["fan", WHITE, "none", GOLD], 16: ["fan", WHITE, "none", RED], 57: ["fan", WHITE, "none", GREEN],
    18: ["pole", null, "crescentdisc", GOLD], 19: ["pennon", WHITE, "none", RED], 20: ["pole", null, "lattice", BRONZE], 21: ["pole", null, "lattice", GOLD], 22: ["pole", null, "crescentdisc", GOLD], 23: ["pennon", BLUE, "none", WHITE], 24: ["pennon", RED, "none", WHITE], 25: ["pennon", RED, "none", GOLD],
    26: ["pole", null, "crescent", BRONZE], 27: ["pole", null, "disc", BRONZE], 29: ["pennon", PURPLE, "none", GOLD], 32: ["pole", null, "crescentdisc", GOLD], 65: ["flag", RED, "lion", GOLD], 66: ["pole", null, "triskele", BRONZE], 74: ["pole", null, "crescent", GOLD], 103: ["pennon", BLUE, "none", WHITE], 106: ["pole", null, "disc", GOLD],
    30: ["pole", null, "axe", BRONZE], 31: ["pole", WHITE, "aspis", BLACK], 50: ["pole", WHITE, "triskele", RED], 58: ["pole", WHITE, "aspis", RED], 60: ["pole", WHITE, "aspis", RED],
    38: ["vex", RED, "sun", GOLD], 39: ["vex", RED, "sun", GOLD], 40: ["vex", PURPLE, "sun", GOLD], 41: ["vex", RED, "sun", GOLD], 42: ["flag", RED, "anchor", GOLD], 43: ["flag", PURPLE, "eagle", GOLD], 44: ["vex", RED, "sun", GOLD], 45: ["vex", RED, "sun", GOLD], 46: ["vex", BLUE, "sun", GOLD], 61: ["pennon", BLUE, "none", WHITE], 67: ["vex", PURPLE, "star8", GOLD], 70: ["flag", RED, "crescentstar", GOLD], 73: ["vex", BLUE, "star8", GOLD],
    47: ["pennon", RED, "none", WHITE], 48: ["pole", WHITE, "aspis", BLACK], 51: ["pole", WHITE, "aspis", RED],
    49: ["pole", null, "wolf", BRONZE], 52: ["vex", RED, "none", GOLD], 53: ["vex", RED, "spqr", GOLD, "aquila"], 83: ["vex", RED, "spqr", GOLD, "aquila"], 85: ["vex", RED, "spqr", GOLD, "aquila"], 86: ["vex", RED, "spqr", GOLD, "aquila"], 84: ["pennon", BROWN, "none", WHITE], 146: ["flag", WHITE, "dragon", RED],
    87: ["draco", PURPLE, "none", GOLD], 88: ["labarum", PURPLE, "none", GOLD], 101: ["draco", RED, "none", GOLD], 124: ["labarum", PURPLE, "none", GOLD], 125: ["labarum", RED, "none", GOLD], 126: ["flag", RED, "tetragram", GOLD], 127: ["flag", RED, "tetragram", GOLD], 192: ["flag", RED, "tetragram", GOLD], 193: ["flag", RED, "tetragram", GOLD], 258: ["flag", RED, "eagle2", GOLD], 268: ["flag", PURPLE, "eagle2", GOLD],
    54: ["pole", null, "tanit", GOLD], 55: ["pole", null, "tanit", GOLD], 56: ["pennon", PURPLE, "none", GOLD],
    33: ["pole", null, "boar", BRONZE], 72: ["pole", null, "boar", GOLD], 89: ["pole", null, "boar", BRONZE], 98: ["pole", null, "boar", BRONZE], 99: ["pole", null, "boar", SILVER], 145: ["pennon", GREEN, "none", GOLD], 147: ["pole", null, "boar", SILVER], 149: ["pennon", BLACK, "none", WHITE], 150: ["flag", WHITE, "dragon", RED, null, "halves", GREEN], 156: ["pennon", GREEN, "none", GOLD], 157: ["flag", BLUE, "saltire", WHITE], 187: ["pennon", BLACK, "none", GOLD], 232: ["flag", BLUE, "saltire", WHITE], 233: ["pennon", GREEN, "none", GOLD], 234: ["flag", WHITE, "fullcross", RED], 244: ["flag", WHITE, "dragon", RED, null, "halves", GREEN],
    90: ["pole", null, "boar", BRONZE], 239: ["flag", WHITE, "castleon", GOLD], 152: ["flag", WHITE, "lion", PURPLE], 240: ["flag", RED, "chains", GOLD], 190: ["flag", WHITE, "castleon", GOLD],
    62: ["pennon", RED, "none", GOLD], 63: ["pennon", BROWN, "none", GOLD], 92: ["draco", RED, "none", GOLD],
    28: ["pole", null, "falcon", GOLD], 64: ["pole", null, "falcon", GOLD], 68: ["pole", null, "falcon", GOLD], 69: ["pennon", RED, "none", GOLD], 71: ["flag", RED, "eagle", GOLD], 102: ["draco", GREEN, "none", GOLD], 104: ["flag", RED, "star8", GOLD], 105: ["flag", RED, "crescentstar", GOLD], 107: ["pole", null, "falcon", BRONZE], 109: ["kavian", PURPLE, "none", GOLD],
    128: ["flag", RED, "eagle", GOLD], 129: ["flag", RED, "lion", GOLD], 136: ["flag", BLACK, "none", WHITE], 139: ["pennon", RED, "none", GOLD], 194: ["flag", GOLD, "lion", RED], 201: ["flag", RED, "script", GOLD], 206: ["flag", BLACK, "script", GOLD], 208: ["flag", RED, "script", WHITE], 215: ["flag", WHITE, "jerus", RED], 269: ["flag", GREEN, "script", WHITE], 272: ["flag", BLACK, "script", GOLD], 273: ["flag", WHITE, "rings3", RED],
    76: ["tug", BLACK, "none", GOLD, 3], 77: ["draco", RED, "none", GOLD], 81: ["pennon", BLACK, "none", WHITE], 108: ["draco", BLUE, "none", GOLD], 110: ["tug", BROWN, "none", RED, 3], 111: ["tug", WHITE, "none", RED, 3], 115: ["tug", BLACK, "none", RED, 3], 117: ["tug", BROWN, "none", GOLD, 4],
    140: ["pole", null, "wolf", GOLD], 159: ["tug", BLACK, "none", GOLD, 3], 160: ["tug", WHITE, "none", RED, 3], 161: ["tug", BROWN, "none", GOLD, 3], 163: ["pole", null, "falcon", GOLD], 164: ["tug", BLACK, "none", RED, 3], 172: ["pennon", RED, "none", GOLD], 177: ["tug", BLACK, "none", GOLD, 3], 178: ["tug", WHITE, "none", RED, 5],
    203: ["flag", BLUE, "eagle2", GOLD], 217: ["tug", BROWN, "none", RED, 3], 229: ["tug", WHITE, "none", RED, 9], 252: ["tug", WHITE, "none", GOLD, 7], 260: ["flag", RED, "crescent", WHITE], 270: ["tug", WHITE, "none", RED, 7], 271: ["tug", BLACK, "none", RED, 5], 274: ["flag", BLACK, "crescent", WHITE],
    75: ["pennon", WHITE, "none", GREEN], 113: ["flag", GREEN, "script", WHITE], 130: ["flag", BLACK, "none", WHITE], 131: ["flag", WHITE, "script", GREEN], 132: ["flag", WHITE, "script", RED], 133: ["flag", WHITE, "script", GOLD], 134: ["flag", BLACK, "script", WHITE], 135: ["flag", BLACK, "none", WHITE], 137: ["flag", BLACK, "script", GOLD], 138: ["pennon", GREEN, "none", WHITE],
    199: ["flag", BLUE, "script", WHITE], 200: ["flag", YELLOW, "script", RED], 202: ["flag", GREEN, "script", WHITE], 204: ["flag", WHITE, "script", RED], 205: ["flag", YELLOW, "script", BLACK], 207: ["flag", YELLOW, "script", RED], 210: ["pennon", "#2c3e7a", "none", WHITE], 211: ["flag", RED, "chequy", BLACK], 230: ["flag", RED, "band", GOLD], 259: ["flag", YELLOW, "script", RED], 17: ["pennon", BLACK, "none", WHITE],
    261: ["swallow", RED, "crescent", WHITE], 267: ["swallow", GREEN, "sword2", WHITE],
    34: ["pole", null, "disc", BRONZE], 35: ["pennon", SAFFRON, "none", RED], 79: ["pole", null, "chakra", GOLD], 120: ["flag", RED, "lion", GOLD], 170: ["pennon", SAFFRON, "trident", RED], 275: ["flag", GREEN, "script", WHITE], 276: ["flag", RED, "boar", GOLD],
    36: ["flag", BLACK, "char", RED, "商", "border", RED], 37: ["flag", RED, "char", BLACK, "周", "border", BLACK], 80: ["flag", BLACK, "char", WHITE, "秦", "border", RED], 116: ["flag", RED, "char", BLACK, "漢", "border", BLACK], 118: ["flag", YELLOW, "char", RED, "魏", "border", RED], 119: ["flag", RED, "char", WHITE, "陳", "border", WHITE],
    171: ["flag", RED, "char", GOLD, "隋", "border", GOLD], 174: ["flag", RED, "char", WHITE, "南", "border", WHITE], 175: ["flag", RED, "char", YELLOW, "唐", "border", YELLOW], 222: ["flag", WHITE, "char", BLACK, "遼", "border", BLACK], 225: ["flag", RED, "char", YELLOW, "宋", "border", YELLOW], 226: ["flag", WHITE, "char", RED, "夏", "border", RED],
    227: ["flag", YELLOW, "char", BLACK, "金", "border", BLACK], 228: ["flag", WHITE, "char", BLUE, "遼", "border", BLUE], 279: ["flag", WHITE, "char", RED, "元", "border", RED], 281: ["flag", RED, "char", YELLOW, "明", "border", YELLOW],
    82: ["pennon", WHITE, "none", RED], 121: ["flag", YELLOW, "yinyang", RED, BLUE, "border", RED], 122: ["nobori", WHITE, "hinomaru", RED], 123: ["feather", BLACK, "none", WHITE], 176: ["nobori", RED, "hinomaru", WHITE], 221: ["nobori", WHITE, "tomoe", BLACK], 223: ["flag", YELLOW, "yinyang", RED, BLUE, "border", BLUE], 280: ["nobori", WHITE, "kamon", BLACK], 282: ["flag", WHITE, "yinyang", RED, BLUE, "border", RED],
    78: ["flag", YELLOW, "border", RED], 168: ["parasol", WHITE, "none", GOLD], 169: ["flag", RED, "border", YELLOW], 173: ["parasol", GOLD, "none", RED], 224: ["flag", YELLOW, "border", RED], 277: ["flag", WHITE, "halves", RED, null, "none"], 278: ["parasol", WHITE, "none", GOLD],
    11: ["feather", WHITE, "none", RED], 12: ["feather", WHITE, "none", BROWN], 59: ["feather", WHITE, "none", GOLD], 112: ["feather", BLACK, "none", WHITE], 114: ["pole", null, "crescentdisc", GOLD], 166: ["flag", WHITE, "cross", BLUE], 167: ["feather", WHITE, "none", BLACK], 209: ["pennon", GOLD, "none", GREEN], 212: ["feather", RED, "none", WHITE],
    91: ["pole", null, "boar", BRONZE], 93: ["draco", WHITE, "none", RED], 94: ["gonf", BLUE, "cross", GOLD], 95: ["gonf", RED, "cross", GOLD], 96: ["pennon", BLACK, "none", RED], 97: ["gonf", RED, "none", GOLD], 100: ["flag", RED, "dragon", WHITE], 141: ["draco", RED, "none", GOLD], 142: ["gonf", BLUE, "cross", WHITE], 143: ["gonf", GREEN, "cross", GOLD], 144: ["gonf", RED, "cross", GOLD], 148: ["gonf", BLUE, "cross", GOLD],
    151: ["flag", RED, "dragon", GOLD], 153: ["gonf", RED, "none", GOLD], 154: ["gonf", RED, "cross", GOLD], 155: ["pennon", WHITE, "raven", BLACK], 158: ["pennon", RED, "none", WHITE], 162: ["flag", RED, "chequy", RED, WHITE], 165: ["flag", RED, "trident", GOLD], 219: ["pennon", WHITE, "none", BLACK],
    179: ["gonf", WHITE, "cross", GOLD, null, "none"], 180: ["flag", RED, "dragon", GOLD], 181: ["flag", RED, "lions3", GOLD], 182: ["flag", BLUE, "lilies", GOLD], 183: ["flag", RED, "lions3", GOLD], 184: ["flag", GOLD, "lion", RED], 185: ["flag", WHITE, "dragon", RED, null, "halves", GREEN], 186: ["flag", RED, "lions3", GOLD],
    188: ["flag", GOLD, "eagle", BLACK], 189: ["gonf", WHITE, "fullcross", RED], 191: ["flag", GOLD, "eagle", BLACK], 195: ["flag", SILVER, "jerus", GOLD], 196: ["flag", SILVER, "jerus", GOLD], 197: ["flag", WHITE, "lion", RED, null, "bars", BLUE], 198: ["flag", RED, "cross", GOLD],
    213: ["flag", RED, "eagle", WHITE], 214: ["flag", RED, "bars", WHITE], 216: ["flag", RED, "trident", GOLD], 218: ["flag", RED, "nordic", WHITE], 220: ["flag", WHITE, "fullcross", BLACK],
    231: ["flag", RED, "cross", WHITE], 235: ["swallow", RED, "bars", GOLD], 236: ["flag", WHITE, "fullcross", RED], 237: ["flag", BLUE, "fleurs3", GOLD], 238: ["flag", GOLD, "eagle2", BLACK], 241: ["pennon", RED, "none", WHITE], 242: ["flag", WHITE, "ragged", RED], 243: ["flag", GOLD, "lion", BLACK],
    245: ["flag", BLUE, "fleurs3", GOLD], 246: ["swallow", WHITE, "ragged", RED], 247: ["swallow", MURREY, "rose", WHITE, null, "halves", BLUE], 248: ["flag", RED, "columns", GOLD], 249: ["flag", RED, "bars", WHITE], 250: ["flag", RED, "eagle2", GOLD], 251: ["flag", RED, "nordic", WHITE],
    253: ["flag", WHITE, "fullcross", BLACK], 254: ["flag", RED, "eagle", WHITE], 255: ["flag", BLACK, "chalice", RED], 256: ["flag", RED, "eagle2", WHITE], 257: ["flag", RED, "lion", GOLD], 262: ["flag", GOLD, "pales", RED], 263: ["flag", RED, "fullcross", WHITE], 264: ["flag", WHITE, "lion", RED, null, "bars", BLUE], 265: ["flag", BLUE, "eagle", GOLD], 266: ["flag", RED, "eagle2", BLACK],
    283: ["feather", GREEN, "none", "#3fa06a", RED], 284: ["feather", GREEN, "none", TEAL, RED], 285: ["feather", RED, "none", GOLD], 286: ["feather", TEAL, "none", WHITE], 287: ["feather", GREEN, "none", RED], 288: ["feather", RED, "none", WHITE], 289: ["feather", "#2f9a5a", "none", TEAL, GOLD], 290: ["feather", WHITE, "none", RED], 291: ["feather", RED, "none", GOLD, "#7a2f7a"], 292: ["feather", BLACK, "none", RED], 293: ["feather", GOLD, "none", BLUE], 294: ["feather", YELLOW, "none", RED], 295: ["feather", BLUE, "none", WHITE], 296: ["feather", BROWN, "none", WHITE], 297: ["feather", WHITE, "none", TEAL], 298: ["feather", WHITE, "none", BLACK], 299: ["feather", BROWN, "none", RED], 300: ["feather", RED, "none", YELLOW],
  };
  // insegne di ripiego per cultura (liste non elencate sopra)
  const BY_CULT = { meso: ["pole", null, "disc", GOLD], egypt: ["fan", WHITE, "none", GOLD], africa: ["feather", WHITE, "none", RED], levant: ["pole", null, "crescentdisc", GOLD], greek: ["pole", WHITE, "aspis", RED], maced: ["vex", RED, "sun", GOLD], italic: ["pennon", RED, "none", WHITE], carth: ["pole", null, "tanit", GOLD], roman: ["vex", RED, "spqr", GOLD, "aquila"], lroman: ["labarum", PURPLE, "none", GOLD], celt: ["pole", null, "boar", BRONZE], german: ["gonf", RED, "cross", GOLD], iberia: ["pole", null, "boar", BRONZE], thrace: ["pennon", BROWN, "none", GOLD], persia: ["pole", null, "falcon", GOLD], steppe: ["tug", BLACK, "none", RED, 5], arab: ["flag", GREEN, "script", WHITE], ottoman: ["swallow", RED, "crescent", WHITE], india: ["pennon", SAFFRON, "none", RED], china: ["flag", RED, "border", YELLOW], japan: ["nobori", WHITE, "tomoe", BLACK], seasia: ["parasol", WHITE, "none", GOLD], feudal: ["gonf", RED, "cross", GOLD], late: ["flag", WHITE, "fullcross", RED], byz: ["flag", RED, "tetragram", GOLD], americas: ["feather", GREEN, "none", RED] };

  const FIN = { feudal: "cross", late: "cross", byz: "cross", lroman: "cross", german: "spear", arab: "crescent", ottoman: "crescent", china: "ball", japan: "ball", seasia: "ball", india: "ball" };
  const GROUP = {}; // firma dell'insegna → id delle liste che la condividono
  function registerLists(lists) {
    Object.keys(GROUP).forEach((k) => delete GROUP[k]);
    Object.keys(lists).map(Number).filter((n) => n > 0).sort((a, b) => a - b).forEach((id) => { const k = JSON.stringify(specFor(lists[id])); (GROUP[k] = GROUP[k] || []).push(id); });
  }
  function variantFor(L) {
    const G = root.GLYPHS; const c = G && G.cultOf ? G.cultOf(L) : "feudal";
    const k = JSON.stringify(specFor(L)); const grp = GROUP[k]; const i = grp ? grp.indexOf(L.id) : -1;
    const h = (L.id * 2654435761) >>> 0;
    // la prima lista di un gruppo resta "pulita"; le altre ricevono nastri di colore diverso, frange e puntali alternati
    const n = i >= 0 ? i : h % 7;
    return { rib: n === 0 ? -1 : (n - 1) % RIB.length, fringe: n % 2 === 1 || (h >> 3) % 3 === 0, fin: n >= 4 && n % 2 === 0 ? "ball" : FIN[c] || "spear" };
  }
  function specFor(L) {
    if (!L) return null;
    const sp = BY_ID[L.id];
    if (sp) return sp;
    const G = root.GLYPHS; const c = G && G.cultOf ? G.cultOf(L) : "feudal";
    return BY_CULT[c] || BY_CULT.feudal;
  }
  // colori principali dell'insegna (per l'alfiere sulle basette)
  function colorsFor(L) { const sp = specFor(L); if (!sp) return null; return { field: sp[1] || (sp[3] === GOLD ? BRONZE : sp[3]), em: sp[3] || GOLD, kind: sp[0] }; }
  function banner(L, h = 40, title) {
    const sp = specFor(L); if (!sp) return "";
    const w = Math.round(h * 40 / 48);
    const t = title || (L.name || "");
    return `<svg class="armyban" width="${w}" height="${h}" viewBox="0 0 40 48" role="img" aria-label="${String(t).replace(/"/g, "&quot;")}"><title>${String(t).replace(/</g, "&lt;")}</title>${draw(sp, variantFor(L))}</svg>`;
  }
  function defs() {
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="bn-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient><linearGradient id="bn-folds" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".3" stop-color="#000" stop-opacity=".13"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset=".62" stop-color="#000" stop-opacity=".12"/><stop offset=".8" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs></svg>`;
  }
  // disegno dell'insegna dentro un altro SVG (coordinate 40×48)
  const inner = (L) => { const sp = specFor(L); return sp ? draw(sp, variantFor(L)) : ""; };
  root.BANNERS = { banner, specFor, colorsFor, defs, emblem, registerLists, variantFor, inner };
})(typeof window !== "undefined" ? window : globalThis);
