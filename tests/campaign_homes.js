// Ogni lista parte dalla sua capitale storica: capitali tutte diverse, esistenti sulla mappa, e quelle che si conoscono sono giuste
const assert = require("assert"); global.window = {}; require("../js/campaign-maps.js"); require("../js/campaign-maps-img.js"); require("../js/campaign-homes.js");
const L = require("../data/lists.json"), ids = Object.keys(L).map(Number), M = window.ADLG_CPMAPS, G = window.ADLG_CPHOMES;
for (const t in M) { const H = G(t, ids, {}), C = M[t].nodes.filter((n) => n[6]).map((n) => n[0]), v = Object.values(H).filter((h) => h.near).map((h) => h.id);
  assert.strictEqual(new Set(v).size, v.length, t + ": capitale doppia"); assert(v.every((x) => C.includes(x)), t + ": città inesistente"); ids.forEach((l) => assert(H[l] && (H[l].near || H[l].next.length === C.length), t + ": lista " + l)); }
const R = G("roman", [12, 42, 43, 45, 50, 53, 55, 56, 58, 61, 72, 73, 76, 89, 90, 284], { 53: "roma", 55: "carth" }); const ok = { 12: "leptis", 42: "antio", 43: "alexa", 45: "pella", 50: "syrac", 53: "roma", 55: "carth", 56: "cirta", 58: "cyren", 61: "corin", 72: "ancyr", 73: "perga", 89: "medio", 90: "numan" };
for (const l in ok) assert.strictEqual(R[l].id, ok[l], "lista " + l + ": " + R[l].id); assert(!R[284].near);
const P = G("diadochi", [41, 42, 43, 45], { 41: "antig", 43: "alexa" }); assert.deepStrictEqual([41, 42, 43, 45].map((l) => P[l].id), ["antig", "seleuc", "alexa", "pella"]);
console.log("capitali storiche: ok");
