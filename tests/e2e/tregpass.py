# Torneo con password: l'iscrizione chiede la password e la manda al server; password errata → avviso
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
errs = []; calls = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 1000}); pg.on('pageerror', lambda e: errs.append(str(e)))
    TT = [dict(T[0], reg_has_pass=True, reg_invite=False)]
    def rest(r):
        u = r.request.url
        if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(TT))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Gio", "first_name": "Gio", "last_name": "Catore", "is_admin": False}))
        if 'rpc/adlg_register_self' in u: calls.append(r.request.post_data); return r.fulfill(status=200, content_type='application/json', body='null')
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess)))
    pg.on('dialog', lambda d: d.accept('prova123'))
    pg.goto('http://localhost:8771/?test=1#tournaments-%s' % TID); pg.wait_for_selector('[data-treg="%s"]' % TID, timeout=20000); pg.wait_for_timeout(800)
    print('badge', pg.inner_text('#reg-%s' % TID))
    if 'con password' not in pg.inner_text('#reg-%s' % TID): errs.append('manca il segno «con password»')
    pg.evaluate("(id)=>document.querySelector('[data-treg=\"'+id+'\"]').click()", TID); pg.wait_for_timeout(1200)
    print('chiamate', calls, 'toast' if 'Password errata' in pg.inner_text('body') else 'NO TOAST')
    if not calls or 'prova123' not in calls[0]: errs.append('password non inviata')
    if 'Password errata' not in pg.inner_text('body'): errs.append('manca l\'avviso di password errata')
    b.close()
print('errs', errs)
