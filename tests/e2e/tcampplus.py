# Campagna, regole avanzate: azioni, assedi, flotte, battaglie giocate nella Sfida, partite simulate su tutte le mappe
import re
src=open('tests/e2e/tcampagna.py').read()
head=src[:src.index("  pg.select_option('#cpBudget'")]
exec(head+r'''
  def start(th, diff='2', auto=False, budget='400'):
    pg.evaluate("()=>{localStorage.removeItem('adlg-campaign');ADLG_CAMPAIGN._setState(null)}"); pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.wait_for_timeout(300); pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_selector('#cpStart', timeout=15000)
    pg.select_option('#cpTheme',th); pg.select_option('#cpBudget',budget); pg.select_option('#cpDiff',diff); pg.evaluate("(v)=>{const c=document.querySelector('#cpAutoB');if(c.checked!==v)c.click()}", auto); pg.click('#cpStart'); pg.wait_for_selector('#cpQuick'); pg.click('#cpQuick'); pg.wait_for_selector('#cpNewsX'); pg.click('#cpNewsX'); pg.wait_for_timeout(200)
  # ---- azioni
  start('roman')
  r=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,S=C._state(),f=S.me,o={};S.treasury[f]=2000;const A=()=>S.armies.filter(a=>a.side===f);
    o.wall=P.act(f,{t:'b',r:'roma',k:'wall'})&&P.bl('roma','wall'); o.capNeed=P.need('roma'); o.gar=P.act(f,{t:'g',r:'roma'})&&P.need('roma'); o.market=P.act(f,{t:'b',r:'roma',k:'market'})&&P.bonus('roma');
    o.noFoe=P.act(f,{t:'b',r:'carth',k:'wall'}); o.noPort=P.act(f,{t:'b',r:'arret',k:'harbour'}); o.recNo=P.act(f,{t:'n',r:'arret'}); P.act(f,{t:'b',r:'arret',k:'barracks'}); const n0=A().length; o.rec=P.act(f,{t:'n',r:'arret'})&&A().length-n0;
    o.mercGal=P.act(f,{t:'m',i:0}); o.mercEl=P.act(f,{t:'m',i:4}); S.owner.cirta=f; o.mercNum=P.act(f,{t:'m',i:3});
    const [a,b]=A().filter(x=>x.region==='roma'&&!x.merc&&x.points>=100); const ua=()=>A().filter(x=>x.list===a.list&&!x.merc).reduce((t,x)=>t+x.army.corps.reduce((q,c)=>q+c.units.reduce((z,u)=>z+u.qty,0),0),0); const u0=ua();
    o.merge=P.act(f,{t:'mg',id:a.id,b:b.id}); o.pts=a.points; o.corps=a.army.corps.length; o.same=ua()===u0; o.split=P.act(f,{t:'sp',id:a.id,c:a.army.corps.length-1}); o.corps2=a.army.corps.length; o.same2=ua()===u0; const sp=A().find(x=>x.id===a.id+'s'); o.cost=[ADLG.armyCost(sp.army,ADLG_APP.LISTS).total<=sp.points,ADLG.armyCost(a.army,ADLG_APP.LISTS).total<=a.points];
    const r1=C._reachable(a.id).length; P.act(f,{t:'fo',id:a.id,v:true}); o.force=C._reachable(a.id).length>r1; P.act(f,{t:'h',id:a.id,v:true}); o.hold=a.hold&&!a.force; P.act(f,{t:'h',id:a.id,v:false});
    o.scout2no=P.act(f,{t:'s2',id:a.id}); a.scout=true; o.scout2=P.act(f,{t:'s2',id:a.id})&&a.scout; o.fake=P.act(f,{t:'fk',id:a.id});
    o.fleet=P.act(f,{t:'f',r:'neap'}); const fl=P.fleets()[0]; o.freach=P.fleetReach(fl).length; 
    // blocco: una flotta nemica a Neapolis toglie la rendita; con una mia flotta no
    S.fleets=[{id:'x',side:S.bot,region:'neap'}]; o.block=P.blocked('neap',f); S.fleets.push({id:'y',side:f,region:'neap'}); o.block2=P.blocked('neap',f);
    // assedio della capitale nemica: 1 turno di resistenza, +2 con due livelli di mura
    S.bld.carth={wall:2}; o.need=P.need('carth'); S.fleets=[]; const seq=[]; const z=A()[0]; z.region='carth'; for(let i=0;i<5;i++)seq.push(P.conquer('carth',f)); o.seq=seq; o.wallAfter=S.bld.carth.wall;
    return o}""")
  print(r)
  exp=dict(wall=2,capNeed=4,gar=5,market=10,noFoe=False,noPort=False,recNo=False,rec=1,mercGal=True,mercEl=False,mercNum=True,merge=True,pts=400,same=True,split=True,same2=True,force=True,hold=True,scout2no=False,scout2=2,fake=True,fleet=True,block=True,block2=False,need=4,seq=[False,False,False,False,True],wallAfter=1)
  for k,v in exp.items():
    if r.get(k)!=v: errs.append('azione %s: %s invece di %s'%(k,r.get(k),v))
  if r['corps2']!=r['corps']-1 or r['cost']!=[True,True] or r['freach']<1: errs.append('dividere/flotte: %s'%r)
  # ---- battaglia: si ferma, previsione, si gioca nella Sfida e il risultato torna nella campagna
  start('punic')
  pg.evaluate("""()=>{const S=ADLG_CAMPAIGN._state();const a=S.armies.find(a=>a.side===S.me),b=S.armies.find(a=>a.side===S.bot);S.armies=[a,b];a.region='capua';b.region='cannae';S.owner.cannae=S.bot;S.diff=1;S.turn=1;S.events=false;b.seenBy=[S.me];
    for(const r of ['benev','taren','brund','cannae']){S.gar=S.gar||{};} a.path=null;ADLG_CAMPAIGN._force={a:a.id,b:b.id};
    // si porta il nemico addosso: stessa città, come dopo i movimenti
    b.region='capua';b.from='cannae'}""")
  pg.evaluate("()=>{ADLG_CAMPAIGN._plus&&0;Math._r=Math.random;Math.random=()=>.1;ADLG_CAMPAIGN._endTurn();Math.random=Math._r;ADLG_CAMPAIGN.render()}"); pg.wait_for_timeout(600)
  if not pg.locator('#cpFPlay').count(): errs.append('la battaglia non si ferma per essere giocata')
  else:
    t=pg.inner_text('.cpnews'); print(re.sub(r'\s+',' ',t)[:300])
    if '%' not in t: errs.append('previsione mancante')
    pg.evaluate("()=>document.querySelector('.cpmapbox').scrollIntoView({block:'center'})"); pg.screenshot(path='/tmp/cpfight.png')
    u0=pg.evaluate("()=>ADLG_CAMPAIGN._state().armies.length")
    pg.click('#cpFPlay'); pg.wait_for_selector('.sfcamp', timeout=10000); pg.wait_for_timeout(800); pg.screenshot(path='/tmp/cpsfida.png')
    # terreno: la regione è quella della città (Capua, pianura) e il passo «regione» non c'è; si arriva subito alla scelta dei pezzi
    if pg.locator('[data-pr="role"]').count(): pg.click('[data-pr="role"][data-v="def"]'); pg.wait_for_timeout(300)
    f=pg.evaluate("()=>{const P=window.__SFIDA.prep;return {s:P.stage,r:P.region,m:P.mand,fix:P.fix,steps:document.querySelectorAll('.prsteps li').length,txt:(document.querySelector('.prfix')||{}).innerText||''}}"); print(f); pg.screenshot(path='/tmp/cpterr.png')
    if f['s'] not in ('terrPick','terrPlace') or f['r']!='Pianura' or f['m']!='field' or f['steps']!=9 or 'Capua' not in f['txt']: errs.append('terreno della campagna: %s'%f)
    # prova diretta del calcolo: preparazione già pronta con la regione della campagna
    st=pg.evaluate("()=>{const t=window.__sfidaTest,ST=t.ST;const c=ST.camp;ST.prep.region=c.region;ST.prep.terrain=[];ST.prep.stage='strategy';t.fight();return {reg:c.region,done:c.done,score:ST.res&&ST.res.score,ph:ADLG_CAMPAIGN._state().phase,bat:ADLG_CAMPAIGN._state().battles}}"); print(st)
    if not st['done'] or st['ph']=='fight' or not st['bat'] or [st['bat'][0]['sa'],st['bat'][0]['sb']]!=st['score']: errs.append('il risultato non torna nella campagna: %s'%st)
    pg.evaluate("()=>renderSfida()"); pg.wait_for_selector('#sfCampBack.pri'); pg.click('#sfCampBack'); pg.wait_for_selector('.cpgeo', timeout=8000)
    if pg.evaluate("()=>!!window.__SFIDA.camp"): errs.append('la Sfida resta in modalità campagna')
  # ---- a più giocatori: le azioni viaggiano negli ordini e si applicano alla risoluzione
  m=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,F=__SFIDA_API,L=ADLG_APP.LISTS;const ar=(l)=>F.botBuild(L[l],200,Math.random);
    const c={id:'z',theme:'roman',rules:{plus:true,events:false,armyMax:200}};const st=C._mpInitial(c,[{user_id:'u1',name:'Uno',list_id:53,cap:'roma',armies:[{points:200,army:ar(53)},{points:200,army:ar(53)}]},{user_id:'u2',name:'Due',list_id:55,cap:'neap',armies:[{points:200,army:ar(55)}]}]);
    st.treasury.u1=500;const [a,b]=st.armies.filter(x=>x.side==='u1');const o={u1:{moves:{[a.id+'s']:['capua']},acts:[{t:'sp',id:a.id,c:1},{t:'b',r:'roma',k:'market'},{t:'g',r:'roma'},{t:'g',r:'neap'},{t:'f',r:'roma'}]},u2:{moves:{},acts:null}};
    const r=C._mpResolve(JSON.parse(JSON.stringify(st)),o);return {plus:r.plus,turn:r.turn,ph:r.phase,mk:P.bl('roma','market'),g:r.gar,gold:r.treasury.u1,fl:(r.fleets||[]).length,sp:r.armies.filter(x=>x.side==='u1').map(x=>x.region).sort(),own:r.owner.capua}}"""); print(m)
  if m!={'plus':True,'turn':1,'ph':'orders','mk':1,'g':{'roma':1},'gold':410,'fl':1,'sp':['capua','roma','roma'],'own':'u1'}: errs.append('a più giocatori: %s'%m)
  # ---- diplomazia, squadre, battaglie tra nemici soltanto
  m=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,F=__SFIDA_API,L=ADLG_APP.LISTS,J=(x)=>JSON.parse(JSON.stringify(x));const ar=(l)=>F.botBuild(L[l],200,Math.random);const o={};
    const mk=(rules)=>C._mpInitial({id:'z',theme:'roman',rules:Object.assign({plus:true,events:false,armyMax:200},rules)},[['u1',53,'roma'],['u2',55,'carth'],['u3',61,'corin']].map(([u,l,c])=>({user_id:u,name:u,list_id:l,cap:c,armies:[{points:200,army:ar(l)}]})));
    const meet=(st)=>{st.armies.find(a=>a.side==='u1').region='capua';st.armies.find(a=>a.side==='u2').region='capua';return st};
    let st=mk({diplo:true});o.war=C._mpResolve(J(meet(J(st))),{}).pending.length;
    st.treasury.u1=60;let r=C._mpResolve(J(st),{u1:{acts:[{t:'do',to:'u2',k:'truce'},{t:'gv',to:'u3',n:25}]},u2:{acts:[]}});o.off=r.off['u1>u2'];o.gave=[r.treasury.u1,r.treasury.u3];
    r=C._mpResolve(J(r),{u2:{acts:[{t:'do',to:'u1',k:'truce'}]}});o.dip=r.dip['u1|u2']&&r.dip['u1|u2'].k;
    let q=C._mpResolve(J(meet(J(r))),{});o.peace=[q.pending.length,q.phase,q.owner.capua==='u1'||q.owner.capua==='u2'];
    q=C._mpResolve(J(r),{u1:{acts:[{t:'dx',to:'u2'}]}});o.broke=!(q.dip||{})['u1|u2'];
    // un alleato in una mia città non me la toglie
    q=J(r);q.owner.capua='u2';q.armies.find(a=>a.side==='u1').region='capua';q=C._mpResolve(q,{});o.keep=q.owner.capua;
    st=mk({teams:true});o.team=Object.values(st.factions).map(f=>f.team);q=J(st);q.armies.find(a=>a.side==='u1').region='capua';q.armies.find(a=>a.side==='u3').region='capua';o.teamPeace=C._mpResolve(q,{}).pending.length;
    q=J(st);q.owner.carth='u1';q.armies=q.armies.filter(a=>a.side!=='u2');q=C._mpResolve(q,{});o.win=[q.phase,q.winTeam,['u1','u3'].includes(q.win)];o.snap=q.snap.length;return o}"""); print(m)
  if m!={'war':1,'off':'truce','gave':[35,25],'dip':'truce','peace':[0,'orders',True],'broke':True,'keep':'u2','team':[0,1,0],'teamPeace':0,'win':['over',0,True],'snap':2}: errs.append('diplomazia e squadre: %s'%m)
  # ---- fiumi, truppe speciali, squadre scelte
  start('roman')
  m=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,S=C._state(),f=S.me,o={};S.treasury[f]=5000;const a=S.armies.find(x=>x.side===f);
    a.from='arret';a.trail=['arret','roma'];a.region='roma';o.riv=P.advs(a,null,'roma').some(x=>x.k==='a_river'&&x.v===-1);a.from='capua';a.trail=['capua','roma'];o.noRiv=P.advs(a,null,'roma').some(x=>x.k==='a_river');a.from=null;a.trail=null;
    o.noH=P.act(f,{t:'n',r:'roma',k:'horse'});o.noE=P.act(f,{t:'n',r:'roma',k:'eleph'});S.owner.cirta=f;S.owner.zama=f;const g0=S.treasury[f],sh=(k)=>{const v=[];for(let i=0;i<5;i++){const n=S.armies.length;const ok=P.act(f,{t:'n',r:'roma',k});v.push(ok&&S.armies.length===n+1?P.share(S.armies[n].army,k||'horse'):-1)}return v.reduce((x,y)=>x+y)/5};
    o.price=(()=>{const q=S.treasury[f];P.act(f,{t:'n',r:'roma',k:'horse'});return q-S.treasury[f]})();const h=sh('horse'),n=sh();o.more=h>n+.03;o.sh=[h,n];
    const F=__SFIDA_API,L=ADLG_APP.LISTS;const ps=['u1','u2','u3','u4'].map((u,i)=>({user_id:u,name:u,list_id:53,cap:['roma','carth','corin','gades'][i],team:[1,1,null,null][i],armies:[{points:100,army:F.botBuild(L[53],100,Math.random)}]}));
    o.team=Object.values(C._mpInitial({id:'z',theme:'roman',rules:{teams:true}},ps).factions).map(x=>x.team);return o}"""); print(m); sh=m.pop('sh')
  if m!={'riv':True,'noRiv':False,'noH':False,'noE':False,'price':110,'more':True,'team':[1,1,0,0]}: errs.append('fiumi, truppe, squadre: %s'%m)
  # ---- partite intere simulate: 16 turni per mappa, il giocatore muove a caso e usa azioni a caso
  for th,diff in (('roman','3'),('punic','2'),('hyw','3'),('europe1066','2'),('comuni','1'),('diadochi','2'),('crociate','2'),('onin','2'),('mongoli','2'),('alessandro','2')):
    start(th,diff,True,'600')
    o=pg.evaluate("""()=>{const C=ADLG_CAMPAIGN,P=C._plus,S=C._state();const log=[];const t=performance.now();let acts=0,b=0;
      for(let i=0;i<16&&S.phase!=='over';i++){const f=S.me;const own=Object.keys(S.owner).filter(r=>S.owner[r]===f);
        for(let k=0;k<12;k++){const r=own[Math.floor(Math.random()*own.length)];const a=S.armies.filter(x=>x.side===f)[Math.floor(Math.random()*3)];const c=[{t:'b',r,k:['wall','market','granary','barracks','harbour'][k%5]},{t:'g',r},{t:'f',r},{t:'m',i:k%5},{t:'n',r},a&&{t:'fo',id:a.id,v:true},a&&{t:'sp',id:a.id,c:1}][Math.floor(Math.random()*7)];if(c&&P.act(f,c))acts++;}
        P.fleets().filter(x=>x.side===f).forEach(x=>{const q=P.fleetReach(x);if(q.length)P.act(f,{t:'fm',id:x.id,r:q[Math.floor(Math.random()*q.length)]})});
        S.armies.filter(x=>x.side===f).forEach(a=>{const q=C._reachable(a.id);if(q.length&&!a.path)a.order=q[Math.floor(Math.random()*q.length)]});
        C._endTurn();b+=S.battles.length;log.push(...S.news.lines);
        for(const a of S.armies){if(!(a.region in S.owner))throw Error('regione '+a.region);if(a.army.corps.length!==a.base.corps.length)throw Error('corpi');}
        for(const f2 in S.treasury)if(S.treasury[f2]<0)throw Error('monete negative');}
      return {turn:S.turn,ph:S.phase,win:S.win,acts,b,ms:Math.round((performance.now()-t)/S.turn),n:S.armies.length,ow:Object.values(S.owner).reduce((t,f)=>(t[f]=(t[f]||0)+1,t),{}),log:[...new Set(log.map(x=>x.replace(/[A-ZÀ-Ü][^ :]*/g,'X')))].slice(0,40)}}""")
    print(th,{k:v for k,v in o.items() if k!='log'}); print('  ',' | '.join(o['log'])[:900])
    pg.evaluate("()=>ADLG_CAMPAIGN.render()"); pg.wait_for_timeout(500); pg.evaluate("()=>{const x=document.querySelector('#cpNewsX');if(x)x.click()}"); pg.wait_for_timeout(300); pg.evaluate("()=>document.querySelector('.cpmapbox').scrollIntoView({block:'center'})"); pg.screenshot(path='/tmp/pl_%s.png'%th)
  # diario illustrato dell'ultima partita
  pg.evaluate("()=>ADLG_CAMPAIGN._diary()"); pg.wait_for_selector('.cpdiary'); n=pg.evaluate("()=>[document.querySelectorAll('.cpdiary section').length,document.querySelectorAll('.cpdiary li').length,document.querySelectorAll('.cpdmap svg').length,!!document.querySelector('.cpdch')]"); print('diario',n); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/diary.png')
  if n[0]<1 or n[1]<3 or n[2]<1 or not n[3]: errs.append('diario: %s'%n)
  pg.click('.cpdiary [data-d="x"]')
  print('errs', errs)
  b.close()
sys.exit(1 if errs else 0)
''')
