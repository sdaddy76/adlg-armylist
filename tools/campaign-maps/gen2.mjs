// Genera le mappe delle campagne: costa da Natural Earth (world-atlas 50m, dominio pubblico), città con coordinate reali,
// strade e rotte per mare tra porti. Uscita: js/campaign-maps.js
import fs from "fs";
import { feature } from "topojson-client";
import { geoConicConformal, geoPath } from "d3-geo";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/land-50m.json", "utf8"));
const land = feature(topo, topo.objects.land);
function build(name, { N, E, LAB, OPT }) {
  const ids = new Set(N.map((n) => n[0])); if (ids.size !== N.length) throw new Error(name + ": id doppi");
  for (const e of E) for (const k of [e[0], e[1]]) if (!ids.has(k)) throw new Error(name + ": nodo sconosciuto " + k);
  for (const e of E) if (e[2] && !(N.find((n) => n[0] === e[0])[10] && N.find((n) => n[0] === e[1])[10])) throw new Error(name + ": rotta per mare non tra porti " + e);
  const adj = {}; E.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
  const seen = new Set([OPT.start]); let q = [OPT.start]; while (q.length) { const nx = []; q.forEach((x) => (adj[x] || []).forEach((y) => { if (!seen.has(y)) { seen.add(y); nx.push(y); } })); q = nx; }
  if (seen.size !== N.length) throw new Error(name + ": nodi isolati " + N.filter((n) => !seen.has(n[0])).map((n) => n[0]));
  const W = OPT.W, PAD = 46;
  const pts = { type: "Feature", geometry: { type: "MultiPoint", coordinates: [...N.map((n) => [n[2], n[3]]), ...E.filter((e) => e[3]).flatMap((e) => e[3])] } };
  const proj = geoConicConformal().parallels(OPT.parallels).rotate(OPT.rotate).fitWidth(W - 2 * PAD, pts);
  const bb = geoPath(proj).bounds(pts); const H = Math.round(bb[1][1] - bb[0][1] + 2 * PAD);
  proj.translate([proj.translate()[0] - bb[0][0] + PAD, proj.translate()[1] - bb[0][1] + PAD]).clipExtent([[0, 0], [W, H]]);
  const d = geoPath(proj).digits(1)(land);
  const nodes = N.map((n) => { const [x, y] = proj([n[2], n[3]]); return [n[0], n[1], Math.round(x), Math.round(y), n[4], n[5], n[6], n[7], n[8], n[9], n[10], LAB[n[0]] || "s"]; });
  console.log(name, N.length, "città", E.length, "collegamenti", W + "×" + H, (d.length / 1024).toFixed(0) + " KB di costa");
  // rotte per mare con punti di passaggio (per girare intorno alle coste): proiettati
  const edges = E.map((e) => (e[3] ? [e[0], e[1], e[2], e[3].map((p) => proj(p).map(Math.round))] : e));
  return { w: W, h: H, land: d, nodes, edges };
}
const out = {};
for (const k of ["roman", "punic", "hyw"]) out[k] = build(k, await import("./" + k + ".mjs"));
fs.writeFileSync(process.argv[2], "// Mappe delle campagne con la costa vera (Natural Earth, dominio pubblico) e le città: generato da gen2.mjs\nwindow.ADLG_CPMAPS = " + JSON.stringify(out) + ";\n");
