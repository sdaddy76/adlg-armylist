# statistiche: bandiere delle nazioni degli utenti registrati, visibili anche senza accesso
import json
from playwright.sync_api import sync_playwright
def rest(r):
    if "adlg_stats_countries" in r.request.url:
        return r.fulfill(status=200, content_type="application/json", body=json.dumps([{"country": "IT", "n_users": 41}, {"country": "ES", "n_users": 12}, {"country": "FR", "n_users": 5}]))
    return r.fulfill(status=200, content_type="application/json", body="[]")
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/rest/v1/**", rest); pg.route("**/auth/v1/**", lambda r: r.fulfill(status=401, content_type="application/json", body="{}"))
    pg.goto("http://localhost:8771/?test=1#stats"); pg.wait_for_selector("#stCountries .cflag", timeout=15000)
    print("bandiere", pg.locator("#stCountries .cflag").count(), pg.inner_text("#stCountries").replace("\n", " | ")[:160])
    if pg.locator("#stCountries .cflag").count() != 3: errs.append("bandiere mancanti")
    print("errs", errs); b.close()
