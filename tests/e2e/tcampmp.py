# Campagna a più giocatori (area riservata della Sfida), con un server simulato:
# creazione chiusa con regole (anno, punti massimi, alleati), iscrizione, avvio, ordini segreti, battaglia come partita della Sfida,
# risoluzione del turno con il risultato della partita, riepilogo nell'area personale.
from playwright.sync_api import sync_playwright
import sys, json, base64, time, re, uuid
from urllib.parse import urlparse, parse_qs, unquote

b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
A, B = 'u-aaa', 'u-bbb'
SESS = {"access_token": b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": A, "exp": exp, "role": "authenticated"}) + ".x", "refresh_token": "r", "expires_at": exp, "expires_in": 36000,
        "token_type": "bearer", "user": {"id": A, "email": "a@example.com", "aud": "authenticated", "role": "authenticated"}}
DB = {"camp": [], "pl": [], "orders": [], "vm": [], "calls": []}
UNL = {"ok": False}

def flt(rows, q):
    for k, v in q.items():
        if k in ('select', 'order', 'limit', 'or'): continue
        v = v[0]
        if v.startswith('eq.'): rows = [r for r in rows if str(r.get(k)) == v[3:]]
        elif v.startswith('neq.'): rows = [r for r in rows if str(r.get(k)) != v[4:]]
        elif v.startswith('in.('): ids = v[4:-1].split(','); rows = [r for r in rows if str(r.get(k)) in ids]
    return rows

