# Password dimenticata: dopo l'invio dell'email il modulo torna all'accesso, con l'email già scritta e l'avviso visibile
from playwright.sync_api import sync_playwright
import sys
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT")
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    def auth(r):
        if '/recover' in r.request.url: return r.fulfill(status=200, content_type='application/json', body='{}')
        return r.fulfill(status=401, content_type='application/json', body='{}')
    pg.route('**/auth/v1/**', auth)
    pg.add_init_script("localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=anon]', timeout=30000)
    pg.evaluate("document.getElementById('bAuth').click()"); pg.wait_for_selector('#authDlg[open]')
    pg.locator('#authDlg a, #authDlg button').filter(has_text='dimenticat').first.click(); pg.wait_for_timeout(300)
    pg.fill('#aEmail', 'prova@example.com'); pg.click('#aSubmit'); pg.wait_for_timeout(1500)
    st = pg.evaluate("({pass: !document.getElementById('aPass').closest('label').hidden && getComputedStyle(document.getElementById('aPass')).display!=='none', email: document.getElementById('aEmail').value, msg: document.getElementById('authMsg').textContent, btn: document.getElementById('aSubmit').textContent})")
    print(st)
    if not st['pass'] or st['email'] != 'prova@example.com' or 'email' not in st['msg']: errs.append('dopo l\'invio non torna all\'accesso: %s' % st)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
