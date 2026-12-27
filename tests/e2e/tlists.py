# info del torneo: «Liste ricevute» per list checker e organizzatore (scarica Excel); admin: invio a nome di un iscritto dal costruttore
import json, base64, time, urllib.parse as up, openpyxl
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "33333333-3333-3333-3333-333333333333"
TO = [{"id": TID, "name": "Akra", "event_date": "2027-01-15", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "u1", "pairing": {"mode": "fixed"}}]
PL = [{"id": "p%d" % i, "tournament_id": TID, "name": "Nome Cognome%d" % i, "first_name": "Nome", "last_name": "Cognome%d" % i, "club": "C", "units": 10, "dropped": i == 4, "user_id": "x%d" % i if i != 3 else None} for i in range(5)]
ST = {"p0": "missing", "p1": "pending", "p2": "approved", "p3": "offline", "p4": "missing"}
def handle(route):
    req = route.request; path = up.urlparse(req.url).path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'):
        RPCS.append((path, req.post_data))
        body = json.dumps(ST) if 'list_status' in path else json.dumps(LISTS_RPC) if 'tournament_lists' in path else '"new-sub"' if 'admin_submit' in path else 'true' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    elif path.startswith('tournament_players'): body = json.dumps(PL)
    elif path.startswith('profiles'): body = json.dumps([{"id": "u1", "is_admin": True, "display_name": "Admin"}])
    elif path.startswith('submissions'): SUBREAD.append(req.url)
    route.fulfill(status=200, content_type='application/json', body=body)
CALLS = []; SUBREAD = []; RPCS = []
ARMY = json.loads('{"list": 126, "points": 200, "year": 905, "options": [2], "tournament": null, "corps": [\n  {"ally": null, "general": {"quality": "Stratega", "included": true, "includedIn": 0}, "units": [{"slot": "cavalleria-tematica", "item": 0, "qty": 6, "upgrades": []}, {"slot": "skoutatoi", "item": 0, "qty": 4, "upgrades": []}, {"slot": "kataphraktoi", "item": 0, "qty": 1, "upgrades": []}]},\n  {"ally": null, "general": {"quality": "Competente", "unreliable": true}, "units": [{"slot": "cursores", "item": 0, "qty": 2, "upgrades": []}, {"slot": "arcieri", "item": 0, "qty": 2, "upgrades": []}]},\n  {"ally": {"list": 158, "options": []}, "general": {"quality": "Ordinario"}, "units": [{"slot": "guerrieri-slavi", "item": 0, "qty": 3, "upgrades": []}, {"slot": "cavalleria-slava", "item": 0, "qty": 1, "upgrades": []}]}]}')  # esercito di prova (Bizantini tematici, 157 punti)
LISTS_RPC = [{'player_id': 'p1', 'name': 'Nome Cognome1', 'club': 'C', 'dropped': False, 'offline': False, 'lists': [{'id': 's1', 'list_no': 1, 'list_id': 126, 'total': 157, 'valid': True, 'review_status': 'pending', 'created_at': '2026-12-20T10:00:00Z', 'data': {'army': ARMY}, 'text': 'testo'}]}, {'player_id': 'p0', 'name': 'Nome Cognome0', 'club': 'C', 'dropped': False, 'offline': False, 'lists': []}]
def fn(route):
    CALLS.append((route.request.url, route.request.post_data)); route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'sent', 'n': 1}))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', fn)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('[data-tgtab="players"]', timeout=15000)
    pg.click('[data-tgtab="players"]'); pg.wait_for_selector('.tgp tbody tr', timeout=5000); pg.wait_for_timeout(800)
    pg.evaluate("()=>document.querySelector('[data-tgtab=info]').click()"); pg.wait_for_selector('.tglists', timeout=8000)
    print('righe', pg.locator('.tglists tbody tr').count(), pg.inner_text('.tglists h3'))
    with pg.expect_download() as d: pg.evaluate("()=>document.querySelector('[data-tldl=s1]').click()")
    path = '/tmp/tl.xlsx'; d.value.save_as(path); ws = openpyxl.load_workbook(path, data_only=True)['Standard format (200 pts)']
    print('excel', d.value.suggested_filename, ws['J44'].value, ws['D44'].value)
    if ws['J44'].value != 157: errs.append('excel scaricato senza totale giusto: %s' % ws['J44'].value)
    # invio a nome di un iscritto dal costruttore (admin)
    pg.evaluate("()=>{const a=ADLG_TEST.army();}")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(800)
    pg.evaluate("(a)=>{a.tournament='%s';ADLG_TEST.useArmy(a);}" % TID, ARMY); pg.select_option('#selTour', TID); pg.wait_for_timeout(600)
    pg.on('dialog', lambda d: d.accept()); print('bSendAs visibile', pg.locator('#bSendAs').is_visible())
    if not pg.locator('#bSendAs').is_visible(): errs.append('pulsante invio a nome di un iscritto assente')
    else:
        pg.evaluate("()=>document.getElementById('bSendAs').click()"); pg.wait_for_selector('#pickMenu button', timeout=5000); pg.evaluate("()=>[...document.querySelectorAll('#pickMenu button')].find(b=>/Cognome1/.test(b.textContent)).click()"); pg.wait_for_timeout(1500)
        sub = [r for r in RPCS if 'admin_submit' in r[0]]; sl = [c for c in CALLS if 'send-list' in c[0]]
        print('submit', sub[-1][1][:120] if sub else None, 'send', sl[-1][1] if sl else None)
        if not sub or json.loads(sub[-1][1]).get('p_player') != 'p1': errs.append('invio a nome non registrato: %s' % sub)
        if not sl or json.loads(sl[-1][1]).get('player_id') != 'p1': errs.append('email al list checker non chiesta')
    print('errs', errs); b.close()
