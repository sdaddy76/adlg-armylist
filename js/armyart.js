/* Illustrazione di ogni esercito (SVG disegnato dal sito) e colori della pagina presi dall'esercito.
   cover(L, opts) → scena con paesaggio del terreno della lista, le truppe tipiche viste controluce e gli stendardi
   theme(L)       → { acc, acc2, soft } colori per la pagina (accento leggibile con testo bianco) */
(function (root) {
  "use strict";
  const hex = (c) => { const n = parseInt(String(c || "#777777").slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const toHex = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * k)); };
  const lum = (c) => { const [r, g, b] = hex(c).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
  const pale = (c) => !c || lum(c) > .55;
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // colori dell'esercito dallo stendardo
  function colors(L) {
    const B = root.BANNERS && root.BANNERS.specFor(L); const S = root.GLYPHS && root.GLYPHS.styleFor ? root.GLYPHS.styleFor(L) : null;
    const field = B && B[1], em = B && B[3];
    const main = !pale(field) ? field : !pale(em) && em !== "#d9b13a" ? em : (S && S.tunic) || "#7a1f1f";
    const second = main === field ? (em || "#d9b13a") : (field || "#d9b13a");
    return { main, second };
  }
  // accento della pagina: abbastanza scuro da reggere il testo bianco
  function theme(L) {
    if (!L) return null;
    const { main, second } = colors(L);
    let acc = main; let i = 0; while (lum(acc) > .085 && i++ < 20) acc = mix(acc, "#000000", .12);
    return { acc, acc2: second, soft: mix(main, "#fffdf8", .88) };
  }

  // ---------- paesaggio dal terreno della lista ----------
  const LAND = {
    Deserto: { sky: ["#f2c27a", "#fbe7bd"], far: "#d9a65e", near: "#c88d45", ground: "#e0b46c" },
    Steppa: { sky: ["#9cc3d8", "#e9eedc"], far: "#b9b77a", near: "#9a9a5a", ground: "#c2bd7c" },
    Foresta: { sky: ["#8fb0bf", "#dfe7dc"], far: "#3e5e44", near: "#2d4a33", ground: "#6f8a4e" },
    Montagna: { sky: ["#87aed0", "#e3ecf0"], far: "#8b93a0", near: "#6b6f68", ground: "#8f9a62" },
    Pianura: { sky: ["#9cc0dc", "#eef2e2"], far: "#93a866", near: "#7a9450", ground: "#9fb06a" },
  };
  function landOf(L) { const t = (L && L.terrain || []).map((x) => String(x).split(" ")[0]); const k = t.find((x) => x !== "Pianura" && LAND[x]) || "Pianura"; return [k, LAND[k]]; }
  function horizon(kind, C, W, R) {
    let s = "";
    if (kind === "Montagna") {
      let d = `M0 112`; for (let x = 0; x <= W; x += 60) { const h = 40 + R() * 45; d += ` L${x + 30} ${112 - h} L${x + 60} ${112 - R() * 20}`; }
      s += `<path d="${d} L${W} 140 L0 140z" fill="${C.far}"/>`;
      for (let x = 0; x <= W; x += 60) { const h = 40 + R() * 45; if (h > 62) s += `<path d="M${x + 30 - 9} ${112 - h + 12} L${x + 30} ${112 - h} L${x + 39} ${112 - h + 12}z" fill="#f4f5f2" opacity=".85"/>`; }
    } else if (kind === "Foresta") {
      s += `<rect x="0" y="100" width="${W}" height="40" fill="${C.far}"/>`;
      for (let x = -10; x < W + 10; x += 9 + R() * 6) { const h = 18 + R() * 22; s += `<path d="M${x} 106 L${x + 6} ${106 - h} L${x + 12} 106z" fill="${mix(C.far, "#000000", R() * .25)}"/>`; }
    } else if (kind === "Deserto") {
      s += `<path d="M0 118 Q${W * .2} 92 ${W * .42} 112 T${W * .8} 104 T${W} 112 V140 H0z" fill="${C.far}"/>`;
      s += `<path d="M0 128 Q${W * .3} 108 ${W * .6} 126 T${W} 120 V140 H0z" fill="${C.near}" opacity=".7"/>`;
    } else if (kind === "Steppa") {
      s += `<path d="M0 116 Q${W * .5} 108 ${W} 116 V140 H0z" fill="${C.far}"/>`;
    } else {
      s += `<path d="M0 116 Q${W * .15} 96 ${W * .35} 110 T${W * .7} 104 T${W} 108 V140 H0z" fill="${C.far}"/>`;
    }
    return s;
  }

  // ---------- truppe viste controluce ----------
  const INK = "#2a241c";
  const man = (x, y, k, c, o = {}) => {
    let s = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})">`;
    if (o.spear) s += `<line x1="4" y1="-30" x2="4" y2="2" stroke="${INK}" stroke-width="1.1"/><path d="M3 -30 L4 -35 L5 -30z" fill="${INK}"/>`;
    if (o.pike) s += `<line x1="4" y1="-46" x2="4" y2="2" stroke="${INK}" stroke-width="1"/>`;
    if (o.bow) s += `<path d="M5 -24 Q11 -16 5 -8" fill="none" stroke="${INK}" stroke-width="1.1"/>`;
    s += `<circle cx="0" cy="-23" r="3.4" fill="${INK}"/><path d="M-4 -19 Q0 -21 4 -19 L5 -6 L3 2 H1 L0 -5 L-1 2 H-3 L-5 -6z" fill="${INK}"/>`;
    if (o.shield) s += `<ellipse cx="-3.5" cy="-11" rx="${o.big ? 4.6 : 3.4}" ry="${o.big ? 6 : 4}" fill="${c}" stroke="${INK}" stroke-width=".8"/>`;
    return s + "</g>";
  };
  const rider = (x, y, k, c, o = {}) => {
    let s = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})">`;
    s += `<path d="M-13 -12 Q-14 -20 -4 -20 L9 -20 Q13 -26 15 -30 L19 -29 L18 -24 Q16 -18 13 -14 L12 -10 L13 1 H11 L9 -8 L-6 -9 L-8 1 H-10 L-10 -8 Q-14 -6 -16 -2 L-15 -10z" fill="${INK}"/>`;
    s += `<path d="M-2 -21 Q0 -29 1 -33 L5 -33 L5 -24 Q4 -20 2 -19z" fill="${INK}"/><circle cx="3" cy="-36" r="3" fill="${INK}"/>`;
    if (o.lance) s += `<line x1="-4" y1="-22" x2="24" y2="-44" stroke="${INK}" stroke-width="1"/>`;
    if (o.bow) s += `<path d="M7 -38 Q12 -31 7 -24" fill="none" stroke="${INK}" stroke-width="1"/>`;
    s += `<path d="M-2 -30 L4 -30 L4 -24 L-2 -24z" fill="${c}"/>`;
    if (o.camel) s += `<ellipse cx="-2" cy="-23" rx="5" ry="4" fill="${INK}"/>`;
    return s + "</g>";
  };
  const elephant = (x, y, k, c) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})"><path d="M-18 -10 Q-20 -30 -4 -32 Q12 -33 16 -22 Q20 -18 21 -8 Q22 2 18 4 L16 -6 Q15 -2 14 1 H10 L9 -8 L-8 -8 L-9 1 H-13 L-14 -8 Q-18 -6 -18 -10z" fill="${INK}"/><rect x="-10" y="-40" width="16" height="9" rx="2" fill="${c}" stroke="${INK}" stroke-width="1"/><line x1="-2" y1="-40" x2="-2" y2="-52" stroke="${INK}" stroke-width="1"/></g>`;
  const chariot = (x, y, k, c) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})">${rider(14, 0, 1, c).replace(/<path d="M-2 -21[^>]*\/><circle[^>]*\/>/, "").replace(/<path d="M-2 -30[^>]*\/>/, "")}<rect x="-16" y="-16" width="13" height="9" fill="${c}" stroke="${INK}" stroke-width="1"/><circle cx="-10" cy="-5" r="6" fill="none" stroke="${INK}" stroke-width="1.6"/><line x1="-3" y1="-9" x2="6" y2="-12" stroke="${INK}" stroke-width="1.2"/><circle cx="-10" cy="-21" r="3" fill="${INK}"/></g>`;

  function troops(L, W, R, col) {
    const m = root.ADLG_KIND && root.ADLG_KIND.armyMix ? root.ADLG_KIND.armyMix(L) : null;
    const pick = () => { if (!m) return "mi"; let r = R(), acc = 0; for (const k of ["lh", "cv", "kn", "ch", "el", "hi", "mi", "lv", "sh", "li"]) { acc += m[k] || 0; if (r <= acc) return k; } return "mi"; };
    const draw = (g, x, y, k, c) => {
      if (g === "el") return elephant(x, y, k * 1.15, c);
      if (g === "ch") return chariot(x, y, k, c);
      if (g === "kn") return rider(x, y, k, c, { lance: true });
      if (g === "cv") return rider(x, y, k, c, { lance: R() > .5, bow: R() > .7, camel: /camel/i.test(L.name_en || "") && R() > .5 });
      if (g === "lh") return rider(x, y, k * .9, c, { bow: true });
      if (g === "hi") return man(x, y, k, c, { spear: true, shield: true, big: true, pike: (m && m._shock < 0) });
      if (g === "sh") return man(x, y, k, c, { bow: true });
      if (g === "li") return man(x, y, k * .92, c, { bow: R() > .5 });
      return man(x, y, k, c, { spear: R() > .3, shield: true });
    };
    let back = "", front = "";
    for (let x = 18; x < W - 10; x += 26 + R() * 16) back += draw(pick(), x, 140 + R() * 3, .72, col.second);
    for (let x = 14; x < W; x += 42 + R() * 24) front += draw(pick(), x, 172 + R() * 4, 1.3, col.main);
    return `<g opacity=".55">${back}</g>${front}`;
  }

  function cover(L, opts = {}) {
    if (!L) return "";
    const W = 1200, H = 180, R = rng(L.id * 977 + 31); const [kind, C] = landOf(L); const col = colors(L);
    const id = "cv" + L.id + "-" + Math.floor(R() * 1e6);
    const sunX = 60 + R() * (W - 120), sunY = 26 + R() * 30;
    let s = `<svg class="armycover" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${String(opts.title || L.name || "").replace(/"/g, "&quot;")}">`;
    s += `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky[0]}"/><stop offset="1" stop-color="${C.sky[1]}"/></linearGradient>`;
    s += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient></defs>`;
    s += `<rect width="${W}" height="${H}" fill="url(#${id}s)"/><circle cx="${sunX}" cy="${sunY}" r="16" fill="#fff6d8" opacity=".85"/>`;
    for (let i = 0; i < 3; i++) { const cx = R() * W, cy = 18 + R() * 40; s += `<ellipse cx="${cx}" cy="${cy}" rx="${30 + R() * 30}" ry="${5 + R() * 4}" fill="#fff" opacity=".45"/>`; }
    s += horizon(kind, C, W, R);
    s += `<rect x="0" y="128" width="${W}" height="${H - 128}" fill="${C.ground}"/>`;
    s += troops(L, W, R, col);
    // stendardi dell'esercito sopra le truppe
    if (root.BANNERS && root.BANNERS.inner) {
      const b = root.BANNERS.inner(L); [[W * .1, 70, 1.3], [W * .34, 60, 1.5], [W * .5, 50, 1.75], [W * .66, 60, 1.5], [W * .9, 70, 1.3]].forEach(([x, y, k]) => { s += `<g transform="translate(${(x - 20 * k).toFixed(1)} ${y}) scale(${k})">${b}</g>`; });
    }
    s += `<rect width="${W}" height="${H}" fill="url(#${id}f)"/>`;
    s += `<rect x="0" y="${H - 5}" width="${W / 2}" height="5" fill="${col.main}"/><rect x="${W / 2}" y="${H - 5}" width="${W / 2}" height="5" fill="${col.second}"/>`;
    return s + "</svg>";
  }
  root.ARMYART = { cover, theme, colors };
})(typeof window !== "undefined" ? window : globalThis);
