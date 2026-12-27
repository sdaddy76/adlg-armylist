# «Sfida di prova»: scelta degli eserciti, ordini, battaglia, replay e resoconto (PC in italiano, telefono in spagnolo)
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
  b=p.chromium.launch(); allerrs=[]
  for vp,lang,loc in [((1300,1000),'it','it-IT'),((360,740),'es','es-ES')]:
    pg=b.new_page(viewport={"width":vp[0],"height":vp[1]}, locale=loc); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'fonts' not in m.text and 'tile' not in m.text and 'ERR_TUNNEL' not in m.text else None)
    TOUR='[{"id":"t-med","name":"Torneo medievale","points":200,"list_mode":"period","period_from":1000,"period_to":1300,"rules":[],"event_date":"2027-03-01"}]'
    UNL['ok']=False
    pg.route('**/rest/v1/**', lambda r: rest(r, TOUR)); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESS["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','{lang}');localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', {json.dumps(json.dumps(SESS))})}}")
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1000); pg.evaluate("()=>ADLG_TEST.setArmy(155)")
    pg.goto('http://localhost:8771/?test=1#sfida'); pg.wait_for_timeout(1500)
    # area bloccata: serve la password (qui si usa l'impronta salvata, la password non sta nei test)
    if pg.locator('#sfPass').count() != 1: errs.append('pagina non protetta')
    if pg.locator('[data-nav="sfida"]').is_visible(): errs.append('voce di menu visibile senza accesso')
    pg.fill('#sfPass', 'sbagliata'); pg.click('#sfPassF button'); pg.wait_for_timeout(300)
    if pg.locator('#sfPassErr').is_hidden(): errs.append('password sbagliata accettata')
    pg.evaluate("()=>localStorage.setItem('adlg-sfida','3e8bd71336f7b3afec82b558202dcbc3bb6c88037c53b5f2007774b6a28abad7')")
    pg.reload(); pg.wait_for_timeout(1500)
    if pg.locator('#sfPass').count() != 1: errs.append('vecchia impronta nel browser accettata senza il server')
    lk = pg.inner_text('#sfidaBody').lower()
    if any(w in lk for w in ('sfida', 'défi', 'desafío', 'duell', 'challenge', 'battaglia', 'bot', 'torneo')): errs.append('la pagina bloccata rivela la funzione: ' + lk[:120])
    pg.fill('#sfPass', 'giusta'); pg.click('#sfPassF button'); pg.wait_for_timeout(800)
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(800); pg.evaluate("()=>ADLG_TEST.setArmy(155)")
    pg.goto('http://localhost:8771/?test=1#sfida'); pg.wait_for_selector('[data-sf="list"][data-k="B"]', timeout=15000); pg.wait_for_timeout(500)
    if pg.locator('[data-nav="sfida"]').count(): errs.append('voce di menu presente: la Sfida si apre solo dal link')
    print('body', pg.locator('#sfidaBody').inner_text()[:200], errs)
    # avversario: lista 87; ordini
    pg.select_option('[data-sf="list"][data-k="B"]', '87'); pg.wait_for_timeout(500)
    if pg.locator('[data-sf="ord"]').count(): errs.append('strategie mostrate prima del tiro d\'iniziativa')
    # preparazione da regolamento (pag. 73-80): si gioca il turno di chi tocca, fino al passo indicato
    def drive(stop, flank=False, ctrl=True):
      seen=set(); tried=[False]; amb=[False]
      for step in range(160):
        st=pg.evaluate("()=>{const P=window.__SFIDA.prep;return {s:P.stage, pend:!!(P.ctrl&&P.ctrl.pend), mv:P.ctrl&&P.ctrl.pend?P.ctrl.pend.move:0, dep:P.dep?P.dep.turn:null}}")
        s_=st['s']
        if s_==stop or s_=='strategy': return s_
        if s_ not in seen:
          seen.add(s_)
          if s_=='region':
            opts=pg.eval_on_selector_all('#prRegion option','o=>o.map(x=>x.value)')
            defl=pg.evaluate("()=>{const ST=window.__SFIDA,P=ST.prep;return window.ADLG_SIM.regionsOf(window.ADLG_APP.LISTS[ST[P.def].army.list])}")
            if opts and sorted(opts)!=sorted(defl): errs.append('regioni proposte non del difensore %s %s'%(opts,defl))
        if pg.locator('[data-pr="role"]').count(): pg.click('[data-pr="role"][data-v="att"]')
        elif pg.locator('[data-pr="region"]').count(): pg.click('[data-pr="region"]')
        elif pg.locator('[data-pr="pickok"]').count():
          k=pg.evaluate("()=>{const P=window.__SFIDA.prep;return P.pickTurn}")
          n=pg.evaluate("(k)=>window.__SFIDA.prep.pick[k].length", k)
          if n>=2: pg.click('[data-pr="pickok"]')
          else:
            en=pg.locator('[data-pr="pick+"]:not([disabled])')
            if not en.count(): errs.append('nessun terreno sceglibile'); return s_
            v=en.first.get_attribute('data-v'); en.first.click(); pg.wait_for_timeout(150)
            if v!='village' and pg.locator('[data-pr="pick+"][data-v="%s"]:not([disabled])'%v).count():
              pg.click('[data-pr="pick+"][data-v="%s"]'%v); pg.wait_for_timeout(150)
              mine=pg.evaluate("(a)=>{const P=window.__SFIDA.prep;return P.pick[a[0]].filter(x=>x===a[1]).length+(a[0]===P.def&&P.mand===a[1]?1:0)}", [k,v])
              if mine>2: errs.append('più di due terreni uguali per giocatore')
        elif s_=='terrPlace' and pg.locator('[data-pr="roll"]').count():
          pg.click('[data-pr="roll"]'); pg.wait_for_timeout(250); seen.add('roll')
          if not pg.locator('.prdice .die').count(): errs.append('dadi del piazzamento non mostrati')
        elif s_=='terrPlace':
          c=pg.evaluate("()=>window.__SFIDA.prep.cur"); pg.locator('#prBoard').scroll_into_view_if_needed(); n0=pg.evaluate("()=>window.__SFIDA.prep.terrain.length")
          if c.get('road'):
            pg.click('[data-pr="road"][data-v="20"]'); pg.wait_for_timeout(250); seen.add('road')
            r=pg.evaluate("()=>window.__SFIDA.prep.terrain.filter(t=>t.t==='road').pop()")
            if not r or not any(abs(g['y']+g['h']/2-20)<.01 and g['w']>g['h'] for g in r['segs']): errs.append('strada non piegata dove scelto: %s'%r)
            continue
          if c.get('water'):
            bb=pg.locator('#prBoard').bounding_box(); pg.mouse.click(bb['x']+bb['width']*0.1, bb['y']+bb['height']/2); pg.wait_for_timeout(250)
            w=pg.evaluate("(n)=>window.__SFIDA.prep.terrain.find(t=>t.t==='river'||t.t==='coast')", n0)
            if not w: errs.append('fiume o costa non piazzati')
            elif w['t']=='river' and not (((8<=w['x'] and w['x']+w['w']<=24) or (96<=w['x'] and w['x']+w['w']<=112)) and w['h']==80 and w.get('lv') is not None): errs.append('fiume fuori dalla fascia tra 2 e 6 UD: %s'%w)
            continue
          bb=pg.locator('#prBoard .prsec.on rect').bounding_box()
          pg.mouse.click(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.wait_for_timeout(250)
          # (posizione nel settore e regola del bordo: garantite dal piazzamento; il bot può poi spostare i terreni nel controllo)
          continue
        elif s_=='terrCtrl':
          if st['pend']:
            if st['mv'] and not tried[0]:
              tried[0]=True; pg.locator('#prBoard').scroll_into_view_if_needed(); bb=pg.locator('#prBoard').bounding_box(); pg.mouse.click(bb['x']+bb['width']*.5, bb['y']+bb['height']*.5)
            else: pg.click('[data-pr="ckeep"]')
          elif ctrl and not tried[0] and pg.locator('#prBoard .sfterr').count():
            pg.evaluate("()=>{const g=[...document.querySelectorAll('#prBoard .sfterr')].find(g=>g.dataset.tt!=='village');if(g)g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}")
            if not pg.evaluate("()=>!!window.__SFIDA.prep.ctrl.pend"): tried[0]=True
          else: pg.click('[data-pr="skip"]')
        elif s_=='plan':
          opts=pg.eval_on_selector_all('#prFlankCi option','o=>o.map(x=>x.value)')
          if flank and len(opts)>1: pg.select_option('#prFlankCi', opts[1])
          pg.click('[data-pr="plan"]')
        elif s_=='deploy': pg.click('[data-pr="corps"]')
        elif s_=='dismount': pg.click('[data-pr="disok"]')
        elif s_=='ambush':
          if pg.locator('[data-pr="ambok"]').count():
            pg.locator('[data-amb]').first.check() if pg.locator('[data-amb]').count() and not amb[0] else None; pg.click('[data-pr="ambok"]'); pg.wait_for_timeout(200)
            if pg.locator('[data-pr="ambx"]').count() and pg.locator('[data-amb]:checked').count(): pg.locator('[data-amb]:checked').first.uncheck(); pg.click('[data-pr="ambok"]'); pg.wait_for_timeout(200)  # truppa non adatta a quel terreno: diventa un'esca
            if pg.locator('[data-pr="ambx"]').count(): errs.append('esca rifiutata: '+pg.evaluate("()=>{const t=document.getElementById('toast');return t?t.textContent:''}")); pg.click('[data-pr="ambx"]')
            amb[0]=True
          elif not amb[0] and pg.evaluate("""(()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T,k=(P.ambTurn);for(let x=0;x<=116;x+=2)for(let y=36;y<=76;y+=2){if(!T.ambProblem(k,x,y,[])){const svg=document.getElementById('prBoard'),bx=k==='A'?x+2:120-x-2,by=k==='A'?y+2:80-y-2,q=new DOMPoint(bx,by).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:q.x,clientY:q.y}));return true}}return false})()"""): pass
          else: amb[0]=False; pg.click('[data-pr="ambdone"]')
        pg.wait_for_timeout(250)
      dbg=pg.evaluate("()=>{const P=window.__SFIDA.prep;return JSON.stringify({cur:P.cur,terr:P.terrain})}")
      bb=pg.locator('#prBoard .prsec.on rect').bounding_box() if pg.locator('#prBoard .prsec.on rect').count() else None
      at=pg.evaluate("(p)=>{const e=document.elementFromPoint(p[0],p[1]);return e?e.tagName+'.'+e.getAttribute('class'):'-'}", [bb['x']+bb['width']/2, bb['y']+bb['height']/2]) if bb else None
      print('DBG', dbg, bb, at)
      errs.append('preparazione bloccata al passo %s'%pg.evaluate("()=>window.__SFIDA.prep.stage")); return None
    def roll():
      pg.click('#sfPrep'); pg.wait_for_timeout(600)
      if not pg.evaluate("()=>window.__SFIDA.prep.rules"): errs.append('preparazione non da regolamento')
      drive('deploy')
      if not pg.evaluate("()=>!!window.__SFIDA.prep.region"): errs.append('regione non scelta')
      if pg.evaluate("()=>window.__SFIDA.prep.terrain.length")<2: errs.append('meno di due terreni sul tavolo')
    def toStrategy():
      drive('strategy')
      if pg.locator('#sfDeploy .sfdrag').count(): errs.append('tavolo modificabile durante la strategia')
      if not pg.locator('[data-sf="ord"][data-k="A"]').count(): errs.append('strategie non mostrate dopo lo schieramento')
    roll()
    # il proprio turno di schieramento: si muove solo il corpo che si sta schierando
    for _ in range(8):
      tn=pg.evaluate("()=>{const P=window.__SFIDA.prep;return P.stage!=='deploy'?'x':P.dep.turn}")
      if tn!='B': break
      pg.click('[data-pr="corps"]'); pg.wait_for_timeout(300)
    if pg.evaluate("()=>window.__SFIDA.prep.stage")!='deploy' or pg.evaluate("()=>window.__SFIDA.prep.dep.turn")!='A': errs.append('turno di schieramento del giocatore mancante: %s'%pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.dep)")); print(errs); b.close(); raise SystemExit
    cur=pg.evaluate("()=>window.__SFIDA.prep.dep.cur")
    if pg.locator('#sfDeploy .sfu.sfdrag[data-dk="A"]').count() < 1: errs.append('corpo da schierare non trascinabile')
    if pg.locator('#sfDeploy .sfu.sfdrag[data-dk="A"]:not([data-dc="%d"])'%cur).count(): errs.append('trascinabili anche corpi diversi da quello di turno')
    def dragby(sel, dx, dy, last=False):
      g=pg.locator(sel).last if last else pg.locator(sel).first; g.scroll_into_view_if_needed(); pg.wait_for_timeout(100); bb=g.bounding_box()
      pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']/2+dx, bb['y']+bb['height']/2+dy, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
    U='#sfDeploy .sfu.sfdrag[data-dk="A"][data-dc="%d"]'%cur
    # oltre la linea di schieramento non si va: la basetta si ferma
    # si sposta una sola basetta (di norma si trascina tutto il corpo)
    if pg.locator('#sfWhole').count() and pg.locator('#sfWhole').is_checked(): pg.locator('#sfWhole').uncheck(); pg.wait_for_timeout(100)
    before=pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.uoff.A)")
    dragby(U, 0, -120, last=True)
    if pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.uoff.A)")!=before and pg.evaluate("(c)=>{const ST=window.__SFIDA;return Object.entries(ST.prep.uoff.A).some(([k,o])=>o.dy<-30)}", cur): errs.append('unità spostata oltre la linea di schieramento')
    sc=pg.locator('#sfDeploy').bounding_box()['width']/122  # pixel per cm sul tavolo
    mv=pg.evaluate("""(c)=>{const T=window.__SFIDA_T,ST=window.__SFIDA,P=ST.prep;const i=T.sideInput(T.armyOf(ST.A),P.off.A,P.uoff.A);
      for(const u of i.S.units.filter(u=>u.ci===c).reverse()) for(const dy of [6,10,3,-2]){const o=P.uoff.A[u.key]||{dx:0,dy:0};P.uoff.A[u.key]={dx:o.dx,dy:o.dy+dy};const bad=T.deployProblem('A',{key:u.key});P.uoff.A[u.key]=o;if(!bad)return [u.key,dy];}return null}""", cur)
    if not mv: errs.append('nessuno spostamento ammesso per il corpo di turno')
    else:
      before=pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.uoff.A)")
      dragby('#sfDeploy .sfu.sfdrag[data-key="%s"]'%mv[0], 0, mv[1]*sc)
      aft=pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.uoff.A)")
      if aft==before:
        errs.append('spostamento di una unità non registrato')
    # il corpo intero si sposta; mai sopra un corpo già schierato (anche dell'avversario no: è nell'altra metà)
    pg.check('#sfWhole'); dragby(U, 0, 10)
    if str(cur) not in pg.evaluate("()=>JSON.stringify(Object.keys(window.__SFIDA.prep.off.A))"): errs.append('spostamento del corpo non registrato')
    bad=pg.evaluate("()=>{const q=[...document.querySelectorAll('#sfDeploy .sfu')].map(e=>e.getBoundingClientRect());let n=0;for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){const a=q[i],b=q[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)n++;}return n}")
    if bad: errs.append('basette sovrapposte nello schieramento (%d)'%bad)
    pg.uncheck('#sfWhole')
    terr=pg.evaluate("()=>window.__SFIDA.prep.terrain.length")
    # basette dei generali: una per corpo, trascinabili; il generale si aggrega all'unità più vicina
    ng=pg.locator('#sfDeploy .sfgen.sfdrag[data-dk="A"]').count()
    if ng != 1: errs.append('basetta del generale del corpo di turno: %d' % ng)
    g0=pg.locator('#sfDeploy .sfgen[data-dk="A"]').first; bb=g0.bounding_box()
    pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']/2+40, bb['y']+bb['height']/2-10, steps=5); pg.mouse.up(); pg.wait_for_timeout(400)
    if not pg.evaluate("()=>Object.keys(window.__SFIDA.prep.goff.A).length"): errs.append('basetta del generale non trascinata')
    # accampamento: basetta 2×1 UD sul proprio bordo, trascinabile lungo il bordo
    cp=pg.locator('#sfDeploy .sfcamp.sfdrag[data-dk="A"]')
    if cp.count()!=1: errs.append('basetta del campo assente')
    else:
      sv=pg.eval_on_selector('#sfDeploy .sfcamp[data-dk="A"] svg', 'e=>[+e.getAttribute("width"),+e.getAttribute("height")]')
      if sv!=[8,4]: errs.append('campo di dimensioni sbagliate %s'%sv)
      bb=cp.bounding_box(); pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']/2-60, bb['y']+bb['height']/2-40, steps=5); pg.mouse.up(); pg.wait_for_timeout(400)
      c=pg.evaluate("()=>window.__SFIDA.prep.coff.A.c||null")
      if not c: errs.append('campo non trascinato')
    toStrategy()
    # seconda strategia del corpo
    pg.select_option('[data-sf="then"][data-k="A"][data-ci="0"]', 'weak'); pg.wait_for_timeout(300)
    if not pg.locator('[data-sf="when"][data-k="A"][data-ci="0"]').count(): errs.append('condizione della seconda strategia assente')
    else: pg.select_option('[data-sf="when"][data-k="A"][data-ci="0"]', 'foe:25'); pg.wait_for_timeout(300)
    th=pg.evaluate("()=>window.__SFIDA.A.orders.then")
    if not th or th.get('0',{}).get('o')!='weak' or th['0'].get('when')!='foe': errs.append('seconda strategia non salvata %s'%th)
    pg.select_option('[data-sf="ord"][data-k="A"][data-ci="2"]', 'cautious'); pg.wait_for_timeout(400)
    if 'collina' not in pg.locator('.sfside.sf-A').last.inner_text().lower() and lang=='it': errs.append('spiegazione della strategia non mostrata')
    pg.click('#sfGo'); pg.wait_for_timeout(2500)
    if pg.evaluate("()=>window.__SFIDA.res.res.terrain.length") != terr: errs.append('terreno diverso tra partita creata e battaglia')
    # contro il bot: niente ordini da scegliere, basette del bot non trascinabili, piano mostrato dopo la battaglia
    pg.select_option('[data-sf="src"][data-k="B"]', 'bot'); pg.wait_for_timeout(500)
    # avversario storico: lista contemporanea (anno dell'esercito) di un'area vicina
    for _ in range(3):
      pg.select_option('[data-sf="botlist"][data-k="B"]', 'hist'); pg.wait_for_timeout(500)
      h=pg.evaluate("()=>{const ST=window.__SFIDA,L=window.ADLG_APP.LISTS,a=ST.A.army,b=ST.B.army;return {a:a.list,y:a.year,b:b&&b.list,by:b&&b.year,ys:b&&L[b.list].years,aa:L[a.list].area,ba:b&&L[b.list].area}}")
      if not h['b'] or (h['y'] is not None and not (h['ys'][0] <= h['y'] <= h['ys'][1])): errs.append('avversario storico non contemporaneo %s'%h)
      print('storico', h)
      pg.select_option('[data-sf="botlist"][data-k="B"]', ''); pg.wait_for_timeout(300)
    # avversario storico: lista contemporanea dell'esercito del giocatore e di un'area vicina
    pg.select_option('[data-sf="botlist"][data-k="B"]', 'hist'); pg.wait_for_timeout(800)
    hb=pg.evaluate("()=>{const ST=window.__SFIDA,L=window.ADLG_APP.LISTS;const a=ST.A.army,b=ST.B.army;return b?{a:a.list,ay:a.year,ya:L[a.list].years,b:b.list,yb:L[b.list].years,ab:L[b.list].area,aa:L[a.list].area}:null}")
    print('storico', hb)
    if not hb or not (hb['yb'][0] <= (hb['ay'] if hb['ay'] is not None else hb['ya'][1]) and (hb['ay'] if hb['ay'] is not None else hb['ya'][0]) <= hb['yb'][1]): errs.append('avversario storico non contemporaneo: %s' % hb)
    pg.select_option('[data-sf="botlist"][data-k="B"]', '87'); pg.wait_for_timeout(800)
    if pg.evaluate("()=>window.__SFIDA.B.army && window.__SFIDA.B.army.list") != 87: errs.append('lista specifica del bot non usata')
    pg.select_option('[data-sf="botlist"][data-k="B"]', ''); pg.wait_for_timeout(800)
    if pg.locator('[data-sf="ord"][data-k="B"]').count(): errs.append('ordini del bot modificabili')
    # contro il bot: schieramento a corpi alternati; si vedono solo i corpi già schierati; il bot fa le sue mosse da solo
    pg.click('#sfPrep'); pg.wait_for_timeout(600)
    drive('deploy', flank=True)
    st=pg.evaluate("()=>{const P=window.__SFIDA.prep;return {d:P.dep.done, l:P.dep.left, t:P.dep.turn, f:P.flank, def:P.def}}")
    print('schieramento', st)
    nb=pg.locator('#sfDeploy .sfbot.sfu').count(); bdone=len(st['d']['B'])
    if bdone==0 and nb: errs.append('corpi del bot visibili prima di essere schierati')
    if st['def']=='B' and bdone<1: errs.append('il difensore (bot) non ha schierato per primo')
    toStrategy()
    if pg.locator('#sfDeploy .sfbot').count() < 5: errs.append('dopo lo schieramento non si vede quello del bot')
    f=pg.evaluate("()=>window.__SFIDA.prep.flank.A")
    if f and pg.locator('#sfDeploy .sfu[data-us="A"][data-uk^="%d-"], #sfDeploy .sfu[data-dk="A"][data-dc="%d"]'%(f['ci'],f['ci'])).count(): errs.append('corpo in marcia sul fianco schierato sul tavolo')
    if f and '🐎' not in pg.inner_text('#sfidaBody'): errs.append('marcia sul fianco non indicata nella strategia')
    if pg.locator('[data-sf="ord"][data-k="B"]').count(): errs.append('strategie del bot modificabili')
    # toccando un'unità avversaria se ne vede la scheda
    pg.locator('#sfDeploy .sfbot.sfu').first.click(); pg.wait_for_timeout(300)
    if not pg.locator('.unittip:visible').count() or len(pg.inner_text('.unittip'))<10: errs.append('scheda dell\'unità avversaria assente')
    # lettere dei pezzi di terreno e ordine «Difendi il terreno» con la scelta del pezzo
    nt=pg.evaluate("()=>window.__SFIDA.prep.terrain.length")
    if pg.locator('#sfDeploy .sftl').count()!=nt: errs.append('lettere dei terreni assenti')
    if nt:
      pg.evaluate("()=>document.querySelector('#sfDeploy .sfterr').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(300)
      tt=pg.inner_text('.unittip') if pg.locator('.unittip:visible').count() else ''
      if not pg.locator('.unittip .sftbig').count() or 'UD' not in tt or tt.count('\n')<4: errs.append('scheda del terreno assente: %r'%tt[:80])
    if nt:
      pg.select_option('[data-sf="ord"][data-k="A"][data-ci="1"]', 'defend'); pg.wait_for_timeout(300)
      if not pg.locator('[data-sf="tgt"][data-k="A"][data-ci="1"]').count(): errs.append('scelta del terreno da difendere assente')
      else:
        pg.select_option('[data-sf="tgt"][data-k="A"][data-ci="1"]', str(nt-1)); pg.wait_for_timeout(300)
        if pg.evaluate("()=>window.__SFIDA.A.orders.tgt[1]")!=nt-1: errs.append('terreno da difendere non salvato')
    pg.click('#sfGo'); pg.wait_for_timeout(1500)
    # bilancio contro il bot (solo il primo tentativo) e confronto dei tentativi con un'altra strategia
    nrec=pg.evaluate("()=>JSON.parse(localStorage.getItem('adlg-sf-rec')||'[]').length")
    if nrec<1 or not pg.locator('.sfrec').count(): errs.append('bilancio contro il bot assente (%d)'%nrec)
    pg.select_option('[data-sf="ord"][data-k="A"][data-ci="0"]', 'hold'); pg.wait_for_timeout(300)
    pg.click('#sfGo'); pg.wait_for_timeout(1500)
    if pg.locator('.sftries tr').count()!=2: errs.append('confronto dei tentativi: %d righe'%pg.locator('.sftries tr').count())
    if pg.evaluate("()=>JSON.parse(localStorage.getItem('adlg-sf-rec')||'[]').length")!=nrec: errs.append('il secondo tentativo è finito nel bilancio')
    if pg.locator('#sfSpeed').count(): pg.select_option('#sfSpeed','4'); pg.wait_for_timeout(200)
    if pg.evaluate("()=>window.__SFIDA.speed")!=4: errs.append('velocità del replay non applicata')
    # nel replay: lettere dei terreni e scheda delle unità
    if pg.locator('#sfBoard .sftl').count()!=nt: errs.append('lettere dei terreni assenti nel replay')
    if nt:
      pg.evaluate("()=>document.querySelector('#sfBoard .sfterr').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(300)
      if not pg.locator('.unittip:visible .sftbig').count(): errs.append('scheda del terreno assente nel replay')
    pg.evaluate("()=>{const g=document.querySelector('#sfUnits .sfu:not(.gone)');if(g)g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}"); pg.wait_for_timeout(300)
    if not pg.locator('.unittip:visible').count(): errs.append('scheda dell\'unità assente nel replay')
    if not pg.locator('.sfdice').count(): errs.append('tiri dei dadi assenti dal resoconto')
    if not pg.locator('#sfUnits .sfgen').count(): errs.append('generali assenti nel replay')
    if pg.locator('#sfUnits .sfcamp').count()!=2: errs.append('accampamenti assenti nel replay')
    if '🤖' not in pg.locator('.sfres').inner_text(): errs.append('piano del bot non mostrato')
    print(lang, pg.locator('.sfhead').inner_text().replace('\n',' | ')[:200])
    print('log', pg.locator('#sfLog > li').count(), pg.locator('#sfLog > li').first.inner_text()[:160].replace('\n',' '))
    if pg.locator('#sfLog > li').count() < 2: errs.append('resoconto vuoto')
    # regole del torneo: il bot prende solo liste del periodo e costruisce una lista valida
    pg.select_option('[data-sf="tour"]', 't-med'); pg.wait_for_timeout(800)
    yrs=pg.evaluate("()=>{const a=window.__SFIDA.B.army; const L=window.ADLG_APP.LISTS[a.list]; return [L.years, a.year]}")
    if not (yrs[0][0] <= 1300 and yrs[0][1] >= 1000 and 1000 <= yrs[1] <= 1300): errs.append('lista del bot fuori dal periodo del torneo '+str(yrs))
    if pg.locator('.sfside.sf-B .ok').count() != 1: errs.append('lista del bot non valida per il torneo')
    # avversario: un esercito a caso tra quelli ammessi dal torneo, lista fatta dal bot; «Un altro esercito» ne pesca un altro
    if 'medievale' not in pg.locator('[data-sf="botlist"][data-k="B"] option').first.inner_text(): errs.append('scelta casuale non legata al torneo')
    seen=set()
    for i in range(4):
      if not pg.locator('[data-sf-act="reroll"]').count(): errs.append('pulsante per un altro esercito assente'); break
      pg.click('[data-sf-act="reroll"]'); pg.wait_for_timeout(800); seen.add(pg.evaluate("()=>window.__SFIDA.B.army.list"))
      if pg.locator('.sfside.sf-B .ok').count() != 1: errs.append('esercito del bot non valido per il torneo')
    if len(seen)<2: errs.append('il bot pesca sempre lo stesso esercito %s'%seen)
    pg.locator('#sfOut').scroll_into_view_if_needed(); pg.wait_for_timeout(3000)

    sw=pg.evaluate("()=>[document.documentElement.scrollWidth, innerWidth]")
    if sw[0] > sw[1] + 1: errs.append('scorrimento laterale')
    errs[:] = [e for e in errs if 'Failed to load resource' not in e]
    allerrs.extend(errs)
  print('errs', allerrs); b.close()
