# Lista oltre i punti: non si salva (toast) — e giocatore iscritto: «Invia per email» avvisa che l'email non iscrive la lista e offre «Invia al list checker»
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
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 1000})
    def rest(r):
        u = r.request.url
        if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(T))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Gio", "first_name": "Gio", "last_name": "Catore", "is_admin": False}))
        if 'rpc/adlg_my_registrations' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps([{"tournament_id": TID, "dropped": False, "list_id": None}]))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess)))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(1000)
    pg.evaluate("()=>{ADLG_TEST.setArmy(155)}"); pg.evaluate("()=>{location.hash='#mine'}"); pg.wait_for_timeout(300); pg.evaluate("()=>{location.hash='#builder'}"); pg.wait_for_timeout(800)
    # oltre i punti: il salvataggio è rifiutato
    saves = []
    pg.on('request', lambda r: saves.append(r.url) if '/rest/v1/armylists' in r.url and r.method in ('POST', 'PATCH') else None)
    pg.evaluate("()=>{const a=ADLG_TEST.army(); a.corps[0].units.push({slot:a.corps[0].units[0].slot,item:a.corps[0].units[0].item,qty:40,upgrades:[]}); ADLG_TEST.useArmy(a)}")
    pg.evaluate("()=>{location.hash='#mine'}"); pg.wait_for_timeout(300); pg.evaluate("()=>{location.hash='#builder'}"); pg.wait_for_timeout(800)
    pg.evaluate("()=>document.getElementById('bSave').click()"); pg.wait_for_timeout(800)
    tb = pg.inner_text('body')
    print('salvataggi', saves, 'toast' if 'Lista non salvata' in tb else 'NO TOAST')
    if saves or 'Lista non salvata' not in tb: errs.append('lista oltre i punti salvata o senza avviso')
    pg.evaluate("()=>{ADLG_TEST.setArmy(155)}"); pg.evaluate("()=>{location.hash='#mine'}"); pg.wait_for_timeout(300); pg.evaluate("()=>{location.hash='#builder'}"); pg.wait_for_timeout(800)
    pg.evaluate("()=>document.getElementById('bMail').click()"); pg.wait_for_selector('#mailWarn:not([hidden])', timeout=8000)
    w = pg.inner_text('#mailWarn'); print('avviso', w.replace('\n', ' | ')[:300])
    if 'non iscrive' not in w or 'Torneo di un altro' not in w: errs.append('avviso email mancante')
    pg.locator('#mailDlg').screenshot(path='/tmp/mailwarn.png')
    b.close()
print('errs', errs)
