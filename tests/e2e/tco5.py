import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
AI=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'): body='{}' if 'counts' in path else '[]'
    elif path.startswith('adlg_elo'): body=json.dumps([{"player_no":682,"elo":913,"first_name":"Stefano","last_name":"D ADDINO","club":"Roma","country":"Italia","games":50,"title":"x","updated_at":"2026-12-12T06:00:00Z"},{"player_no":760,"elo":1587,"first_name":"Francesco","last_name":"VELOTTO","club":"Briganti","country":"Italia","games":359,"title":"GM","updated_at":"2026-12-12T06:00:00Z"}])
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":False,"display_name":"T T","first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z","club":"Roma","elo_no":682}])
    route.fulfill(status=200, content_type='application/json', body=body)
def fn(route):
    if 'coach' in route.request.url:
        b=json.loads(route.request.post_data); AI.append(b)
        route.fulfill(status=200, content_type='application/json', body=json.dumps({"status":"ok","text":"Risposta %d: **tieni** il centro." % len(AI),"left":20,"provider":"gemini"}))
    else: route.fulfill(status=200, content_type='application/json', body='{"country":"IT"}')
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1200}, locale="it-IT")
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)+(e.stack or '')[:300]))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', fn)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.removeItem('adlg-coach');localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(1500); pg.evaluate("() => ADLG_TEST.setArmy(53)")
    pg.goto('http://localhost:8771/?test=1#partita'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('#coOppList', timeout=15000)
    pg.select_option('#coOppList', '89'); pg.wait_for_timeout(500)
    pg.wait_for_function("()=>{const e=document.querySelector('#coEloMe'); return e && e.value}", timeout=20000)  # ranking ELO caricato
    print('me', pg.input_value('#coEloMe')); pg.fill('#coEloOpp','#760 VELOTTO Francesco (1587, Briganti)'); pg.dispatch_event('#coEloOpp','change')
    pg.click('#coGo'); pg.wait_for_selector('.cokeys', timeout=30000); pg.wait_for_selector('.coelobox'); pg.wait_for_selector('#coOddsElo .oddsBar'); pg.locator('#coOdds').screenshot(path='/tmp/od.png')
    pg.fill('#coOddsElo [data-eloside=opp]',''); pg.dispatch_event('#coOddsElo [data-eloside=opp]','change'); print('cleared', pg.input_value('#coEloOpp')=='' , pg.inner_text('#coEloBox')[:60])
    pg.click('[data-cotab=deploy]'); pg.wait_for_selector('.cobgrid')
    # place enemy: click first pool chip of opponent then center op zone
    pg.click('.cobpoolz .cobchip >> nth=0'); pg.click('.cobzone.op[data-bzone="C"]')
    pg.click('.cobpoolz .cobchip >> nth=0'); pg.click('.cobzone.op[data-bzone="C"]')
    pg.click('[data-bterr="wood"]'); pg.click('[data-bterrz="L"]')
    pg.locator('#coBoard').screenshot(path='/tmp/b1.png')
    # AI with photo + follow up
    pg.set_input_files('#coAiImg', __import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'img', 'og.png')); pg.wait_for_selector('.cothumb')
    pg.fill('#coAiQ','come schiero?'); pg.click('#coAiGo'); pg.wait_for_selector('.comsg.ai')
    pg.fill('#coAiQ','e se attacca a sinistra?'); pg.click('#coAiGo'); pg.wait_for_function("document.querySelectorAll('.comsg.ai').length==2")
    pg.locator('.coai').screenshot(path='/tmp/b2.png')
    pg.click('[data-cotab=turn]'); pg.wait_for_selector('#coTurnF')
    pg.fill('[name=turn]','2'); pg.fill('[name=myRout]','1'); pg.fill('[name=myDis]','1'); pg.fill('[name=thRout]','2'); pg.fill('[name=note]','sfondato al centro')
    pg.click('#coTurnF button[type=submit]'); pg.wait_for_selector('.codiary')
    pg.fill('[name=turn]','3'); pg.fill('[name=myRout]','3'); pg.click('#coTurnF button[type=submit]'); pg.wait_for_timeout(400)
    pg.locator('#coTab').screenshot(path='/tmp/b3.png')
    pg.click('[data-cotab=review]'); pg.wait_for_selector('#coRevF'); pg.select_option('[name=outcome]','L'); pg.click('#coRevF button[type=submit]'); pg.wait_for_timeout(300)
    print('review', pg.inner_text('#coRevOut')[:400])
    print('ai calls', [(a['mode'], len(a.get('history') or []), bool(a.get('image')), 'TABLE AS SET' in a['context']) for a in AI])
    print('errs', errs); b.close()