def handler(r):
    req = r.request; u = req.url; one = 'vnd.pgrst.object' in (req.headers.get('accept') or '')
    pu = urlparse(u); q = parse_qs(pu.query)
    def out(x, status=200): return r.fulfill(status=status, content_type='application/json', body=json.dumps(x))
    def rows(lst):
        if one: return out(lst[0]) if lst else r.fulfill(status=406, content_type='application/json', body=json.dumps({"code": "PGRST116", "message": "0 rows"}))
        return out(lst)
    if '/rpc/' in u:
        fn = pu.path.split('/rpc/')[1]; a = json.loads(req.post_data or '{}'); DB['calls'].append(fn)
        if fn == 'adlg_sfida_unlock': ok = a.get('p_pass') == 'giusta'; UNL['ok'] = UNL['ok'] or ok; return out(ok)
        if fn == 'adlg_sfida_ok': return out(UNL['ok'])
        if fn == 'adlg_campaign_create':
            cid = str(uuid.uuid4()); DB['camp'].append({"id": cid, "created_at": "2026-12-30T10:00:00Z", "created_by": A, "name": a['p_name'], "theme": a['p_theme'], "open": a['p_open'], "has_pass": not a['p_open'],
              "budget": a['p_budget'], "lists": a['p_lists'], "max_players": a['p_max'], "turn_hours": a['p_hours'], "rules": a['p_rules'], "status": "signup", "state": None, "ver": 0, "deadline": None, "winner": None}); return out(cid)
        if fn == 'adlg_campaign_join':
            c = [x for x in DB['camp'] if x['id'] == a['p_id']][0]
            for ar in a['p_armies']:
                if ar['points'] > c['rules']['armyMax'] or ar['army'].get('year') != c['rules']['year'] or ar['army']['list'] != a['p_list']: return out({"message": "adlg_cp_armies"}, 400)
            DB['pl'] = [p for p in DB['pl'] if not (p['campaign_id'] == a['p_id'] and p['user_id'] == A)]
            DB['pl'].append({"campaign_id": a['p_id'], "user_id": A, "name": "Anna A", "list_id": a['p_list'], "cap": a['p_cap'], "armies": a['p_armies'], "joined_at": "2026-12-30T10:01:00Z"}); return out(True)
        if fn == 'adlg_campaign_start':
            c = [x for x in DB['camp'] if x['id'] == a['p_id']][0]; c['status'] = 'play'; c['state'] = a['p_state']; c['ver'] = 1; c['deadline'] = '2027-01-02T10:00:00Z'; return out(None)
        if fn == 'adlg_campaign_orders_set':
            DB['orders'] = [o for o in DB['orders'] if not (o['user_id'] == A and o['turn'] == a['p_turn'])]
            DB['orders'].append({"campaign_id": a['p_id'], "user_id": A, "turn": a['p_turn'], "orders": a['p_orders']}); return out(None)
        if fn == 'adlg_campaign_orders_who':
            c = DB['camp'][0]; return out([o['user_id'] for o in DB['orders'] if o['turn'] == c['state']['turn']])
        if fn == 'adlg_campaign_orders_all':
            c = DB['camp'][0]; t = c['state']['turn']; os_ = {o['user_id']: o['orders'] for o in DB['orders'] if o['turn'] == t}
            return out(os_ if len(os_) == 2 and c['state']['phase'] == 'orders' else None)
        if fn == 'adlg_campaign_battles':
            c = DB['camp'][0]; return out([{"id": m['id'], "status": m['status'], "result": m['result'], "deadline": m['deadline'], "a": m['player_a'], "b": m['player_b'], "lateA": False, "lateB": True} for m in DB['vm'] if m['campaign_turn'] == c['state']['turn']])
        if fn == 'adlg_campaign_commit':
            c = DB['camp'][0]
            if a['p_ver'] != c['ver']: return out({"message": "adlg_cp_conflict"}, 400)
            st = a['p_state']
            for p in st.get('pending', []):
                if not p.get('match'):
                    mid = str(uuid.uuid4()); DB['vm'].append({"id": mid, "status": "setup", "result": None, "deadline": "2027-01-03T10:00:00Z", "player_a": p['a']['f'], "player_b": p['b']['f'], "campaign_id": c['id'], "campaign_turn": st['turn'], "army_a": p['a']['army'], "army_b": p['b']['army']})
                    p['match'] = mid; p['a'].pop('army', None); p['b'].pop('army', None)
            c['state'] = st; c['ver'] += 1
            if st['phase'] == 'over': c['status'] = 'over'; c['winner'] = st.get('win')
            return out(c['ver'])
        if fn == 'adlg_campaign_preview': return out(None)
        return out(None)
    if '/rest/v1/adlg_sfida_access' in u: return rows([{"user_id": A}] if UNL['ok'] else [])
    if '/rest/v1/profiles' in u: return rows([{"id": A, "first_name": "Anna", "last_name": "A", "club": "C", "is_admin": False}])
    if '/rest/v1/adlg_campaign_player' in u: return rows(flt(DB['pl'], q))
    if '/rest/v1/adlg_campaign_invite' in u: return rows([])
    if '/rest/v1/adlg_campaign_orders' in u: return rows([{"orders": o['orders']} for o in flt([o for o in DB['orders']], q)])
    if '/rest/v1/adlg_campaign' in u: return rows(flt(DB['camp'], q))
    if '/rest/v1/adlg_vmatch' in u: return rows([m for m in DB['vm'] if A in (m['player_a'], m['player_b'])])
    return rows([])

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    pg = b.new_page(viewport={"width": 1300, "height": 1100}, locale='it-IT'); pg.on('pageerror', lambda e: errs.append(str(e) + ' ' + (e.stack or '')[:300]))
    pg.route('**/rest/v1/**', handler); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESS["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','it');localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', {json.dumps(json.dumps(SESS))})}}")
    pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.wait_for_timeout(1500)
    if pg.locator('#cnGo').count(): errs.append('campagne visibili senza password')
    pg.fill('#sfPass', 'giusta'); pg.click('#sfPassF button'); pg.wait_for_timeout(1200)
    pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.wait_for_selector('#cnGo', timeout=15000)
    # creazione: chiusa con password, anno -216, eserciti fino a 200, alleati solo da liste libere
    pg.fill('#cnName', 'Guerra di prova'); pg.check('[name=cnOpen][value="0"]'); pg.wait_for_selector('#cnPass'); pg.fill('#cnPass', 'segreta')
    pg.select_option('#cnYear', '-216'); pg.wait_for_timeout(300); pg.select_option('#cnAMax', '200'); pg.select_option('#cnAllies', 'free'); pg.select_option('#cnYears', '3'); pg.select_option('#cnMax', '2')
    nl = pg.evaluate("()=>document.querySelectorAll('[data-cnl]:checked').length"); print('liste del periodo proposte', nl)
    if nl < 2: errs.append('poche liste proposte: %s' % nl)
    pg.uncheck('[data-cnr=plus]') # qui si provano le regole semplici
    pg.click('#cnGo'); pg.wait_for_selector('#cjGo', timeout=10000)
    c = DB['camp'][0]; print('regole', c['rules'], 'aperta', c['open'])
    if c['rules'] != {"armyMax": 200, "allies": "free", "year": -216, "years": 3, "plus": False, "eco": False, "events": True, "diplo": True, "teams": False, "live": False} or c['open']: errs.append('regole della campagna: %s' % c['rules'])
    if 53 not in c['lists'] or 55 not in c['lists']: errs.append('Romani e Cartaginesi fuori dalle liste del -216')
    # iscrizione: Romani, capitale Roma, un esercito generato da 200 (il 250 non deve esserci)
    opts = pg.evaluate("()=>[...document.querySelectorAll('#cjP option')].map(o=>+o.value)")
    if max(opts) > 200: errs.append('taglie oltre il massimo: %s' % opts)
    pg.select_option('#cjL', '53'); pg.wait_for_timeout(300); 
    if 'Roma' not in pg.inner_text('#cjCap') or pg.locator('#cjC').count(): errs.append('capitale di Roma non automatica')
    pg.select_option('#cjP', '200'); pg.click('#cjAdd'); pg.wait_for_timeout(600)
    pg.click('#cjGo'); pg.wait_for_timeout(1500)
    pa = [x for x in DB['pl'] if x['user_id'] == A]
    if not pa: errs.append('iscrizione non salvata')
    else:
        ar = pa[0]['armies'][0]['army']; e = pg.evaluate("(a)=>window.__SFIDA_API.errsOf(a).map(x=>x.text)", ar); print('esercito', ar['list'], ar.get('year'), ar['points'], 'errori', e)
        if ar.get('year') != -216 or e: errs.append('esercito non valido nell\'anno: %s' % e)
    # secondo giocatore (Cartagine, in Sardegna per provare una battaglia) e avvio da parte del creatore
    arB = pg.evaluate("()=>{const a=window.__SFIDA_API.botBuild(ADLG_APP.LISTS[55],200,Math.random);a.year=-216;return a}")
    DB['pl'].append({"campaign_id": c['id'], "user_id": B, "name": "Bruno B", "list_id": 55, "cap": "carth", "armies": [{"points": 200, "army": arB}], "joined_at": "2026-12-30T10:02:00Z"})
    pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_timeout(300); pg.goto('http://localhost:8771/?test=1#sfida-camp-' + c['id']); pg.wait_for_selector('#cpStartGo', timeout=10000)
    pg.once('dialog', lambda d: d.accept()); pg.click('#cpStartGo'); pg.wait_for_selector('.cpmap', timeout=10000)
    st = c['state']; print('stato iniziale: anno', st.get('y0'), 'capitali', {f: x['cap'] for f, x in st['factions'].items()}, 'eserciti', len(st['armies']))
    if st.get('y0') != -216 or len(st['armies']) != 2 or st['owner']['roma'] != A or st['owner']['carth'] != B: errs.append('stato iniziale: %s' % {k: st[k] for k in ('y0', 'owner')})
    if st.get('yEnd') != -214 or 'fino al 214' not in pg.inner_text('.cphead'): errs.append('durata: %s %s' % (st.get('yEnd'), pg.inner_text('.cphead')))
    fin = pg.evaluate("""(st)=>{const C=ADLG_CAMPAIGN;const x=JSON.parse(JSON.stringify(st));x.turn=11;C._setS(Object.assign(x,{mp:true}));C._mpFinish([]);const S=C._S();return [S.phase,S.turn]}""", st)
    print('dopo l\'inverno dell\'ultimo anno', fin)
    if fin[0] != 'over': errs.append('la campagna non finisce dopo 3 anni: %s' % fin)
    if 'Primavera 216' not in pg.inner_text('.cphead'): errs.append('stagione/anno nell\'intestazione: %s' % pg.inner_text('.cphead'))
    # mare: da Roma (porto) alla Sardegna sì; per mare non si fa un secondo spazio
    aA = [a for a in st['armies'] if a['side'] == A][0]
    for a in st['armies']:
        if a['side'] == B: a['region'] = 'caral'
    st['owner']['caral'] = B
    pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_timeout(300); pg.goto('http://localhost:8771/?test=1#sfida-camp-' + c['id']); pg.wait_for_selector('.cpmap', timeout=10000)
    pg.click('#cpROpen'); pg.wait_for_selector('#cpRealm'); rg=pg.evaluate("()=>[document.querySelectorAll('#cpRealm [data-rgoa]').length,ADLG_CAMPAIGN._state().armies.filter(a=>a.side===ADLG_CAMPAIGN._state().me).length]"); pg.screenshot(path='/tmp/gregmp.png'); pg.click('#cpRX')
    if rg[0]!=rg[1] or pg.locator('#cpRealm').count(): errs.append('regno a più giocatori: %s'%rg)
    pg.evaluate("(id)=>document.querySelector('[data-cparmy=\"'+id+'\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))", aA['id']); pg.wait_for_timeout(300)
    reach = pg.evaluate("()=>[...document.querySelectorAll('.cpreg.reach')].map(g=>g.dataset.cpreg)"); print('raggiungibili da Roma', reach)
    if 'caral' not in reach: errs.append('Roma→Sardegna per mare non raggiungibile')
    if 'carth' in reach: errs.append('dopo il mare un secondo spazio (Africa)')
    pg.evaluate("()=>document.querySelector('[data-cpreg=\"caral\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(300)
    pg.click('#cpSend'); pg.wait_for_timeout(1500)
    oa = [o for o in DB['orders'] if o['user_id'] == A]; print('ordini inviati', oa and oa[0]['orders'])
    if not oa or oa[0]['orders']['moves'].get(aA['id']) != ['caral']: errs.append('ordini non inviati')
    if '✅ Anna A' not in pg.inner_text('.cpplay'): errs.append('chi ha dato gli ordini non si vede')
    # il secondo giocatore resta fermo: con tutti gli ordini il turno si risolve e nasce la partita della Sfida
    DB['orders'].append({"campaign_id": c['id'], "user_id": B, "turn": 0, "orders": {"moves": {}}})
    pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_timeout(300); pg.goto('http://localhost:8771/?test=1#sfida-camp-' + c['id']); pg.wait_for_selector('.cpmap', timeout=10000); pg.wait_for_timeout(800)
    st = c['state']; print('dopo gli ordini: fase', st['phase'], 'partite', len(DB['vm']))
    if st['phase'] != 'battles' or len(DB['vm']) != 1: errs.append('battaglia non creata: %s' % st['phase'])
    else:
        m = DB['vm'][0]
        if m['player_a'] != A or m['player_b'] != B: errs.append('attaccante sbagliato')
        # campo di battaglia: la regione della città; dal vivo il sistema prepara il tavolo, uguale a ogni apertura
        pd = st['pending'][0]
        if not pd.get('reg') or pd.get('place') != 'Carales': errs.append('regione della battaglia: %s' % {k: pd.get(k) for k in ('reg', 'place')})
        if 'Campo di battaglia' not in pg.inner_text('.cpside'): errs.append('campo di battaglia non mostrato')
        shot = lambda: pg.evaluate("()=>{const d=document.querySelector('[data-cpfield]');d.open=true;return new Promise(r=>setTimeout(()=>r({svg:(d.querySelector('svg')||{}).outerHTML||'',t:d.innerText}),400))}")
        pg.evaluate("()=>{ADLG_CAMPAIGN._S().live=true;ADLG_CAMPAIGN.render()}"); pg.wait_for_selector('[data-cpfield]'); f1 = shot(); pg.locator('[data-cpfield]').scroll_into_view_if_needed(); pg.screenshot(path='/tmp/cpfield.png')
        pg.evaluate("()=>ADLG_CAMPAIGN.render()"); pg.wait_for_selector('[data-cpfield]'); f2 = shot(); print('tavolo dal vivo', f1['t'][:200].replace('\n', ' '))
        if len(f1['svg']) < 500 or f1['svg'] != f2['svg']: errs.append('tavolo dal vivo mancante o diverso')
        pg.evaluate("()=>{delete ADLG_CAMPAIGN._S().live}")
        if not pg.locator('a[href="#sfida-m-%s"]' % m['id']).count(): errs.append('link alla partita mancante')
        # partita giocata: vince Roma 14-4 (perde 5 unità chi perde, che si ritira in Africa); B era in ritardo ma la partita è giocata, niente penalità
        m['status'] = 'played'; m['result'] = {"score": [14, 4], "result": "W"}
        unitsB = pg.evaluate("(st)=>{const a=st.armies.find(a=>a.side==='%s');return a.army.corps.reduce((t,c)=>t+(c.units||[]).reduce((x,u)=>x+u.qty,0),0)}" % B, st)
        pg.goto('http://localhost:8771/?test=1#sfida-camp-solo'); pg.wait_for_timeout(300); pg.goto('http://localhost:8771/?test=1#sfida-camp-' + c['id']); pg.wait_for_selector('.cpmap', timeout=10000); pg.wait_for_timeout(800)
        st = c['state']; aB = [a for a in st['armies'] if a['side'] == B]
        nB = sum(u['qty'] for cc in aB[0]['army']['corps'] for u in cc.get('units', [])) if aB else 0
        print('dopo la battaglia: fase', st['phase'], 'turno', st['turn'], 'Sardegna', st['owner']['caral'] == A, 'B in', aB and aB[0]['region'], 'unità B', unitsB, '→', nB, 'stats', st.get('stats', {}).get(A))
        if st['phase'] != 'orders' or st['turn'] != 1 or st['owner']['caral'] != A or not aB or aB[0]['region'] != 'carth' or unitsB - nB != 5: errs.append('esito della battaglia non applicato')
    # partita non giocata: il sistema la gioca e il ritardatario perde 2 unità in più
    r = pg.evaluate("""()=>{const C=ADLG_CAMPAIGN;const S0=C._S();const st=JSON.parse(JSON.stringify(S0));const a=st.armies.find(x=>x.side==='%s'),b=st.armies.find(x=>x.side==='%s');b.region=a.region;
      const n=(x)=>x.army.corps.reduce((t,c)=>t+(c.units||[]).reduce((y,u)=>y+u.qty,0),0); const nb=n(b); C._setS(st);
      C._mpFinish([{p:{r:a.region,a:{f:a.side,id:a.id},b:{f:b.side,id:b.id}},sa:10,sb:10,lateB:true,auto:true}]); const b2=C._S().armies.find(x=>x.id===b.id); return [nb, b2?n(b2):0]}""" % (A, B))
    print('pareggio d\'ufficio con B in ritardo: unità B', r)
    if r[0] - r[1] != 3: errs.append('penalità del ritardo: %s' % r)
    # area personale: riepilogo delle campagne
    pg.goto('http://localhost:8771/?test=1#mine'); pg.wait_for_timeout(2000)
    if pg.locator('#myCpWrap').is_hidden(): errs.append('riepilogo campagne assente nell\'area personale')
    else: print('area personale:', pg.inner_text('#myCp')[:200].replace('\n', ' | '))
    pg.goto('http://localhost:8771/?test=1#sfida-camp'); pg.wait_for_selector('.cpstats', timeout=10000); pg.screenshot(path='/tmp/campmp.png', full_page=True)
    print('errs', errs); b.close(); sys.exit(1 if errs else 0)
