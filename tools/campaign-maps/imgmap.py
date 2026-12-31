# Mappa di campagna su uno sfondo illustrato: città messe a mano sull'immagine, strade calcolate solo sulla terraferma
# e rotte solo sul mare (percorso più breve su una griglia ricavata dall'immagine). Uscita: js/campaign-maps-img.js
#   python3 imgmap.py   (servono Pillow, numpy, scipy; i collegamenti vengono da roman.mjs via node)
import json, math, heapq, subprocess, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ni
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
src = json.loads(subprocess.check_output(["node", "-e", "import('%s/roman.mjs').then(m=>console.log(JSON.stringify({N:m.N,E:m.E})))" % HERE]))
im = Image.open(os.path.join(HERE, "img", "roman-src.png")).convert("RGB"); W, H = im.size
# posizione di ogni città sull'immagine (x, y) e lato dell'etichetta
POS = {
 "roma": (617, 388, "w"), "capua": (664, 405, "n"), "neap": (651, 426, "sw"), "benev": (684, 412, "ne"), "arret": (601, 351, "w"), "pisae": (580, 338, "w"), "arim": (621, 332, "ne"), "ancon": (641, 360, "e"),
 "taren": (716, 457, "sw"), "brund": (741, 450, "s"), "rheg": (697, 498, "e"), "genua": (541, 330, "w"), "plac": (556, 313, "e"), "medio": (540, 298, "n"), "aquil": (626, 305, "n"),
 "syrac": (671, 534, "se"), "mess": (676, 511, "ne"), "panor": (640, 509, "n"), "lilyb": (619, 518, "w"), "agrig": (645, 535, "s"), "caral": (543, 471, "w"), "aler": (557, 381, "e"),
 "massa": (486, 355, "n"), "narbo": (455, 346, "n"), "empor": (421, 371, "e"), "tarra": (386, 398, "e"), "sagun": (351, 430, "e"), "cnova": (336, 464, "s"), "gades": (202, 484, "w"), "cordu": (251, 455, "n"),
 "numan": (311, 356, "n"), "tolet": (266, 391, "n"), "carth": (563, 539, "e"), "utica": (545, 531, "n"), "hadru": (568, 585, "e"), "zama": (540, 566, "w"), "cirta": (476, 536, "s"), "hippo": (510, 523, "n"),
 "iol": (401, 519, "s"), "tingis": (221, 506, "s"), "leptis": (651, 641, "s"), "cyren": (831, 656, "s"), "alexa": (1031, 663, "s"), "dyrr": (768, 398, "e"), "apoll": (775, 425, "e"), "pella": (831, 417, "n"),
 "thess": (850, 427, "e"), "demet": (826, 465, "w"), "athen": (853, 506, "e"), "corin": (831, 497, "w"), "sparta": (831, 530, "s"), "byzan": (956, 407, "n"), "perga": (936, 460, "e"), "ephes": (941, 495, "e"),
 "rhod": (962, 541, "s"), "ancyr": (1041, 431, "n"), "tarsus": (1096, 505, "n"), "antio": (1141, 516, "e"), "salam": (1081, 556, "s"), "tyrus": (1141, 571, "e") }
# mare: zone chiuse dalla linea di costa, a partire da punti sicuramente in mare
s = np.asarray(im).astype(int).sum(2); dark = ni.binary_dilation(s < 430, iterations=1); lab, _ = ni.label(~dark)
sea = np.zeros(s.shape, bool)
for x, y in [(800, 600), (600, 460), (1000, 580), (680, 370), (120, 300), (280, 230), (1070, 330), (700, 560), (930, 585), (1100, 560)]:
    if lab[y, x]: sea |= lab == lab[y, x]
