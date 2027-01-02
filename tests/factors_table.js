// fattori di combattimento (tabella pag. 22 e scheda riassuntiva V4) e abilità speciali (pagg. 17-20, errata 2024)
const S = require("../js/sim.js"); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("KO", m); } };
const P = (t, q) => S.profile(t, q || "O", []);
const U = { LI: "Light infantry bow", JAV: "Javelinmen", BOW: "Bowmen", MSW: "Medium swordsmen", MSP: "Medium spearmen", HSW: "Heavy swordsmen", FK: "Knight on foot", HSP: "Heavy spearmen", PK: "Pikemen", LV: "Levy", WW: "War wagon bow", LH: "Light cavalry bow", CV: "Medium cavalry", HCH: "Heavy chariot", CT: "Cataphract", KN: "Heavy knight", EL: "Elephant", SCH: "Scythed chariot" };
const K = Object.keys(U).filter((k) => k !== "SCH"), M = ["LH", "CV", "HCH", "CT", "KN", "EL"];
const exp = { LI: () => 0, JAV: (b) => +["LI", "LH", "EL"].includes(b), BOW: (b) => +["LI", "LH"].includes(b), MSW: (b) => +!["CT", "HCH", "KN"].includes(b), HSW: (b) => (["JAV", "BOW", "LH"].includes(b) ? 2 : 1), PK: () => 2,
  LV: (b) => +["LI", "LH", "JAV", "BOW"].includes(b), WW: (b) => (b === "EL" ? 0 : M.includes(b) ? 2 : b === "LI" ? 1 : 0), LH: (b) => +(b === "LI"), CV: (b) => +[...M, "LI", "JAV", "BOW", "MSW", "MSP", "LV"].includes(b),
  HCH: (b) => (["JAV", "BOW", "LH"].includes(b) ? 2 : b === "WW" ? 0 : 1), KN: (b) => (["JAV", "BOW", "LH", "CV"].includes(b) ? 2 : b === "WW" ? 0 : 1), EL: (b) => (M.includes(b) ? 2 : 1) };
exp.MSP = exp.MSW; exp.HSP = exp.FK = exp.HSW; exp.CT = exp.HCH;
K.forEach((a) => K.forEach((b) => ok(S.cf(P(U[a]), P(U[b]), true) === exp[a](b), `${a} contro ${b}: ${S.cf(P(U[a]), P(U[b]), true)} invece di ${exp[a](b)}`)));
K.forEach((b) => ok(S.cf(P("War wagon with blades"), P(U.EL), true) === 2, "carro con lame contro elefanti: +2"));
const ft = (a, b, c, t) => S.firstTurn(P(a), P(b), t || 0, c), fu = (a, b, c, t) => S.furious(P(a), P(b), t || 0, c);
ok(ft("Heavy spearmen", "Heavy knight impact", -1) === 1 && ft("Heavy knight impact", "Heavy spearmen", 1) === 0, "lancieri caricati: +1 e niente Impatto dei montati");
ok(ft("Heavy spearmen", "Heavy knight impact", 1) === 0, "lancieri che caricano: nessun bonus"); ok(fu("Heavy knight impact", "Pikemen", 1), "Impatto annullato, Carica furiosa no");
ok(ft("Heavy swordsmen impact", "Medium cavalry", 1) === 0 && ft("Heavy swordsmen impact", "Medium cavalry", -1) === 1 && ft("Heavy swordsmen impact", "Heavy knight impact", -1) === 0, "Impatto dei fanti contro i montati");
ok(ft("Medium swordsmen impetuous", "Heavy swordsmen", 1) === 0 && ft("Medium swordsmen impetuous", "Heavy swordsmen", -1) === 1, "Impetuosi contro spadaccini");
ok(ft("Cataphract", "Heavy swordsmen", 1) === 1 && ft("Cataphract", "Heavy knight impact", 1) === 0 && ft("Cataphract", "Heavy knight", 1) === 1 && fu("Cataphract", "Heavy swordsmen", 1), "catafratti: Impatto incluso, non contro cavalieri con Impatto");
ok(ft("Elephant", "Heavy swordsmen", 1) === 1 && ft("Elephant", "Javelinmen", 1) === 0 && ft("Elephant", "Elephant", 1) === 0, "elefanti: Impatto");
ok(ft("Javelinmen", "Elephant", -1) === 1 && ft("Javelinmen", "Medium swordsmen", 1) === 1 && ft("Javelinmen", "Medium swordsmen impact", 1) === 0 && ft("Light cavalry javelin", "Light cavalry bow", 1) === 1 && ft("Medium cavalry javelin", "Medium cavalry", 1) === 0, "giavellotto");
ok(S.steady(P("Heavy knight"), P("Elephant")) === -1 && S.steady(P("Medium cavalry"), P("Medium camelry")) === -1 && S.steady(P("Medium camelry"), P("Light camelry bow")) === 0 && S.steady(P("Medium camelry"), P("Elephant")) === -1 && S.steady(P("Scythed chariot"), P("Elephant")) === 0, "panico");
ok(S.steady(P("Heavy knight impact"), P("Longbowmen stakes"), 1) === -2 && !fu("Elephant", "Longbowmen stakes", 1) && ft("Heavy knight impact", "Longbowmen stakes", 1) === 0, "pali");
const fix = (v) => { let i = 0; return () => (v[i++] - 0.5) / 6; }; const mel = (a, b, d, ctx, qa, qb) => S.melee({ p: P(a, qa), coh: 4 }, { p: P(b, qb), coh: 4 }, { supA: 0, supB: 0, ...ctx }, fix(d));
ok(mel("Heavy swordsmen support", "Heavy swordsmen", [1, 2], { first: true, chg: -1 }).lossA === 0 && mel("Heavy swordsmen support", "Heavy swordsmen", [1, 2], { first: true, chg: 1 }).lossA === 1 && mel("Heavy swordsmen support", "Heavy swordsmen", [1, 2], {}).lossA === 1, "supporto: solo al primo turno e se caricati");
ok(mel("½ Medium swordsmen ½ Bowmen", "Medium swordsmen", [5, 4], {}).lossB === 0, "unità mista: in mischia una qualità in meno");
const sh = (a, b, d) => S.shoot({ p: P(a), coh: 4 }, { p: P(b), coh: 4 }, fix(d), 0);
ok(sh("Heavy artillery", "Knight on foot", [3, 2]) === 1 && sh("Bowmen", "Knight on foot", [3, 2]) === 0, "artiglieria: protezione 0"); ok(sh("Crossbowmen", "Bowmen", [3, 2]) === 0 && sh("Bowmen", "Bowmen", [3, 2]) === 1, "balestra: protezione 1 per tutti");
console.log(bad ? bad + " errori" : "fattori e abilità: ok"); process.exit(bad ? 1 : 0);
