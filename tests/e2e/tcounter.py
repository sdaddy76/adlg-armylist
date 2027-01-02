# statistiche: contromosse contro un tipo di unità avversaria, con torneo ed esercito avversario
import json
from playwright.sync_api import sync_playwright
T = {"id": "cccccccc-0000-0000-0000-000000000002", "name": "Torneo prova", "published": True, "event_date": "2099-01-10", "end_date": "2099-01-11",
     "list_mode": "period", "period_from": -500, "period_to": 0, "points": 200, "rules": [{"kind": "exclude", "type": "Elephant"}], "allies_allowed": True}
def rest(r): return r.fulfill(status=200, content_type="application/json", body=json.dumps([T]) if "/tournaments" in r.request.url else "[]")
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    for w, lang in ((1280, "it"), (390, "de"), (390, "it"), (1280, "es")):
        pg = b.new_page(viewport={"width": w, "height": 900}, locale="it-IT"); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('adlg-lang','%s')" % lang)
        pg.route("**/rest/v1/**", rest); pg.route("**/auth/v1/**", lambda r: r.fulfill(status=401, content_type="application/json", body="{}"))
        pg.goto("http://localhost:8771/?test=1#stats"); pg.wait_for_selector("#ctTour", timeout=15000); pg.wait_for_timeout(1500)
        pg.select_option("#ctFoe", "f:a2mh"); n0 = pg.locator("#ctCard .fres").count(); u0 = pg.locator(".ctu").count()
        pg.select_option("#ctTour", T["id"]); pg.select_option("#ctFoe", "f:kn") if pg.locator('#ctFoe option[value="f:kn"]').count() else pg.select_option("#ctFoe", "f:spear")
        pg.click("#ctAllA"); n1 = pg.locator("#ctCard .fres").count(); txt = pg.inner_text("#ctCard")
        if not (n0 == 12 and u0 == 8 and 12 < n1 < 300): errs.append("conteggi %s %s %s" % (n0, u0, n1))
        if "Elefante élite" in txt: errs.append("unità esclusa dal torneo")
        pg.select_option("#ctArmy", "43"); pg.select_option("#ctFoe", "f:pike"); pg.select_option("#ctTerr", "1")
        if pg.locator("#ctCard details").count(): errs.append("avversario scelto: elenco superfluo")
        ov = pg.evaluate("document.documentElement.scrollWidth-innerWidth")
        if ov > 0: errs.append("sbordo %s %s" % (w, ov))
        pg.locator("#ctCard").screenshot(path="/tmp/ct_%s_%s.png" % (w, lang))
        if lang == "it" and w == 1280:
            pg.locator("[data-ctopen]").first.click(); pg.wait_for_timeout(600)
            if pg.evaluate("()=>ADLG_TEST.army().tournament") != T["id"]: errs.append("costruttore")
        pg.close()
    print("errs", errs); b.close()
