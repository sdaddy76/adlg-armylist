# Mappa di campagna su uno sfondo illustrato: città messe a mano sull'immagine, strade calcolate solo sulla terraferma
# e rotte solo sul mare (percorso più breve su una griglia ricavata dall'immagine). Uscita: js/campaign-maps-img.js
#   python3 imgmap.py   (servono Pillow, numpy, scipy; i collegamenti vengono da roman.mjs via node)
import json, re, math, heapq, subprocess, sys, os
import numpy as np
from PIL import Image, ImageFilter
from skimage import measure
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
 dict(name="punic", mjs="punic.mjs", png="punic-src.png", jpg="img/campaign/punic.jpg", pos=POS_PUNIC, dark=430, grow=5, frame=(66, 60, 70, 75), scale=2, wall=890, noterr=(225, 0, 760, 89),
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
# sfondi Midjourney: posizioni in pos-midjourney.json, mare già separato in img/<nome>-sea.png (bianco = mare)
PM = json.load(open(os.path.join(HERE, "pos-midjourney.json")))
def mj(name, frame, title, seas, texts=(), **kw):
    z = lambda l: [[*q[:2], q[2] * 2, q[3] * 2, *q[4:]] for q in l]
    MAPS.append(dict(name=name, mjs=name + ".mjs", png=name + "-src.jpg", seamask=name + "-sea.png", jpg="img/campaign/%s.jpg" % name, pos=PM[name], frame=frame, scale=2, G=3,
                     extra={"k": 1.2, "title": [v * 2 for v in title], "texts": [[*q[:4], q[4] * 2] for q in z(texts)], "seas": z(seas)}, **kw))
mj("hyw", (54, 54, 46, 46), (465, 84, 24), [["Golfo di Biscaglia", "Bay of Biscay", 165, 800, 0], ["Canale della Manica", "English Channel", 175, 400, 0], ["Mare del Nord", "North Sea", 470, 170, 0], ["Mediterraneo", "Mediterranean", 740, 1110, 0]], noterr=(85, 30, 680, 150))
mj("comuni", (66, 70, 58, 58), (810, 128, 15), [["Mare Adriatico", "Adriatic Sea", 645, 500, 1], ["Mar Ligure", "Ligurian Sea", 170, 590, 0], ["Mar Tirreno", "Tyrrhenian Sea", 480, 860, 1]], noterr=(670, 70, 940, 200))
mj("diadochi", (42, 48, 46, 46), (514, 53, 13), [["Mare Mediterraneo", "Mediterranean Sea", 268, 390, 1], ["Mar Nero", "Black Sea", 560, 185, 0], ["Mar Rosso", "Red Sea", 628, 610, 0], ["Mar Caspio", "Caspian Sea", 868, 290, 0], ["Golfo Persico", "Persian Gulf", 880, 560, 0]], noterr=(240, 20, 800, 90))
mj("crociate", (33, 36, 29, 30), (510, 57, 7.2), [["Mare di Levante", "Levantine Sea", 150, 300, 1], ["Mar Rosso", "Red Sea", 300, 600, 0], ["Golfo Persico", "Persian Gulf", 890, 560, 0]], noterr=(340, 30, 700, 80))
mj("onin", (34, 38, 32, 32), (548, 80, 15), [["Mar del Giappone", "Sea of Japan", 475, 185, 1], ["Oceano Pacifico", "Pacific Ocean", 800, 700, 1]], noterr=(230, 30, 860, 135))
mj("mongoli", (54, 56, 38, 38), (730, 76, 17), [["Mar Giallo", "Yellow Sea", 1185, 470, 0], ["Mar Cinese Orientale", "East China Sea", 1270, 640, 0], ["Mar Caspio", "Caspian Sea", 208, 360, 0], ["Mar del Giappone", "Sea of Japan", 1290, 270, 0]], noterr=(510, 30, 950, 135))
mj("alessandro", (62, 62, 50, 50), (770, 55, 13.5), [["Mare Mediterraneo", "Mediterranean Sea", 250, 420, 1], ["Mar Nero", "Black Sea", 500, 165, 0], ["Mar Caspio", "Caspian Sea", 850, 250, 0], ["Golfo Persico", "Persian Gulf", 890, 620, 0], ["Mare Arabico", "Arabian Sea", 1180, 672, 0], ["Mar Rosso", "Red Sea", 500, 650, 0]], noterr=(560, 20, 980, 100))
def big(m, n):
    # solo i mari veri: gli specchi d'acqua isolati (estuari, insenature chiuse) non portano da nessuna parte
    l, k = ni.label(m); sz = ni.sum(m, l, range(1, k + 1)); return np.isin(l, [i + 1 for i in range(k) if sz[i] >= n])
def spread(P, sea, frame, ports, D):
    # città troppo vicine per essere toccate col dito: si allontanano di pochi pixel restando sulla terra (i porti vicino al mare)
    ds = ni.distance_transform_edt(~sea); H, W = sea.shape; ft, fb, fl, fr = frame; O = dict(P); P = dict(P); R = int(D * .8)
    off = [(dx, dy) for dx in range(-R, R + 1) for dy in range(-R, R + 1) if dx * dx + dy * dy <= R * R]
    for _ in range(40):
        moved = False
        for k in P:
            near = [P[j] for j in P if j != k and math.hypot(P[j][0] - O[k][0], P[j][1] - O[k][1]) < D + R + 2]
            if all(math.hypot(q[0] - P[k][0], q[1] - P[k][1]) >= D for q in near): continue
            x0, y0 = O[k]; lim = max(10, ds[y0, x0] + 2) if k in ports else 1e9; best = P[k]; bc = 1e18
            for dx, dy in off:
                x, y = x0 + dx, y0 + dy
                if not (fl + 8 <= x < W - fr - 8 and ft + 8 <= y < H - fb - 8) or ds[y, x] < 5 or ds[y, x] > lim: continue
                c = sum(max(0, D - math.hypot(q[0] - x, q[1] - y)) ** 2 for q in near) * 4 + (dx * dx + dy * dy) * .15
                if c < bc - 1e-6: bc = c; best = (x, y)
            if best != P[k]: P[k] = best; moved = True
        if not moved: break
    m = [k for k in P if P[k] != O[k]]; L = list(P); mn = min(math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) for i, a in enumerate(L) for b in L[:i])
    print("  distanziate", len(m), "· spostamento massimo", round(max([math.hypot(P[k][0] - O[k][0], P[k][1] - O[k][1]) for k in m] or [0])), "· minima ora", round(mn), "voluta", round(D)); return P
