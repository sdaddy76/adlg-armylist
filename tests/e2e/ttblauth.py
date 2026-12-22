# pagina del tavolo (QR): il modulo del risultato compare solo ai due giocatori, all'organizzatore o al list checker
import json, base64, time
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
from playwright.sync_api import sync_playwright
P = lambda n, me: {"name": n, "club": "C", "list_id": 53, "account": True, "me": me, "elo": 1500, "elo_no": 1, "units": 12}
def info(me=False, ref=False, acc=True):
    a, b = P("Mario Rossi", me), P("Luca Bianchi", False); a["account"] = b["account"] = acc
    return {"tournament": "Torneo", "table_no": 3, "mode": "fixed", "referee": ref, "game": {"id": "g", "round": 2, "validated": False, "p1": a, "p2": b, "live": None}, "reports": 0}
CASE = {}
def handle(route):
    path = route.request.url.split('/rest/v1/')[-1]
    route.fulfill(status=200, content_type='application/json', body=json.dumps(CASE['d']) if 'table_info' in path else '[]')
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    for name, d, want in [("estraneo", info(), False), ("giocatori senza account", info(acc=False), False), ("giocatore", info(me=True), True), ("organizzatore/checker", info(ref=True), True)]:
        CASE['d'] = d; pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(200); pg.goto('http://localhost:8771/?test=1#table-abc'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('#tableBody h3', timeout=10000)
        form = pg.locator('#tbForm').count() > 0; anon = pg.locator('[name=reporter_name]').count()
        lv = pg.locator('[data-lvside="2"] .lvplus').count()  # perdite dell'avversario: il giocatore le segna per entrambi
        print(name, 'modulo' if form else 'bloccato', anon, 'perdite avversario', lv)
        if form != want or anon or (want and not lv): errs.append('%s: atteso %s' % (name, want))
    print('errs', errs); b.close()
