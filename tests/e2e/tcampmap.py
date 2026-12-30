# Campagna sulla mappa del Mediterraneo romano: città, scelta dell'esercito nella città, movimento a passi, 8 turni contro il computer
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
  pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_selector('#cpStart', timeout=15000)
  pg.select_option('#cpTheme','roman'); pg.wait_for_timeout(300); pg.select_option('#cpBudget','400'); pg.click('#cpStart'); pg.wait_for_selector('#cpBAdd', timeout=10000)
  pg.click('#cpBAdd'); pg.wait_for_timeout(500); pg.click('#cpBAdd'); pg.wait_for_timeout(500); pg.click('#cpBGo'); pg.wait_for_selector('.cpgeo', timeout=10000)
  # clic sulla città di Roma: due eserciti, si sceglie il primo; poi due passi se cavalleria, uno altrimenti
  def click(r): pg.evaluate("(r)=>document.querySelector('[data-cpreg=\"'+r+'\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))", r); pg.wait_for_timeout(250)
  where=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return S.armies.filter(a=>a.side===S.me).map(a=>a.region)}"); print('eserciti miei in', where)
  click(where[0]); n=pg.locator('[data-cppick]').count(); print('scelta esercito', n)
  if n: pg.locator('[data-cppick]').first.click(); pg.wait_for_timeout(250)
  reach=pg.evaluate("()=>[...document.querySelectorAll('.cpcity.reach')].map(g=>g.dataset.cpreg)"); print('primo passo', reach)
  if not reach: errs.append('nessun passo')
  else:
    click(reach[0]); r2=pg.evaluate("()=>[...document.querySelectorAll('.cpcity.reach')].map(g=>g.dataset.cpreg)"); print('secondo passo', r2)
    st=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return S.armies.filter(a=>a.side===S.me).map(a=>[a.region,a.path])}"); print('percorsi', st)
  pg.screenshot(path='/tmp/cpmap.png', full_page=True)
  for t in range(8):
    pg.evaluate("()=>document.querySelector('#cpEnd').click()"); pg.wait_for_timeout(2500)
  st=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return [S.turn,S.phase,S.armies.length,S.battles.length,S.log.slice(0,4)]}"); print('dopo 8 turni', st)
  if st[0]<8: errs.append('turni non avanzati')
  # eserciti nemici nascosti; gli scout li mostrano a 2 città; chi combatte si conosce
  v=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN;const S=C._state();const foe=S.armies.find(a=>a.side===S.bot);const me=S.armies.find(a=>a.side===S.me);
    const r0=C._known(foe.id,S.me); me.region='lilyb'; foe.region='carth'; me.scout=false; const r1=C._known(foe.id,S.me); me.scout=true; const r2=C._known(foe.id,S.me);
    me.region='gades'; const r3=C._known(foe.id,S.me); foe.seenBy=[S.me]; const r4=C._known(foe.id,S.me); return [r0,r1,r2,r3,r4]}""")
  print('nemico noto: all\'inizio, vicino senza scout, con scout a 1 città, lontano, dopo una battaglia', v)
  if v!=[False,False,True,False,True]: errs.append('visibilità degli eserciti: %s'%v)
  pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.armies.forEach(a=>{if(a.side===S.bot)a.seenBy=[]})}")
  pg.evaluate("()=>document.querySelector('#cpEnd').click()"); pg.wait_for_timeout(2500)
  unk=pg.evaluate("()=>[...document.querySelectorAll('.cptok.unk title')].map(t=>t.textContent)")
  print('titoli degli eserciti sconosciuti', unk[:2])
  if any('pt' in t for t in unk): errs.append('composizione visibile negli eserciti sconosciuti')
  # stile pergamena: province colorate con lo stemma, montagne, mare con i nomi
  g=pg.evaluate("()=>({cells:document.querySelectorAll('.cpparch .cpcell').length,pat:document.querySelectorAll('.cpparch .cprose, .cpparch .cptitle, .cpparch use[href="#cpShip"]').length,pk:document.querySelectorAll('.cpparch .cppk').length,seas:document.querySelectorAll('.cpseaname').length})")
  print('grafica', g)
  if g['cells']<50 or g['pat']<3 or g['pk']<100 or g['seas']<3: errs.append('grafica della mappa incompleta: %s'%g)
  print('errs', errs)
