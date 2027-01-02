"""Compone le traduzioni fr/es/de dei nomi delle unità e degli eserciti in data/lists_i18n.json.
units.json: nomi base italiani (in ordine); units.txt: id|fr|es|de («=» come l'italiano, «*x» uguale per tutti).
Le date («dopo il 1400», «prima del 275 a.C.») sono separate e composte in automatico."""
import json, re, sys, os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, "..", ".."); sys.path.insert(0, H)
from dates import split, date
LG = ("fr", "es", "de")
B = json.load(open(f"{H}/units.json")); TR = {}
for r in open(f"{H}/units.txt", encoding="utf8").read().splitlines():
    p = r.split("|"); i = int(p[0])
    v = [B[i]] * 3 if p[1] == "=" else [p[1][1:]] * 3 if p[1][0] == "*" else p[1:4]
    assert len(v) == 3 and all(v), r
    TR.setdefault(B[i], dict(zip(LG, v)))
W = lambda s: re.findall(r"[^\W\d_]+", s)
mid = {l: {w for t in TR.values() for w in W(t[l])[1:]} for l in LG}
first = {}
def low(s, l):  # minuscola dopo la data, se la parola non è un nome proprio o (in tedesco) un sostantivo
    w = W(s)[0] if W(s) else ""
    if not s.startswith(w) or not w or w.isupper(): return s
    lw = w[0].lower() + w[1:]
    ok = lw in mid[l] and w not in mid[l] or w in ("Équiper", "Protéger", "Equipar", "Proteger", "Ehemals") or l == "de" and re.search(r"isch(e|er|es|en)$", w)
    first.setdefault(l, {})[w] = ok
    return lw + s[len(w):] if ok else s
def comp(lab):
    b, p, sfx, par = split(lab); out = {}
    for l in LG:
        if not b: s = date(p, l); out[l] = s[0].upper() + s[1:]; continue
        t = TR[b][l]
        if sfx: t = f"{t} ({date(sfx, l)})" if par else f"{t} {date(sfx, l)}" if re.match(r"(Solo|Borghesi)", b) else f"{t}, {date(sfx, l)}"
        if p: d = date(p, l); d = d[0].upper() + d[1:]; t = f"{d}{' : ' if l == 'fr' else ': '}{low(t, l)}"
        out[l] = t.replace("a. C.", "a.C.").replace("d. C.", "d.C.")
    return {k: v.replace("a. C.", "a.C.").replace("d. C.", "d.C.") for k, v in out.items()}
if __name__ == "__main__":
    L = json.load(open(f"{R}/data/lists.json")); D = json.load(open(f"{R}/data/lists_i18n.json")); n = 0; miss = []
    def walk(o):
        if isinstance(o, list):
            for x in o: yield from walk(x)
        elif isinstance(o, dict):
            if o.get("label") and isinstance(o["label"], str): yield o
            for x in o.values(): yield from walk(x)
    for it in walk(L):
        lab = it["label"]; e = D.get(lab, {})
        if all(e.get(l) for l in LG) and lab not in TR: continue
        try: c = comp(lab)
        except KeyError as k: miss.append((lab, str(k))); continue
        en = it.get("label_en") or e.get("en"); D[lab] = {**({"en": en} if en else {}), **c}; n += 1
    FR = json.load(open(f"{H}/listnames-fr.json"))
    for r in open(f"{H}/listnames.txt", encoding="utf8").read().splitlines():
        i, es, de = r.split("|"); D["#" + i] = {"fr": FR[i], "es": es, "de": de}
    json.dump(D, open(f"{R}/data/lists_i18n.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(n, "etichette;", len(miss), "mancanti", miss[:20])
    for l in LG: print(l, {k: v for k, v in first.get(l, {}).items()})
