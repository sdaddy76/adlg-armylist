# classifica nazionale: modulo del torneo (nazione + domanda) e pagina della classifica con dati finti
import json
from playwright.sync_api import sync_playwright
T1 = {"id": "aaaaaaaa-0000-0000-0000-000000000001", "name": "Coppa Roma", "location": "Roma", "event_date": "2026-03-01", "end_date": "2026-03-01", "published": True, "country": "it", "national_ranking": True, "pairing": {"mode": "fixed"}, "points": 200}
T2 = {**T1, "id": "aaaaaaaa-0000-0000-0000-000000000002", "name": "Open Madrid", "country": "es", "national_ranking": False}
PL = lambda tid: {"players": [{"id": tid[-1] + "p1", "name": "Mario Rossi", "club": "Roma", "list_id": 58, "elo_no": 11}, {"id": tid[-1] + "p2", "name": "Juan Perez", "club": "Madrid", "list_id": 60, "elo_no": 22}],
                  "games": [{"id": "g" + tid[-1], "round": 1, "table_no": 1, "p1": tid[-1] + "p1", "p2": tid[-1] + "p2", "r1": "W", "u1": 10, "u2": 10, "l1": 2, "l2": 10, "pts1": 96, "pts2": 30}]}
def rest(r):
    u = r.request.url
    if "adlg_tournament_public" in u:
        tid = json.loads(r.request.post_data or "{}").get("p_tournament", "")
        return r.fulfill(status=200, content_type="application/json", body=json.dumps(PL(tid)))
    if "/tournaments" in u: return r.fulfill(status=200, content_type="application/json", body=json.dumps([T1, T2]))
    if "adlg_elo" in u: return r.fulfill(status=200, content_type="application/json", body=json.dumps([{"player_no": 11, "country": "Italia"}, {"player_no": 22, "country": "Spain"}]))
    return r.fulfill(status=200, content_type="application/json", body="[]")
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/rest/v1/**", rest); pg.route("**/auth/v1/**", lambda r: r.fulfill(status=401, content_type="application/json", body="{}"))
    pg.goto("http://localhost:8771/?test=1#ranking"); pg.wait_for_timeout(2500)
    print("rank", pg.inner_text("#rankBody")[:300].replace("\n", " | "))
    pg.goto("http://localhost:8771/?test=1#ranking-2026/it"); pg.wait_for_timeout(2000)
    txt = pg.inner_text("#rankBody"); print("it", "Mario Rossi" in txt, "Juan Perez" in txt, txt.count("Coppa") >= 0)
    pg.goto("http://localhost:8771/?test=1#ranking-2026/es"); pg.wait_for_timeout(1500); print("es-empty", "Mario Rossi" not in pg.inner_text("#rankBody"))
    print("errs", errs); b.close()
