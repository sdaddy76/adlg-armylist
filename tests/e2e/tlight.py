# semaforo delle liste accanto a ogni iscritto (gestione torneo, scheda Giocatori)
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "33333333-3333-3333-3333-333333333333"
TO = [{"id": TID, "name": "Akra", "event_date": "2027-01-15", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "u1", "pairing": {"mode": "fixed"}}]
PL = [{"id": "p%d" % i, "tournament_id": TID, "name": "Nome Cognome%d" % i, "first_name": "Nome", "last_name": "Cognome%d" % i, "club": "C", "units": 10, "dropped": i == 4} for i in range(5)]
ST = {"p0": "missing", "p1": "pending", "p2": "approved", "p3": "offline", "p4": "missing"}
def handle(route):
    req = route.request; path = up.urlparse(req.url).path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'): body = json.dumps(ST) if 'list_status' in path else 'true' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    elif path.startswith('tournament_players'): body = json.dumps(PL)
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('[data-tgtab="players"]', timeout=15000)
    pg.click('[data-tgtab="players"]'); pg.wait_for_selector('.tgp tbody tr', timeout=5000); pg.wait_for_timeout(800)
    k = pg.evaluate("()=>[...document.querySelectorAll('.tgp tbody tr')].map(r=>{const l=r.querySelector('.light');return l?l.className.replace('light','').trim():'?'})")
    lg = pg.inner_text('#tgLights')
    print('semafori', k, '|', lg.replace('\n', ' '))
    if k != ['red', 'yellow', 'green', 'green', ''] : errs.append('semafori sbagliati: %s' % k)
    if 'non ricevuta: 1' not in lg or 'da approvare: 1' not in lg or 'ok: 2' not in lg: errs.append('legenda sbagliata: ' + lg)
    pg.locator('#tgLights').screenshot(path='/tmp/light_lg.png'); pg.locator('.tgp').screenshot(path='/tmp/light_tab.png')
    print('errs', errs); b.close()
