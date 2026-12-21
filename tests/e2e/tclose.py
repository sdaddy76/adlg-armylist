import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
base={"location":"Roma","event_date":"2027-03-01","end_date":"2027-03-02","points":200,"list_mode":"all","allowed_lists":None,"rules":[],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[],"entries_public":False,"lists_deadline":"2027-02-20T20:00:00Z"}
TO=[dict(base,id="11111111-1111-1111-1111-111111111111",name="Torneo Aperto",lists_closed=False,closed=False),
    dict(base,id="22222222-2222-2222-2222-222222222222",name="Torneo Liste Chiuse",lists_closed=True,closed=False),
    dict(base,id="33333333-3333-3333-3333-333333333333",name="Torneo Chiuso",lists_closed=True,closed=True)]
PATCH=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if req.method=='PATCH': PATCH.append((req.url.split('?')[1][:60], req.post_data)); return route.fulfill(status=204, body='')
    if path.startswith('tournaments'): body=json.dumps(TO)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":False,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    elif path.startswith('rpc/'): body='{}' if 'counts' in path else '[]'
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1400}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/#tournaments'); pg.wait_for_timeout(2500)
    print('mytours', pg.inner_text('.mytours table').replace('\n',' | ')[:500])
    for t in TO:
        pg.goto('http://localhost:8771/#tournaments-'+t['id']); pg.wait_for_timeout(1200)
        c=pg.locator('#tc-'+t['id']); print(t['name'], '| build', c.locator('[data-tbuild]').count(), '| reg', c.locator('#reg-'+t['id']).inner_text()[:60].replace('\n',' '), '| badges', c.locator('.badge').all_inner_texts(), '| msg', c.locator('.tclosed').count())
    pg.goto('http://localhost:8771/#tournaments'); pg.wait_for_timeout(1200); pg.on('dialog', lambda d: d.accept())
    pg.click('[data-tclose="tour:1:11111111-1111-1111-1111-111111111111"]'); pg.wait_for_timeout(800)
    pg.click('[data-tclose="lists:0:22222222-2222-2222-2222-222222222222"]'); pg.wait_for_timeout(800)
    print('PATCH', PATCH)
    pg.goto('http://localhost:8771/#tgame-33333333-3333-3333-3333-333333333333'); pg.wait_for_timeout(2000)
    print('tgame', pg.locator('.tclosed').count(), pg.locator('.tgclose button').all_inner_texts())
    pg.locator('#tc-33333333-3333-3333-3333-333333333333').count()
    print('errs', errs); b.close()
