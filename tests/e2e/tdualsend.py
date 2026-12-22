# Torneo a doppia lista: «Invia al list checker» chiede se è la Lista A o la Lista B e mostra quelle già inviate
import json, sys, time, base64, datetime
from playwright.sync_api import sync_playwright
exec(open('tests/e2e/tgen.py').read().split('with sync_playwright')[0])
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000; uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "exp": exp, "role": "authenticated"}) + ".firma"
user = {"id": uid, "email": "p@example.com", "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
sess = {"access_token": tok, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": user}
d = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
TID = "11111111-1111-1111-1111-111111111111"
T = [dict(id=TID, name="Doppia lista", created_by="99999999-9999-9999-9999-999999999999", event_date=d(30), end_date=d(31), lists_deadline=d(20) + "T22:59:00Z", points=200, published=True, rules=[], location="Roma", list_mode="all", allies_allowed=True, dual_lists=True, lat=41.9, lng=12.5)]
army["tournament"] = TID
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(locale="it-IT", viewport={"width": 1300, "height": 1000})
    def rest(r):
        u = r.request.url
        if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps(T))
        if '/rest/v1/submissions' in u and r.request.method == 'GET': return r.fulfill(status=200, content_type='application/json', body=json.dumps([{"list_no": 1, "list_id": 53, "review_status": "approved", "created_at": "2026-12-01T10:00:00Z"}]))
        if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"id": uid, "display_name": "Prova", "club": "Club", "is_admin": False}))
        if '/rest/v1/rpc/' in u: return r.fulfill(status=200, content_type='application/json', body='null')
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(user)))
    pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % (json.dumps(json.dumps(sess)), json.dumps(json.dumps({"army": army}))))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(1500)
    stat = pg.inner_text('#dualStat') if pg.locator('#dualStat').count() else ''; print('stato A/B', stat)
    if 'Lista A' not in stat or 'Lista B' not in stat: errs.append('manca lo stato delle liste A e B: %r' % stat)
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
    pg.click('#bSend'); pg.wait_for_timeout(800)
    opts = pg.locator('#pickMenu button').all_inner_texts(); print('scelte', opts)
    if len(opts) != 2 or 'Lista A' not in opts[0] or '#53' not in opts[0] or 'Lista B' not in opts[1] or 'non ancora inviata' not in opts[1]: errs.append('menu A/B errato: %s' % opts)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
