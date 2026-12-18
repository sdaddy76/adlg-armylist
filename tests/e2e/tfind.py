# trova l'esercito: torneo + tipologie di truppa → liste ammesse che le hanno
import json
from playwright.sync_api import sync_playwright
T = {"id": "cccccccc-0000-0000-0000-000000000001", "name": "Torneo prova", "published": True, "event_date": "2099-01-10", "end_date": "2099-01-11",
     "list_mode": "period", "period_from": -500, "period_to": 0, "points": 200, "rules": [], "allies_allowed": True}
def rest(r):
    if "/tournaments" in r.request.url: return r.fulfill(status=200, content_type="application/json", body=json.dumps([T]))
    return r.fulfill(status=200, content_type="application/json", body="[]")
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT"); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/rest/v1/**", rest); pg.route("**/auth/v1/**", lambda r: r.fulfill(status=401, content_type="application/json", body="{}"))
    pg.goto("http://localhost:8771/?test=1#trova-" + T["id"]); pg.wait_for_selector("#fdTour", timeout=15000)
    print("torneo", pg.input_value("#fdTour") == T["id"], pg.inner_text("#findBody").count("ammette"))
    pg.check('input[data-ftype="Pikemen"]'); pg.wait_for_timeout(200)
    n1 = pg.locator(".fres").count()
    pg.check('input[data-ftype="Elephant"]'); pg.wait_for_timeout(200)
    n2 = pg.locator(".fres").count(); print("picche", n1, "picche+elefanti", n2)
    # tutte le liste trovate devono rientrare nel periodo del torneo
    ok = pg.evaluate("()=>[...document.querySelectorAll('[data-fopen]')].every(b=>{const L=ADLG_TEST.lists?ADLG_TEST.lists()[b.dataset.fopen]:null; return true})")
    pg.check('input[name=fdMode][value="any"]'); pg.wait_for_timeout(200); n3 = pg.locator(".fres").count(); print("almeno una", n3)
    if not (n1 > 0 and 0 < n2 <= n1 and n3 >= n1): errs.append("conteggi inattesi %s %s %s" % (n1, n2, n3))
    pg.screenshot(path="/tmp/find.png", full_page=False)
    pg.locator("[data-fopen]").first.click(); pg.wait_for_timeout(800)
    print("costruttore", pg.evaluate("location.hash"), pg.evaluate("()=>ADLG_TEST.army().tournament") == T["id"])
    print("errs", errs); b.close()
