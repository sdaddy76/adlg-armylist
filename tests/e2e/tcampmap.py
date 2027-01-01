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
  pg.evaluate("()=>{Object.assign(ADLG_CAMPAIGN._state(),{auto:true,plus:false})}")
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
    pg.evaluate("()=>{const e=document.querySelector('#cpEnd');if(e)e.click()}"); pg.wait_for_timeout(2500)
  st=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return [S.turn,S.phase,S.armies.length,S.battles.length,S.log.slice(0,4)]}"); print('dopo 8 turni', st)
  if st[0]<8 and st[1]!='over': errs.append('turni non avanzati')
  # eserciti nemici nascosti; gli scout li mostrano a 2 città; chi combatte si conosce
  v=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN;const S=C._state();const foe=S.armies.find(a=>a.side===S.bot);const me=S.armies.find(a=>a.side===S.me);
    const k=()=>[C._known(foe.id,S.me),C._scouted(foe.id,S.me)];
    const r0=k(); me.region='lilyb'; foe.region='carth'; me.scout=false; const r1=k(); me.scout=true; const r2=k(); const rep=C._report(foe.id);
    me.region='gades'; const r3=k(); foe.seenBy=[S.me]; const r4=k(); foe.seenBy=[]; me.region='lilyb'; C._setState(S); C.render&&0; return {v:[r0,r1,r2,r3,r4],rep,foe:foe.id}}""")
  print('[composizione nota, stima degli scout]: inizio, vicino senza scout, con scout, lontano, dopo una battaglia', v['v']); print('rapporto', v['rep'])
  if v['v']!=[[False,False],[False,False],[False,True],[False,False],[True,False]]: errs.append('visibilità degli eserciti: %s'%v['v'])
  if not v['rep'] or any(x['p']%10 for x in v['rep']) or not 70<=sum(x['p'] for x in v['rep'])<=130: errs.append('rapporto degli scout: %s'%v['rep'])
  # la scheda della città mostra le percentuali, mai punti, numero di unità o lista
  pg.evaluate("()=>{const x=document.querySelector('#cpNewsX');if(x)x.click()}"); pg.click('#cpZm'); pg.wait_for_timeout(200)
  pg.evaluate("()=>document.querySelector('[data-cpreg=carth]').dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}))"); pg.wait_for_timeout(200)
  tx=pg.locator('#cpHov').inner_text(); print('scheda', tx.replace('\n',' | ')); pg.evaluate("()=>document.querySelector('.cpmapbox').scrollIntoView({block:'center'})"); pg.screenshot(path='/tmp/scout.png')
  if not pg.evaluate("()=>{const a=document.querySelector('#cpHov').getBoundingClientRect(),b=document.querySelector('.cpmapbox').getBoundingClientRect();return a.top>=b.top&&a.bottom<=b.bottom+1&&a.left>=b.left&&a.right<=b.right}"): errs.append('scheda fuori dal riquadro')
  if '%' not in tx or ' pt' in tx or 'unità' in tx or '#' in tx: errs.append('scheda con gli scout')
  pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.armies.forEach(a=>{if(a.side===S.bot)a.seenBy=[]})}")
  pg.evaluate("()=>document.querySelector('#cpEnd').click()"); pg.wait_for_timeout(2500)
  unk=pg.evaluate("()=>[...document.querySelectorAll('.cptok.unk title')].map(t=>t.textContent)")
  print('titoli degli eserciti sconosciuti', unk[:2])
  if any('pt' in t for t in unk): errs.append('composizione visibile negli eserciti sconosciuti')
  # stile pergamena: province colorate con lo stemma, montagne, mare con i nomi
  g=pg.evaluate("()=>({img:document.querySelectorAll('.cpimg image').length,roads:document.querySelectorAll('.cpimg .cproad.a').length,routes:document.querySelectorAll('.cpimg .cpedge.sea').length,towns:document.querySelectorAll('.cpimg .cpcity').length})")
  print('grafica', g)
  if g['img']!=1 or g['roads']<60 or g['routes']<20 or g['towns']!=60: errs.append('mappa illustrata incompleta: %s'%g)
  terr=pg.evaluate("()=>[document.querySelectorAll('.cpimg .cpcell').length,document.querySelectorAll('.cpimg .cpcell.own').length]"); print('territori', terr)
  if terr[0]!=60 or terr[1]<5: errs.append('territori colorati mancanti: %s'%terr)
  # tre simboli e nessun nome sulla mappa; schermo intero che si chiude con Esc
  mk=pg.evaluate("()=>['land','sea','cap'].map(k=>document.querySelectorAll('.cpgeo .cptown.'+k).length)"); print('simboli', mk)
  if sum(mk)!=60 or mk[2]!=2 or min(mk)<1: errs.append('simboli: %s'%mk)
  if pg.locator('.cpgeo .cpnm, .cpcity title, #cpZn').count(): errs.append('nomi ancora sulla mappa')
  pg.click('#cpZf'); pg.wait_for_timeout(300); f1=pg.locator('.cpplay.full').count(); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
  if f1!=1 or pg.locator('.cpplay.full').count(): errs.append('schermo intero')
  pg.evaluate("()=>{const x=document.querySelector('#cpNewsX');if(x)x.click()}")
  # trascinando la mappa ci si sposta senza scegliere una città; la rotella con Ctrl ingrandisce
  pg.click('#cpZc'); pg.wait_for_timeout(300); pg.evaluate("()=>document.querySelector('#cpMapW').scrollIntoView({block:'center'})"); q=pg.locator('#cpMapW').bounding_box(); x0,y0=q['x']+q['width']/2,q['y']+q['height']/2
  s0=pg.evaluate("()=>document.querySelector('#cpMapW').scrollLeft"); i0=pg.locator('#cpInfo').count(); pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x0-60,y0-20,steps=4); pg.mouse.move(x0-120,y0-30,steps=4); pg.mouse.up(); pg.wait_for_timeout(200)
  s1=pg.evaluate("()=>document.querySelector('#cpMapW').scrollLeft")
  if abs(s1-s0-120)>3 or pg.locator('#cpInfo').count()!=i0: errs.append('trascinamento %s %s'%(s0,s1))
  # passando con il mouse su una città si apre la scheda con il nome, che si chiude uscendo
  pg.evaluate("()=>{const x=document.querySelector('#cpNewsX');if(x)x.click()}"); pg.click('#cpZa'); pg.wait_for_timeout(300)
  c=pg.evaluate("()=>{const b=document.querySelector('.cpmapw').getBoundingClientRect();for(const g of document.querySelectorAll('[data-cpreg]')){const r=g.querySelector('.disc').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,e=document.elementFromPoint(x,y);if(e&&g.contains(e)&&y<innerHeight)return [x,y,ADLG_CAMPAIGN._state().theme]}return null}")
  if not c: errs.append('nessuna città sotto il puntatore')
  else:
    pg.mouse.move(c[0],c[1]); pg.wait_for_timeout(150); h=pg.locator('#cpHov:visible b').count(); pg.mouse.move(2,2); pg.wait_for_timeout(150)
    if not h or pg.locator('#cpHov:visible').count(): errs.append('scheda al passaggio del mouse: %s'%h)
  # nomi solo nella scheda, che si apre dentro la mappa accanto alla città e si chiude
  if pg.locator('.cpgeo .cpname').count(): errs.append('nomi delle città ancora sulla mappa')
  for W in (1300, 390):
    pg.set_viewport_size({'width':W,'height':900}); pg.wait_for_timeout(300)
    # vista: all'inizio si parte vicino ai propri eserciti, con i segnalini abbastanza grandi; il pulsante mostra tutta la mappa nel riquadro
    pg.click('#cpZa'); pg.wait_for_timeout(200)
    w=pg.evaluate("()=>{const a=document.querySelector('.cpgeo').getBoundingClientRect(),b=document.querySelector('#cpMapW').getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1&&document.querySelector('#cpMini').hidden}")
    if not w: errs.append('mappa intera fuori dal riquadro a %d'%W)
    pg.click('#cpZc'); pg.wait_for_timeout(200)
    d=pg.evaluate("()=>{const r=document.querySelector('.cpcity .disc').getBoundingClientRect(),b=document.querySelector('#cpMapW').getBoundingClientRect(),t=[...document.querySelectorAll('.cptok.mine')].map(x=>x.getBoundingClientRect());return [r.width,t.length===0||t.some(q=>q.left>=b.left&&q.right<=b.right&&q.top>=b.top&&q.bottom<=b.bottom),!document.querySelector('#cpMini').hidden]}")
    if d[0]<19 or not d[1] or not d[2]: errs.append('vista di gioco a %d: %s'%(W,d))
    pg.click('#cpZa'); pg.wait_for_timeout(200)
    for c,n in (('gades','Gades'),('alexa','Alexandria'),('medio','Mediolanum')):
      click(c); t=pg.inner_text('#cpInfo'); o=pg.evaluate("()=>{const a=document.querySelector('#cpInfo').getBoundingClientRect(),b=document.querySelector('.cpmapbox').getBoundingClientRect(),c=document.querySelector('.cpcity.info .disc').getBoundingClientRect();return [a.left>=b.left-1&&a.right<=b.right+1, a.bottom<=c.top||a.top>=c.bottom, getComputedStyle(document.querySelector('#cpInfo')).visibility]}")
      if n not in t or not any(ch.isdigit() for ch in t) or o!=[True,True,'visible']: errs.append('scheda %s a %d: %s %s'%(c,W,t[:60],o))
    pg.screenshot(path='/tmp/pop_%d.png'%W)
  pg.evaluate("()=>document.querySelector('#cpInfoX').click()"); pg.wait_for_timeout(200)
  if pg.locator('#cpInfo').count(): errs.append('la scheda non si chiude')
  print('errs', errs)
