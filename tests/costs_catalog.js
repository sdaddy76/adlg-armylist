// Ogni truppa costa come il listino ufficiale (data/catalog.json) e ogni miglioria come il suo valore di riferimento.
// Eccezioni ancora da verificare sul manuale: elencate qui sotto, così una nuova differenza fa fallire la prova.
const fs = require("fs");
const L = JSON.parse(fs.readFileSync(__dirname + "/../data/lists.json", "utf8"));
const C = Object.fromEntries(JSON.parse(fs.readFileSync(__dirname + "/../data/catalog.json", "utf8")).map((c) => [c.key.trim(), c]));
const OPEN = new Set(["48|nobili|Carro leggero", "102|leve-indiane|Leva mediocre"]);
const bad = [];
for (const [lid, l] of Object.entries(L)) for (const sec of l.sections) for (const sl of sec.slots) {
  for (const it of sl.items) { const c = C[(it.type || "").trim()]; if (!c) continue;
    if (c[it.quality] !== it.cost && !OPEN.has(`${lid}|${sl.id}|${it.troop}`)) bad.push(`#${lid} ${sl.id} ${it.troop}: ${it.cost} (listino ${c[it.quality]})`); }
  for (const u of sl.upgrades) if (u.ref && !u.ref.includes(u.cost)) bad.push(`#${lid} ${sl.id} ${u.name}: ${u.cost} (riferimento ${u.ref})`);
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log("costi coerenti con il listino");
