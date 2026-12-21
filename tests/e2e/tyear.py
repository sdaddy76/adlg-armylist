import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
TID="11111111-1111-1111-1111-111111111111"
TO=[{"id":TID,"name":"Akra","location":"Alicante","event_date":"2027-01-15","end_date":"2027-01-17","points":200,"list_mode":"lists","allowed_lists":[89,160],"period_from":-105,"period_to":950,"rules":[{"kind":"yearRequired"},{"kind":"mountedPts","n":60}],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[{"date":"2027-01-15","games":[{"time":"19:00"}]},{"date":"2027-01-16","games":[{"time":""},{"time":""},{"time":""}]}],"lists_deadline":"2027-01-06T22:59:00Z","lists_closed":False,"closed":False,"pairing":{"mode":"fixed","rounds":6,"club":"custom","clubUntil":4,"clubTop":20}}]
SAVED=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'):
        if 'set_pairing' in path: SAVED.append(req.post_data)
        body='true' if 'is_' in path else json.dumps({"players":[],"games":[]}) if 'tournament_public' in path else '[]'
    elif path.startswith('tournaments'): body=json.dumps(TO)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":True,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it');localStorage.removeItem('adlg-army')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tournaments-%s'%TID); pg.wait_for_timeout(2000)
    pg.click('[data-tbuild="%s"]'%TID); pg.wait_for_timeout(1200)
    print('year ph', pg.get_attribute('#armyYear','placeholder'), pg.input_value('#armyYearE'))
    print('msgs1', [t for t in pg.locator('#msgs .msg').all_inner_texts() if 'nno' in t])
    pg.fill('#armyYear','300'); pg.wait_for_timeout(300); print('msgs2', [t for t in pg.locator('#msgs .msg').all_inner_texts() if 'nno' in t])
    pg.fill('#armyYear','60'); pg.wait_for_timeout(300); print('msgs3', [t for t in pg.locator('#msgs .msg').all_inner_texts() if 'nno' in t])
    pg.locator('#armyYear').locator('xpath=ancestor::div[1]').screenshot(path='/tmp/year.png')
    print('rules card', pg.evaluate("()=>document.querySelector('#tc-%s').innerText.split('Regole')[1].slice(0,250)"%TID))
    pg.goto('http://localhost:8771/?test=1#tgame-%s'%TID); pg.wait_for_timeout(1500)
    pg.click('[data-tgtab=settings]'); pg.wait_for_timeout(500)
    print('club', pg.input_value('#tgSet [name=club]'), pg.is_visible('#tgClubCustom'), pg.input_value('#tgSet [name=clubUntil]'), pg.input_value('#tgSet [name=clubTop]'))
    pg.fill('#tgSet [name=clubTop]','16'); pg.click('#tgSet button[type=submit]'); pg.wait_for_timeout(800); print('saved', SAVED)
    print('errs', errs); b.close()
