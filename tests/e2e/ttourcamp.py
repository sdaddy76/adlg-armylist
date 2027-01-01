# Tornei a campagna: creazione dall'elenco, mappa ricavata dai risultati, replay per turni, schieramenti, eliminazione
src=open('tests/e2e/tcampagna.py').read()
head=src[:src.index("  pg.select_option('#cpBudget'")]
exec(head+r'''
  N=18; names=['Giocatore %02d'%i for i in range(N)]
  def games(rn):
    out=[]
    for r in range(1,rn+1):
      o=[(i*(2*r+1)+r)%N for i in range(N)]; o=list(dict.fromkeys(o+list(range(N))))
      for t in range(N//2): w=(t+r)%3; out.append(dict(id='g%d-%d'%(r,t),round=r,table_no=t+1,p1='p%d'%o[2*t],p2='p%d'%o[2*t+1],r1='WLD'[w],pts1=[96,18,50][w],pts2=[18,84,50][w]))
    return out
  T1={"id":"00000000-0000-0000-0000-0000000000a1","name":"Torneo di Salerno","published":True,"created_by":"u-sf","event_date":"2026-11-01"}
  DB={"rows":[],"n":3}
  def handle(r):
    u=r.request.url
    if '/rest/v1/tournaments' in u: return r.fulfill(status=200,content_type='application/json',body=json.dumps([T1]))
    if 'rpc/adlg_tournament_public' in u: return r.fulfill(status=200,content_type='application/json',body=json.dumps({"players":[dict(id='p%d'%i,name=names[i],elo_no=500+i) for i in range(N)],"games":games(DB['n'])}))
    if 'rpc/adlg_campaign_tour_save' in u:
      a=json.loads(r.request.post_data)
      if a['p_id'] is None: DB['rows'].append({"id":"c1","name":a['p_name'],"theme":a['p_theme'],"tours":a['p_tours'],"sides":a['p_sides'],"created_by":"u-sf","created_at":"2027-01-01"}); return r.fulfill(status=200,content_type='application/json',body='"c1"')
      DB['rows'][0].update(name=a['p_name'],tours=a['p_tours'],sides=a['p_sides']); return r.fulfill(status=200,content_type='application/json',body='"c1"')
    if 'rpc/adlg_campaign_tour_delete' in u: DB['rows'].clear(); return r.fulfill(status=200,content_type='application/json',body='null')
    if '/rest/v1/adlg_campaign_tour' in u:
      one='vnd.pgrst.object' in (r.request.headers.get('accept') or ''); return r.fulfill(status=200,content_type='application/json',body=json.dumps((DB['rows'][0] if DB['rows'] else None) if one else DB['rows']))
    return r.fallback()
  pg.route('**/rest/v1/**',handle); pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.reload(); pg.wait_for_selector('#ctHub summary',timeout=15000)
  pg.click('#ctNew summary'); pg.click('#ctGo'); pg.wait_for_timeout(150)
  if DB['rows']: errs.append('creato senza nome')
  pg.fill('#ctName','Stagione <b>2026</b>'); pg.select_option('#ctTheme','roman'); pg.check('.cttours input'); pg.click('#ctGo'); pg.wait_for_selector('#ctMap canvas',timeout=15000); pg.wait_for_timeout(500)
  m=pg.evaluate("()=>{const M=ADLG_CPTOUR.last;return {r:M.rounds.length,c:M.cities,p:M.players.length,s:[0,1].map(s=>M.players.filter(p=>p.side===s).length),rows:document.querySelectorAll('.cprt tbody tr').length,t:document.querySelector('.cprnews').innerText,h:document.querySelector('#cpBox h3').innerText}}"); print(m)
  if m['r']!=3 or m['p']!=N or m['s']!=[9,9] or m['rows']!=N or 'turno 3' not in m['t'] or '<b>' not in m['h']: errs.append('pagina: %s'%m)
  if 'conquista' not in m['t']: errs.append('cronaca senza conquiste')
  pg.evaluate("()=>document.querySelector('.ctscore').scrollIntoView()"); pg.screenshot(path='/tmp/ct1.png')
  sig=lambda x: pg.evaluate("(x)=>{ADLG_CAMPAIGN._replay.draw(x);return document.querySelector('#ctMap canvas').toDataURL('image/jpeg',.6).length}",x)
  if len({sig(0),sig(1.4),sig(3)})!=3: errs.append('la mappa non cambia tra i turni')
  # schieramenti e nuovo turno
  pg.click('#ctMan summary'); k=pg.evaluate("()=>{const s=document.querySelector('.ctsides select');s.value=s.value==='0'?'1':'0';return [s.dataset.k,+s.value]}"); DB['n']=4; pg.click('#ctSave'); pg.wait_for_timeout(1200)
  if DB['rows'][0]['sides'].get(k[0])!=k[1] or len(DB['rows'][0]['sides'])!=N or pg.evaluate("()=>ADLG_CPTOUR.last.rounds.length")!=4: errs.append('schieramenti o nuovo turno: %s'%DB['rows'][0]['sides'])
  pg.set_viewport_size({"width":390,"height":844}); pg.wait_for_timeout(300); pg.evaluate("()=>document.querySelector('.ctscore').scrollIntoView()"); pg.screenshot(path='/tmp/ct2.png')
  w=pg.evaluate("()=>document.documentElement.scrollWidth-innerWidth")
  if w>1: errs.append('sborda sul telefono: %s'%w)
  pg.once('dialog',lambda d:d.accept()); 
  if not pg.locator('#ctDel').is_visible(): pg.click('#ctMan summary')
  pg.click('#ctDel'); pg.wait_for_selector('#ctHub summary'); pg.wait_for_timeout(300)
  if DB['rows'] or 'Stagione' in pg.inner_text('#ctHub'): errs.append('non eliminato')
  print('errs',errs); b.close(); sys.exit(1 if errs else 0)
''')
