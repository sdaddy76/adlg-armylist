# Pagina tornei: di norma solo i tornei futuri (elenco e mappa); filtro per nazione; spunta per vedere anche i passati
import json, sys, datetime
from playwright.sync_api import sync_playwright
d = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
T = [dict(id="11111111-1111-1111-1111-111111111111", name="Futuro Spagna", event_date=d(30), end_date=d(31), country="es", lat=38.3, lng=-0.5, points=200, published=True, rules=[], location="Alicante"),
     dict(id="22222222-2222-2222-2222-222222222222", name="Futuro Italia", event_date=d(60), end_date=d(60), country="it", lat=41.9, lng=12.5, points=200, published=True, rules=[], location="Roma"),
     dict(id="33333333-3333-3333-3333-333333333333", name="Passato Italia", event_date=d(-60), end_date=d(-59), country="it", lat=45.4, lng=9.2, points=200, published=True, rules=[], location="Milano")]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT")
    def rest(r):
        u = r.request.url
        if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(T))
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('#tfCc', timeout=30000); pg.wait_for_timeout(500)
    st = lambda: pg.evaluate("({cards:[...document.querySelectorAll('.tcard h3')].map(e=>e.textContent), pins:document.querySelectorAll('#tourMap .leaflet-marker-icon').length})")
    s0 = st(); print('predefinito', s0)
    if s0['pins'] != 2 or any('Passato' in c for c in s0['cards']): errs.append('di norma devono vedersi solo i 2 tornei futuri: %s' % s0)
    pg.select_option('#tfCc', 'it'); pg.wait_for_timeout(500); s1 = st(); print('Italia', s1)
    if s1['cards'] != ['Futuro Italia'] or s1['pins'] != 1: errs.append('filtro Italia: %s' % s1)
    pg.check('#tfPast'); pg.wait_for_timeout(500); s2 = st(); print('Italia + passati', s2)
    if s2['pins'] != 2 or 'Passato Italia' not in s2['cards']: errs.append('con i passati: %s' % s2)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
