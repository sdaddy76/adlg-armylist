# Pagina del singolo torneo (scheda Info): la mappa si disegna nel riquadro visibile, anche dopo essere passati dall'elenco dei tornei
import json, sys, datetime
from playwright.sync_api import sync_playwright
d = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
TID = "888fb927-772b-4a57-b5d7-d36c7feeb51c"
T = [dict(id=TID, name="Torneo Spagna", event_date=d(30), end_date=d(31), country="es", lat=40.4, lng=-3.7, points=200, published=True, rules=[], location="Madrid", list_mode="all", allies_allowed=True)]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 900})
    def rest(r):
        if '/rest/v1/tournaments' in r.request.url: return r.fulfill(status=200, content_type='application/json', body=json.dumps(T))
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('#tfCc', timeout=30000); pg.wait_for_timeout(500)
    pg.goto('http://localhost:8771/?test=1#tgame-%s/info' % TID); pg.wait_for_timeout(2500)
    st = pg.evaluate("(()=>{const v=document.getElementById('view-tgame'); const m=v.querySelector('#tourMap'); return {map: !!m, leaflet: !!(m && m.classList.contains('leaflet-container')), pins: v.querySelectorAll('.leaflet-marker-icon').length, h: m ? Math.round(m.getBoundingClientRect().height) : 0}})()")
    print(st)
    if not st['leaflet'] or st['pins'] != 1: errs.append('mappa della pagina del torneo vuota: %s' % st)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
