# cliccando sul nome del torneo si apre la pagina del torneo con le schede Info, Turni, Classifica…
import json
from playwright.sync_api import sync_playwright
TID = "44444444-4444-4444-4444-444444444444"
TO = [{"id": TID, "name": "Torneo Pubblico", "location": "Roma", "event_date": "2027-03-01", "end_date": "2027-03-01", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "zz", "schedule": [], "pairing": {"mode": "fixed"}, "description": "Torneo di prova."}]
PUB = {"players": [], "games": []}
def handle(route):
    path = route.request.url.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'): body = json.dumps(PUB) if 'tournament_public' in path else 'false' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 900}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('.tshead h3 a', timeout=10000); pg.click('.tshead h3 a'); pg.wait_for_timeout(1500)
    h = pg.evaluate('location.hash'); tabs = pg.locator('[data-tgtab]').all_inner_texts()
    print('pagina', h, tabs)
    if not h.startswith('#tgame-%s' % TID) or tabs[:3] != ['Info', 'Turni', 'Classifica'] or 'Torneo di prova' not in pg.inner_text('#tgPane'): errs.append('la pagina del torneo non si apre con tutte le schede')
    print('errs', errs); b.close()
