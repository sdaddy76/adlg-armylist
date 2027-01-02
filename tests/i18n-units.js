// ogni nome di unità e di esercito deve avere la traduzione in fr/es/de (si rigenera con: python3 tools/i18n/build.py)
const D = require("../data/lists_i18n.json"), L = require("../data/lists.json"), N = require("../data/unit_names.json");
const miss = new Set(), LG = ["fr", "es", "de"];
const walk = (o) => { if (!o || typeof o !== "object") return; if (typeof o.label === "string" && o.label && !LG.every((l) => D[o.label] && D[o.label][l])) miss.add(o.label); Object.values(o).forEach(walk); };
walk(L); Object.keys(L).forEach((i) => { if (/^\d+$/.test(i) && !LG.every((l) => (D["#" + i] || {})[l])) miss.add("#" + i); });
N.forEach((r) => LG.forEach((l) => { if (!r[l]) miss.add(r.type_key); }));
if (miss.size) { console.error("senza traduzione:", [...miss].slice(0, 20)); process.exit(1); }
console.log("nomi tradotti: ok");
