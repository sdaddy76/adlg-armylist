# Legenda della campagna: tutti i simboli, regola al tocco nella legenda e sulla mappa (ponte e fango), in italiano e in inglese
from playwright.sync_api import sync_playwright
import re
import sys, json, base64, time
# la password la controlla il server (adlg_sfida_unlock): qui il server è simulato, «giusta» è la password di prova
b64=lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp=int(time.time())+36000
SESS={"access_token":b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":"u-sf","exp":exp,"role":"authenticated"})+".x","refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u-sf","email":"sf@example.com","aud":"authenticated","role":"authenticated"}}
UNL={"ok":False}
def rest(r, TOUR):
  u=r.request.url
  if '/rest/v1/tournaments' in u: return r.fulfill(status=200, content_type='application/json', body=TOUR)
  if 'rpc/adlg_sfida_unlock' in u:
    ok=json.loads(r.request.post_data).get('p_pass')=='giusta'; UNL['ok']=UNL['ok'] or ok; return r.fulfill(status=200, content_type='application/json', body=json.dumps(ok))
  if '/rest/v1/adlg_sfida_access' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps([{"user_id":"u-sf"}] if UNL['ok'] else []))
  if '/rest/v1/profiles' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps([{"id":"u-sf","first_name":"S","last_name":"F","club":"C","is_admin":False}]))
  r.fulfill(status=200, content_type='application/json', body='[]')
with sync_playwright() as p:
  b=p.chromium.launch(); errs=[]
  pg=b.new_page(viewport={"width":1300,"height":1000}, locale='it-IT'); pg.on('pageerror',lambda e:errs.append(str(e)+' '+(e.stack or '')[:300]))
  TOUR='[]'; UNL['ok']=False
  pg.route('**/rest/v1/**', lambda r: rest(r, TOUR)); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
  pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESS["user"])))
  pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','it');localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', {json.dumps(json.dumps(SESS))})}}")
  pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.wait_for_timeout(1500)
  if pg.locator('#cpStart').count(): errs.append('campagna visibile senza password')
  pg.fill('#sfPass','giusta'); pg.click('#sfPassF button'); pg.wait_for_timeout(1500)
  for W, H, L in ((1300, 1000, 'it'), (390, 844, 'it'), (390, 844, 'en')):
    pg.set_viewport_size({'width': W, 'height': H}); pg.evaluate("(l)=>{Object.keys(localStorage).filter(k=>/camp/i.test(k)).forEach(k=>localStorage.removeItem(k));localStorage.setItem('adlg-lang',l)}", L)
    pg.goto('http://localhost:8771/?test=1'); pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_selector('#cpStart', timeout=15000)
    pg.select_option('#cpTheme', 'punic'); pg.wait_for_timeout(200); pg.click('#cpStart'); pg.wait_for_selector('#cpBAdd', timeout=10000); pg.click('#cpBAdd'); pg.wait_for_timeout(400); pg.click('#cpBGo'); pg.wait_for_selector('.cpgeo', timeout=10000)
    pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.plus=true;S.news=null;S.turn=2}"); pg.evaluate("()=>{const x=document.querySelector('#cpNewsX');if(x)x.click();else document.querySelector('#cpZa').click()}"); pg.wait_for_timeout(300)
    if pg.locator('.cpleg .cpmarks button').count() < 12: errs.append('legenda incompleta')
    for k in pg.evaluate("()=>[...document.querySelectorAll('[data-cpleg]')].map(b=>b.dataset.cpleg)"):
      pg.click(f'[data-cpleg={k}]'); t = pg.inner_text('.cplegr')
      if len(t) < 25 or 'y_' in t or 'Y_' in t: errs.append(f'regola di {k}: {t}')
    pg.click('[data-cpleg=mud]'); print(L, pg.inner_text('.cplegr')[:80]); pg.screenshot(path=f'/tmp/leg_{W}{L}.png')
    for i in range(3): pg.click('#cpZp')
    # tocco vero su un ponte e su un fango portati al centro della mappa
    for sel, word in (('.cpbridge[data-cpsy]', '15%'), ('.cpmudg', 'autunno' if L == 'it' else 'autumn')):
      ok = False
      for i in range(min(8, pg.locator(sel).count())):
        xy = pg.evaluate("([s,i])=>{const m=document.querySelector('#cpMapW'),g=document.querySelectorAll(s)[i],h=g.querySelector('.hit');let q=h.getBoundingClientRect(),b=m.getBoundingClientRect();m.scrollLeft+=q.left+q.width/2-b.left-b.width/2;m.scrollTop+=q.top+q.height/2-b.top-b.height/2;m.scrollIntoView({block:'center'});q=h.getBoundingClientRect();const x=q.left+q.width/2,y=q.top+q.height/2,e=document.elementFromPoint(x,y);return e&&g.contains(e)?[x,y]:null}", [sel, i])
        if not xy: continue
        pg.wait_for_timeout(250); pg.mouse.click(*xy); pg.wait_for_timeout(200)
        if pg.locator('.cpsym').count() == 1 and word in pg.inner_text('.cpsym'): ok = True; break
      if not ok: errs.append(f'tocco sulla mappa: {sel} {W} {L}'); continue
      print(pg.inner_text('.cpsym b')); bx = pg.locator('.cpsym').bounding_box()
      if bx['x'] < 0 or bx['x'] + bx['width'] > W: errs.append('scheda fuori dallo schermo')
      pg.screenshot(path=f'/tmp/sym_{W}{L}{word[:2]}.png'); pg.click('.cpsym .x')
      if pg.locator('.cpsym').count(): errs.append('la scheda non si chiude')
    if pg.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1"): errs.append('pagina più larga dello schermo a %d' % W)
  print('errs', errs); b.close(); sys.exit(1 if errs else 0)
