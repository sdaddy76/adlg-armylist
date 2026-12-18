# diretta (proiettore): con 14 giocatori e nomi lunghi nessun nome deve sovrapporsi e la pagina sta nello schermo
import json
from playwright.sync_api import sync_playwright
TID = "bbbbbbbb-0000-0000-0000-000000000001"
names = ["Matteo Pasi", "Francesco Velotto", "Federico Vit", "Errico Scanavino", "Keith Martin-Smith", "Massimiliano Cretara", "Antonfilippo Caccaviello", "Luigi Viviano",
         "Massimo D'Amato", "Kenneth Jones", "Salvador Senabre", "Ciro Caccaviello", "Roberto Ricamo", "Diego Zullich"]
P = [{"id": "p%d" % i, "name": n, "club": ["Napoli", "Salerno", "Roma", "Udine"][i % 4], "list_id": [47, 73, 89, 44, 51, 53, 84][i % 7], "elo_no": 1000 + i * 37, "elo": 1500 + i} for i, n in enumerate(names)]
G = []
for r in range(1, 6):
    for k in range(7):
        a, b = P[(k * 2 + r) % 14]["id"], P[(k * 2 + 1 + r * 3) % 14]["id"]
        if a == b: b = P[(k * 2 + 5) % 14]["id"]
        G.append({"id": "g%d%d" % (r, k), "round": r, "table_no": k + 1, "p1": a, "p2": b, "r1": None if r == 5 and k > 2 else "W", "u1": 10, "u2": 10, "l1": 2, "l2": 10, "pts1": 96, "pts2": 30})
T = {"id": TID, "name": "Salerno torneo", "published": True, "event_date": "2026-12-18", "pairing": {"mode": "fixed", "public": True}, "points": 200}
def rest(r):
    u = r.request.url
    if "adlg_tournament_public" in u: return r.fulfill(status=200, content_type="application/json", body=json.dumps({"players": P, "games": G}))
    if "/tournaments" in u: return r.fulfill(status=200, content_type="application/json", body=json.dumps(T if "id=eq" in u else [T]))
    return r.fulfill(status=200, content_type="application/json", body="[]")
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    for (w, h) in [(1440, 810), (1920, 1080), (1280, 720), (414, 860)]:
        pg = b.new_page(viewport={"width": w, "height": h}, locale="it-IT"); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/rest/v1/**", rest); pg.route("**/auth/v1/**", lambda r: r.fulfill(status=401, content_type="application/json", body="{}"))
        pg.goto("http://localhost:8771/?test=1#proiettore-" + TID); pg.wait_for_selector(".pjrow", timeout=15000); pg.wait_for_timeout(800)
        over = pg.evaluate("()=>[...document.querySelectorAll('.pjrow > span')].filter(c=>c.scrollWidth>c.clientWidth+1).length")
        scroll = pg.evaluate("()=>document.documentElement.scrollHeight - innerHeight")
        print(w, h, "overflow", over, "scroll", scroll, "cols", pg.evaluate("()=>getComputedStyle(document.getElementById('projBody')).getPropertyValue('--pjcols')"))
        pg.screenshot(path="/tmp/pj_%d.png" % w); pg.close()
        if over: errs.append("nomi sovrapposti a %dx%d" % (w, h))
        if scroll > 1 and w > 800: errs.append("scorre a %dx%d" % (w, h))
    print("errs", errs); b.close()
