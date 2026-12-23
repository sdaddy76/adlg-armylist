# «Le mie liste» sul telefono: nessuno scorrimento laterale, nome della lista cliccabile che apre il costruttore
import json, time, base64
from playwright.sync_api import sync_playwright
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000; uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "exp": exp, "role": "authenticated", "email": "prova@example.com"}) + ".firma"
user = {"id": uid, "email": "prova@example.com", "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
sess = {"access_token": tok, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": user}
army = {"list": 130, "points": 200, "corps": [{"ally": None, "general": {"quality": "Competente", "unreliable": False, "included": False, "includedIn": None}, "units": []} for _ in range(3)], "options": [], "tournament": None}
rows = [{"id": "1111111%d-2222-3333-4444-555555555555" % i, "name": n, "list_id": l, "points": 200, "total": 198, "valid": i % 2 == 0, "share_token": "abc" if i == 0 else None, "updated_at": "2026-12-22T10:00:00Z", "tournament_id": None, "is_public": i == 1}
        for i, (n, l) in enumerate([("Arabi della conquista per Estella 2027 versione lunga", 130), ("Cartagine", 58), ("Amorrei", 3)])]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 360, "height": 740}, locale="it-IT"); pg.on('pageerror', lambda e: errs.append(str(e)))
    def rest(r):
        u = r.request.url
        if '/rest/v1/armylists' in u and 'id=eq.' in u: return r.fulfill(status=200, content_type='application/vnd.pgrst.object+json', body=json.dumps({**rows[2], "data": {"army": {**army, "list": 3}}}))
        if '/rest/v1/armylists' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(rows))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Prova", "is_admin": False}))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess)))
    pg.goto('http://localhost:8771/?test=1#mine'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(1200)
    sw = pg.evaluate("()=>[document.documentElement.scrollWidth, innerWidth]"); print('larghezza', sw)
    if sw[0] > sw[1] + 1: errs.append('scorrimento laterale')
    over = pg.evaluate("()=>[...document.querySelectorAll('#mineBody tr[data-mrow] *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>e.tagName+'.'+e.className).slice(0,5)"); print('fuori', over)
    if over: errs.append('elementi fuori schermo')
    pg.screenshot(path='/tmp/minemob.png', full_page=True)
    pg.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    pg.locator('#mineBody a.mopen').nth(2).click(); pg.wait_for_timeout(1200)
    print('hash', pg.evaluate("location.hash"), pg.evaluate("()=>ADLG_TEST.army().list"))
    if not pg.evaluate("location.hash").startswith('#builder') or pg.evaluate("()=>ADLG_TEST.army().list") != 3: errs.append('il nome non apre la lista')
    print('errs', errs); b.close()
