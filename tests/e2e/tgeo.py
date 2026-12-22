# modulo torneo: ricerca dell'indirizzo sulla mappa con più tentativi (senza il nome del locale) e due servizi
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
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.route('**/tile.openstreetmap.org/**', lambda r: r.abort())
    Q = []; MODE = {'nom': 'ok'}
    def nom(route):
        q = up.parse_qs(up.urlparse(route.request.url).query)['q'][0]; Q.append(('N', q))
        if MODE['nom'] == 'down': return route.fulfill(status=503, body='')
        res = [] if 'Hotel' in q else [{"lat": "38.345", "lon": "-0.481", "display_name": "Calle Mayor 5, Alicante, España", "address": {"country_code": "es"}},
                                        {"lat": "38.35", "lon": "-0.49", "display_name": "Calle Mayor, Alicante, España", "address": {"country_code": "es"}}]
        route.fulfill(status=200, content_type='application/json', body=json.dumps(res))
    def pho(route):
        q = up.parse_qs(up.urlparse(route.request.url).query)['q'][0]; Q.append(('P', q))
        res = {"features": [] if 'Hotel' in q else [{"geometry": {"coordinates": [-0.481, 38.345]}, "properties": {"name": "Calle Mayor", "housenumber": "5", "city": "Alicante", "country": "España", "countrycode": "ES"}}]}
        route.fulfill(status=200, content_type='application/json', body=json.dumps(res))
    pg.route('**/nominatim.openstreetmap.org/**', nom); pg.route('**/photon.komoot.io/**', pho)
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(2000)
    pg.evaluate("()=>ADLG_TEST.tourForm(null)"); pg.wait_for_timeout(800)
    pg.fill('#tfLoc', 'Alicante'); pg.fill('#tfAddr', 'Hotel Meliá, Calle Mayor 5')
    pg.click('#tfGeo'); pg.wait_for_selector('[data-geo]', timeout=8000)
    opts = pg.locator('[data-geo]').count(); print('tentativi', Q, 'opzioni', opts)
    if opts != 2 or Q[-1] != ('N', 'Calle Mayor 5, Alicante'): errs.append('il secondo tentativo senza il nome del locale non è partito')
    pg.click('[data-geo="0"]'); pg.wait_for_timeout(300); pos = pg.inner_text('#tfPos'); print('posizione', pos, pg.input_value('#tfCountry'))
    if '38.34500' not in pos: errs.append('posizione non impostata')
    # Nominatim non risponde: si usa Photon
    Q.clear(); MODE['nom'] = 'down'; pg.fill('#tfAddr', 'Calle Mayor 5'); pg.click('#tfGeo'); pg.wait_for_timeout(1500)
    print('photon', Q, pg.inner_text('#tfPos'))
    if not any(x[0] == 'P' for x in Q) or '38.34500' not in pg.inner_text('#tfPos'): errs.append('Photon non usato quando Nominatim non risponde')
    print('errs', errs); b.close()