sea = ni.binary_dilation(sea, iterations=5)
G = 4; GW, GH = W // G, H // G
seaG = sea[:GH * G, :GW * G].reshape(GH, G, GW, G).mean((1, 3)) > .5
frame = np.zeros((GH, GW), bool); frame[:80 // G] = True; frame[-(70 // G):] = True; frame[:, :70 // G] = True; frame[:, -(70 // G):] = True
landG = ~seaG & ~frame; seaG = seaG & ~frame
def route(mask, A, B, coast_pen):
    inner = ni.binary_erosion(mask, iterations=2)
    def snap(p):
        c0, r0 = int(p[0] // G), int(p[1] // G); best = None; bd = 1e9
        for dr in range(-12, 13):
            for dc in range(-12, 13):
                r, c = r0 + dr, c0 + dc
                if 0 <= r < GH and 0 <= c < GW and mask[r, c]:
                    d = dc * dc + dr * dr - (.5 if inner[r, c] else 0)
                    if d < bd: bd = d; best = (c, r)
        return best
    s0, g0 = snap(A), snap(B)
    if not s0 or not g0: return None
    dist = {s0: 0}; prev = {}; heap = [(0, s0)]
    while heap:
        f, cur = heapq.heappop(heap)
        if cur == g0: break
        c, r = cur
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if not dr and not dc: continue
                c2, r2 = c + dc, r + dr
                if not (0 <= r2 < GH and 0 <= c2 < GW) or not mask[r2, c2]: continue
                if dr and dc and (not mask[r2, c] or not mask[r, c2]): continue
                nd = dist[cur] + (1.414 if dr and dc else 1) * (1 if inner[r2, c2] else coast_pen)
                if nd < dist.get((c2, r2), 1e18): dist[(c2, r2)] = nd; prev[(c2, r2)] = cur; heapq.heappush(heap, (nd + math.hypot(c2 - g0[0], r2 - g0[1]), (c2, r2)))
    if g0 not in dist: return None
    cells = [g0]
    while cells[-1] != s0: cells.append(prev[cells[-1]])
    cells.reverse()
    near = lambda c, r: math.hypot(c - s0[0], r - s0[1]) < 6 or math.hypot(c - g0[0], r - g0[1]) < 6
    def los(a, b):
        n = int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) * 2)) or 1
        for k in range(n + 1):
            c, r = round(a[0] + (b[0] - a[0]) * k / n), round(a[1] + (b[1] - a[1]) * k / n)
            if not mask[r, c] or (not inner[r, c] and not near(c, r)): return False
        return True
    pulled = [cells[0]]; at = 0
    while at < len(cells) - 1:
        nx = at + 1
        for k in range(min(len(cells) - 1, at + 80), at + 1, -1):
            if los(cells[at], cells[k]): nx = k; break
        pulled.append(cells[nx]); at = nx
    pts = [A] + [(round((c + .5) * G), round((r + .5) * G)) for c, r in pulled[1:-1]] + [B]
    # punti intermedi sui tratti lunghi, poi curva morbida (B-spline quadratica)
    dense = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) // 28))
        for k in range(1, n + 1): dense.append((round(a[0] + (b[0] - a[0]) * k / n), round(a[1] + (b[1] - a[1]) * k / n)))
    d = "M%d,%d" % dense[0]
    for q in range(1, len(dense) - 1): d += "Q%d,%d %d,%d" % (dense[q][0], dense[q][1], round((dense[q][0] + dense[q + 1][0]) / 2), round((dense[q][1] + dense[q + 1][1]) / 2))
    return d + "L%d,%d" % dense[-1]
nodes = []; bad = []
for n in src["N"]:
    x, y, lab_ = POS[n[0]]; nodes.append([n[0], n[1], x, y, n[4], n[5], n[6], n[7], n[8], n[9], n[10], lab_])
P = {n[0]: (n[2], n[3]) for n in nodes}; roads = []; routes = []
for e in src["E"]:
    seaE = len(e) > 2 and e[2]; d = route(seaG if seaE else landG, P[e[0]], P[e[1]], 2.5 if seaE else 4)
    if not d and seaE: d = "M%d,%d L%d,%d" % (P[e[0]] + P[e[1]]); print("rotta diretta:", e[0], e[1]); 
    if not d: bad.append("%s–%s (%s)" % (e[0], e[1], "mare" if seaE else "terra"))
    roads.append(0 if seaE else (d or 0)); routes.append((d or 0) if seaE else 0)
print("collegamenti", len(src["E"]), "senza percorso:", bad)
out = {"img": "img/campaign/roman.jpg", "w": W, "h": H, "nodes": nodes, "edges": [e[:3] for e in src["E"]], "roads": roads, "routes": routes,
       "title": [737, 52, 26], "texts": [["264 – 146 a.C.", "264 – 146 BC", 222, 705, 22], ["S·P·Q·R", "S·P·Q·R", 1273, 610, 26]],
       "seas": [["Mare Mediterraneo", "Mediterranean Sea", 800, 612, 1], ["Mar Nero", "Black Sea", 1075, 332, 0], ["Oceano Atlantico", "Atlantic Ocean", 150, 262, 0]]}
open(os.path.join(ROOT, "js", "campaign-maps-img.js"), "w").write("// Mappe di campagna su sfondo illustrato: generato da tools/campaign-maps/imgmap.py\nwindow.ADLG_CPMAPS = window.ADLG_CPMAPS || {};\nwindow.ADLG_CPMAPS.roman = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
