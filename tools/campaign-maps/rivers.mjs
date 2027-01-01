// Strade che attraversano un fiume (chi attacca passando un fiume è svantaggiato): si aggiungono in fondo a js/campaign-maps-img.js.
// Uso, dopo gen3.mjs e imgmap.py: node rivers.mjs
import fs from "fs";
import { RIVERS } from "./deco.mjs";
const F = "../../js/campaign-maps-img.js"; const MARK = "// fiumi attraversati dalle strade"; let txt = fs.readFileSync(F, "utf8").split(MARK)[0].trimEnd() + "\n" + MARK + " (rivers.mjs): indici in edges\n";
const w = {}; for (const f of ["../../js/campaign-maps.js", F]) new Function("window", fs.readFileSync(f, "utf8"))(w);
const X = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (!k) return false; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; return t > .04 && t < .96 && u >= 0 && u <= 1; };
for (const k of Object.keys(w.ADLG_CPMAPS)) { const { N } = await import("./" + k + ".mjs"); const P = Object.fromEntries(N.map((n) => [n[0], [n[2], n[3]]])); const E = w.ADLG_CPMAPS[k].edges;
  const riv = E.map((e, i) => (!e[2] && RIVERS.some((l) => l.some((p, j) => j && X(P[e[0]], P[e[1]], l[j - 1], p))) ? i : -1)).filter((i) => i >= 0);
  txt += `window.ADLG_CPMAPS.${k}.riv = ${JSON.stringify(riv)};\n`; console.log(k, riv.length, "di", E.length, riv.map((i) => E[i][0] + "-" + E[i][1]).join(" ").slice(0, 260)); }
fs.writeFileSync(F, txt);
