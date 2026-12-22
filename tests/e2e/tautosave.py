# Salvataggio: «Salva» spento quando la lista salvata non ha modifiche; salvataggio automatico dopo una modifica;
# modulo torneo: le modifiche non salvate restano sul dispositivo e si ritrovano riaprendo il modulo.
# Login e database simulati (nessuna rete).
import json, sys, time, base64
from playwright.sync_api import sync_playwright
exec(open('tests/e2e/tgen.py').read().split('with sync_playwright')[0])
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000; uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "exp": exp, "role": "authenticated", "email": "prova@example.com"}) + ".firma"
user = {"id": uid, "email": "prova@example.com", "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
sess = {"access_token": tok, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": user}
errs = []; writes = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT")
    def rest(r):
        u, m = r.request.url, r.request.method
        if '/rest/v1/armylists' in u and m in ('POST', 'PATCH'):
            writes.append(m); return r.fulfill(status=200 if m == 'PATCH' else 201, content_type='application/json', body=json.dumps({"id": "11111111-2222-3333-4444-555555555555"}))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Prova", "first_name": "Prova", "last_name": "Test", "is_admin": False}))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % (json.dumps(json.dumps(sess)), json.dumps(json.dumps({"army": army}))))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(800)
    st = lambda: pg.evaluate("[document.getElementById('bSave').disabled, document.getElementById('bSave').textContent]")
    s0 = st(); print('nuova lista', s0)
    if s0[0]: errs.append('una lista mai salvata deve avere «Salva» attivo')
    pg.click('#bSave'); pg.wait_for_timeout(1200); s1 = st(); print('dopo il salvataggio', s1, writes)
    if not s1[0] or 'Salvata' not in s1[1]: errs.append('dopo il salvataggio «Salva» deve essere spento: %s' % s1)
    pg.fill('#armyName', 'Prova autosave'); pg.wait_for_timeout(300); s2 = st(); print('dopo una modifica', s2)
    if s2[0]: errs.append('dopo una modifica «Salva» deve tornare attivo')
    n0 = len(writes); pg.wait_for_timeout(3500); s3 = st(); print('dopo il salvataggio automatico', s3, writes)
    if len(writes) <= n0 or writes[-1] != 'PATCH' or not s3[0]: errs.append('il salvataggio automatico non è partito: %s %s' % (s3, writes))
    # modulo torneo: bozza locale
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(800)
    pg.locator('button', has_text='Organizza un torneo').first.click(); pg.wait_for_selector('#tfName'); pg.fill('#tfName', 'Torneo bozza'); pg.fill('#tfLoc', 'Avellino'); pg.wait_for_timeout(1200)
    pg.reload(); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(800)
    pg.locator('button', has_text='Organizza un torneo').first.click(); pg.wait_for_selector('#tfName')
    d = pg.evaluate("[document.getElementById('tfName').value, document.getElementById('tfLoc').value, !!document.querySelector('.tdraftmsg')]"); print('bozza ripresa', d)
    if d != ['Torneo bozza', 'Avellino', True]: errs.append('la bozza del torneo non è stata ripresa: %s' % d)
    pg.click('#tfDropDraft'); pg.wait_for_timeout(500); d2 = pg.evaluate("[document.getElementById('tfName').value, !!document.querySelector('.tdraftmsg')]"); print('bozza scartata', d2)
    if d2 != ['', False]: errs.append('«Scarta» non ha svuotato il modulo: %s' % d2)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
