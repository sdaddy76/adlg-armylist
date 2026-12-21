import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
TID="11111111-1111-1111-1111-111111111111"
TO=[{"id":TID,"name":"Torneo","location":"Roma","event_date":"2027-03-01","end_date":"2027-03-01","points":200,"list_mode":"all","rules":[],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[],"lists_deadline":"2027-02-20T20:00:00Z","lists_closed":False,"closed":False}]
PL=[{"id":"pa","tournament_id":TID,"user_id":"u2","name":"Mario Rossi","first_name":"Mario","last_name":"Rossi","club":"Roma","dropped":False,"withdraw_req":"2026-12-17T10:00:00Z"},
    {"id":"pb","tournament_id":TID,"user_id":"u3","name":"Luca Bianchi","first_name":"Luca","last_name":"Bianchi","club":"Napoli","dropped":False,"withdraw_req":None}]
RPC=[]; REG={"v":[{"tournament_id":TID,"dropped":False,"list_id":None,"withdraw_req":None}]}
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'):
        RPC.append((path,req.post_data))
        if 'my_registrations' in path: body=json.dumps(REG["v"])
        elif 'unregister_self' in path: REG["v"]=[dict(REG["v"][0],withdraw_req="2026-12-17T11:00:00Z")]; body='null'
        elif 'is_' in path: body='true'
        else: body='null'
    elif path.startswith('tournaments'): body=json.dumps(TO)
    elif path.startswith('tournament_players'): body=json.dumps(PL)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":False,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/#tournaments-'+TID); pg.wait_for_timeout(2000)
    print('reg1', pg.inner_text('#reg-'+TID))
    pg.click('[data-tunreg]'); pg.click('[data-tunreg]'); pg.wait_for_timeout(1000)
    print('reg2', pg.inner_html('#reg-'+TID)[:400])
    pg.goto('http://localhost:8771/#tgame-'+TID); pg.wait_for_timeout(1500)
    pg.click('[data-tgtab=players]'); pg.wait_for_timeout(500)
    print('org', pg.inner_text('.wdreqs').replace('\n',' | ')[:250], pg.locator('tr.wdrow').count())
    pg.click('[data-wdok="pa"]'); pg.wait_for_timeout(800)
    print('rpc', [r for r in RPC if 'withdraw' in r[0] or 'unregister' in r[0]])
    print('errs', errs); b.close()
