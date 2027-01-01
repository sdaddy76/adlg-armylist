// Genera le mappe delle campagne in stile pergamena: costa da Natural Earth (world-atlas 50m, dominio pubblico),
// città con coordinate reali, strade e rotte per mare, territori (Voronoi delle città), montagne, fiumi, deserti, foreste, steppe, nomi dei mari.
// Uscita: js/campaign-maps.js
import fs from "fs";
import { feature } from "topojson-client";
import { geoConicConformal, geoPath, geoContains } from "d3-geo";
import { Delaunay } from "d3-delaunay";
import { MOUNTAINS, MWIDTH, RIVERS, DESERTS, FORESTS, STEPPES, SEAS } from "./deco.mjs";
const topo = JSON.parse(fs.readFileSync("node_modules/world-atlas/land-50m.json", "utf8"));
const land = feature(topo, topo.objects.land);
const r1 = (v) => Math.round(v * 10) / 10;
function inPoly(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j];
  if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function build(name, { N, E, LAB, OPT }) {
  const ids = new Set(N.map((n) => n[0])); if (ids.size !== N.length) throw new Error(name + ": id doppi");
  for (const e of E) for (const k of [e[0], e[1]]) if (!ids.has(k)) throw new Error(name + ": nodo sconosciuto " + k);
  for (const e of E) if (e[2] && !(N.find((n) => n[0] === e[0])[10] && N.find((n) => n[0] === e[1])[10])) throw new Error(name + ": rotta per mare non tra porti " + e);
  const adj = {}; E.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
  const seen = new Set([OPT.start]); let q = [OPT.start]; while (q.length) { const nx = []; q.forEach((x) => (adj[x] || []).forEach((y) => { if (!seen.has(y)) { seen.add(y); nx.push(y); } })); q = nx; }
  if (seen.size !== N.length) throw new Error(name + ": nodi isolati " + N.filter((n) => !seen.has(n[0])).map((n) => n[0]));
  const W = OPT.W, PAD = 72;
  const pts = { type: "Feature", geometry: { type: "MultiPoint", coordinates: [...N.map((n) => [n[2], n[3]]), ...E.filter((e) => e[3]).flatMap((e) => e[3])] } };
  const proj = geoConicConformal().parallels(OPT.parallels).rotate(OPT.rotate).fitWidth(W - 2 * PAD, pts);
  const bb = geoPath(proj).bounds(pts); const H = Math.round(bb[1][1] - bb[0][1] + 2 * PAD);
  proj.translate([proj.translate()[0] - bb[0][0] + PAD, proj.translate()[1] - bb[0][1] + PAD]).clipExtent([[0, 0], [W, H]]);
  const P = (p) => proj(p).map(r1); const inside = ([x, y], m = 0) => x >= -m && y >= -m && x <= W + m && y <= H + m;
  const d = geoPath(proj).digits(1)(land);
  const nodes = N.map((n) => { const [x, y] = proj([n[2], n[3]]); return [n[0], n[1], Math.round(x), Math.round(y), n[4], n[5], n[6], n[7], n[8], n[9], n[10], LAB[n[0]] || "s"]; });
  const edges = E.map((e) => (e[3] ? [e[0], e[1], e[2], e[3].map((p) => proj(p).map(Math.round))] : e));
  // territori: celle di Voronoi delle città (colorate con il padrone, ritagliate sulla terra nel sito)
  // punti di riempimento lontani dalle città: le province non si allargano oltre ~110 px dalla loro città
  const RMAX = 105 * W / 1400, fill = [];
  for (let y = 0; y <= H; y += RMAX / 2.2) for (let x = 0; x <= W; x += RMAX / 2.2) if (nodes.every((n) => Math.hypot(n[2] - x, n[3] - y) > RMAX * 1.15)) fill.push([x, y]);
  const vor = Delaunay.from([...nodes.map((n) => [n[2], n[3]]), ...fill]).voronoi([0, 0, W, H]);
  // linea ondulata tra due punti (uguale nei due versi): somma di onde che si annulla agli estremi
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const wavy = (a, b, amp, step) => { const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]); const [p, q] = flip ? [b, a] : [a, b]; const key = p.join(",") + "|" + q.join(",");
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < step * 1.5) return [a, b];
    const nx = -dy / len, ny = dx / len, A = Math.min(amp, len * .13), f1 = 1 + Math.floor(hash(key) * 2 + len / 90), f2 = f1 * 2 + 1, ph1 = hash(key + "a") * 6.283, ph2 = hash(key + "b") * 6.283;
    const n = Math.max(2, Math.round(len / step)), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, o = A * Math.sin(Math.PI * t) * (Math.sin(6.283 * f1 * t * .5 + ph1) + .45 * Math.sin(6.283 * f2 * t * .5 + ph2));
      pts.push([Math.round(p[0] + dx * t + nx * o), Math.round(p[1] + dy * t + ny * o)]); }
    pts[0] = p; pts[n] = q; return flip ? pts.reverse() : pts; };
  const onFrame = (a, b) => (a[0] === b[0] && (a[0] <= 0 || a[0] >= W)) || (a[1] === b[1] && (a[1] <= 0 || a[1] >= H));
  // confini delle province: celle di Voronoi con i lati ondulati (niente linee squadrate)
  const cells = nodes.map((_, i) => { const poly = (vor.cellPolygon(i) || []).map((p) => p.map(Math.round)); if (poly.length < 3) return "";
    const out = []; for (let j = 0; j < poly.length - 1; j++) { const a = poly[j], b = poly[j + 1]; const seg = onFrame(a, b) ? [a, b] : wavy(a, b, 11 * W / 1400, 9); out.push(...seg.slice(0, -1)); }
    return "M" + out.map((p) => p.join(",")).join("L") + "Z"; });
  // strade: curve morbide tra le città
  const NPc = Object.fromEntries(nodes.map((n) => [n[0], [n[2], n[3]]]));
  const roads = E.map((e) => { if (e[2]) return 0; const pts = wavy(NPc[e[0]], NPc[e[1]], 9 * W / 1400, 10); let d = "M" + pts[0].join(",");
    for (let i = 1; i < pts.length - 1; i++) d += "Q" + pts[i].join(",") + " " + Math.round((pts[i][0] + pts[i + 1][0]) / 2) + "," + Math.round((pts[i][1] + pts[i + 1][1]) / 2);
    return d + "L" + pts[pts.length - 1].join(","); });
  // montagne e fiumi: linee proiettate dentro la carta
  // montagne: picchi sparsi in una fascia intorno alla linea della catena, larga quanto la catena (in gradi)
  const ppd = Math.hypot(...[0, 1].map((i) => proj([OPT.rotate ? -OPT.rotate[0] : 0, 45])[i] - proj([OPT.rotate ? -OPT.rotate[0] : 0, 46])[i]));
  const ph = Math.max(7, Math.min(15, ppd * .11)), peaks = [];
  MOUNTAINS.forEach((l, mi) => { const half = (MWIDTH[mi] || .15) * ppd * (ppd > 90 ? .55 : 1); for (let i = 0; i < l.length - 1; i++) { const a = P(l[i]), b = P(l[i + 1]); const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!len) continue;
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len; const rows = Math.max(1, Math.round((2 * half) / (ph * 2.1)));
      for (let t = 0; t < len; t += ph * 2.2) for (let r = 0; r < rows; r++) { const off = rows === 1 ? 0 : -half + (2 * half * (r + .5)) / rows;
        const x = a[0] + ((b[0] - a[0]) * t) / len + nx * (off + (rnd() - .5) * ph * .6) + (rnd() - .5) * ph * .4, y = a[1] + ((b[1] - a[1]) * t) / len + ny * (off + (rnd() - .5) * ph * .6);
        if (!inside([x, y], 10)) continue; const ll = proj.invert([x, y]); if (!ll || !geoContains(land, ll)) continue;
        if (nodes.some((n) => Math.hypot(n[2] - x, n[3] - y) < 18)) continue;
        peaks.push([Math.round(x), Math.round(y), Math.round(ph * (.75 + rnd() * .5))]); } } });
  peaks.sort((p, q) => p[1] - q[1]); // quelli più a sud davanti
  const mountains = peaks;
  const rivers = RIVERS.map((l) => l.map(P)).filter((l) => l.some((p) => inside(p, 0))).map((l) => "M" + l.map((p) => p.join(",")).join(" L"));
  // dune, alberi, ciuffi d'erba sparsi nelle loro zone, solo sulla terra
  const scatter = (polys, step) => { const out = []; for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
      const px = x + (rnd() - .5) * step * .8, py = y + (rnd() - .5) * step * .8; const ll = proj.invert([px, py]); if (!ll) continue;
      if (!polys.some((p) => inPoly(ll, p)) || !geoContains(land, ll)) continue;
      if (nodes.some((n) => Math.hypot(n[2] - px, n[3] - py) < 26)) continue; // le città restano leggibili
      out.push([Math.round(px), Math.round(py)]); } return out; };
  const k = W / 1400;
  const dunes = scatter(DESERTS, 30 * k), trees = scatter(FORESTS, 24 * k), grass = scatter(STEPPES, 30 * k);
  const seas = [...SEAS, ...(OPT.seas || [])].map(([it, en, lon, lat, big]) => { const [x, y] = P([lon, lat]); return [it, en, Math.round(x), Math.round(y), big]; }).filter((s) => inside([s[2], s[3]], -20) && !geoContains(land, proj.invert([s[2], s[3]])));
  const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const NP = Object.fromEntries(nodes.map((n) => [n[0], [n[2], n[3]]])); const seaE = edges.filter((e) => e[2]).flatMap((e) => { const pts = [NP[e[0]], ...(e[3] || []), NP[e[1]]]; return pts.slice(1).map((q, i) => [pts[i], q]); });
  const isSea = (x, y) => { const ll = proj.invert([x, y]); return ll && !geoContains(land, ll); };
  const ships = []; const sstep = 56 * k;
  for (let y = 90; y < H - 70; y += sstep) for (let x = 80; x < W - 80; x += sstep) { if (ships.length >= 6) break;
    if (nodes.some((n) => Math.hypot(n[2] - x, n[3] - y) < 80 * k) || seas.some((q) => Math.hypot(q[2] - x, q[3] - y) < 110 * k) || ships.some((q) => Math.hypot(q[0] - x, q[1] - y) < 300 * k)) continue;
    if (seaE.some(([a, b]) => segD([x, y], a, b) < 26 * k)) continue;
    if (![[0, 0], [38, 0], [-38, 0], [0, 30], [0, -30]].every(([dx, dy]) => isSea(x + dx * k, y + dy * k))) continue;
    ships.push([Math.round(x), Math.round(y)]); }
  // ondine sparse sul mare
  const waves = []; const wstep = 84 * k;
  for (let y = wstep / 2; y < H; y += wstep) for (let x = wstep / 2; x < W; x += wstep) { const px = Math.round(x + (rnd() - .5) * wstep * .7), py = Math.round(y + (rnd() - .5) * wstep * .7);
    if (!isSea(px, py) || nodes.some((n) => Math.hypot(n[2] - px, n[3] - py) < 34 * k) || ships.some((q) => Math.hypot(q[0] - px, q[1] - py) < 50 * k) || seas.some((q) => Math.abs(q[2] - px) < 120 * k && Math.abs(q[3] - py) < 22 * k)) continue; waves.push([px, py]); }
  // stemma e tinta di ogni provincia secondo il periodo della campagna (regole in EMBLEMS)
  const embl = N.map((n) => EMBLEMS[name](n));
  console.log(name, N.length, "città", E.length, "collegamenti", W + "×" + H, "montagne", mountains.length, "fiumi", rivers.length, "dune", dunes.length, "alberi", trees.length, "erba", grass.length, "mari", seas.length);
  return { w: W, h: H, land: d, nodes, edges, cells, roads, waves, embl, ships, mountains, rivers, dunes, trees, grass, seas };
}
// [stemma, tinta] per provincia: stemmi e colori del periodo. n = [id, nome, lon, lat, ...]
const inS = (id, list) => list.split(" ").includes(id);
const ancient = (n) => { const [id, , lon, lat] = n;
  if (lat < 37.7 && lon > -7 && lon < 12 && !inS(id, "syrac agrig lilyb gades cordu cnova castu")) return ["tanit", "#c9a15a"]; // Africa punica e numida
  if (lon < 3.6 && lat < 43.6) return ["sun", "#c9b06a"]; // Iberia
  if (lon < 9.5 && lat > 43) return ["torc", "#a9b46c"]; // Galli e Liguri
  if (lon > 19 || inS(id, "syrac taren neap croton rheg mess")) return ["star", "#b9a6c9"]; // mondo ellenistico (stella di Vergina)
  if (lat > 44.6) return ["torc", "#a9b46c"]; // Gallia Cisalpina
  return ["laurel", "#d5a57a"]; };
