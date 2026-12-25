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
    if (/war wagon/.test(t)) return "wagon"; // anche «War wagon artillery»: carro da guerra 40 × 80
    if (/artillery/.test(t)) return "art";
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


  // ---------- aspetto per esercito: ogni cultura ha colori, scudi ed elmi propri ----------
  // tunic/alt = vesti, shield = scudo, pat = decorazione, big = forma dello scudo grande,
  // helm = copricapo delle truppe con armatura, head = copricapo dei leggeri, skin/hair = incarnato e capelli
  const STYLES = {
    meso:   { tunic: "#a8432f", alt: "#2f4f7a", shield: "#b89a5e", pat: "rim", big: "round", helm: "cone", metal: "#9c7a3c", head: "hair", hair: "#2a1d14" },
    egypt:  { tunic: "#ece3cc", alt: "#c2a24a", shield: "#7a4a2a", pat: "hide", big: "tall", helm: "cloth", metal: "#3b5a9a", head: "cloth", skin: ["#b98760", "#a8774f"], hair: "#1d1410" },
    africa: { tunic: "#d7b98a", alt: "#7a2f22", shield: "#8a5a2e", pat: "hide", big: "oval", helm: "hair", head: "hair", skin: ["#6b4a32", "#5a3d28", "#7a5638"], hair: "#151010" },
    levant: { tunic: "#7a3b5e", alt: "#c9a14a", shield: "#a37a42", pat: "rim", big: "round", helm: "bronze", metal: "#a37a3a", head: "hair", hair: "#2a1d14" },
    greek:  { tunic: "#a8302a", alt: "#e6dcc4", shield: "#b5852e", pat: "blazon", big: "round", helm: "bronze", metal: "#a9803a", crest: "#a8302a", head: "hair", hair: "#3b2a1d" },
    maced:  { tunic: "#8e2f3a", alt: "#e8d9a8", shield: "#c09a3e", pat: "sun", big: "round", helm: "bronze", metal: "#b08a3a", crest: "#f2ead2", head: "hair", hair: "#3b2a1d" },
    italic: { tunic: "#a54b2a", alt: "#e6dcc4", shield: "#b88a3a", pat: "rim", big: "oval", helm: "bronze", metal: "#a9803a", crest: "#2a2a2a", head: "hair", hair: "#2a1d14" },
    carth:  { tunic: "#6b2f6e", alt: "#e8dcc0", shield: "#c0a060", pat: "sun", big: "round", helm: "bronze", metal: "#b08a3a", head: "hair", skin: ["#b98760", "#c89a72"], hair: "#1d1410" },
    roman:  { tunic: "#a3262c", alt: "#e2c25a", shield: "#a8202a", pat: "wings", big: "rect", helm: "metal", metal: "#8f918d", crest: "#a3262c", head: "hair", hair: "#2a1d14" },
    lroman: { tunic: "#e4ddc8", alt: "#5b2f6e", shield: "#6b2f6e", pat: "ring", big: "oval", helm: "metal", metal: "#8f918d", head: "hair", hair: "#2a1d14" },
    celt:   { tunic: "#5a7a3a", alt: "#a8642a", shield: "#3f6a8a", pat: "spine", big: "oval", helm: "hair", head: "hair", hair: "#b8742e" },
    german: { tunic: "#5a6a7a", alt: "#8a6a42", shield: "#a8302a", pat: "quarters", big: "round", helm: "metal", metal: "#7f817e", head: "hair", hair: "#c9a25a" },
    iberia: { tunic: "#ece4d0", alt: "#6b2f5e", shield: "#8a5a2e", pat: "rim", big: "oval", helm: "metal", metal: "#8a7a5a", head: "hair", hair: "#1d1410" },
    thrace: { tunic: "#7a5a3a", alt: "#b8862e", shield: "#7a3a2a", pat: "rim", big: "crescent", helm: "cap", metal: "#a37a3a", head: "cap", hair: "#3b2a1d" },
    persia: { tunic: "#5c3a7a", alt: "#d0a03a", shield: "#c0a060", pat: "wicker", big: "crescent", helm: "tiara", metal: "#c9b48a", head: "tiara", hair: "#1d1410" },
    steppe: { tunic: "#8a6a3e", alt: "#3f5a6a", shield: "#6b3a2a", pat: "rim", big: "round", helm: "cap", metal: "#5a4030", head: "cap", hair: "#1d1410" },
    arab:   { tunic: "#ece6d4", alt: "#2f6a4a", shield: "#9a5a2e", pat: "boss", big: "round", helm: "turban", metal: "#f2ecdc", head: "turban", skin: ["#b98760", "#c89a72"], hair: "#1d1410" },
    ottoman:{ tunic: "#8a1f2a", alt: "#e8d9a8", shield: "#c9a040", pat: "sun", big: "round", helm: "turban", metal: "#f4efe2", head: "turban", hair: "#1d1410" },
    india:  { tunic: "#efe6d0", alt: "#d9822b", shield: "#8a5a2e", pat: "boss", big: "round", helm: "turban", metal: "#d9822b", head: "turban", skin: ["#a8774f", "#946640"], hair: "#151010" },
    china:  { tunic: "#7a1e1e", alt: "#2a2a2a", shield: "#3a2a24", pat: "tiger", big: "rect", helm: "metal", metal: "#3a2a24", head: "hair", skin: ["#d8b08a", "#caa078"], hair: "#151010" },
    japan:  { tunic: "#2f3f6a", alt: "#a8302a", shield: "#6b5a3a", pat: "rim", big: "rect", helm: "metal", metal: "#2a2a2a", head: "hair", skin: ["#d8b08a", "#caa078"], hair: "#151010" },
    seasia: { tunic: "#d9a03a", alt: "#7a2f22", shield: "#6b4a2e", pat: "boss", big: "round", helm: "hair", head: "hair", skin: ["#a8774f", "#946640"], hair: "#151010" },
    feudal: { tunic: null, alt: null, shield: null, pat: "heraldry", big: "kite", helm: "metal", metal: "#8f918d", head: "hair", hair: "#5a4030" },
    late:   { tunic: null, alt: null, shield: null, pat: "heraldry", big: "heater", helm: "metal", metal: "#9a9c98", head: "hair", hair: "#5a4030" },
    byz:    { tunic: "#7a2030", alt: "#d9b13a", shield: "#1f4f9a", pat: "ring", big: "kite", helm: "metal", metal: "#8f918d", head: "hair", hair: "#2a1d14" },
    americas:{ tunic: "#efe4cc", alt: "#2a8a8a", shield: "#d9a03a", pat: "feather", big: "round", helm: "feather", metal: "#2a8a8a", head: "feather", skin: ["#a8774f", "#946640"], hair: "#151010" },
  };
  // cultura di ogni lista dal suo nome (inglese) e dal numero
  const CULT = [
    [/olmec|maya|zapotec|toltec|chinantec|tarascan|aztec|texcala|inca|chanca|mochica|tupi|mapuche|chichimec|pueblo|north american|mound|polynesian/i, "americas"],
    [/ottoman/i, "ottoman"],
    [/^feudal|frankish cyprus|medieval cyprus|astur|navarr|catalan company/i, "feudal"],
    [/medieval german/i, "late"],
    [/graeco-bactrian/i, "maced"],
    [/byzantine|patrician roman|britto-roman|late imperial roman|besieged/i, "lroman"],
    [/roman|slave revolt/i, "roman"],
    [/egyptian(?!.*(arab|fatimid|ayyubid|tulunid))|hyksos/i, "egypt"],
    [/tulunid|fatimid|ayyubid|mamluk|arab|bedouin|moors|berber|tuareg|granadine|taifa kingdoms|^syrian$|kurdish|andalusian|dailami/i, "arab"],
    [/nubian|kushite|meroitic|axum|blemmyes|beja|sahelian|african kingdom|libyan/i, "africa"],
    [/sumer|akkad|amorite|elamite|assyrian|babylonian|kassite|oman and gulf|assyrian/i, "meso"],
    [/hittite|hurri|syria|canaan|hebrew|sea peoples|philistine|aramaean|urartu|phrygian|lydian|lycian|cyprus|judaean|palmyran|phoenician/i, "levant"],
    [/medes|achaemenid|parthian|sassanid|armenian|cappadocian|commagene|islamic persian|khurasan|ghaznavid|ghurid|khwarazm|jalayirid|timurid|sogdian|kushan|bactrian|pontic|mithridatic|georgian/i, "persia"],
    [/alexander|macedonian|successor|seleucid|ptolemaic|pyrrhic|pergamon|bithynian|bosporan|hellenistic|graeco/i, "maced"],
    [/greek|mycenaean|syracusan/i, "greek"],
    [/carthagin|numidian/i, "carth"],
    [/italic|etruscan|campanian/i, "italic"],
    [/spanish(?=$)|ancient spanish/i, "iberia"],
    [/thracian|illyrian|dacian/i, "thrace"],
    [/celts|gallic|galatian|british|caledonian|scots-irish|pictish|irish|welsh|breton|scots$|scots isles/i, "celt"],
    [/scythian|sarmatian|\balan|huns|hephthalite|xiongnu|xianbei|\bavar|bulgar$|khazar|magyar|pecheneg|cuman|mongol|turkish|turkoman|seljuk|golden horde|khitan|jurchen|qara|shatuo|qiang|tibetan/i, "steppe"],
    [/german|visigoth|vandal|ostrogoth|gepid|franks|saxon|lombard|merovingian|carolingian|later franks|viking|slav|rus$|serbo|anglo-saxon|astur|prussian/i, "german"],
    [/indus|vedic|indian|delhi|vijayanagar/i, "india"],
    [/japanese|samurai|korean|goryeo|emishi/i, "japan"],
    [/chinese|shang|zhou|warring|han |nanzhao|xi xia|song|ming|yuan|sui|tang/i, "china"],
    [/vietnam|burmese|khmer|siam|indonesian/i, "seasia"],
    [/swiss|condottieri|hundred years|burgund|low countries|ordonnance|wars of the roses|free company|hussite|catalan|order of st john|medieval|muscovite|lithuanian|navarre|albanian|vlach|serbian empire|second bulgarian/i, "late"],
  ];
  const cultOf = (L) => { const n = (L && (L.name_en || L.name)) || ""; for (const [re, k] of CULT) if (re.test(n)) return k; return "feudal"; };
  // figure tipiche di alcune culture, per famiglia di truppa (cappello, arma, contrassegni)
  // foot = tutte le fanterie in ordine chiuso
  const CULTFIG = {
    ottoman: { foot: { hat: "bork" }, bow: { hat: "bork" }, jav: { hat: "bork" }, li: { hat: "bork" }, cav: { hat: "sipahi" }, knight: { hat: "sipahi" }, lh: { hat: "turban" } },
    japan: { foot: { hat: "kabuto", sashi: true }, bow: { hat: "kabuto", sashi: true }, cav: { hat: "kabuto", sashi: true }, knight: { hat: "kabuto", sashi: true } },
    steppe: { lh: { hat: "fur" }, cav: { hat: "fur" }, li: { hat: "fur" }, bow: { hat: "fur" } },
    thrace: { foot: { hat: "phrygian" }, jav: { hat: "phrygian" }, li: { hat: "phrygian" } },
    celt: { jav: { hat: "limed" }, li: { hat: "limed" }, foot: { hat: "limed" } },
    roman: { heavy: { weapon: "jav" } },
    arab: { cav: { hat: "sipahi" }, lh: { hat: "turban" } },
    americas: { foot: { mark: "spots" } },
    egypt: { bow: { hat: "cloth" } },
  };
  const MARK_BY_ID = { 231: ["cross", "#f2eee2", "#b3261e"], 220: ["cross", "#222", "#f2eee2"], 253: ["cross", "#222", "#f2eee2"], 195: ["cross", "#b3261e", "#f2eee2"], 196: ["cross", "#b3261e", "#f2eee2"], 263: ["cross", "#f2eee2", "#b3261e"], 236: ["cross", "#b3261e", "#f2eee2"], 242: ["saltire", "#b3261e", "#f2eee2"], 246: ["saltire", "#b3261e", "#f2eee2"], 255: ["chalice", "#b3261e", "#2a2a2a"] };
  const HER = ["#b3261e", "#1f4f9a", "#2f6b3a", "#d9b13a", "#f2eee2", "#2a2a2a", "#6b2f6e"];
  const STY = {};
  const blend = (a, b, k) => { const x = hex(a), y = hex(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
  // emblemi dello stendardo che si leggono anche in piccolo sugli scudi
  const DEVICE = new Set(["eagle", "eagle2", "raven", "lion", "dragon", "boar", "wolf", "falcon", "fleur", "tanit", "tower", "trident", "axe", "anchor", "cross", "fullcross", "saltire", "nordic", "crescent", "crescentstar", "crescentdisc", "sun", "star8", "disc", "triskele", "chakra", "tomoe", "hinomaru", "rose", "rings3", "chirho", "lions3", "fleurs3", "lilies", "jerus", "chequy"]);
  // aspetto di una lista: cultura + piccola variazione propria dell'esercito (così due liste vicine non sono identiche)
  function styleFor(L) {
    if (!L) return null; if (STY[L.id]) return STY[L.id];
    const base = STYLES[cultOf(L)] || STYLES.feudal; const R = rng(L.id * 7919 + 13); const st = { ...base, key: cultOf(L) };
    if (base.pat === "heraldry") { // colori araldici propri di ogni esercito
      const a = HER[Math.floor(R() * HER.length)]; let b = HER[Math.floor(R() * HER.length)]; if (b === a) b = HER[(HER.indexOf(a) + 3) % HER.length];
      st.tunic = a === "#f2eee2" ? b : a; st.alt = b; st.shield = a; st.her = ["cross", "pale", "chevron", "fess", "quarters", "bend"][Math.floor(R() * 6)];
    } else {
      const sh = (R() - .5) * .3; st.tunic = mix(base.tunic, sh); st.shield = mix(base.shield, (R() - .5) * .25);
      if (R() > .65) st.pat = ["rim", "boss", base.pat, "stripe"][Math.floor(R() * 4)];
    }
    // colori e insegna dell'esercito: vesti e scudi riprendono lo stendardo, lo scudo grande porta il suo emblema
    const B = root.BANNERS && root.BANNERS.specFor ? root.BANNERS.specFor(L) : null;
    if (B) {
      const [, field, em, ec] = B; const pale = (c) => !c || /^#(f2eee2|e9e6dc|efe6d0)$/i.test(c);
      const main = !pale(field) ? field : !pale(ec) && ec !== "#d9b13a" ? ec : null;
      if (main && base.pat !== "heraldry") st.tunic = blend(st.tunic || main, main, .6);
      else if (main) st.tunic = main;
      if (main) st.alt = pale(field) ? (ec || st.alt) : (ec || st.alt);
      if (DEVICE.has(em) && st.big && st.big !== "crescent") { st.pat = "device"; st.dev = em; st.devC = ec || "#d9b13a"; st.shield = pale(field) ? (field || "#efe6d0") : field || st.shield; st.devAlt = B[4]; }
      else if (main) st.shield = blend(st.shield || main, main, .5);
    }
    const mk = MARK_BY_ID[L.id]; if (mk) { st.mark = mk[0]; st.markC = mk[1]; st.tunic = mk[2]; }
    return (STY[L.id] = st);
  }

  // --- pezzi ---
  const shadow = (x, y, rx, ry) => `<ellipse cx="${x + .35}" cy="${y + .45}" rx="${rx}" ry="${ry}" fill="rgba(0,0,0,.28)"/>`;
  // fante: spalle in tunica, testa (elmo o pelle), scudo davanti, arma
  const manX = (x, y, P, o = {}) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${o.k || 1.5})">${man0(0, 0, P, o)}</g>`;
  function man0(x, y, P, o = {}) {
    const R = P.r; const tunic = o.tunic || (P.alt && P.her == null && R() > .78 ? P.alt : P.tunic); const dk = mix(tunic, -.3);
    let s = `<ellipse cx=".5" cy=".7" rx="1.9" ry="1.7" fill="rgba(0,0,0,.22)"/>`;
    const w = o.weapon;
    if (w === "spear" || w === "pike") s += `<line x1=".95" y1="2.2" x2=".95" y2="${w === "pike" ? -(o.len || 6) : -3.8}" stroke="${SHAFT}" stroke-width=".28"/><path d="M.75 ${w === "pike" ? -(o.len || 6) : -3.8} l.2 -.7 l.2 .7z" fill="${METAL}"/>`;
    if (w === "jav") s += `<line x1="1.2" y1="1.4" x2="2" y2="-2.6" stroke="${SHAFT}" stroke-width=".25"/>`;
    if (w === "gun") s += `<line x1=".9" y1="1.6" x2=".9" y2="-3.2" stroke="#3a2a1a" stroke-width=".42"/><line x1=".9" y1="-1.2" x2=".9" y2="-3.3" stroke="#555" stroke-width=".3"/>`;
    if (o.sashi && P.ban) s += `<line x1="-.2" y1=".6" x2="-.2" y2="4.2" stroke="${SHAFT}" stroke-width=".2"/><rect x="-.15" y="1.7" width="1.5" height="2.5" fill="${P.ban.field}" stroke="${OUT}" stroke-width=".1"/><circle cx=".6" cy="2.9" r=".45" fill="${P.ban.em}"/>`; // sashimono sulla schiena
    s += `<ellipse cx="-.55" cy="1.45" rx=".45" ry=".55" fill="${dk}"/><ellipse cx=".55" cy="1.55" rx=".45" ry=".55" fill="${dk}"/>`; // piedi
    s += `<ellipse cx="-1.35" cy=".2" rx=".42" ry=".85" fill="${tunic}" stroke="${OUT}" stroke-width=".12"/><ellipse cx="1.35" cy=".1" rx=".42" ry=".85" fill="${tunic}" stroke="${OUT}" stroke-width=".12"/>`; // braccia
    s += `<ellipse cx="0" cy=".3" rx="1.25" ry="1.05" fill="${tunic}" stroke="${OUT}" stroke-width=".14"/><path d="M-1 .1 q1 .5 2 0" stroke="${dk}" stroke-width=".18" fill="none"/>`; // busto
    const mark = o.mark || P.mark, mc = P.markC || "#f2eee2";
    if (mark === "cross") s += `<path d="M0 -.45V1.2M-.75 .35H.75" stroke="${mc}" stroke-width=".32"/>`;
    else if (mark === "saltire") s += `<path d="M-.6 -.3L.6 1M.6 -.3L-.6 1" stroke="${mc}" stroke-width=".3"/>`;
    else if (mark === "chalice") s += `<path d="M-.45 -.1h.9q0 .6-.45 .7v.5h-.0z" fill="${mc}"/>`;
    else if (mark === "spots") s += [[-.6, 0], [.5, -.1], [0, .7], [-.3, .5], [.7, .6]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r=".16" fill="#3a2a1a"/>`).join("");
    s += headOf(o.hat || (o.helm === false ? (P.head || "hair") : (o.helm && o.helm !== true ? "color:" + o.helm : (P.helm || "metal"))), P, R);
    if (o.shield) s += shieldOf(o.shield === "small" ? "small" : (P.big && o.shield !== "small" ? P.big : o.shield), P);
    if (w === "bow") s += `<path d="M-1.9 -.6 Q0 -2.7 1.9 -.6" fill="none" stroke="#5a3e22" stroke-width=".38"/><line x1="-1.85" y1="-.65" x2="1.85" y2="-.65" stroke="#efe6cc" stroke-width=".1"/>`;
    return s;
  }

  // scudo: forma + decorazione dell'esercito
  function shieldOf(shape, P) {
    const c = P.shield, a = P.alt || mix(c, .45), o = `stroke="${OUT}" stroke-width=".15"`;
    const deco = (cx, cy, r) => {
      switch (P.pat) {
        case "rim": return `<circle cx="${cx}" cy="${cy}" r="${r * .78}" fill="none" stroke="${mix(c, .35)}" stroke-width=".18"/>`;
        case "boss": return `<circle cx="${cx}" cy="${cy}" r="${r * .3}" fill="#c9c6b8"/>`;
        case "blazon": return `<path d="M${cx - r * .45} ${cy + r * .35} L${cx} ${cy - r * .45} L${cx + r * .45} ${cy + r * .35}" fill="none" stroke="${a}" stroke-width=".28"/>`;
        case "sun": return `<circle cx="${cx}" cy="${cy}" r="${r * .32}" fill="${a}"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(k * .785) * r * .7).toFixed(2)}" y2="${(cy + Math.sin(k * .785) * r * .7).toFixed(2)}" stroke="${a}" stroke-width=".12"/>`).join("");
        case "wings": return `<path d="M${cx - r * .7} ${cy} q${r * .35} ${-r * .5} ${r * .7} 0 q${r * .35} ${-r * .5} ${r * .7} 0" fill="none" stroke="${a}" stroke-width=".24"/><circle cx="${cx}" cy="${cy}" r=".22" fill="${a}"/>`;
        case "ring": return `<circle cx="${cx}" cy="${cy}" r="${r * .55}" fill="none" stroke="${a}" stroke-width=".22"/><circle cx="${cx}" cy="${cy}" r=".22" fill="${a}"/>`;
        case "spine": return `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" stroke="${a}" stroke-width=".3"/><ellipse cx="${cx}" cy="${cy}" rx=".3" ry=".42" fill="#c9c6b8"/>`;
        case "quarters": return `<path d="M${cx} ${cy - r} V${cy + r} M${cx - r} ${cy} H${cx + r}" stroke="${a}" stroke-width=".3"/>`;
        case "hide": return `<circle cx="${cx - r * .3}" cy="${cy - r * .3}" r="${r * .28}" fill="#f2ead8"/><circle cx="${cx + r * .25}" cy="${cy + r * .35}" r="${r * .2}" fill="#f2ead8"/>`;
        case "wicker": return `<path d="M${cx - r * .7} ${cy - r * .3} h${r * 1.4} M${cx - r * .7} ${cy + r * .2} h${r * 1.4}" stroke="${mix(c, -.25)}" stroke-width=".14"/>`;
        case "tiger": return `<circle cx="${cx}" cy="${cy}" r="${r * .4}" fill="#b3261e"/><circle cx="${cx}" cy="${cy}" r="${r * .15}" fill="#e2c25a"/>`;
        case "feather": return `<circle cx="${cx}" cy="${cy}" r="${r * .72}" fill="none" stroke="${a}" stroke-width=".3"/><circle cx="${cx}" cy="${cy}" r="${r * .4}" fill="none" stroke="#b3261e" stroke-width=".25"/>`;
        case "device": return root.BANNERS ? root.BANNERS.emblem(P.dev, cx - r * .78, cy - r * .78, r * 1.56, r * 1.56, P.devC, c, P.devAlt) : "";
        case "stripe": return `<rect x="${cx - r * .8}" y="${cy - r * .16}" width="${r * 1.6}" height="${r * .32}" fill="${a}"/>`;
        case "heraldry": {
          const h = P.her; const st = `stroke="${a}" stroke-width="${r * .34}"`;
          if (h === "cross") return `<path d="M${cx} ${cy - r * .8} V${cy + r * .8} M${cx - r * .7} ${cy - r * .1} H${cx + r * .7}" ${st}/>`;
          if (h === "pale") return `<path d="M${cx} ${cy - r * .85} V${cy + r * .85}" ${st}/>`;
          if (h === "fess") return `<path d="M${cx - r * .75} ${cy - r * .15} H${cx + r * .75}" ${st}/>`;
          if (h === "bend") return `<path d="M${cx - r * .6} ${cy - r * .7} L${cx + r * .6} ${cy + r * .6}" ${st}/>`;
          if (h === "quarters") return `<rect x="${cx}" y="${cy - r * .8}" width="${r * .7}" height="${r * .75}" fill="${a}"/><rect x="${cx - r * .7}" y="${cy - r * .05}" width="${r * .7}" height="${r * .75}" fill="${a}"/>`;
          return `<path d="M${cx - r * .7} ${cy + r * .3} L${cx} ${cy - r * .35} L${cx + r * .7} ${cy + r * .3}" fill="none" ${st}/>`;
        }
      }
      return `<circle cx="${cx}" cy="${cy}" r="${r * .25}" fill="#c9c6b8"/>`;
    };
    switch (shape) {
      case "rect": return `<rect x="-1.85" y="-1.75" width="3.3" height="1.15" rx=".35" fill="${c}" ${o}/>` + (P.pat === "wings" ? `<path d="M-1.4 -1.18 q.6 -.45 1.2 0 q.6 -.45 1.2 0" fill="none" stroke="${a}" stroke-width=".2"/>` : P.pat === "tiger" ? `<circle cx="-.2" cy="-1.18" r=".4" fill="#b3261e"/>` : `<circle cx="-.2" cy="-1.18" r=".26" fill="#c9c6b8"/>`);
      case "tall": return `<path d="M-2.05 -.1 v-1.3 q0 -.6 .6 -.6 h1 q.6 0 .6 .6 v1.3z" transform="rotate(-70 -1.45 -.7)" fill="${c}" ${o}/>` + deco(-1.45, -.75, .6);
      case "oval": return `<ellipse cx="-1.25" cy="-.7" rx="1.45" ry=".85" fill="${c}" ${o}/>` + deco(-1.25, -.7, .8);
      case "kite": return `<path d="M-2.6 -.95 q1.2 -.9 2.6 0 q-1.3 .9 -2.6 0z" fill="${c}" ${o}/>` + deco(-1.3, -.95, .55);
      case "heater": return `<path d="M-2.2 -1.55 h1.9 v.9 q-.95 1 -1.9 0z" fill="${c}" ${o}/>` + deco(-1.25, -1.05, .6);
      case "crescent": return `<path d="M-2.35 -1.3 q1.1 .9 2.3 0 q-.2 1.3 -1.15 1.3 q-.95 0 -1.15 -1.3z" fill="${c}" ${o}/>` + (P.pat === "wicker" ? deco(-1.2, -.75, .6) : "");
      case "small": return `<circle cx="-1.4" cy="-.3" r=".7" fill="${c}" ${o}/>` + (P.pat && P.pat !== "rim" ? `<circle cx="-1.4" cy="-.3" r=".22" fill="${P.alt || "#c9c6b8"}"/>` : "");
      default: return `<circle cx="-1.25" cy="-.7" r="1.15" fill="${c}" ${o}/>` + deco(-1.25, -.7, 1.15);
    }
  }
  // copricapo: elmo, turbante, berretto, capelli...
  function headOf(kind, P, R) {
    const m = P.metal || "#77797a";
    if (kind.startsWith("color:")) { const c = kind.slice(6); return `<circle cx="0" cy="-.25" r=".72" fill="${c}" stroke="${OUT}" stroke-width=".12"/><path d="M-.15 -.95 L-.15 .45" stroke="${P.shield}" stroke-width=".3"/><circle cx="-.25" cy="-.45" r=".2" fill="#fff" opacity=".35"/>`; }
    switch (kind) {
      case "metal": case "bronze": case "cone":
        return `<circle cx="0" cy="-.25" r=".72" fill="${m}" stroke="${OUT}" stroke-width=".12"/>` + (kind === "cone" ? `<circle cx="0" cy="-.25" r=".22" fill="${mix(m, .35)}"/>` : `<path d="M-.15 -.95 L-.15 .45" stroke="${P.crest || P.shield}" stroke-width="${kind === "bronze" ? .42 : .3}"/>`) + `<circle cx="-.25" cy="-.45" r=".2" fill="#fff" opacity=".35"/>`;
      case "turban": return `<circle cx="0" cy="-.25" r=".78" fill="${m}" stroke="${OUT}" stroke-width=".12"/><path d="M-.6 -.5 q.6 .4 1.2 0 M-.55 -.1 q.55 .35 1.1 0" stroke="${mix(m, -.2)}" stroke-width=".12" fill="none"/>`;
      case "tiara": return `<circle cx="0" cy="-.25" r=".76" fill="${m}" stroke="${OUT}" stroke-width=".12"/><circle cx="0" cy="-.35" r=".32" fill="${mix(m, -.18)}"/>`;
      case "cap": return `<circle cx="0" cy="-.25" r=".76" fill="${m}" stroke="${OUT}" stroke-width=".12"/><circle cx="0" cy="-.25" r=".45" fill="${mix(m, .25)}"/>`;
      case "cloth": return `<circle cx="0" cy="-.25" r=".74" fill="${m}" stroke="${OUT}" stroke-width=".12"/><path d="M-.55 -.55 h1.1 M-.6 -.25 h1.2 M-.55 .05 h1.1" stroke="#e8d9a8" stroke-width=".14"/>`;
      case "bork": return `<path d="M-.45 .1 L-.6 2.4 Q0 2.9 .6 2.4 L.45 .1z" fill="#f4f1e8" stroke="${OUT}" stroke-width=".1"/><circle cx="0" cy="-.25" r=".72" fill="#f4f1e8" stroke="${OUT}" stroke-width=".12"/><rect x="-.18" y="-1.05" width=".36" height=".55" rx=".1" fill="#c9a040"/>`; // giannizzero: börk bianco con la falda sulla schiena
      case "sipahi": return `<circle cx="0" cy="-.25" r=".8" fill="#f4efe2" stroke="${OUT}" stroke-width=".12"/><circle cx="0" cy="-.25" r=".42" fill="#9a9c98"/><circle cx="0" cy="-.25" r=".14" fill="#555"/>`; // elmo a punta avvolto nel turbante
      case "kabuto": return `<circle cx="0" cy="-.25" r=".78" fill="#2a2a2a" stroke="${OUT}" stroke-width=".12"/><path d="M-.7 -.6 l.7 -.9 l.7 .9" fill="none" stroke="#d9b13a" stroke-width=".22"/><path d="M-.85 .1 q.85 .55 1.7 0" fill="none" stroke="#5a3e22" stroke-width=".3"/>`; // elmo con le corna dorate (kuwagata)
      case "fur": return `<circle cx="0" cy="-.25" r=".82" fill="#7a5a3a" stroke="${OUT}" stroke-width=".12"/><circle cx="0" cy="-.25" r=".45" fill="${P.alt || "#3f5a6a"}"/><circle cx="0" cy="-.25" r=".12" fill="#d9b13a"/>`; // berretto bordato di pelliccia
      case "phrygian": return `<circle cx="0" cy="-.2" r=".72" fill="${P.alt || "#b8862e"}" stroke="${OUT}" stroke-width=".12"/><path d="M-.35 -.7 Q0 -1.6 .45 -1.2 Q.2 -.9 .3 -.6z" fill="${mix(P.alt || "#b8862e", -.2)}"/>`; // berretto frigio piegato in avanti
      case "limed": return `<circle cx="0" cy="-.25" r=".7" fill="#e8dcb0" stroke="${OUT}" stroke-width=".12"/>` + [-.5, -.15, .2, .5].map((a) => `<path d="M${a} -.6 l${a * .3} -.45" stroke="#e8dcb0" stroke-width=".18"/>`).join(""); // capelli schiariti con la calce
      case "feather": return `<circle cx="0" cy="-.25" r=".7" fill="${P.hair || "#1d1410"}" stroke="${OUT}" stroke-width=".12"/><path d="M-.5 -.9 l.5 -.6 l.5 .6" fill="none" stroke="${m}" stroke-width=".3"/><path d="M-.2 -.95 l.2 -.8 l.2 .8" fill="none" stroke="#b3261e" stroke-width=".22"/>`;
      default: return `<circle cx="0" cy="-.25" r=".72" fill="${P.hair || ["#3b2a1d", "#5a4030", "#2a2018"][Math.floor(R() * 3)]}" stroke="${OUT}" stroke-width=".12"/>`;
    }
  }

  // cavallo (o cammello) visto dall'alto, con cavaliere
  const horseX = (x, y, P, o = {}) => `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${o.k || 1.35})">${horse0(0, 0, P, o)}</g>`;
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
    const rider = man0(0, 0, P, { tunic: o.armour ? "#8d8f8c" : P.tunic, helm: o.helm, hat: o.hat, sashi: o.sashi, mark: o.mark, shield: o.shield ? "small" : null, weapon: o.bow ? "bow" : null }).replace(/^<ellipse[^>]*>/, "");
    s += `<g transform="translate(${x} ${y + .6}) scale(.85)">${rider}</g>`;
    if (o.lance) s += `<line x1="${x + 1.1}" y1="${y + 2.4}" x2="${x + 1.5}" y2="${y - 5.8}" stroke="${SHAFT}" stroke-width=".32"/><path d="M${x + 1.32} ${y - 5.8} l.2 -.8 l.2 .8z" fill="${METAL}"/>` +
      (P.ban ? `<path d="M${x + 1.45} ${y - 4.8} l1.6 .5 l-1.55 .5z" fill="${P.ban.field}" stroke="${OUT}" stroke-width=".08"/>` : ""); // pennoncello con i colori dell'esercito
    if (o.bearer && P.ban) s += bearerFlag(x - 1.2, y + .2, P, 1);
    return s;
  }

  // profondità della basetta (fronte 40), come nello schema del regolamento
  // profondità delle basette in mm per il 15 mm (regolamento pag. 7): fanteria leggera 20, fanteria pesante, leva e cavalleria 30,
  // fanteria media (spadaccini e lancieri medi, arcieri, balestrieri, archibugieri, giavellottieri), picchieri, carri, elefanti, artiglieria 40,
  // carro da guerra e accampamento 80
  const DEPTH = { li: 20, fort: 20, obst: 20, pike: 40, eleph: 40, art: 40, chariot: 40, lchariot: 40, camp: 80, wagon: 80, bow: 40, jav: 40 };
  const depthOf = (f, it) => { const t = ((it && it.type) || "").toLowerCase(); if (/^(½ )?medium (swordsmen|spearmen)/.test(t)) return 40; /* solo fanteria media: la cavalleria media resta 30 */ return DEPTH[f] || 30; };

  // alfiere: asta e drappo con i colori dello stendardo dell'esercito
  function bearerFlag(x, y, P, k = 1) {
    const B = P.ban; return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k})"><line x1="0" y1="1.5" x2="0" y2="-6.4" stroke="#6b4a2a" stroke-width=".45"/>` +
      `<path d="M.2 -6.3h4.6v3.2h-4.6z" fill="${B.field}" stroke="${OUT}" stroke-width=".18"/><circle cx="2.5" cy="-4.7" r=".95" fill="${B.em}"/><path d="M-.5 -6.1l.5 -1.2l.5 1.2z" fill="#d9b13a"/></g>`;
  }
  function figures(f, P, D) {
    const R = P.r; let s = "";
    const CF = CULTFIG[P.cult] || {}; const FX = CF[f] || (/^(heavy|spear|pike|mix|levy)$/.test(f) ? CF.foot : null) || {};
    const jit = (v, a) => v + (R() - .5) * a;
    const man = (x, y, P0, o = {}) => { const m = Object.assign({}, o, FX); if (o.weapon) m.weapon = o.weapon === "bow" && P.gun ? "gun" : o.weapon; return manX(x, y, P0, m); };
    const horse = (x, y, P0, o) => horseX(x, y, P0, o && o.noRider ? o : Object.assign({}, o, FX));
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
      case "levy": [[7, 10], [16, 13], [25, 9], [33, 14], [11, 22], [21, 23], [30, 22]].forEach(([x, y]) => (s += man(jit(x, 2), jit(y, 2), P, { helm: false, tunic: R() > .5 ? P.tunic : (P.alt && R() > .5 ? P.alt : "#b8a585"), weapon: R() > .5 ? "spear" : null, k: 2.1 }))); break;
      case "cav": [8, 20, 32].forEach((x, i) => (s += horse(x, 13, P, { shield: true, bearer: i === 1, k: 1.75 }))); break;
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
    if (P.ban && /^(heavy|spear|pike|mix)$/.test(f)) s += bearerFlag(f === "pike" ? 20 : 20.5, f === "pike" ? 23 : 18, P, 1.15); // alfiere al centro del reparto
    return s;
  }

  // basetta color sabbia come nel regolamento, triangolo nero sul fronte; l'altezza segue la profondità reale
  // L (facoltativo) = la lista dell'esercito: le figure prendono i colori e gli scudi della sua cultura,
  // il colore del corpo resta sulla fascia posteriore della basetta
  // q = { q: "E"|"O"|"M", arm: 0|1|2 } → contrassegni di qualità e armatura sulla basetta
  function marks(q, D) {
    if (!q) return "";
    let s = "";
    if (q.q === "M") s += `<rect x=".35" y=".35" width="39.3" height="${D - .7}" fill="#6b6b6b" opacity=".38"/>` +
      `<g transform="translate(2.2 2.2)"><rect width="6" height="5.2" rx="1" fill="#5d5d5d" stroke="#222" stroke-width=".35"/><path d="M1.2 1.6 L3 3.6 L4.8 1.6" fill="none" stroke="#fff" stroke-width=".9"/></g>`;
    if (q.q === "E") s += `<rect x="1" y="1" width="38" height="${D - 2}" fill="none" stroke="#e2b93b" stroke-width="1.3"/>` +
      `<path d="M5 1.6 L6.1 4 L8.7 4.2 L6.7 5.8 L7.4 8.3 L5 6.9 L2.6 8.3 L3.3 5.8 L1.3 4.2 L3.9 4z" fill="#f2c94c" stroke="#6b4e00" stroke-width=".35"/>`;
    if (q.arm) { const pl = (x) => `<path d="M${x} 1.6 h4.6 v2.6 q0 2.4 -2.3 3.4 q-2.3 -1 -2.3 -3.4z" fill="url(#gl-steel)" stroke="#2c2f33" stroke-width=".35"/>`;
      s += pl(33.6) + (q.arm > 1 ? pl(28.4) : ""); }
    return s;
  }
  function glyph(it, color, w = 34, h, title, L, q) {
    const f = family(it), D = depthOf(f, it);
    const c = color || "#8a8f84";
    const seedStr = f + "|" + ((it && it.troop) || "") + "|" + ((it && it.label) || "") + "|" + (L ? L.id : "");
    let seed = 7; for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const S = styleFor(L);
    const BN = L && root.BANNERS ? root.BANNERS.colorsFor(L) : null;
    const gun = /handgun/i.test((it && it.type) || "");
    const P = S ? { gun, cult: S.key, ban: BN, mark: S.mark, markC: S.markC, r: rng(seed), tunic: S.tunic, alt: S.alt, shield: S.shield, pat: S.pat, big: S.big, helm: S.helm, head: S.head, metal: S.metal, crest: S.crest, hair: S.hair, her: S.her, skin: S.skin, dev: S.dev, devC: S.devC, devAlt: S.devAlt, medium: /^medium/i.test((it && it.type) || "") }
      : { gun, r: rng(seed), tunic: c, shield: mix(c, -.35), medium: /^medium/i.test((it && it.type) || "") };
    const small = w <= 34; const H = small ? (h || w / 2) : Math.round(w * D / 40);
    return `<svg class="glyph${small ? " sm" : ""}" width="${small ? Math.round(Math.min(w, H * 40 / D)) : w}" height="${H}" viewBox="0 0 40 ${D}" role="img" aria-label="${title || f}">${title ? `<title>${title}</title>` : ""}` +
      `<rect x=".35" y=".35" width="39.3" height="${D - .7}" fill="url(#gl-sand)" stroke="#3a3020" stroke-width=".7"/>` +
      figures(f, P, D) +
      (S && color ? `<rect x=".35" y="${D - 2.6}" width="39.3" height="2.25" fill="${c}" stroke="#3a3020" stroke-width=".35"/>` : "") +
      `<path d="M18 3.6 L20 .9 L22 3.6 Z" fill="#111"/>` + marks(q, D) +
      `<rect x=".35" y=".35" width="39.3" height="${D - .7}" fill="url(#gl-sheen)"/></svg>`;
  }

  // basetta del generale (quadrata, 1 UD per lato) con le figure della cultura dell'esercito:
  // carro per gli eserciti antichi del vicino oriente, dell'Egitto e della Cina; elefante in India; a piedi nelle Americhe;
  // altrimenti a cavallo con l'alfiere. Contorno dorato; stella per lo stratega, cerchi per competente (1) e brillante (2).
  function genGlyph(L, quality, color, w = 30, title) {
    const S = styleFor(L); const BN = L && root.BANNERS ? root.BANNERS.colorsFor(L) : null;
    const seed = 977 + ((L && L.id) || 0) * 13; const c = color || "#8a8f84";
    const P = S ? { cult: S.key, ban: BN, mark: S.mark, markC: S.markC, r: rng(seed), tunic: S.tunic, alt: S.alt, shield: S.shield, pat: S.pat, big: S.big, helm: S.helm, head: S.head, metal: S.metal, crest: S.crest, hair: S.hair, her: S.her, skin: S.skin, dev: S.dev, devC: S.devC, devAlt: S.devAlt }
      : { r: rng(seed), tunic: c, shield: mix(c, -.35) };
    const cult = S ? S.key : "feudal"; const y1 = L && L.years ? L.years[1] : 0; const id = (L && L.id) || 0;
    const mode = cult === "americas" || id === 231 || id === 255 ? "foot" : cult === "india" && y1 < 1550 ? "eleph" : (y1 <= -300 && (id <= 37 || ["egypt", "china", "india"].includes(cult)) && id !== 33) ? "chariot" : "horse";
    let f = "";
    if (mode === "chariot") f = figures("lchariot", P, 40);
    else if (mode === "eleph") f = figures("eleph", P, 40);
    else if (mode === "foot") f = manX(15, 21, P, { k: 3.2, shield: "round" }) + manX(27, 24, P, { k: 2.6, helm: false }) + (BN ? bearerFlag(27, 22, P, 1.6) : "");
    else f = horseX(14, 18, P, { shield: true, armour: true, k: 2.4 }) + horseX(28, 20, P, { bearer: !!BN, k: 2.1 }) + (BN ? bearerFlag(28, 14, P, 1.5) : "");
    const qn = { Ordinario: 0, Ordinary: 0, Competente: 1, Competent: 1, Brillante: 2, Brilliant: 2, Stratega: 3, Strategist: 3 }[quality] || 0;
    const badge = qn === 3 ? `<path d="M6 1.8 L7.4 4.9 L10.7 5.1 L8.2 7.2 L9 10.5 L6 8.7 L3 10.5 L3.8 7.2 L1.3 5.1 L4.6 4.9z" fill="#f2c94c" stroke="#6b4e00" stroke-width=".4"/>`
      : qn ? [...Array(qn)].map((_, i) => `<circle cx="${5 + i * 5}" cy="5.5" r="2.1" fill="#f2c94c" stroke="#6b4e00" stroke-width=".4"/>`).join("") : "";
    return `<svg class="glyph gen" width="${w}" height="${w}" viewBox="0 0 40 40" role="img" aria-label="${title || "general"}">${title ? `<title>${title}</title>` : ""}` +
      `<rect x=".5" y=".5" width="39" height="39" fill="url(#gl-sand)" stroke="#b8902b" stroke-width="1.6"/>` + f + badge +
      `<path d="M18 3.6 L20 .9 L22 3.6 Z" fill="#111"/><rect x=".5" y="36.6" width="39" height="2.9" fill="${c}" stroke="#3a3020" stroke-width=".35"/>` +
      `<rect x=".5" y=".5" width="39" height="39" fill="url(#gl-sheen)"/></svg>`;
  }

  // basetta dell'accampamento (40×80 mm = 1×2 UD): tende e carri nei colori dell'esercito; palizzata se fortificato,
  // piccolo tempio se sacro; fumo e fiamme se è stato catturato
  function campGlyph(L, kind, taken) {
    const BN = L && root.BANNERS ? root.BANNERS.colorsFor(L) : null; const c1 = (BN && BN[0]) || "#c9b38a", c2 = (BN && BN[1]) || "#7a5c3a";
    const tent = (x, y, k, col) => `<path d="M${x} ${y} l${6 * k} ${-9 * k} l${6 * k} ${9 * k} z" fill="${col}" stroke="#3a2c1a" stroke-width=".6"/><path d="M${x + 6 * k} ${y - 9 * k} v${-3 * k}" stroke="#3a2c1a" stroke-width=".6"/><path d="M${x + 6 * k} ${y - 12 * k} l${3 * k} ${1 * k} l${-3 * k} ${1 * k}" fill="${c2}"/><path d="M${x + 4.5 * k} ${y} l${1.5 * k} ${-4 * k} l${1.5 * k} ${4 * k}" fill="#2b2014"/>`;
    const wagon = (x, y) => `<rect x="${x}" y="${y - 4}" width="10" height="4" fill="#8a6b45" stroke="#3a2c1a" stroke-width=".5"/><path d="M${x} ${y - 4} q5 -5 10 0" fill="${c1}" stroke="#3a2c1a" stroke-width=".5"/><circle cx="${x + 2}" cy="${y}" r="1.6" fill="#3a2c1a"/><circle cx="${x + 8}" cy="${y}" r="1.6" fill="#3a2c1a"/>`;
    let g = `<rect x=".5" y=".5" width="79" height="39" fill="url(#gl-sand)" stroke="#6b5a3a" stroke-width="1.2"/>`;
    g += tent(6, 30, 1.25, c1) + tent(26, 26, 1.05, c2) + tent(44, 31, 1.2, c1) + wagon(62, 33) + `<path d="M8 36 h64" stroke="#a8946a" stroke-width=".8" stroke-dasharray="2 2"/>`;
    if (kind === "sacred") g += `<g transform="translate(60 6)"><path d="M0 9 l6 -5 l6 5 z" fill="#e8d9a8" stroke="#5a4a2a" stroke-width=".5"/><rect x="1" y="9" width="10" height="7" fill="#efe4c0" stroke="#5a4a2a" stroke-width=".5"/><path d="M3 9v7M6 9v7M9 9v7" stroke="#5a4a2a" stroke-width=".5"/></g>`;
    if (kind === "fort") g += `<rect x="2" y="2" width="76" height="36" fill="none" stroke="#5b3d1e" stroke-width="2.4" stroke-dasharray="2.2 1.2"/>`;
    if (taken) g += `<rect x=".5" y=".5" width="79" height="39" fill="#000" opacity=".35"/><path d="M30 24 q4 -8 0 -14 q8 6 4 14 z M48 26 q3 -6 0 -11 q6 5 3 11z" fill="#e8612c" opacity=".9"/><path d="M33 8 q6 -6 2 -8 M50 12 q5 -5 2 -9" stroke="#555" stroke-width="2" fill="none" opacity=".7"/>`;
    return `<svg class="glyph camp" viewBox="0 0 80 40" preserveAspectRatio="none" role="img">${g}</svg>`;
  }

  // gradienti e trame condivisi (inseriti una volta nel documento)
  function defs() {
    const speck = (cols, n, seed) => { const R = rng(seed); let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${(R() * 12).toFixed(2)}" cy="${(R() * 12).toFixed(2)}" r="${(.2 + R() * .35).toFixed(2)}" fill="${cols[i % cols.length]}"/>`; return s; };
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="gl-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
      <linearGradient id="gl-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset=".5" stop-color="#9aa3ab"/><stop offset="1" stop-color="#5d666e"/></linearGradient>
      <pattern id="gl-sand" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#dcc157"/>${speck(["#e6cd6a", "#cdb04a", "#e9d47c", "#c9ab44"], 18, 11)}</pattern>
    </defs></svg>`;
  }
  root.GLYPHS = { glyph, genGlyph, campGlyph, family, depthOf, defs, CORPS, ALLY, styleFor, cultOf };
})(typeof window !== "undefined" ? window : globalThis);
