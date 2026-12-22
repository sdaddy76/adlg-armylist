# modulo torneo: nazione in cui si gioca e domanda sulla classifica nazionale
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
TID="11111111-1111-1111-1111-111111111111"
TO=[{"id":TID,"name":"Akra","location":"Alicante","event_date":"2027-01-15","end_date":"2027-01-17","points":200,"list_mode":"lists","allowed_lists":[89,160],"period_from":-105,"period_to":950,"rules":[{"kind":"yearRequired"},{"kind":"mountedPts","n":60}],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[{"date":"2027-01-15","games":[{"time":"19:00"}]},{"date":"2027-01-16","games":[{"time":""},{"time":""},{"time":""}]}],"lists_deadline":"2027-01-06T22:59:00Z","lists_closed":False,"closed":False,"pairing":{"mode":"fixed","rounds":6,"club":"custom","clubUntil":4,"clubTop":20}}]
SAVED=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'):
        if 'set_pairing' in path: SAVED.append(req.post_data)
        body='true' if 'is_' in path else json.dumps({"players":[],"games":[]}) if 'tournament_public' in path else '[]'
    elif path.startswith('tournaments'):
        if req.method in ('POST','PATCH'): SAVED.append(req.post_data); body=json.dumps({'id':TID})
        else: body=json.dumps(TO)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":True,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    LOG=[]; pg.on('console', lambda m: LOG.append(m.type+': '+m.text[:220])); pg.on('pageerror', lambda e: LOG.append('PAGEERROR '+str(e)[:300]))
    pg.on('request', lambda r: LOG.append('req '+r.method+' '+r.url[:140]) if 'localhost' not in r.url else None)
    pg.on('requestfailed', lambda r: LOG.append('FAILED '+r.url[:140]+' '+str(r.failure)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.route('**/tile.openstreetmap.org/**', lambda r: r.abort())
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1&sbdebug=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(2000)
    for l in LOG: print('DIAG', l)
    print('DIAG ready', pg.evaluate("document.documentElement.dataset.ready||'-'"), pg.evaluate("localStorage.getItem('sb-zqhyoxayjeffffbxesww-auth-token') ? 'tok' : 'notok'"))
    pg.evaluate("()=>ADLG_TEST.tourForm(null)"); pg.wait_for_timeout(800)
    print('form', pg.locator('#tfCountry').count(), pg.locator('input[name=tfNat]').count(), 'default', pg.input_value('#tfCountry'))
    pg.fill('#tfName','Prova nazionale'); pg.fill('#tfDate','2027-02-01'); pg.fill('#tfEnd','2027-02-01'); pg.fill('#tfDead','2027-01-25T20:00')
    pg.click('#tfSave'); pg.wait_for_timeout(500); print('blocked', len(SAVED)==0)
    pg.check('input[name=tfNat][value="1"]'); print('help', pg.inner_text('#tfNatHelp'))
    pg.click('#tfSave'); pg.wait_for_timeout(1000)
    d=json.loads(SAVED[-1]) if SAVED else {}; d=d[0] if isinstance(d,list) else d
    print('saved', d.get('country'), d.get('national_ranking'))
    print('errs', errs); b.close()