const EMBLEMS = {
  roman: ancient, punic: ancient,
  hyw: (n) => { const [id] = n; if (inS(id, "london dover southa york bristol oxford bordea bayonne agen abbev")) return ["lion", "#c98a6a"]; if (inS(id, "brest rennes nantes vannes")) return ["ermine", "#d9d2bd"];
    if (inS(id, "bruges ghent")) return ["lion", "#d6b24e"]; if (inS(id, "dijon avign montpe")) return ["cross", "#b9a6c9"]; return ["fleur", "#8fa3c9"]; },
  comuni: (n) => { const [id, , , lat] = n; if (inS(id, "pavia como lodi cremona novara pisa trento brenner")) return ["eagle", "#d6b24e"]; if (inS(id, "roma viterbo spoleto perugia ancona ravenna rimini bologna ferrara")) return ["keys", "#d9c9a0"];
    if (lat < 41.5) return ["lion", "#c98a6a"]; if (inS(id, "venezia")) return ["lion", "#c9a15a"]; return ["cross", "#b6c2a0"]; },
  europe1066: (n) => { const [id] = n;
    if (inS(id, "tulayt algarb ishbil qurtub balans saraq sicilia aleppo damasc tripoli jerusal misr alexan damiet cyrena tripol qayraw mahdia bgayet algiers tahert morocco tamesna sijilm")) return ["crescent", "#d2a650"];
    if (inS(id, "thessal dyrrach hellas pelopon thrace constan nicaea anatol kappad chaldia antioch cyprus crete bulgar crimea apulia")) return ["eagle", "#c9925a"];
    if (inS(id, "novgor polotsk smolen kiev volhyn cherni")) return ["cross2", "#b9b27a"]; if (inS(id, "patzin wallach")) return ["horse", "#c9b06a"];
    if (inS(id, "wessex mercia jorvik northu")) return ["dragon", "#c98a6a"]; if (inS(id, "normand")) return ["lion", "#c9705a"]; if (inS(id, "cymru alba mide munster breizh")) return ["knot", "#a9b46c"];
    if (inS(id, "flandre francia champ blois poitou gascon tolosa bourg provence auverg")) return ["fleur", "#9aa9c9"];
    if (inS(id, "lorr frisia saxony franco swabia bavaria bohemia lombard tuscany")) return ["eagle", "#cdb35a"]; if (inS(id, "jutland danmark skane viken gota svea")) return ["crown", "#9fb0b8"];
    if (inS(id, "pomer prussia lithua")) return ["sun", "#a9a08a"]; if (inS(id, "polonia silesia")) return ["eagle", "#d99a8a"]; if (inS(id, "hungary croatia serbia")) return ["cross2", "#b6c27a"];
    if (inS(id, "armenia georgia")) return ["cross", "#b08a7a"]; if (inS(id, "papal benev salerno venezia sardin corsica")) return ["keys", "#d9c9a0"]; return ["cross", "#c9b48a"]; },
};
// colori delle province neutrali nelle mappe d'Asia
const zone = (f) => (n) => ["cross", f(n[2], n[3], n[0])];
EMBLEMS.diadochi = zone((x, y) => (y < 32 ? "#d8c17a" : x < 26 ? "#a9bfcb" : x > 38 ? "#cfa27e" : "#b9c08a"));
EMBLEMS.crociate = zone((x, y) => (y > 36.6 && x < 38 ? "#b9c08a" : x > 38 ? "#cfa27e" : x < 34.2 && y > 34 ? "#a9bfcb" : "#d8c17a"));
EMBLEMS.onin = zone((x, y) => (x < 132 && y < 34 ? "#cfa27e" : x < 134.9 && y < 34.4 ? "#a9bfcb" : x < 135 ? "#d8c17a" : x > 138.9 ? "#b9c08a" : "#d3b0a0"));
EMBLEMS.mongoli = zone((x, y) => (x < 73 ? "#cfa27e" : x < 96 && y > 36 ? "#d8c17a" : y < 35 && x > 102 ? "#d99a8a" : x > 124 && y < 40.5 ? "#a9bfcb" : x < 101 && y < 37 ? "#c8c0b0" : "#b9c08a"));
EMBLEMS.alessandro = zone((x, y) => (x > 69.5 ? "#a9bfcb" : y < 33 && x < 36 ? "#d8c17a" : x > 57 ? "#b9c08a" : "#cfa27e"));
// uso: node gen3.mjs ../../js/campaign-maps.js [mappe…]: senza nomi le rifà tutte, con i nomi aggiunge o sostituisce solo quelle
const ALL = ["roman", "punic", "hyw", "europe1066", "comuni", "diadochi", "crociate", "onin", "mongoli", "alessandro"], only = process.argv.slice(3);
const out = {}; if (only.length) { const w = {}; new Function("window", fs.readFileSync(process.argv[2], "utf8"))(w); Object.assign(out, w.ADLG_CPMAPS); }
for (const k of only.length ? only : ALL) out[k] = build(k, await import("./" + k + ".mjs"));
fs.writeFileSync(process.argv[2], "// Mappe delle campagne in stile pergamena (costa Natural Earth, dominio pubblico): generato da tools/campaign-maps/gen3.mjs\nwindow.ADLG_CPMAPS = " + JSON.stringify(out) + ";\n");
console.log("KB", (fs.statSync(process.argv[2]).size / 1024).toFixed(0));
