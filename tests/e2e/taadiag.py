# diagnostica (non fallisce mai): stato della sessione finta nelle prove, per capire i fallimenti sui server di GitHub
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
    elif path.startswith('tournaments'):
        if req.method in ('POST','PATCH'): SAVED.append(req.post_data); body=json.dumps({'id':TID})
        else: body=json.dumps(TO)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":True,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    LOG=[]; pg.on('pageerror', lambda e: LOG.insert(0, 'PAGEERROR '+str(e)[:300]+' '+(getattr(e,'stack','') or '')[:500])); pg.on('console', lambda m: LOG.append('console '+m.type+': '+m.text[:200]))
    pg.on('request', lambda r: LOG.append('req '+r.method+' '+r.url[:150]) if ('supabase' in r.url or 'auth' in r.url) else None)
    pg.on('response', lambda r: LOG.append('res '+str(r.status)+' '+r.url[:150]) if 'supabase' in r.url else None)
    pg.on('websocket', lambda w: LOG.append('WS '+w.url[:150]))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.route('**/tile.openstreetmap.org/**', lambda r: r.abort())
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1&sbdebug=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(2000)
    st = pg.evaluate("()=>({tok: !!localStorage.getItem('sb-zqhyoxayjeffffbxesww-auth-token'), mine: !!document.getElementById('myNewTour'), user: (document.querySelector('#who,#userBox,.who')||{}).textContent||'', now: Date.now()})")
    import time as _t; print('DIAG', st, 'py', int(_t.time()*1000))
    r = pg.evaluate("""async()=>{const L=[];const c=supabase.createClient(ADLG_CONFIG.supabaseUrl,ADLG_CONFIG.supabaseKey,{auth:{storageKey:'sb-zqhyoxayjeffffbxesww-auth-token',debug:(...a)=>L.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ').slice(0,260))}});const s=await c.auth.getSession();return {s:!!(s.data&&s.data.session),err:String(s.error||''),L:L.slice(0,40)}}""")
    print('DIAG fresh', r['s'], r['err'])
    print('DIAG locks', pg.evaluate("async()=>JSON.stringify(await navigator.locks.query())"))
    for l in r['L']: print('DIAG dbg', l)
    for l in [x for x in LOG if not x.startswith('console error: Failed to load')][:80]: print('DIAG', l[:260])
    print('errs []'); b.close()
