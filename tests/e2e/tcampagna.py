# Campagna (area riservata della Sfida): tema, eserciti, movimenti, stagioni e battaglie risolte con il motore della sfida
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
  pg.select_option('#cpBudget','400'); pg.click('#cpStart'); pg.wait_for_selector('#cpBAdd', timeout=10000)
  pg.click('#cpBAdd'); pg.wait_for_timeout(500); pg.click('#cpBAdd'); pg.wait_for_timeout(500)
  st=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return [S.left,S.armies.filter(a=>a.side===S.me).length,S.armies.filter(a=>a.side===S.bot).length]}"); print('dopo la costruzione',st)
  if st[0]!=0 or st[1]!=2 or st[2]<1: errs.append('costruzione eserciti: %s'%st)
  pg.click('#cpBGo'); pg.wait_for_selector('.cpmap', timeout=10000)
  pg.evaluate("()=>{ADLG_CAMPAIGN._state().auto=true}")
  # muove il primo esercito verso una regione raggiungibile, poi gioca 8 turni (2 anni)
  battles=0; seasons=[]
  for turn in range(8):
    me=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();const a=S.armies.find(a=>a.side===S.me);if(!a)return null;const r=ADLG_CAMPAIGN._reachable(a.id);return [a.id,r]}")
    if me and me[1]:
      pg.evaluate("(id)=>document.querySelector('[data-cparmy=\"'+id+'\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))", me[0]); pg.wait_for_timeout(200)
      dest=me[1][-1]; pg.evaluate("(r)=>document.querySelector('[data-cpreg=\"'+r+'\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))", dest); pg.wait_for_timeout(200)
    seasons.append(pg.inner_text('.cpseason'))
    if not pg.locator('#cpEnd').count(): break
    pg.click('#cpEnd'); pg.wait_for_function("()=>!document.querySelector('#cpEnd')||!document.querySelector('#cpEnd').disabled", timeout=120000); pg.wait_for_timeout(300)
    if not pg.locator('.cpnews li').count(): errs.append('manca il resoconto del turno')
    battles+=pg.locator('.cpbat li').count()
  S=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return {turn:S.turn,phase:S.phase,owner:S.owner,log:S.log.slice(0,12)}}")
  print('stagioni', seasons); print('battaglie', battles, 'turno', S['turn'], S['phase']); print('\n'.join(S['log']))
  if S['turn']<4 and S['phase']!='over': errs.append('i turni non avanzano')
  if not seasons or 'Primavera' not in seasons[0]: errs.append('la campagna non parte in primavera')
  # rifornimenti: linea lungo le strade fino alla capitale senza territori nemici; perdite invernali in base alla distanza
  sup = pg.evaluate("""()=>{const C=ADLG_CAMPAIGN;const S=C._state();const A0=S.armies.find(a=>a.side==='R')||S.armies[0];
    const ar=JSON.parse(JSON.stringify(A0.army));const mk=(id,side,region)=>({id,side,region,army:JSON.parse(JSON.stringify(ar)),base:ar,points:200,list:53});
    const T={v:1,theme:'punic',me:'R',bot:'C',turn:0,owner:{},armies:[mk('x1','R','capua'),mk('x2','R','plac'),mk('x3','R','mess'),mk('x4','R','gades')],treasury:{R:0,C:0},log:[],budget:400,phase:'play',battles:[]};
    C.THEMES.punic.regions.forEach(r=>T.owner[r[0]]=r[5]); C._setState(T);
    const out={cam:C._supplied('x1'),cis:C._supplied('x2'),sic:C._supplied('x3'),hisU:C._supplied('x4'),lossCis:C._winterLoss('x2'),lossHis:C._winterLoss('x4')};
    T.owner.arim='C'; T.owner.genua='C'; out.cisCut=C._supplied('x2'); T.owner.arim='R'; T.owner.genua=null;
    return out}""")
  coins = pg.evaluate("""()=>{const C=ADLG_CAMPAIGN;const S=C._state();S.owner={roma:'R',capua:'R',arret:'R',syrac:'R',neap:'R'};return C._income('R')}""")
  print('monete', coins)
  if coins != 25+25+10+25+15: errs.append('monete: %s (attese 100: Roma 25, Capua ricca 25, Arretium 10, Siracusa ricca 25, Neapolis costiera 15)'%coins)
  print('rifornimenti', sup)
  if not (sup['cam'] and sup['cis'] and not sup['hisU'] and not sup['cisCut'] and sup['lossHis'] > sup['lossCis']): errs.append('regole dei rifornimenti: %s'%sup)
  pg.screenshot(path='/tmp/campagna.png')
  b.close()
print('errs', errs)
