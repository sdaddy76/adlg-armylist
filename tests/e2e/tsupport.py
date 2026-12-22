# Assistenza: il pulsante apre il modulo; cellulare facoltativo (se c'è serve il consenso); la segnalazione parte con pagina, dispositivo e contesto
import json, sys
from playwright.sync_api import sync_playwright
errs = []; sent = []
MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
with sync_playwright() as p:
    b = p.chromium.launch()
    for ua, vp, exp_dev in [(MAC, {"width": 1300, "height": 900}, "Mac"), (IPH, {"width": 390, "height": 844}, "Mobile")]:
        pg = b.new_page(viewport=vp, user_agent=ua, locale="it-IT", is_mobile=vp["width"] < 500)
        def rest(r):
            if '/rest/v1/adlg_support' in r.request.url and r.request.method == 'POST': sent.append(json.loads(r.request.post_data)); return r.fulfill(status=201, body='')
            return r.fulfill(status=200, content_type='application/json', body='[]')
        pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
        pg.add_init_script("localStorage.setItem('adlg-lang','it')")
        pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('html[data-ready=anon]', timeout=30000); pg.wait_for_timeout(500)
        pg.click('#bSupport'); pg.wait_for_selector('#supDlg[open]')
        info = pg.inner_text('#supInfo'); print(exp_dev, 'info:', info[:160])
        pg.fill('#supMsg', 'La mappa non si vede'); pg.click('#supSend'); pg.wait_for_timeout(300)
        e1 = pg.inner_text('#supErr'); print('senza recapiti:', e1)
        if 'recapito' not in e1: errs.append('senza accesso serve almeno un recapito')
        pg.fill('#supEmail', 'prova@example.com')
        if pg.is_visible('#supOk'): errs.append('il consenso deve comparire solo con il cellulare')
        pg.fill('#supPhone', '+39 333 1234567'); pg.click('#supSend'); pg.wait_for_timeout(300)
        e2 = pg.inner_text('#supErr'); print('cellulare senza consenso:', e2)
        if 'consenso' not in e2: errs.append('con il cellulare serve il consenso')
        pg.check('#supOk'); pg.click('#supSend'); pg.wait_for_timeout(800)
        done = pg.is_visible('#supDone'); print('inviata:', done)
        if not done or not sent: errs.append('segnalazione non inviata (%s)' % exp_dev)
        else:
            r = sent[-1]; print({k: r.get(k) for k in ['kind', 'phone', 'section', 'page', 'device', 'os', 'browser', 'screen']})
            if r.get('device') != exp_dev or not r.get('section') or '#tournaments' not in (r.get('page') or ''): errs.append('dati automatici mancanti: %s' % r)
        pg.close()
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