def route(mask, A, B, coast_pen, snapr=12):
    inner = ni.binary_erosion(mask, iterations=2)
    def snap(p):
        c0, r0 = int(p[0] // G), int(p[1] // G); best = None; bd = 1e9
        for dr in range(-snapr, snapr + 1):
            for dc in range(-snapr, snapr + 1):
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

def cells(land, P, reach):
    # territorio di ogni città: i punti di terraferma più vicini via terra (Dijkstra da tutte le città insieme), entro una distanza massima
    ids = list(P); lab = np.full((GH, GW), -1); dist = np.full((GH, GW), 1e9); heap = []; rr, cc = np.nonzero(land)
    for i, k in enumerate(ids):
        x, y = P[k][0] / G, P[k][1] / G; j = np.argmin((cc + .5 - x) ** 2 + (rr + .5 - y) ** 2); r, c = rr[j], cc[j]
        if math.hypot(c - x, r - y) * G < 40: heapq.heappush(heap, (math.hypot(c - x, r - y), int(r), int(c), i))
    while heap:
        d, r, c, i = heapq.heappop(heap)
        if d >= dist[r, c]: continue
        dist[r, c] = d; lab[r, c] = i
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if not dr and not dc: continue
                r2, c2 = r + dr, c + dc
                if 0 <= r2 < GH and 0 <= c2 < GW and land[r2, c2]:
                    nd = d + (1.414 if dr and dc else 1)
                    if nd < dist[r2, c2] and nd * G < reach: heapq.heappush(heap, (nd, r2, c2, i))
    # contorni morbidi e combacianti: si sfuma ogni territorio e si tiene il più forte
    up = 2; stack = [ni.gaussian_filter(np.kron(lab == i, np.ones((up, up))).astype(np.float32), 1.8) for i in [-1] + list(range(len(ids)))]
    win = np.argmax(np.stack(stack), 0) - 1; out = []
    for i in range(len(ids)):
        d = ""
        for c in measure.find_contours(np.pad((win == i).astype(float), 1), .5):
            if len(c) < 14: continue
            q = measure.approximate_polygon(c, .7); d += "M" + "L".join("%d,%d" % (round((x - .5) * G / up), round((y - .5) * G / up)) for y, x in q[:-1]) + "Z"
        out.append(d or 0)
    return out

OUT = "// Mappe di campagna su sfondo illustrato: generato da tools/campaign-maps/imgmap.py\nwindow.ADLG_CPMAPS = window.ADLG_CPMAPS || {};\n"
for M in MAPS:
    src = json.loads(subprocess.check_output(["node", "-e", "import('%s/%s').then(m=>console.log(JSON.stringify({N:m.N,E:m.E})))" % (HERE, M["mjs"])]))
    im = Image.open(os.path.join(HERE, "img", M["png"])).convert("RGB"); W, H = im.size; POS = M["pos"]
    Z = M.get("scale", 1)
    if M.get("seamask"): sea = np.asarray(Image.open(os.path.join(HERE, "img", M["seamask"])).convert("L")) > 127
    else:
      s = np.asarray(im).astype(int).sum(2); dark = ni.binary_dilation(s < M["dark"], iterations=1)
      if M.get("wall"): dark[:, M["wall"]:M["wall"] + 4] = True  # sul bordo del ritaglio la costa è tagliata: si chiude
      lab, _ = ni.label(~dark)
      sea = np.zeros(s.shape, bool)
      for x, y in M["seeds"]:
          if lab[y, x]: sea |= lab == lab[y, x]
      sea = ni.binary_dilation(sea, iterations=M["grow"])
      for x1, y1, x2, y2 in M["seabox"]: sea[y1:y2, x1:x2] = True
    G = M.get("G", 4); GW, GH = W // G, H // G
    seaG = sea[:GH * G, :GW * G].reshape(GH, G, GW, G).mean((1, 3)) > .5
    ft, fb, fl, fr = M["frame"]; frame = np.zeros((GH, GW), bool); frame[:ft // G] = True; frame[-(fb // G):] = True; frame[:, :fl // G] = True; frame[:, -(fr // G):] = True
    landG = ~seaG & ~frame; seaG = seaG & ~frame
    # immagine: al doppio della misura (resta nitida ingrandendo); dentro la cornice la terra è più chiara e meno colorata,
    # così i colori dei territori si leggono bene
    a = np.asarray(im.resize((W * 2, H * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 70, 2))).astype(np.float32)
    m = np.kron(landG, np.ones((G * 2, G * 2), np.float32)); m = np.pad(m, ((0, H * 2 - m.shape[0]), (0, W * 2 - m.shape[1]))); m = ni.gaussian_filter(m, 7)[..., None]
    grey = a.mean(2, keepdims=True) * np.array([1.06, 1.0, .86], np.float32); soft = (a * .62 + grey * .38) * .76 + np.array([246, 234, 204], np.float32) * .24
    Image.fromarray(np.clip(a * (1 - m) + soft * m, 0, 255).astype(np.uint8)).save(os.path.join(ROOT, M["jpg"]), quality=76, optimize=True, progressive=True)
    SP = spread({n[0]: tuple(POS[n[0]][:2]) for n in src["N"]}, sea, M["frame"], {n[0] for n in src["N"] if n[10]}, .022 * W); POS = {k: (*SP[k], POS[k][2]) for k in SP}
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
    tg = landG.copy()
    if M.get("noterr"): x1, y1, x2, y2 = M["noterr"]; tg[y1 // G:y2 // G, x1 // G:x2 // G] = False  # non si colora sopra il cartiglio
    terr = cells(tg, P, M.get("reach", 75))
    if Z > 1:  # percorsi calcolati sull'originale, poi portati alla misura ingrandita
        up = lambda d: re.sub(r"\d+", lambda m: str(int(m.group()) * Z), d) if d else d
        roads, routes = [up(d) for d in roads], [up(d) for d in routes]; terr = [up(d) for d in terr]; W *= Z; H *= Z
        for n in nodes: n[2] *= Z; n[3] *= Z
    out = {"img": M["jpg"], "w": W, "h": H, "nodes": nodes, "edges": [e[:3] for e in src["E"]], "roads": roads, "routes": routes, "cells": terr}; out.update(M["extra"])
    OUT += "window.ADLG_CPMAPS.%s = %s;\n" % (M["name"], json.dumps(out, ensure_ascii=False, separators=(",", ":")))
open(os.path.join(ROOT, "js", "campaign-maps-img.js"), "w").write(OUT)
