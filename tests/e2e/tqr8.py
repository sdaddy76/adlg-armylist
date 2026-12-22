# QR dei tavoli da stampare: 8 per foglio A4
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "33333333-3333-3333-3333-333333333333"
TO = [{"id": TID, "name": "Akra", "event_date": "2027-01-15", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "u1", "pairing": {"mode": "fixed"}}]
PL = [{"id": "p%d" % i, "tournament_id": TID, "name": "Nome Cognome%d" % i, "first_name": "Nome", "last_name": "Cognome%d" % i, "club": "C", "units": 10, "dropped": False} for i in range(20)]
ST = {"p0": "missing", "p1": "pending", "p2": "approved", "p3": "offline", "p4": "missing"}
def handle(route):
    req = route.request; path = up.urlparse(req.url).path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'): body = json.dumps(ST) if 'list_status' in path else 'true' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    elif path.startswith('tournament_players'): body = json.dumps(PL)
    elif path.startswith('tournament_games'):
        body = json.dumps([{"id": "g%d" % i, "tournament_id": TID, "round": 1, "table_no": i + 1, "p1": "p%d" % (2 * i), "p2": "p%d" % (2 * i + 1), "r1": None, "updated_at": "2027-01-01T00:00:00Z"} for i in range(10)])
    elif path.startswith('tournament_tables'):
        body = json.dumps([{"table_no": i, "token": "tok%02d" % i} for i in range(1, 11)])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('[data-tgtab="players"]', timeout=15000)
    pg.click('[data-tgtab="rounds"]'); pg.wait_for_selector('#tgQr', timeout=5000)
    with pg.expect_popup() as pi: pg.click('#tgQr')
    w = pi.value; w.wait_for_load_state(); w.wait_for_timeout(500)
    pages = w.locator('section.pg').count(); per = [w.locator('section.pg').nth(k).locator('.q').count() for k in range(pages)]
    w.emulate_media(media='print'); w.pdf(path='/tmp/qr.pdf', format='A4', prefer_css_page_size=True)
    import subprocess; n = subprocess.run(['python3', '-c', "import pypdf;print(len(pypdf.PdfReader('/tmp/qr.pdf').pages))"], capture_output=True, text=True).stdout.strip()
    print('fogli', pages, per, 'pagine pdf', n)
    if per != [8, 2] or n not in ('2', ''): errs.append('QR non disposti 8 per foglio: %s / pdf %s' % (per, n))
    print('errs', errs); b.close()
