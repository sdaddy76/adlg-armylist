# torneo a doppia lista: l'iscritto sceglie Lista A o B; le due liste devono essere dello stesso esercito
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "55555555-5555-5555-5555-555555555555"
TO = [{"id": TID, "name": "Torneo Doppio", "location": "Roma", "event_date": "2027-06-01", "end_date": "2027-06-01", "points": 200, "list_mode": "all", "rules": [], "published": True,
       "created_by": "zz", "allies_allowed": True, "schedule": [], "lists_deadline": "2027-05-20T20:00:00Z", "dual_lists": True, "pairing": {"mode": "variable"}}]
SUB = [{"list_no": 1, "list_id": 9, "review_status": "pending", "created_at": "2026-12-20T10:00:00Z"}]
POSTS = []
def handle(route):
    req = route.request; path = up.urlparse(req.url).path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'): body = 'false' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    elif path.startswith('submissions'):
        if req.method == 'POST': POSTS.append(json.loads(req.post_data)); body = json.dumps({"id": "new"})
        else: body = json.dumps(SUB)
    elif path.startswith('profiles'): body = json.dumps([{"id": "u1", "is_admin": False, "first_name": "Mario", "last_name": "Rossi", "club": "Roma", "country": "IT", "country_at": "2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"status":"sent"}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it');localStorage.removeItem('adlg-army')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(1500)
    pg.select_option('#selTour', TID); pg.wait_for_timeout(500)
    pg.evaluate("()=>{const s=document.getElementById('selList'); s.value='53'; s.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(1200)
    stat = pg.inner_text('#dualStat'); info = pg.inner_text('#tourInfo')
    print('stato', stat, 'doppia' in info.lower())
    if 'inviata #9' not in stat or 'Lista B' not in stat or 'doppia lista' not in info.lower(): errs.append('stato delle liste A/B non corretto')
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    pg.click('#bSend'); pg.wait_for_timeout(800)
    opts = pg.locator('#pickMenu button').all_inner_texts(); print('scelte', opts)
    if len(opts) != 2 or 'inviata #9' not in opts[0]: errs.append('menu A/B non corretto: %s' % opts)
    pg.locator('#pickMenu button').nth(1).click(); pg.wait_for_timeout(800)
    toast = pg.evaluate("()=>[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join('|')")
    print('esercito diverso', 'stesso esercito' in toast, POSTS)
    if 'stesso esercito' not in toast or POSTS: errs.append('lista B di un esercito diverso non bloccata')
    bb = pg.locator('#bSend').bounding_box(); pg.screenshot(path='/tmp/dual.png', clip={'x': 0, 'y': max(0, bb['y'] - 230), 'width': 1300, 'height': 300})
    print('errs', errs); b.close()
