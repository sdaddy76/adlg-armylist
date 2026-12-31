# Mappa di campagna su uno sfondo illustrato: città messe a mano sull'immagine, strade calcolate solo sulla terraferma
# e rotte solo sul mare (percorso più breve su una griglia ricavata dall'immagine). Uscita: js/campaign-maps-img.js
#   python3 imgmap.py   (servono Pillow, numpy, scipy; i collegamenti vengono da roman.mjs via node)
import json, re, math, heapq, subprocess, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ni
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")

POS_ROMAN = {
 "roma": (617, 388, "w"), "capua": (664, 405, "n"), "neap": (651, 426, "sw"), "benev": (684, 412, "ne"), "arret": (601, 351, "w"), "pisae": (580, 338, "w"), "arim": (621, 332, "ne"), "ancon": (641, 360, "e"),
 "taren": (716, 457, "sw"), "brund": (741, 450, "s"), "rheg": (697, 498, "e"), "genua": (541, 330, "w"), "plac": (556, 313, "e"), "medio": (540, 298, "n"), "aquil": (626, 305, "n"),
 "syrac": (671, 534, "se"), "mess": (676, 511, "ne"), "panor": (640, 509, "n"), "lilyb": (619, 518, "w"), "agrig": (645, 535, "s"), "caral": (543, 471, "w"), "aler": (557, 381, "e"),
 "massa": (486, 355, "n"), "narbo": (455, 346, "n"), "empor": (421, 371, "e"), "tarra": (386, 398, "e"), "sagun": (351, 430, "e"), "cnova": (336, 464, "s"), "gades": (202, 484, "w"), "cordu": (251, 455, "n"),
 "numan": (311, 356, "n"), "tolet": (266, 391, "n"), "carth": (563, 539, "e"), "utica": (545, 531, "n"), "hadru": (568, 585, "e"), "zama": (540, 566, "w"), "cirta": (476, 536, "s"), "hippo": (510, 523, "n"),
 "iol": (401, 519, "s"), "tingis": (221, 506, "s"), "leptis": (651, 641, "s"), "cyren": (831, 656, "s"), "alexa": (1031, 663, "s"), "dyrr": (768, 398, "e"), "apoll": (775, 425, "e"), "pella": (831, 417, "n"),
 "thess": (850, 427, "e"), "demet": (826, 465, "w"), "athen": (853, 506, "e"), "corin": (831, 497, "w"), "sparta": (831, 530, "s"), "byzan": (956, 407, "n"), "perga": (936, 460, "e"), "ephes": (941, 495, "e"),
 "rhod": (962, 541, "s"), "ancyr": (1041, 431, "n"), "tarsus": (1096, 505, "n"), "antio": (1141, 516, "e"), "salam": (1081, 556, "s"), "tyrus": (1141, 571, "e") }

