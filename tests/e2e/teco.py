# Campagna con le risorse (legno, ferro, cibo) e replay turno per turno
src=open('tests/e2e/tcampagna.py').read()
head=src[:src.index("  pg.select_option('#cpBudget'")]
exec(head+r'''
  pg.select_option('#cpTheme','roman'); pg.select_option('#cpBudget','400'); pg.select_option('#cpDiff','2'); pg.check('#cpEco'); pg.evaluate("()=>{const c=document.querySelector('#cpAutoB');if(!c.checked)c.click()}"); pg.click('#cpStart'); pg.wait_for_selector('#cpQuick'); pg.click('#cpQuick'); pg.wait_for_selector('#cpNewsX'); pg.click('#cpNewsX')
  st=lambda: pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return {eco:S.eco,k:{...S.stock[S.me]},c:S.treasury[S.me],tax:(S.taxl||{})[S.me]}}")
  s0=st(); print(s0, pg.inner_text('.cpstock'))
  if not s0['eco'] or s0['k']['w']!=10 or s0['k']['i']!=14 or s0['k']['f']<25: errs.append('scorte iniziali: %s'%s0)
  pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.treasury[S.me]=200;S.events=false;ADLG_CAMPAIGN.render()}")
  # dal regno: mercanti, tasse, fattoria pagata in legno
  pg.click('#cpROpen'); pg.wait_for_selector('.cpecol'); act=lambda o: (pg.evaluate("(o)=>{const b=[...document.querySelectorAll('#cpRealm [data-cpact]')].find(b=>{const x=JSON.parse(b.dataset.cpact);return Object.keys(o).every(k=>x[k]===o[k])});if(!b)throw new Error('manca '+JSON.stringify(o));b.click()}",o), pg.wait_for_timeout(200))
  act({'t':'bx','k':'f'}); s1=st(); act({'t':'tx','v':2}); act({'t':'b','r':'roma','k':'farm'}); s2=st(); pg.screenshot(path='/tmp/eco1.png')
  if s1['c']!=185 or s1['k']['f']!=s0['k']['f']+5 or s2['tax']!=2 or s2['k']['w']!=4 or s2['c']!=185: errs.append('azioni del regno: %s %s'%(s1,s2))
  act({'t':'n','r':'roma'}); s3=st()
  if s3['c']!=125 or s3['k']['i']!=0: errs.append('arruolamento: %s'%s3)
  pg.click('#cpRX')
  # regole: campo fortificato, riacquisto col ferro, fame, tasse, produzione
  r=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,S=C._state(),f=S.me,o={};const K=P.stock(f);K.w=10;K.i=5;K.f=100;S.treasury[f]=500;const a=S.armies.find(x=>x.side===f);
    o.camp=P.act(f,{t:'ca',id:a.id})&&K.w; o.again=P.act(f,{t:'ca',id:a.id}); o.adv=P.advs(a,null,a.region).some(x=>x.k==='a_camp'); const u=a.army.corps[0].units[0];u.qty--; o.rb=P.act(f,{t:'rb',id:a.id}); o.iron=K.i; o.rb2=P.act(f,{t:'rb',id:a.id});
    const y=P.makes(f),e=P.eatsAll(f); P.feed([f]); o.feed=K.f===100+y.f-e&&K.i===4+y.i; const n=()=>S.armies.filter(x=>x.side===f).reduce((t,x)=>t+x.army.corps.reduce((q,c)=>q+c.units.reduce((z,v)=>z+v.qty,0),0),0);
    S.turn=3; K.f=3; const n0=n(); P.feed([f]); o.hunger=n0-n(); o.zero=K.f; o.log=S.log.some(l=>/fame a/.test(l)); S.turn=0; o.noWall=P.act(f,{t:'b',r:'carth',k:'farm'}); K.w=0; o.noWood=P.act(f,{t:'b',r:'neap',k:'wall'});
    S.eco=false; o.off=P.act(f,{t:'bx',k:'f'})||P.act(f,{t:'b',r:'neap',k:'saw'})||P.act(f,{t:'ca',id:a.id}); o.bill=P.bill({t:'n'}); S.eco=true; return o}"""); print(r)
  exp=dict(camp=6,again=False,adv=True,rb=True,iron=4,rb2=False,feed=True,zero=0,log=True,noWall=False,noWood=False,off=False,bill={'c':100})
  for k,v in exp.items():
    if r.get(k)!=v: errs.append('risorse %s: %s invece di %s'%(k,r.get(k),v))
  if not r['hunger']>0: errs.append('la fame non fa perdere unità')
  # qualche turno, poi il replay
  pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();S.turn=0;S.diff=1;S.armies=S.armies.filter(x=>x.side===S.me||x!==S.armies.find(y=>y.side===S.bot));const P=ADLG_CAMPAIGN._plus;Object.assign(P.stock(S.me),{w:20,i:20,f:80});const a=S.armies.find(x=>x.side===S.me&&x.region==='roma');a.path=['capua'];a.order='capua';for(let i=0;i<6;i++)ADLG_CAMPAIGN._endTurn();S.news=null;ADLG_CAMPAIGN.render()}")
  f=pg.evaluate("()=>{const S=ADLG_CAMPAIGN._state();return {n:S.film.length,s:S.snap.length,t:S.film.map(x=>x.t),mv:S.film[1].a.some(a=>a[2]&&a[2].length>1),json:JSON.stringify(S.film).includes('corps')}}"); print(f)
  if f['n']!=7 or f['s']!=7 or f['t']!=list(range(7)) or not f['mv'] or f['json']: errs.append('registrazione del replay: %s'%f)
  pg.click('#cpReplay'); pg.wait_for_selector('.cpreplay canvas'); pg.wait_for_function("()=>ADLG_CAMPAIGN._replay")
  sig=lambda x: pg.evaluate("(x)=>{ADLG_CAMPAIGN._replay.draw(x);return document.querySelector('.cpreplay canvas').toDataURL('image/jpeg',.6).length+'|'+document.querySelector('.cprnews').innerText}",x)
  a,b2,c=sig(0),sig(.4),sig(6); pg.screenshot(path='/tmp/rep1.png')
  if len({a,b2,c})!=3: errs.append('il replay non cambia da un turno all\'altro')
  pg.click('.cpreplay [data-v=p]'); pg.wait_for_timeout(900); pg.click('.cpreplay [data-v=p]')
  if pg.locator('.cpreplay [data-v=r]').count():
    pg.select_option('.cpreplay select','4')
    with pg.expect_download(timeout=40000) as d: pg.click('.cpreplay [data-v=r]')
    import os; p0=d.value.path(); print('video',d.value.suggested_filename,os.path.getsize(p0))
    if os.path.getsize(p0)<20000: errs.append('video vuoto')
  pg.set_viewport_size({"width":390,"height":844}); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/rep2.png')
  if pg.evaluate("()=>{const q=document.querySelector('.cpreplay');return q.scrollWidth-q.clientWidth}")>1: errs.append('il replay sborda sul telefono')
  pg.click('.cpreplay [data-v=x]'); pg.evaluate("()=>{ADLG_CAMPAIGN._state().phase='play';ADLG_CAMPAIGN.render()}"); pg.click('#cpROpen'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/eco2.png')
  if pg.evaluate("()=>{const q=document.querySelector('#cpRealm');return q.scrollWidth-q.clientWidth}")>1: errs.append('il regno con le risorse sborda')
  print('errs',errs); b.close(); sys.exit(1 if errs else 0)
''')
