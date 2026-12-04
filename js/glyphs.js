// Basette viste dall'alto, in stile miniatura dipinta (viewBox 40×20, il fronte è in alto)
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
      return "heavy";
    }
    if (t.startsWith("½")) return "mix";
    if (/elephant/.test(t)) return "eleph";
    if (/artillery/.test(t)) return "art";
    if (/war wagon/.test(t)) return "wagon";
    if (/light chariot/.test(t)) return "lchariot";
    if (/chariot/.test(t)) return "chariot";
    if (/knight on foot/.test(t)) return "heavy";
    if (/knight|cataphract/.test(t)) return "knight";
    if (/light camel/.test(t)) return "lcamel";
    if (/camel/.test(t)) return "camel";
    if (/light cavalry/.test(t)) return "lh";
    if (/cavalry/.test(t)) return "cav";
    if (/light infantry/.test(t)) return "li";
    if (/pikemen/.test(t)) return "pike";
    if (/spearmen/.test(t)) return "spear";
    if (/bowmen|crossbow|handgun|longbow/.test(t)) return "bow";
    if (/javelinmen/.test(t)) return "jav";
    if (/levy/.test(t)) return "levy";
    return "heavy";
  }

  // --- colori ---
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (c, k) => { // k>0 schiarisce, k<0 scurisce
    const [r, g, b] = hex(c); const f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
    return "#" + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const SKIN = ["#d8b08a", "#c89a72", "#b98760"], METAL = "#9a9c98", WOOD = "#8a6a42", SHAFT = "#c9b48a";
  const HORSE = ["#6b4a2f", "#8a5a35", "#3f2c1f", "#a27c56", "#5a4636", "#c8b9a0"];
  const OUT = "rgba(25,20,15,.55)";

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // --- pezzi ---
  const shadow = (x, y, rx, ry) => `<ellipse cx="${x + .35}" cy="${y + .45}" rx="${rx}" ry="${ry}" fill="rgba(0,0,0,.28)"/>`;
  // fante: spalle in tunica, testa (elmo o pelle), scudo davanti, arma
  const man = (x, y, P, o = {}) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${o.k || 1.5})">${man0(0, 0, P, o)}</g>`;
  function man0(x, y, P, o = {}) {
    const R = P.r; const tunic = o.tunic || P.tunic; const dk = mix(tunic, -.3);
    let s = `<ellipse cx=".5" cy=".7" rx="1.9" ry="1.7" fill="rgba(0,0,0,.22)"/>`;
    const w = o.weapon;
    if (w === "spear" || w === "pike") s += `<line x1=".95" y1="2.2" x2=".95" y2="${w === "pike" ? -(o.len || 6) : -3.8}" stroke="${SHAFT}" stroke-width=".28"/><path d="M.75 ${w === "pike" ? -(o.len || 6) : -3.8} l.2 -.7 l.2 .7z" fill="${METAL}"/>`;
    if (w === "jav") s += `<line x1="1.2" y1="1.4" x2="2" y2="-2.6" stroke="${SHAFT}" stroke-width=".25"/>`;
    s += `<ellipse cx="-.55" cy="1.45" rx=".45" ry=".55" fill="${dk}"/><ellipse cx=".55" cy="1.55" rx=".45" ry=".55" fill="${dk}"/>`; // piedi
    s += `<ellipse cx="-1.35" cy=".2" rx=".42" ry=".85" fill="${tunic}" stroke="${OUT}" stroke-width=".12"/><ellipse cx="1.35" cy=".1" rx=".42" ry=".85" fill="${tunic}" stroke="${OUT}" stroke-width=".12"/>`; // braccia
    s += `<ellipse cx="0" cy=".3" rx="1.25" ry="1.05" fill="${tunic}" stroke="${OUT}" stroke-width=".14"/><path d="M-1 .1 q1 .5 2 0" stroke="${dk}" stroke-width=".18" fill="none"/>`; // busto
    const helm = o.helm === false ? null : (o.helm || "#77797a");
    s += `<circle cx="0" cy="-.25" r=".72" fill="${helm || ["#3b2a1d", "#5a4030", "#2a2018"][Math.floor(R() * 3)]}" stroke="${OUT}" stroke-width=".12"/>`;
    if (helm) s += `<path d="M-.15 -.95 L-.15 .45" stroke="${P.shield}" stroke-width=".3"/><circle cx="-.25" cy="-.45" r=".2" fill="#fff" opacity=".35"/>`;
    if (o.shield === "rect") s += `<rect x="-1.85" y="-1.75" width="3.3" height="1.15" rx=".35" fill="${P.shield}" stroke="${OUT}" stroke-width=".15"/><circle cx="-.2" cy="-1.18" r=".26" fill="#c9c6b8"/>`;
    if (o.shield === "round") s += `<circle cx="-1.25" cy="-.7" r="1.15" fill="${P.shield}" stroke="${OUT}" stroke-width=".15"/><circle cx="-1.25" cy="-.7" r=".7" fill="none" stroke="${mix(P.shield, .3)}" stroke-width=".15"/><circle cx="-1.25" cy="-.7" r=".25" fill="#c9c6b8"/>`;
    if (o.shield === "small") s += `<circle cx="-1.4" cy="-.3" r=".7" fill="${P.shield}" stroke="${OUT}" stroke-width=".12"/>`;
    if (w === "bow") s += `<path d="M-1.9 -.6 Q0 -2.7 1.9 -.6" fill="none" stroke="#5a3e22" stroke-width=".38"/><line x1="-1.85" y1="-.65" x2="1.85" y2="-.65" stroke="#efe6cc" stroke-width=".1"/>`;
    return s;
  }
  // cavallo (o cammello) visto dall'alto, con cavaliere
  const horse = (x, y, P, o = {}) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${o.k || 1.35})">${horse0(0, 0, P, o)}</g>`;
  function horse0(x, y, P, o = {}) {
    const R = P.r; const coat = o.coat || HORSE[Math.floor(R() * HORSE.length)];
    const L = o.camel ? 1.15 : 1; let s = shadow(x, y + 1, 1.6, 3.6 * L);
    s += `<path d="M${x - .3} ${y + 3.8 * L} q.2 1.6 .6 2" stroke="${mix(coat, -.35)}" stroke-width=".45" fill="none"/>`; // coda
    s += `<ellipse cx="${x}" cy="${y + 1.2}" rx="1.45" ry="${2.7 * L}" fill="${coat}" stroke="${OUT}" stroke-width=".18"/>`;
    if (o.camel) s += `<ellipse cx="${x}" cy="${y + 1.4}" rx=".9" ry="1.1" fill="${mix(coat, .15)}"/>`;
    s += `<ellipse cx="${x}" cy="${y - 2.1 * L}" rx=".55" ry="${1.35 * L}" fill="${coat}" stroke="${OUT}" stroke-width=".15"/>`; // collo e testa
    s += `<line x1="${x}" y1="${y - 1.2}" x2="${x}" y2="${y - 2.8 * L}" stroke="${mix(coat, -.45)}" stroke-width=".3"/>`; // criniera
    if (o.bard) s += `<path d="M${x - 1.75} ${y - .6} h3.5 v3.7 q-1.75 1.2 -3.5 0z" fill="${P.shield}" stroke="${OUT}" stroke-width=".18"/>`;
    if (o.noRider) return s;
    // cavaliere: la stessa figura dei fanti, a cavallo
    const rider = man0(0, 0, P, { tunic: o.armour ? "#8d8f8c" : P.tunic, helm: o.helm, shield: o.shield ? "small" : null, weapon: o.bow ? "bow" : null }).replace(/^<ellipse[^>]*>/, "");
    s += `<g transform="translate(${x} ${y + .6}) scale(.85)">${rider}</g>`;
    if (o.lance) s += `<line x1="${x + 1.1}" y1="${y + 2.4}" x2="${x + 1.5}" y2="${y - 5.8}" stroke="${SHAFT}" stroke-width=".32"/><path d="M${x + 1.32} ${y - 5.8} l.2 -.8 l.2 .8z" fill="${METAL}"/>`;
    return s;
  }

  // profondità della basetta (fronte 40), come nello schema del regolamento
  const DEPTH = { li: 20, fort: 20, obst: 20, pike: 40, eleph: 40, art: 40, chariot: 40, lchariot: 40, camp: 40, wagon: 80 };
  const depthOf = (f) => DEPTH[f] || 30;

  function figures(f, P, D) {
    const R = P.r; let s = "";
    const jit = (v, a) => v + (R() - .5) * a;
    const grid = (ys, n, opt, x0 = 6, x1 = 34, j = .3) => ys.forEach((y) => { for (let i = 0; i < n; i++) s += man(jit(x0 + (x1 - x0) * i / (n - 1), j), jit(y, j), P, opt); });
    const med = P.medium;
    switch (f) {
      case "heavy": med ? grid([11.5, 22.5], 3, { shield: "round", helm: METAL, k: 2.5 }, 10, 30, .6) : grid([11, 22.5], 4, { shield: "rect", k: 2.3 }, 6.5, 33.5, .2); break;
      case "spear": med ? grid([11, 22], 3, { shield: "round", weapon: "spear", k: 2.5 }, 10, 30, .6) : grid([11, 22.5], 4, { shield: "round", weapon: "spear", k: 2.3 }, 6.5, 33.5, .2); break;
      case "pike": grid([10, 18.5, 27, 35.5], 4, { weapon: "pike", len: 3, shield: "small", k: 2 }, 7, 33, .2); break;
      case "bow": grid([11, 22], 4, { weapon: "bow", helm: false, k: 2.3 }, 6.5, 33.5, .5); break;
      case "jav": grid([11, 22], 3, { shield: "round", weapon: "jav", helm: false, k: 2.4 }, 9, 31, 1.2); break;
      case "mix": grid([10.5], 4, { shield: "rect", k: 2.3 }, 6.5, 33.5); grid([21.5], 4, { weapon: "bow", helm: false, k: 2.3 }, 6.5, 33.5, .5); break;
      case "li": s += man(jit(12, 2), jit(11, 2), P, { shield: "small", weapon: R() > .5 ? "jav" : "bow", helm: false, k: 2.6 }) + man(jit(28, 2), jit(11, 2), P, { shield: "small", weapon: R() > .5 ? "jav" : "bow", helm: false, k: 2.6 }); break;
      case "levy": [[7, 10], [16, 13], [25, 9], [33, 14], [11, 22], [21, 23], [30, 22]].forEach(([x, y]) => (s += man(jit(x, 2), jit(y, 2), P, { helm: false, tunic: R() > .5 ? P.tunic : "#b8a585", weapon: R() > .5 ? "spear" : null, k: 2.1 }))); break;
      case "cav": [8, 20, 32].forEach((x) => (s += horse(x, 13, P, { shield: true, k: 1.75 }))); break;
      case "lh": [12, 28].forEach((x) => (s += horse(jit(x, 1.5), 13, P, { helm: false, bow: R() > .4, k: 1.75 }))); break;
      case "knight": [8, 20, 32].forEach((x) => (s += horse(x, 13, P, { bard: true, armour: true, lance: true, shield: true, k: 1.75 }))); break;
      case "camel": [8, 20, 32].forEach((x) => (s += horse(x, 12.5, P, { camel: true, coat: "#c4a476", shield: true, k: 2 }))); break;
      case "lcamel": [12, 28].forEach((x) => (s += horse(jit(x, 1.5), 12.5, P, { camel: true, coat: "#c4a476", helm: false, bow: true, k: 2 }))); break;
      case "lchariot": case "chariot": {
        const hs = f === "chariot" ? [11, 17, 23, 29] : [16.5, 23.5];
        hs.forEach((x) => (s += horse(x, 11, P, { noRider: true, k: 2 })));
        s += shadow(20, 30, 7, 5) + `<line x1="20" y1="18" x2="20" y2="25" stroke="${WOOD}" stroke-width=".8"/><rect x="10.5" y="29" width="19" height="1.5" rx=".6" fill="#3a2a1a"/>`;
        s += `<rect x="14" y="25" width="12" height="9" rx="2" fill="${WOOD}" stroke="${OUT}" stroke-width=".25"/><rect x="15" y="26" width="10" height="7" rx="1.5" fill="${P.shield}"/>`;
        s += man(17.5, 29.5, P, { k: 1.7 }) + man(22.5, 29.5, P, { weapon: "bow", helm: false, k: 1.7 }); break; }
      case "eleph":
        s += `<g transform="translate(0 4) scale(1.25) translate(-4 -1)">` + `<path d="M20 3.6 q-.6 -2 .4 -3.1" stroke="#7f7f7a" stroke-width="1.1" fill="none" stroke-linecap="round"/>` + shadow(20, 10.5, 6.5, 5);
        s += `<ellipse cx="14.6" cy="6.8" rx="3.2" ry="2.3" fill="#a3a29b" stroke="${OUT}" stroke-width=".2"/><ellipse cx="25.4" cy="6.8" rx="3.2" ry="2.3" fill="#a3a29b" stroke="${OUT}" stroke-width=".2"/>`;
        s += `<ellipse cx="20" cy="11.4" rx="5.6" ry="6.6" fill="#b0afa7" stroke="${OUT}" stroke-width=".2"/><circle cx="20" cy="5.6" r="2.4" fill="#a8a79f" stroke="${OUT}" stroke-width=".2"/>`;
        s += `<path d="M18.6 3.9 l-1.1 -1.4 M21.4 3.9 l1.1 -1.4" stroke="#f3eee0" stroke-width=".5" stroke-linecap="round"/>`;
        s += `<rect x="16.6" y="9.4" width="6.8" height="6.4" rx=".8" fill="${WOOD}" stroke="${OUT}" stroke-width=".2"/><rect x="17.3" y="10.1" width="5.4" height="5" fill="${P.shield}"/>`;
        s += `<circle cx="20" cy="7.6" r=".65" fill="${SKIN[2]}"/><circle cx="18.9" cy="12.6" r=".6" fill="${METAL}"/><circle cx="21.1" cy="12.6" r=".6" fill="${METAL}"/></g>`;
        s += man(6, 10, P, { shield: "small", weapon: "jav", helm: false, k: 2 }) + man(34, 30, P, { shield: "small", weapon: "jav", helm: false, k: 2 }); break;
      case "art":
        s += `<g transform="translate(-6 4) scale(1.3)">` + shadow(20, 9, 5, 4) + `<path d="M13 5.5 Q20 2.2 27 5.5" fill="none" stroke="${WOOD}" stroke-width=".9"/><line x1="13" y1="5.5" x2="27" y2="5.5" stroke="#e6dcc4" stroke-width=".2"/>`;
        s += `<rect x="18.9" y="3" width="2.2" height="13" rx=".4" fill="${WOOD}" stroke="${OUT}" stroke-width=".2"/><rect x="16" y="12" width="8" height="2.2" rx=".4" fill="${mix(WOOD, -.2)}"/><circle cx="20" cy="13.1" r="1" fill="#4a3826"/></g>`;
        s += man(9, 30, P, { helm: false, k: 2 }) + man(31, 30, P, { k: 2 }) + man(33, 14, P, { helm: false, k: 2 }); break;
      case "wagon":
        s += shadow(20, 44, 13, 30) + `<rect x="7" y="12" width="26" height="60" rx="1.5" fill="${WOOD}" stroke="${OUT}" stroke-width=".3"/>`;
        for (let y = 15; y < 72; y += 4) s += `<line x1="7" y1="${y}" x2="33" y2="${y}" stroke="${mix(WOOD, -.25)}" stroke-width=".35"/>`;
        s += `<rect x="7" y="12" width="26" height="2" fill="${P.shield}"/><rect x="7" y="70" width="26" height="2" fill="${P.shield}"/>`;
        s += [[14, 24], [26, 30], [14, 40], [26, 48], [14, 58]].map(([x, y], i) => man(x, y, P, { weapon: i % 2 ? "bow" : "spear", helm: false, k: 2 })).join("");
        s += [16.5, 23.5].map((x) => horse(x, 76, P, { noRider: true, k: 1.1 })).join(""); break;
      case "fort":
        s += `<rect x="1.5" y="11" width="37" height="5" fill="#9c8457" opacity=".6"/>`;
        for (let x = 2.4; x < 38; x += 1.8) s += `<rect x="${x - .7}" y="${jit(6, .6)}" width="1.4" height="7" rx=".6" fill="${mix(WOOD, (R() - .5) * .3)}" stroke="${OUT}" stroke-width=".15"/><circle cx="${x}" cy="6.5" r=".45" fill="#e3cf9f"/>`;
        break;
      case "obst":
        for (let x = 5; x < 38; x += 5.5) { const y = jit(11, 3); s += `<path d="M${x - 2} ${y + 2} L${x + 1.5} ${y - 2.5} M${x + 2} ${y + 2} L${x - 1.5} ${y - 2.5} M${x} ${y + 2.5} L${x} ${y - 3}" stroke="${WOOD}" stroke-width=".8" stroke-linecap="round"/>`; }
        break;
      case "camp":
        [[10, 12, P.shield], [26, 10, "#efe6d0"], [12, 28, "#efe6d0"], [29, 28, P.shield]].forEach(([x, y, c]) => {
          s += shadow(x, y, 5, 4) + `<path d="M${x - 5} ${y + 4} L${x} ${y - 4} L${x + 5} ${y + 4} Z" fill="${c}" stroke="${OUT}" stroke-width=".25"/><path d="M${x} ${y - 4} L${x} ${y + 4}" stroke="${mix(c, -.3)}" stroke-width=".35"/>`;
        });
        s += `<circle cx="20" cy="20" r="1.5" fill="#e0782c"/><circle cx="20" cy="20" r=".7" fill="#ffd27a"/>`; break;
    }
    return s;
  }

  // basetta color sabbia come nel regolamento, triangolo nero sul fronte; l'altezza segue la profondità reale
  function glyph(it, color, w = 34, h, title) {
    const f = family(it), D = depthOf(f);
    const c = color || "#8a8f84";
    const seedStr = f + "|" + ((it && it.troop) || "") + "|" + ((it && it.label) || "");
    let seed = 7; for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const P = { r: rng(seed), tunic: c, shield: mix(c, -.35), medium: /^medium/i.test((it && it.type) || "") };
    const small = w <= 34; const H = small ? (h || w / 2) : Math.round(w * D / 40);
    return `<svg class="glyph${small ? " sm" : ""}" width="${small ? Math.round(Math.min(w, H * 40 / D)) : w}" height="${H}" viewBox="0 0 40 ${D}" role="img" aria-label="${title || f}">${title ? `<title>${title}</title>` : ""}` +
      `<rect x=".35" y=".35" width="39.3" height="${D - .7}" fill="url(#gl-sand)" stroke="#3a3020" stroke-width=".7"/>` +
      figures(f, P, D) +
      `<path d="M18 3.6 L20 .9 L22 3.6 Z" fill="#111"/>` +
      `<rect x=".35" y=".35" width="39.3" height="${D - .7}" fill="url(#gl-sheen)"/></svg>`;
  }

  // gradienti e trame condivisi (inseriti una volta nel documento)
  function defs() {
    const speck = (cols, n, seed) => { const R = rng(seed); let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${(R() * 12).toFixed(2)}" cy="${(R() * 12).toFixed(2)}" r="${(.2 + R() * .35).toFixed(2)}" fill="${cols[i % cols.length]}"/>`; return s; };
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="gl-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
      <pattern id="gl-sand" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#dcc157"/>${speck(["#e6cd6a", "#cdb04a", "#e9d47c", "#c9ab44"], 18, 11)}</pattern>
    </defs></svg>`;
  }
  root.GLYPHS = { glyph, family, depthOf, defs, CORPS, ALLY };
})(typeof window !== "undefined" ? window : globalThis);