POS_EU = {
 "wessex": (385, 215, "e"), "mercia": (368, 178, "e"), "jorvik": (384, 148, "e"), "northu": (372, 118, "e"), "cymru": (328, 190, "w"), "alba": (358, 72, "e"), "mide": (300, 125, "w"), "munster": (262, 150, "s"),
 "normand": (358, 270, "n"), "flandre": (430, 258, "n"), "francia": (396, 288, "e"), "champ": (428, 314, "e"), "breizh": (306, 272, "w"), "blois": (364, 312, "w"), "poitou": (336, 346, "w"), "gascon": (318, 386, "w"),
 "tolosa": (350, 420, "s"), "bourg": (442, 346, "e"), "provence": (445, 420, "s"), "auverg": (386, 366, "e"), "lorr": (460, 294, "e"),
 "leon": (176, 416, "n"), "castil": (230, 418, "n"), "navarra": (284, 412, "n"), "barcel": (336, 468, "e"), "saraq": (284, 452, "s"), "tulayt": (226, 476, "w"), "algarb": (146, 490, "w"), "ishbil": (190, 540, "s"),
 "qurtub": (236, 524, "e"), "balans": (300, 510, "e"),
 "frisia": (460, 216, "n"), "saxony": (536, 226, "n"), "franco": (492, 266, "s"), "swabia": (506, 316, "s"), "bavaria": (560, 302, "e"), "bohemia": (590, 262, "n"),
 "lombard": (490, 432, "w"), "venezia": (540, 420, "n"), "tuscany": (506, 456, "w"), "papal": (536, 492, "w"), "benev": (572, 514, "ne"), "salerno": (576, 536, "sw"), "apulia": (612, 522, "e"), "sicilia": (552, 596, "s"),
 "sardin": (478, 550, "w"), "corsica": (482, 484, "w"),
 "jutland": (522, 160, "w"), "danmark": (552, 174, "s"), "skane": (592, 166, "e"), "viken": (520, 86, "w"), "gota": (588, 134, "e"), "svea": (612, 96, "e"),
 "pomer": (626, 206, "s"), "polonia": (690, 226, "n"), "silesia": (660, 266, "s"), "prussia": (726, 168, "n"), "lithua": (790, 150, "n"), "novgor": (842, 96, "e"), "polotsk": (900, 150, "n"), "smolen": (980, 122, "n"),
 "kiev": (900, 290, "e"), "volhyn": (800, 250, "n"), "cherni": (930, 220, "n"), "patzin": (1002, 282, "e"), "crimea": (895, 382, "n"),
 "hungary": (650, 342, "n"), "croatia": (616, 440, "e"), "serbia": (690, 462, "n"), "bulgar": (762, 466, "n"), "wallach": (780, 424, "n"), "thessal": (716, 512, "w"), "dyrrach": (668, 482, "w"), "hellas": (734, 556, "w"),
 "pelopon": (722, 606, "w"), "thrace": (770, 496, "n"), "constan": (802, 514, "e"), "nicaea": (838, 540, "e"), "anatol": (872, 562, "s"), "kappad": (942, 540, "n"), "chaldia": (1004, 478, "n"), "armenia": (1086, 486, "e"),
 "georgia": (1092, 430, "n"), "antioch": (996, 596, "e"), "aleppo": (1046, 602, "e"), "damasc": (1046, 656, "e"), "tripoli": (996, 642, "e"), "jerusal": (1002, 700, "e"), "cyprus": (938, 642, "s"), "crete": (772, 662, "s"),
 "misr": (906, 758, "w"), "alexan": (862, 752, "w"), "damiet": (946, 748, "e"), "cyrena": (730, 736, "s"), "tripol": (526, 706, "s"), "qayraw": (456, 636, "w"), "mahdia": (478, 656, "s"), "bgayet": (400, 606, "s"),
 "algiers": (340, 606, "s"), "tahert": (300, 636, "s"), "morocco": (216, 626, "s"), "tamesna": (150, 600, "w"), "sijilm": (232, 690, "s") }
# guerra punica: stesse città della mappa romana, più quelle di quella campagna; coordinate sul ritaglio (y - 205)
POS_PUNIC = {k: (v[0], v[1] - 205, v[2]) for k, v in dict(POS_ROMAN, cannae=(707, 425, "n"), perus=(617, 366, "e"), croton=(709, 477, "e"), cremo=(574, 306, "n"), tauri=(520, 309, "w"), arel=(473, 338, "n"),
  ilerd=(364, 382, "n"), castu=(287, 447, "s"), siga=(296, 541, "s"), leptm=(560, 607, "s")).items()}
MAPS = [
 dict(name="punic", mjs="punic.mjs", png="punic-src.png", jpg="img/campaign/punic.jpg", pos=POS_PUNIC, dark=430, grow=5, frame=(66, 60, 70, 75), scale=2, wall=890,
      seeds=[(800, 395), (600, 255), (680, 165), (120, 95), (700, 355), (450, 235)], seabox=[],
      extra={"k": 1.2, "title": [972, 104, 38], "texts": [["218 – 202 a.C.", "218 – 202 BC", 444, 1000, 44]],
             "seas": [["Mare Mediterraneo", "Mediterranean Sea", 1500, 800, 1], ["Mar Tirreno", "Tyrrhenian Sea", 1236, 520, 0]]}),
 dict(name="roman", mjs="roman.mjs", png="roman-src.png", jpg="img/campaign/roman.jpg", pos=POS_ROMAN, dark=430, grow=5, frame=(80, 70, 70, 70),
      seeds=[(800, 600), (600, 460), (1000, 580), (680, 370), (120, 300), (280, 230), (1070, 330), (700, 560), (930, 585), (1100, 560)], seabox=[],
      extra={"title": [737, 52, 26], "texts": [["264 – 146 a.C.", "264 – 146 BC", 222, 705, 22], ["S·P·Q·R", "S·P·Q·R", 1273, 610, 26]],
             "seas": [["Mare Mediterraneo", "Mediterranean Sea", 800, 612, 1], ["Mar Nero", "Black Sea", 1075, 332, 0], ["Oceano Atlantico", "Atlantic Ocean", 150, 262, 0]]}),
 dict(name="europe1066", mjs="europe1066.mjs", png="europe1066-src.png", jpg="img/campaign/europe1066.jpg", pos=POS_EU, dark=470, grow=4, frame=(72, 50, 50, 50),
      seeds=[(150, 250), (520, 545), (650, 660), (880, 690), (600, 480), (930, 430), (945, 362), (650, 165), (440, 150), (250, 330), (430, 470), (760, 690), (300, 560), (430, 205), (350, 243), (340, 247), (362, 240), (372, 244), (480, 60), (490, 120)],
      seabox=[(744, 526, 830, 656)],
      extra={"title": [728, 46, 24], "texts": [["1066", "1066", 1318, 722, 34]],
             "seas": [["Oceano Atlantico", "Atlantic Ocean", 170, 300, 0], ["Mare Mediterraneo", "Mediterranean Sea", 690, 690, 1], ["Mar Nero", "Black Sea", 935, 428, 0], ["Mare del Nord", "North Sea", 455, 130, 0]]}),
]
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

