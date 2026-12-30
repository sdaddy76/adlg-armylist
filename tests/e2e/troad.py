# Sfida: percorso della strada scelto dal giocatore e smontaggio delle truppe in marcia sul fianco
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
  for vp,lang,loc in [((1300,1000),'it','it-IT')]:
    pg=b.new_page(viewport={"width":vp[0],"height":vp[1]}, locale=loc); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)+' '+(e.stack or '')[:400])); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'fonts' not in m.text and 'tile' not in m.text and 'ERR_TUNNEL' not in m.text else None)
    TOUR='[{"id":"t-med","name":"Torneo medievale","points":200,"list_mode":"period","period_from":1000,"period_to":1300,"rules":[],"event_date":"2027-03-01"}]'
    UNL['ok']=False
    pg.route('**/rest/v1/**', lambda r: rest(r, TOUR)); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESS["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','{lang}');localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', {json.dumps(json.dumps(SESS))})}}")
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1000); pg.evaluate("()=>ADLG_TEST.setArmy(181)")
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
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(800); pg.evaluate("()=>ADLG_TEST.setArmy(181)")
    pg.goto('http://localhost:8771/?test=1#sfida'); pg.wait_for_selector('[data-sf="list"][data-k="B"]', timeout=15000); pg.wait_for_timeout(500)
    if pg.locator('[data-nav="sfida"]').count(): errs.append('voce di menu presente: la Sfida si apre solo dal link')
    print('body', pg.locator('#sfidaBody').inner_text()[:200], errs)
    # avversario: lista 87; ordini
    pg.select_option('[data-sf="list"][data-k="B"]', '87'); pg.wait_for_timeout(500)
    if pg.locator('[data-sf="ord"]').count(): errs.append('strategie mostrate prima del tiro d\'iniziativa')
    pg.select_option('[data-sf="list"][data-k="B"]', '120'); pg.wait_for_timeout(500)
    # menu degli eserciti: raggruppato per epoca e filtrabile
    n0=pg.locator('select[data-sf="list"][data-k="B"] option').count()
    pg.fill('input[data-sfq="list"][data-k="B"]', 'vichingh'); pg.wait_for_timeout(200)
    n1=pg.locator('select[data-sf="list"][data-k="B"] option').count(); g=pg.locator('select[data-sf="list"][data-k="B"] optgroup').count()
    print('menu', n0, n1, g)
    if not (n0 > 100 and 1 < n1 < 12): errs.append('ricerca nel menu degli eserciti: %d -> %d'%(n0,n1))
    pg.fill('input[data-sfq="list"][data-k="B"]', ''); pg.wait_for_timeout(100)
    pg.click('#sfPrep'); pg.wait_for_timeout(700)
    # strada: chi l'ha scelta decide dove passa la curva
    ok = pg.evaluate("""()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T;P.stage='terrPlace';P.att='A';P.def='B';P.pick={A:['wood','road'],B:['hill','field']};P.queue=[{t:'road',side:'A'}];P.qi=0;P.terrain=[];
      for(let i=0;i<40&&!(P.cur&&P.cur.road);i++){P.cur=null;T.buildRoad({t:'road',side:'A'});P.terrain=[];}
      T.render();return !!(P.cur&&P.cur.road)}""")
    if not ok: errs.append('la scelta del percorso non viene proposta')
    else:
      pg.wait_for_timeout(300)
      n_opt=pg.evaluate("()=>window.__SFIDA.prep.cur.road.opts.length")
      if pg.locator('[data-pr="road"]').count()!=n_opt or n_opt<2: errs.append('pulsanti del percorso: %d / %d'%(pg.locator('[data-pr="road"]').count(),n_opt))
      if pg.locator('#prBoard .prroadopt').count()!=n_opt: errs.append('anteprime del percorso mancanti')
      pg.click('[data-pr="road"][data-v="1"]'); pg.wait_for_timeout(300)
      r=pg.evaluate("()=>window.__SFIDA.prep.terrain.find(t=>t.t==='road')")
      if not r or (not r.get('path') and len(r['segs'])>2): errs.append('strada con più di una curva: %s'%r)
      if pg.evaluate("()=>!!(window.__SFIDA.prep.cur&&window.__SFIDA.prep.cur.road)"): errs.append('scelta della strada non chiusa')
    # regola: per ogni coppia di settori c'è almeno un percorso, dritto o con una sola curva, lungo 10-30 UD
    bad = pg.evaluate("""()=>{const T=window.__SFIDA_T,out=[];for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){if(a===b)continue;const o=T.roadOptions(a,b);
      if(!o.length) out.push(a+'-'+b); o.forEach(x=>{if((!x.path&&x.segs.length>2)||x.len<10||x.len>30) out.push(a+'-'+b+' '+x.kind+' '+x.len);});} return out}""")
    print('coppie senza strada o fuori regola', bad)
    if bad: errs.append('strade fuori regola: %s'%bad)
    # controllo del terreno: con il tiro riuscito il pezzo si trascina fino a 4 UD
    st = pg.evaluate("""()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T;P.stage='terrCtrl';P.terrain=[{t:'wood',x:50,y:30,w:16,h:12,by:'A',mand:false}];
      P.ctrl={order:['A','B'],i:0,left:{A:1,B:0},base:{A:1,B:0},strat:{A:false,B:false},tried:{A:[0],B:[]},removed:{A:false,B:false},who:'A',pend:{i:0,r:4,move:16,rot:false,rem:false}};T.render();return 1}""")
    pg.wait_for_timeout(300)
    pg.evaluate("()=>document.getElementById('prBoard').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200)
    xy = pg.evaluate("""()=>{const s=document.getElementById('prBoard');const m=s.getScreenCTM();const f=(x,y)=>{const p=new DOMPoint(x,y).matrixTransform(m);return [p.x,p.y]};return [f(58,36),f(59,36)]}""")
    x0, y0 = xy[0]; sx = xy[1][0]-xy[0][0]
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0+5*sx, y0+2*sx, steps=4); pg.mouse.move(x0+40*sx, y0, steps=6); pg.mouse.up(); pg.wait_for_timeout(400)
    t = pg.evaluate("()=>window.__SFIDA.prep.terrain[0]"); print('trascinato', t)
    if not t or abs((t['x']+8)-58) < 1 or ((t['x']+8-58)**2+(t['y']+6-36)**2)**.5 > 16.5: errs.append('trascinamento del terreno non applicato o oltre 4 UD: %s'%t)
    # imboscata su una collina: solo dietro la linea dell'orizzonte (metà lontana dal nemico)
    hill = pg.evaluate("""()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T;P.def='B';P.att='A';P.amb={A:[],B:[]};P.terrain=[{t:'hill',x:40,y:56,w:24,h:16,by:'A'}];
      return [T.ambProblem('A',50,66,[]),T.ambProblem('A',50,57,[])]}""")
    print('collina', hill)
    if hill[0] is not None or hill[1] is None: errs.append('imboscata sulla collina: %s'%hill)
    # smontaggio: i cavalieri in marcia sul fianco possono smontare (entrano appiedati)
    res = pg.evaluate("""()=>{const ST=window.__SFIDA,P=ST.prep,T=window.__SFIDA_T;const ar=T.armyOf(ST.A);const us=T.sideInput(ar,{},{}).S.units;
      const kn=us.find(u=>u.p.cat==='Kn');if(!kn)return {err:'nessun cavaliere'};P.flank={A:{ci:kn.ci,side:'L'},B:null};P.dep={done:{A:[0,1,2,3],B:[0,1,2,3]},turn:null};
      const o=T.disOptions('A');return {n:o.length,flank:o.filter(x=>x.ci===kn.ci).length,other:o.filter(x=>x.ci!==kn.ci).length}}""")
    print('smontaggio', res)
    if res.get('err') or not res.get('flank'): errs.append('smontaggio in marcia sul fianco: %s'%res)
    # schieramento: un corpo si può portare dall'altra parte di un corpo già schierato (anche scavalcandolo)
    pg.evaluate("""()=>{const ST=window.__SFIDA,P=ST.prep,T=window.__SFIDA_T;P.stage='deploy';P.def='A';P.att='B';P.flank={A:null,B:null};P.amb={A:[],B:[]};P.ambKeys={A:[],B:[]};
      P.off={A:{},B:{}};P.uoff={A:{},B:{}};P.dep={turn:'A',done:{A:[0],B:[]},left:{A:[1,2],B:[0,1,2]},cur:1};T.autoPlaceCorps('A',0);T.autoPlaceCorps('A',1);ST.whole=true;T.render();}""")
    pg.wait_for_timeout(500)
    def span(ci):
      return pg.evaluate("""(ci)=>{const ST=window.__SFIDA,P=ST.prep,T=window.__SFIDA_T;const inp=T.sideInput(T.armyOf(ST.A),P.off.A,P.uoff.A);const xs=inp.S.units.filter(u=>u.ci===ci&&!(u.p&&u.p.light)).map(u=>inp.place[u.key].x);return xs.length?[Math.min(...xs),Math.max(...xs)+4]:null}""", ci)
    # il corpo 0 a sinistra con spazio libero a destra; il corpo 1 appena a sinistra di lui? no: a destra, poi lo si porta a sinistra scavalcando il corpo 0
    s0,s1=span(0),span(1)
    pg.evaluate("(d)=>{const P=window.__SFIDA.prep;P.off.A[0]={dx:d[0],dy:0};P.off.A[1]={dx:d[1],dy:0};window.__SFIDA_T.render()}", [104-(s1[1]-s1[0])-(s0[1]-s0[0])-s0[0], 104-s1[1]])
    pg.wait_for_timeout(300); s0,s1=span(0),span(1); print('corpi', s0, s1, 'base', pg.evaluate("()=>window.__SFIDA_T.deployProblem('A')"))
    if s0 and s1:
      g=pg.locator('#sfDeploy .sfdrag[data-dk="A"][data-dc="1"]:not([data-gen])').first; g.scroll_into_view_if_needed(); bb=g.bounding_box()
      svg=pg.locator('#sfDeploy').bounding_box(); cm=svg['width']/122
      # destinazione: dall'altra parte del corpo 0
      goRight = s1[0] < s0[0]; tgt = (s0[1]+2) if goRight else (s0[0]-(s1[1]-s1[0])-2)
      dxcm = tgt - s1[0]
      x0,y0=bb['x']+bb['width']/2, bb['y']+bb['height']/2
      pg.mouse.move(x0,y0); pg.mouse.down()
      for k in range(1,21): pg.mouse.move(x0+dxcm*cm*k/20, y0); pg.wait_for_timeout(20)
      pg.mouse.up(); pg.wait_for_timeout(600)
      n1=span(1); print('dopo', n1)
      if not n1 or (goRight and n1[0] < s0[1]-.2) or (not goRight and n1[1] > s0[0]+.2): errs.append('il corpo non passa dall\'altra parte: %s %s -> %s'%(s0,s1,n1))
      bad=pg.evaluate("()=>window.__SFIDA_T.deployProblem('A',{ci:1})")
      if bad and bad!='sfDepCampTerr': errs.append('schieramento non valido dopo lo spostamento: %s'%bad)
    # imboscata dietro un bosco largo: nascosta; in campo aperto: visibile
    hid = pg.evaluate("""()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T;P.att='B';P.def='A';P.terrain=[{t:'wood',x:40,y:52,w:40,h:12}];return [T.ambHidden('A',58,64),T.ambHidden('A',10,70)]}""")
    if hid != [True, False]: errs.append('imboscata dietro il bosco: %s'%hid)
    # stratega nel controllo del terreno: un tentativo in più e, se il tiro fallisce, si può ritirare
    st = pg.evaluate("""()=>{const ST=window.__SFIDA,P=ST.prep,T=window.__SFIDA_T;const ar=T.armyOf(ST.A);ar.corps[0].general.quality='Stratega';
      P.att='A';P.def='B';P.pick={A:['wood','rough'],B:['hill','field']};P.terrain=[{t:'wood',x:10,y:10,w:14,h:10},{t:'rough',x:60,y:50,w:14,h:10}];T.initCtrl();
      const C=P.ctrl;return {who:C.who,left:C.left.A,strat:C.strat.A}}""")
    if st.get('left')!=3 or not st.get('strat'): errs.append('stratega nel controllo del terreno: %s'%st)
    print('errs', errs); allerrs+=errs
  b.close()
  sys.exit(1 if allerrs else 0)
