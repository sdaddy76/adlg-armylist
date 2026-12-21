import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
TID="11111111-1111-1111-1111-111111111111"
TO=[{"id":TID,"name":"Torneo di Roma","location":"Roma","event_date":"2027-03-01","end_date":"2027-03-01","points":200,"list_mode":"all","rules":[],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[],"lists_deadline":"2026-12-01T20:00:00Z","lists_closed":False,"closed":False}]
army={"list":53,"points":200,"options":[],"corps":[{"ally":None,"general":{"quality":"Ordinario"},"units":[]}],"tournament":TID}
SUB=[{"id":"s1","tournament_id":TID,"armylist_id":"a1","user_id":"u1","player_name":"Mario Rossi","list_id":53,"total":200,"valid":True,"share_token":None,"text_export":"x","review_status":"rejected","review_note":"Troppi elefanti: massimo 1.","note_email":"sent","email_status":"sent","created_at":"2026-12-10T10:00:00Z"}]
RPC=[];FN=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'):
        RPC.append((path,req.post_data)); body=json.dumps(TO) if 'checker_tournaments' in path else 'true' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body=json.dumps(TO)
    elif path.startswith('submissions'): body=json.dumps(SUB)
    elif path.startswith('tournament_unlocks'): body=json.dumps([{"tournament_id":TID,"user_id":"u1","list_id":53,"used_at":None}])
    elif path.startswith('armylists'):
        row={"id":"a1","name":"Romani v1","list_id":53,"points":200,"total":200,"valid":True,"share_token":None,"updated_at":"2026-12-10T10:00:00Z","tournament_id":TID,"data":{"army":army}}
        body=json.dumps(row if 'single' in req.headers.get('accept','') or 'vnd.pgrst.object' in req.headers.get('accept','') else [row])
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":False,"first_name":"Mario","last_name":"Rossi","club":"Roma","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    elif path.startswith('tournament_checkers'): body=json.dumps([{"tournament_id":TID,"checker_email":"t@t.it"}])
    route.fulfill(status=200, content_type='application/json', body=body)
def fn(route):
    FN.append(route.request.url.split('/functions/v1/')[1]); route.fulfill(status=200, content_type='application/json', body='{"status":"sent"}')
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', fn)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/#home'); pg.wait_for_selector('#revNotes', timeout=10000)
    print('banner', pg.inner_text('#revNotes').replace('\n',' | '))
    pg.screenshot(path='/tmp/rev1.png')
    pg.click('[data-fixsub]'); pg.wait_for_timeout(1500)
    print('hash', pg.url.split('#')[1], 'lock', pg.inner_text('#lockBox') if pg.is_visible('#lockBox') else '-', 'send enabled', pg.is_enabled('#bSend'))
    pg.goto('http://localhost:8771/#mine'); pg.wait_for_timeout(1500); print('mine', pg.locator('tr.rnrow').count(), pg.locator('tr.rnrow .rnq').inner_text())
    pg.goto('http://localhost:8771/#checker'); pg.wait_for_timeout(2000)
    print('checker cell', pg.locator('#checkerBody tbody tr').first.inner_text().replace('\n',' | ')[:300])
    pg.click('[data-rnote="s1"]'); pg.fill('tr.rnedit textarea','Togli un elefante.'); pg.click('[data-rnsend="s1"]'); pg.wait_for_timeout(1000)
    print('RPC', [r for r in RPC if 'review' in r[0]], 'FN', FN)
    print('errs', errs); b.close()