OUT = "// Mappe di campagna su sfondo illustrato: generato da tools/campaign-maps/imgmap.py\nwindow.ADLG_CPMAPS = window.ADLG_CPMAPS || {};\n"
for M in MAPS:
    src = json.loads(subprocess.check_output(["node", "-e", "import('%s/%s').then(m=>console.log(JSON.stringify({N:m.N,E:m.E})))" % (HERE, M["mjs"])]))
    im = Image.open(os.path.join(HERE, "img", M["png"])).convert("RGB"); W, H = im.size; POS = M["pos"]
    Z = M.get("scale", 1); (im.resize((W * Z, H * Z), Image.LANCZOS) if Z > 1 else im).save(os.path.join(ROOT, M["jpg"]), quality=80 if Z > 1 else 86, optimize=True, progressive=True)
    s = np.asarray(im).astype(int).sum(2); dark = ni.binary_dilation(s < M["dark"], iterations=1)
    if M.get("wall"): dark[:, M["wall"]:M["wall"] + 4] = True  # sul bordo del ritaglio la costa è tagliata: si chiude
    lab, _ = ni.label(~dark)
    sea = np.zeros(s.shape, bool)
    for x, y in M["seeds"]:
        if lab[y, x]: sea |= lab == lab[y, x]
    sea = ni.binary_dilation(sea, iterations=M["grow"])
    for x1, y1, x2, y2 in M["seabox"]: sea[y1:y2, x1:x2] = True
    G = 4; GW, GH = W // G, H // G
    seaG = sea[:GH * G, :GW * G].reshape(GH, G, GW, G).mean((1, 3)) > .5
    ft, fb, fl, fr = M["frame"]; frame = np.zeros((GH, GW), bool); frame[:ft // G] = True; frame[-(fb // G):] = True; frame[:, :fl // G] = True; frame[:, -(fr // G):] = True
    landG = ~seaG & ~frame; seaG = seaG & ~frame
    nodes = []; bad = []
    for n in src["N"]:
        x, y, lab_ = POS[n[0]]; nodes.append([n[0], n[1], x, y, n[4], n[5], n[6], n[7], n[8], n[9], n[10], lab_])
    P = {n[0]: (n[2], n[3]) for n in nodes}; roads = []; routes = []
    for e in src["E"]:
        seaE = len(e) > 2 and e[2]; d = route(seaG if seaE else landG, P[e[0]], P[e[1]], 2.5 if seaE else 4)
        if not d and seaE: d = "M%d,%d L%d,%d" % (P[e[0]] + P[e[1]]); print("  rotta diretta:", e[0], e[1])
        if not d: bad.append("%s–%s" % (e[0], e[1]))
        roads.append(0 if seaE else (d or 0)); routes.append((d or 0) if seaE else 0)
    print(M["name"], "collegamenti", len(src["E"]), "strade senza percorso via terra:", bad)
    if Z > 1:  # percorsi calcolati sull'originale, poi portati alla misura ingrandita
        up = lambda d: re.sub(r"\d+", lambda m: str(int(m.group()) * Z), d) if d else d
        roads, routes = [up(d) for d in roads], [up(d) for d in routes]; W *= Z; H *= Z
        for n in nodes: n[2] *= Z; n[3] *= Z
    out = {"img": M["jpg"], "w": W, "h": H, "nodes": nodes, "edges": [e[:3] for e in src["E"]], "roads": roads, "routes": routes}; out.update(M["extra"])
    OUT += "window.ADLG_CPMAPS.%s = %s;\n" % (M["name"], json.dumps(out, ensure_ascii=False, separators=(",", ":")))
open(os.path.join(ROOT, "js", "campaign-maps-img.js"), "w").write(OUT)
