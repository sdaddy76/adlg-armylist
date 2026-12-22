# Admin: può modificare un torneo creato da un altro, anche pubblicato e aperto
# (pulsante «Modifica il torneo» nella pagina del torneo ed elenco «Tornei degli altri organizzatori»). Login e database simulati.
import json, sys, time, base64, datetime
from playwright.sync_api import sync_playwright
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000; uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "exp": exp, "role": "authenticated"}) + ".firma"
user = {"id": uid, "email": "admin@example.com", "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
sess = {"access_token": tok, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": user}
d = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
TID = "888fb927-772b-4a57-b5d7-d36c7feeb51c"
T = [dict(id=TID, name="Torneo di un altro", created_by="99999999-9999-9999-9999-999999999999", event_date=d(30), end_date=d(31), lists_deadline=d(20) + "T22:59:00Z", country="es", national_ranking=True,
          lat=40.4, lng=-3.7, points=200, published=True, rules=[], location="Madrid", list_mode="all", allies_allowed=True, schedule=[])]
errs = []; patches = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 1000})
    def rest(r):
        u, m = r.request.url, r.request.method
        if '/rest/v1/tournaments' in u and m == 'PATCH': patches.append(json.loads(r.request.post_data or '{}')); return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": TID}))
        if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(T))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Admin", "first_name": "Ad", "last_name": "Min", "is_admin": True}))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess)))
    pg.goto('http://localhost:8771/?test=1#tgame-%s/info' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(1500)
    n = pg.locator('[data-tpedit]').count(); print('pulsante Modifica nella pagina del torneo', n)
    if n != 1: errs.append('manca «Modifica il torneo» per l\'admin')
    else:
        pg.click('[data-tpedit]'); pg.wait_for_selector('#tfName', timeout=10000); pg.wait_for_timeout(500)
        v = pg.input_value('#tfName'); print('modulo aperto con', v)
        if v != 'Torneo di un altro': errs.append('il modulo non mostra il torneo: %s' % v)
        pg.fill('#tfLoc', 'Madrid centro'); pg.click('#tfSave'); pg.wait_for_timeout(1500)
        print('modifiche inviate', [x.get('location') for x in patches])
        if not patches or patches[-1].get('location') != 'Madrid centro': errs.append('la modifica non è stata salvata')
    n2 = pg.locator('details.adothers [data-myedit="%s"]' % TID).count(); print('elenco tornei degli altri', n2)
    if n2 != 1: errs.append('manca il torneo nell\'elenco «Tornei degli altri organizzatori»')
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
