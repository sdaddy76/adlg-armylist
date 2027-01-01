# Campagna guidata (tutti i passi fino alla partita libera) e scheda delle notifiche sul telefono
src=open('tests/e2e/tcampagna.py').read()
head=src[:src.index("  pg.select_option('#cpBudget'")]
exec(head+r'''
  st=lambda: pg.evaluate("()=>ADLG_CAMPAIGN._state()&&ADLG_CAMPAIGN._state().guide&&ADLG_CAMPAIGN._state().guide.i")
  def want(n, what):
    pg.wait_for_timeout(250)
    if st()!=n: errs.append('guida, %s: passo %s invece di %s'%(what,st(),n))
  click=lambda r: pg.evaluate("(r)=>document.querySelector(`[data-cpreg=\"${r}\"]`).onclick()", r)
  pg.evaluate("()=>{ADLG_CAMPAIGN._setState(null);localStorage.setItem('adlg-campaign',JSON.stringify({v:1,theme:'punic',prova:1}))}")
  pg.evaluate("()=>{localStorage.removeItem('adlg-campaign')}"); pg.evaluate("()=>ADLG_CAMPAIGN.render()"); pg.wait_for_selector('#cpGuideGo')
  pg.evaluate("()=>localStorage.setItem('adlg-campaign',JSON.stringify({v:1,theme:'punic',prova:1}))"); pg.click('#cpGuideGo'); pg.wait_for_selector('#cpGuide'); want(0,'inizio')
  pg.screenshot(path='/tmp/g0.png'); pg.click('#cpGN'); want(1,'avanti')
  if pg.locator('.cpghl').count()!=1: errs.append('Pisae non è evidenziata')
  click('pisae'); want(2,'esercito scelto'); pg.screenshot(path='/tmp/g2.png'); click('genua'); want(3,'ordine')
  pg.click('#cpEnd'); pg.wait_for_selector('#cpNewsX'); want(4,'fine turno'); pg.click('#cpNewsX'); want(5,'resoconto')
  if pg.evaluate("()=>ADLG_CAMPAIGN._state().owner.genua")!='R': errs.append('Genua non conquistata')
  click('roma'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/g5.png'); pg.click('[data-cpact*="market"]'); want(6,'mercato')
  click('rheg'); click('mess'); want(7,'sbarco'); pg.click('#cpEnd'); pg.wait_for_selector('#cpNewsX'); pg.click('#cpNewsX'); want(8,'Sicilia')
  click('mess'); pg.wait_for_timeout(200)
  if not pg.locator('.cpfc button').count(): errs.append('previsione assente per Panormus')
  click('panor'); want(9,'attacco'); pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();const P=ADLG_CAMPAIGN._plus}"); pg.click('#cpEnd'); pg.wait_for_selector('#cpFAuto'); want(10,'battaglia'); pg.screenshot(path='/tmp/g10.png')
  pg.click('#cpFAuto'); pg.wait_for_selector('#cpNewsX'); want(11,'esito'); pg.click('#cpNewsX'); pg.click('#cpGN'); want(12,'assedio'); pg.click('#cpEnd'); pg.wait_for_selector('#cpNewsX'); pg.click('#cpNewsX'); want(13,'primavera')
  print('Panormus:',pg.evaluate("()=>[ADLG_CAMPAIGN._state().owner.panor,ADLG_CAMPAIGN._state().armies.map(a=>a.side+a.region)]"))
  pg.screenshot(path='/tmp/g13.png'); pg.click('#cpGN'); pg.click('#cpGN'); want(15,'fine'); pg.click('#cpGGo'); pg.wait_for_timeout(200)
  if pg.locator('#cpGuide').count() or not pg.locator('#cpEnd').count(): errs.append('partita libera dopo la guida')
  # uscendo dalla guida torna la campagna che c'era prima
  pg.evaluate("()=>{ADLG_CAMPAIGN._setState(null);localStorage.removeItem('adlg-campaign');localStorage.removeItem('adlg-campaign-prima');ADLG_CAMPAIGN.render()}"); pg.wait_for_selector('#cpStart'); pg.click('#cpStart'); pg.click('#cpQuick'); pg.wait_for_selector('#cpEnd'); k=pg.evaluate("()=>localStorage.getItem('adlg-campaign')")
  # il mio regno: conti giusti, costruzione dalla pagina, «Vai» torna sulla mappa
  pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.treasury[S.me]=500;ADLG_CAMPAIGN.render()}"); pg.click('#cpROpen'); pg.wait_for_selector('#cpRealm')
  r=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state(),q=document.querySelector('#cpRealm'),b=[...q.querySelectorAll('.cpstat b')].map(x=>x.textContent);return {b,inc:'+'+ADLG_CAMPAIGN._income(S.me),ar:q.querySelectorAll('[data-rgoa]').length,na:S.armies.filter(a=>a.side===S.me).length,ci:q.querySelectorAll('[data-rgoc]').length,nc:Object.values(S.owner).filter(x=>x===S.me).length}}"); print(r)
  if r['b'][0]!='500' or r['b'][1]!=r['inc'] or r['ar']!=r['na'] or r['ci']!=r['nc']: errs.append('regno: %s'%r)
  pg.screenshot(path='/tmp/greg.png'); pg.evaluate("()=>{const d=document.querySelector('#cpRealm [data-rk^=c]');d.open=true}"); pg.wait_for_timeout(100); pg.click('#cpRealm [data-cpact*="market"]'); pg.wait_for_timeout(300)
  if pg.inner_text('#cpRealm .cpstat b')!='460' or not pg.evaluate("()=>document.querySelector('#cpRealm [data-rk^=c]').open"): errs.append('regno: costruzione dalla pagina')
  pg.set_viewport_size({"width":390,"height":844}); pg.wait_for_timeout(200); pg.evaluate("()=>{document.querySelector('#cpRealm').scrollTop=420}"); pg.screenshot(path='/tmp/gregm.png')
  w=pg.evaluate("()=>{const q=document.querySelector('#cpRealm');return q.scrollWidth-q.clientWidth}"); 
  if w>1: errs.append('regno: sborda sul telefono di %s px'%w)
  pg.set_viewport_size({"width":1300,"height":1000}); pg.click('#cpRealm [data-rgoa]'); pg.wait_for_timeout(200)
  if pg.locator('#cpRealm').count() or not pg.locator('#cpDesel').count(): errs.append('regno: Vai non torna alla mappa')
  k=pg.evaluate("()=>localStorage.getItem('adlg-campaign')")
  pg.evaluate("()=>{location.hash='#sfida-camp'}"); pg.wait_for_selector('#cpHubG'); pg.click('#cpHubG'); pg.wait_for_selector('#cpGuide'); pg.click('#cpGX'); pg.wait_for_timeout(300)
  if pg.evaluate("()=>localStorage.getItem('adlg-campaign')")!=k: errs.append('la campagna precedente non è tornata')
  # notifiche: scheda nell'area personale, attivazione, categorie, prova, uscita
  pg.evaluate("""()=>{window.__rpc=[];const o=ADLG_APP.sb.rpc.bind(ADLG_APP.sb);ADLG_APP.sb.rpc=(n,a)=>{if(!/^adlg_push/.test(n))return o(n,a);__rpc.push([n,a]);return Promise.resolve({data:n==='adlg_push_pub'?'AQID':n==='adlg_push_prefs'?['org']:null,error:null})};
    const sub={endpoint:'https://fcm.googleapis.com/fcm/send/x',unsubscribe:async()=>{__rpc.push(['unsub'])},toJSON:()=>({endpoint:'https://fcm.googleapis.com/fcm/send/x',keys:{p256dh:'k',auth:'a'}})};
    const reg={pushManager:{subscribe:async()=>sub,getSubscription:async()=>sub}};Object.defineProperty(navigator.serviceWorker,'getRegistration',{value:async()=>reg});Object.defineProperty(navigator.serviceWorker,'ready',{get:()=>Promise.resolve(reg)});
    let perm='default';window.Notification=class{static get permission(){return perm}static async requestPermission(){return perm='granted'}};location.hash='#mine'}""")
  pg.wait_for_selector('#pushOn'); pg.click('#pushOn'); pg.wait_for_selector('#pushTest'); pg.screenshot(path='/tmp/gpush.png')
  r=pg.evaluate("()=>({n:__rpc.map(x=>x[0]),org:document.querySelector('[data-pcat=org]').checked,camp:!!document.querySelector('[data-pcat=camp]')})")
  if 'adlg_push_save' not in r['n'] or r['org'] or not r['camp']: errs.append('notifiche: %s'%r)
  pg.click('[data-pcat=tour]'); pg.wait_for_timeout(100); s=pg.evaluate("()=>__rpc.find(x=>x[0]==='adlg_push_prefs_set')[1].p_off.sort()")
  if s!=['org','tour']: errs.append('categorie: %s'%s)
  pg.evaluate("()=>ADLG_PUSH.off(true)"); pg.wait_for_timeout(100)
  if not pg.evaluate("()=>__rpc.some(x=>x[0]==='adlg_push_remove')&&__rpc.some(x=>x[0]==='unsub')&&!ADLG_PUSH.active()"): errs.append('uscita: il telefono resta iscritto')
  print('errs',errs); b.close(); sys.exit(1 if errs else 0)
''')
