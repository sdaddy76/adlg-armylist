# Area personale: le segnalazioni con stato e commento dell'admin, avviso all'accesso per quelle chiuse
# (prima: lista oltre i punti: non si salva (toast) — e giocatore iscritto: «Invia per email» avvisa che l'email non iscrive la lista e offre «Invia al list checker»
# (prima: admin può modificare un torneo creato da un altro, anche pubblicato e aperto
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
errs = []
SUP = [{"id": "s1", "created_at": "2026-12-29T10:00:00Z", "kind": "bug", "message": "Il pulsante non va", "status": "done", "admin_note": "Risolto: ricarica la pagina."},
       {"id": "s2", "created_at": "2026-12-30T10:00:00Z", "kind": "idea", "message": "Aggiungere X", "status": "open", "admin_note": None}]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 1000}); pg.on('pageerror', lambda e: errs.append(str(e)))
    def rest(r):
        u = r.request.url
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Gio", "first_name": "Gio", "last_name": "Catore", "is_admin": False}))
        if '/rest/v1/adlg_support' in u:
            rows = [x for x in SUP if 'status=eq.done' not in u or x['status'] == 'done']
            return r.fulfill(status=200, content_type='application/json', body=json.dumps(rows))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess)))
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_selector('#supBar', timeout=20000)
    print('avviso', pg.inner_text('#supBar'))
    pg.evaluate("()=>document.querySelector('#supBar a').click()"); pg.wait_for_selector('#mySupWrap:not([hidden]) .supitem', timeout=10000)
    t = pg.inner_text('#mySup'); print(t.replace('\n', ' | ')[:300])
    if 'Risolto: ricarica la pagina.' not in t or 'Chiusa' not in t or 'Aperta' not in t and 'aperta' not in t.lower(): errs.append('segnalazioni nell\'area personale incomplete')
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(2500)
    if pg.locator('#supBar').count(): errs.append('avviso ripetuto dopo averlo visto')
    b.close()
print('errs', errs)
