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
  if 'rpc/adlg_tournament_entrants' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps({"show":True,"complete":True,"players":[{"name":"Mario R.","list_id":156,"elo":1500}]}))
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
    def roll():
      # tiro d'iniziativa: l'attaccante sceglie tra le regioni del DIFENSORE, poi il sistema tira il terreno
      pg.click('#sfPrep'); pg.wait_for_timeout(600)
      P=pg.evaluate("()=>{const P=window.__SFIDA.prep;return {win:P.ini.win, region:P.region, bot:!!P.botPicked}}")
      txt=pg.inner_text('.sfregion')
      if 'Vichinghi' not in txt and 'Vikings' not in txt and '#' not in txt: pass
      if pg.locator('#sfRegionSel').count():
        opts=pg.eval_on_selector_all('#sfRegionSel option', 'o=>o.map(x=>x.value)')
        defl=pg.evaluate("(w)=>{const ST=window.__SFIDA;const ar=(w==='A'?ST.B:ST.A).army;return window.ADLG_SIM.regionsOf(window.ADLG_APP.LISTS[ar.list])}", P['win'])
        if sorted(opts)!=sorted(defl): errs.append('regioni proposte non del difensore %s %s'%(opts,defl))
        if P['win']!='A' and pg.evaluate("()=>window.__SFIDA.B.src")=='bot': errs.append('regione chiesta all\'utente con il bot attaccante')
        pg.click('#sfRegionGo'); pg.wait_for_timeout(600)
      elif P['win']=='A': errs.append('l\'attaccante non può scegliere la regione')
      if not pg.evaluate("()=>!!window.__SFIDA.prep.region"): errs.append('regione non scelta')
    def toStrategy():
      pg.click('#sfDeployDone'); pg.wait_for_timeout(500)
      if pg.locator('#sfDeploy .sfdrag').count(): errs.append('tavolo modificabile durante la strategia')
      if not pg.locator('[data-sf="ord"][data-k="A"]').count(): errs.append('strategie non mostrate dopo lo schieramento')
    roll()
    if pg.locator('#sfDeploy .sfdrag').count() < 10: errs.append('tavolo di schieramento vuoto')
    def dragby(sel, dx, dy):
      g=pg.locator(sel).first; bb=g.bounding_box()
      pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']+bb['width']/2+dx, bb['y']+bb['height']/2+dy, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
    # una singola unità del corpo 2 si sposta un po' in avanti: ammesso
    # oltre la linea di schieramento non si va: la basetta si ferma
    dragby('#sfDeploy .sfdrag[data-dk="A"][data-dc="1"]', 0, -120)
    if pg.evaluate("()=>{const ST=window.__SFIDA;return Object.values(ST.prep.uoff.A).some(o=>o.dy<-0.5)}"): errs.append('unità spostata oltre la linea di schieramento')
    pg.evaluate("()=>{window.__SFIDA.prep.uoff.A={}}")
    dragby('#sfDeploy .sfdrag[data-dk="A"][data-dc="1"]', 0, 15)
    if pg.evaluate("()=>Object.keys(window.__SFIDA.prep.uoff.A).length") != 1: errs.append('spostamento di una unità non registrato')
    # un'unità del corpo 2 portata in mezzo al corpo 3: rifiutato (i corpi non si mescolano)
    tx=pg.evaluate("()=>{const a=document.querySelector('#sfDeploy .sfdrag[data-dk=\"A\"][data-dc=\"1\"]').getBoundingClientRect();const b=[...document.querySelectorAll('#sfDeploy .sfdrag[data-dk=\"A\"][data-dc=\"2\"]')];const m=b[Math.floor(b.length/2)].getBoundingClientRect();return m.x-a.x}")
    dragby('#sfDeploy .sfdrag[data-dk="A"][data-dc="1"]', tx, 0)
    if pg.evaluate("()=>Object.keys(window.__SFIDA.prep.uoff.A).length") != 1: errs.append('unità tra le file di un altro corpo accettata')
    # il corpo intero si sposta
    pg.check('#sfWhole'); dragby('#sfDeploy .sfdrag[data-dk="A"][data-dc="0"]', 0, 10)
    if '"0"' not in pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.off.A)"): errs.append('spostamento del corpo non registrato')
    before=pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.off.A)")
    a=pg.locator('#sfDeploy .sfu.sfdrag[data-dk="A"][data-dc="0"]').first.bounding_box(); b2=pg.locator('#sfDeploy .sfu.sfdrag[data-dk="A"][data-dc="1"]').first.bounding_box()
    dragby('#sfDeploy .sfu.sfdrag[data-dk="A"][data-dc="0"]', b2['x']-a['x'], b2['y']-a['y'])
    if pg.evaluate("()=>{const ST=window.__SFIDA;return ST.ADLG_DP?null:null}") is None:
      bad=pg.evaluate("()=>{const q=[...document.querySelectorAll('#sfDeploy .sfu')].map(e=>e.getBoundingClientRect());let n=0;for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){const a=q[i],b=q[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)n++;}return n}")
      if bad: errs.append('corpo schierato sopra un altro (%d basette sovrapposte)'%bad)
    terr=pg.evaluate("()=>window.__SFIDA.prep.terrain.length")
    # basette dei generali: una per corpo, trascinabili; il generale si aggrega all'unità più vicina
    ng=pg.locator('#sfDeploy .sfgen.sfdrag[data-dk="A"]').count(); nc=pg.evaluate("()=>window.__SFIDA.A.army.corps.filter(c=>c.general&&c.units&&c.units.length).length")
    if ng < 1 or ng != nc: errs.append('basette dei generali: %d su %d corpi' % (ng, nc))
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
    roll()
    if pg.locator('#sfDeploy .sfbot').count() or pg.locator('#sfDeploy [data-dk="B"]').count(): errs.append('schieramento del bot visibile prima della battaglia')
    if '🔒' not in pg.inner_text('.sfprep'): errs.append('avviso «schieramento avversario segreto» assente')
    toStrategy()
    if pg.locator('#sfDeploy .sfbot').count() < 5: errs.append('dopo lo schieramento non si vede quello del bot')
    if pg.locator('#sfBackDeploy').count(): errs.append('si può tornare a schierare dopo aver visto il bot')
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
    # nel replay: lettere dei terreni e scheda delle unità
    if pg.locator('#sfBoard .sftl').count()!=nt: errs.append('lettere dei terreni assenti nel replay')
    if nt:
      pg.evaluate("()=>document.querySelector('#sfBoard .sfterr').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(300)
      if not pg.locator('.unittip:visible .sftbig').count(): errs.append('scheda del terreno assente nel replay')
    pg.locator('#sfUnits .sfu').first.click(force=True); pg.wait_for_timeout(300)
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
    # avversario: un iscritto a caso del torneo (nome ed esercito pubblici; le unità le compone il bot)
    pg.select_option('[data-sf="botlist"][data-k="B"]', 'tourp'); pg.wait_for_timeout(1200)
    if pg.evaluate("()=>window.__SFIDA.B.army && window.__SFIDA.B.army.list")!=156: errs.append('il bot non gioca l\'esercito dell\'iscritto al torneo')
    if 'Mario R.' not in pg.locator('.sfside.sf-B').inner_text(): errs.append('nome dell\'iscritto non mostrato')
    if not pg.locator('[data-sf-act="reroll"]').count(): errs.append('pulsante per un altro iscritto assente')
    else: pg.click('[data-sf-act="reroll"]'); pg.wait_for_timeout(1200)
    if pg.locator('.sfside.sf-B .ok').count() != 1: errs.append('lista dell\'iscritto non valida per il torneo')
    pg.locator('#sfOut').scroll_into_view_if_needed(); pg.wait_for_timeout(3000)

    sw=pg.evaluate("()=>[document.documentElement.scrollWidth, innerWidth]")
    if sw[0] > sw[1] + 1: errs.append('scorrimento laterale')
    errs[:] = [e for e in errs if 'Failed to load resource' not in e]
    allerrs.extend(errs)
  print('errs', allerrs); b.close()
