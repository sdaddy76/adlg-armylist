# Sfida tra due giocatori (database simulato): crea e invita, accetta, partita creata dal sistema, piani segreti, conferme, battaglia uguale per entrambi
import json, sys, time, base64, re, uuid, secrets
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
def mksess(uid, email):
    tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "exp": exp, "role": "authenticated"}) + ".firma"
    user = {"id": uid, "email": email, "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
    return {"access_token": tok, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": user}
UA, UB = "aaaaaaaa-0000-4000-8000-00000000000a", "bbbbbbbb-0000-4000-8000-00000000000b"
SESS = {UA: mksess(UA, "anna@example.com"), UB: mksess(UB, "bruno@example.com")}
NAMES = {UA: "Anna", UB: "Bruno"}
DB = {"m": {}, "plan": {}}; errs = []; calls = []; PREPLOG = []
def who(req):
    a = req.headers.get('authorization', '')
    try: return json.loads(base64.urlsafe_b64decode(a.split(' ')[1].split('.')[1] + '==='))['sub']
    except Exception: return None
def pub(m): return {k: v for k, v in m.items() if k != 'invite_token'}
def mk_handler():
    def rest(r):
        req = r.request; u = urlparse(req.url); q = parse_qs(u.query); me = who(req); path = u.path.split('/rest/v1/')[1]
        one = 'vnd.pgrst.object' in (req.headers.get('accept') or '')
        def out(v, st=200):
            if one and isinstance(v, list): v = v[0] if v else None
            return r.fulfill(status=st, content_type='application/json', body=json.dumps(v))
        body = json.loads(req.post_data) if req.post_data else {}
        if path.startswith('rpc/'):
            fn = path[4:]; calls.append(fn)
            tok = body.get('p_token'); mid = body.get('p_id')
            m = next((x for x in DB['m'].values() if x['invite_token'] == tok), None) if tok else DB['m'].get(mid)
            if fn == 'adlg_vmatch_preview':
                return out(None if not m else {"id": m['id'], "status": m['status'], "name_a": m['name_a'], "points": m['points'], "days": m['days'], "rules_tour": m['rules_tour'], "list_a": m['army_a']['list'], "mine": m['player_a'] == me})
            if fn == 'adlg_vmatch_accept':
                if not m or m['status'] != 'invited' or m['player_a'] == me: return out({"message": "no"}, 400)
                m.update(player_b=me, army_b=body['p_army'], name_b=body['p_name'], status='setup'); return out(m['id'])
            if fn == 'adlg_vmatch_link': return out(m['invite_token'] if m and m['created_by'] == me and m['status'] == 'invited' else None)
            if fn == 'adlg_vmatch_setup':
                if m['seed'] is None: m.update(seed=body['p_seed'], ini=body['p_ini'], region=body['p_region'], terrain=body['p_terrain'], deadline='2099-01-01T00:00:00Z')
                return out(None)
            if fn == 'adlg_vmatch_region':
                att = m['player_a'] if m['ini']['win'] == 'A' else m['player_b']
                if me != att: return out({"message": "solo l'attaccante sceglie la regione"}, 400)
                if m['region'] is None: m.update(region=body['p_region'], terrain=body['p_terrain'])
                return out(None)
            if fn == 'adlg_vmatch_prep':
                sd = 'A' if me == m['player_a'] else 'B'; P = body['p_prep']; old = m.get('prep')
                if (P.get('ver') or 0) != ((old or {}).get('ver') or 0) + 1: return out({"message": "conflitto: stato cambiato, ricarica"}, 400)
                if old and old.get('actor') not in (None, '*', sd): return out({"message": "non è il tuo turno"}, 400)
                m['prep'] = P
                if P.get('region'): m['region'] = P['region']
                if P.get('stage') in ('plan', 'deploy', 'strategy'): m['terrain'] = P['terrain']
                PREPLOG.append((sd, P.get('stage'), P.get('actor'))); return out(P)
            pa = DB['plan'].get((mid, m['player_a'])) if m else None; pb = DB['plan'].get((mid, m['player_b'])) if m else None
            if fn == 'adlg_vmatch_deploys':
                da = pa and pa['deploy'].get('done'); db = pb and pb['deploy'].get('done')
                return out({"a": pa['deploy'], "b": pb['deploy']} if da and db else {"waiting": True, "a": bool(da), "b": bool(db)})
            if fn == 'adlg_vmatch_state': return out({"a": bool(pa and pa['confirmed']), "b": bool(pb and pb['confirmed'])})
            if fn == 'adlg_vmatch_reveal':
                if m['status'] == 'played' or (m['region'] and pa and pa['confirmed'] and pb and pb['confirmed']):
                    m['status'] = 'played'; strip = lambda p: p and {k: p[k] for k in ('deploy', 'orders', 'posture')}
                    return out({"a": strip(pa), "b": strip(pb)})
                return out({"waiting": True, "a": bool(pa and pa['confirmed']), "b": bool(pb and pb['confirmed'])})
            if fn == 'adlg_vmatch_result':
                if m['result'] is None: m['result'] = body['p_result']
                return out(None)
            return out(None)
        if path == 'adlg_vmatch':
            if req.method == 'POST':
                row = dict(id=str(uuid.uuid4()), created_at='2026-12-24T10:00:00Z', invite_token=secrets.token_hex(12), status='invited', player_b=None, name_b=None, army_b=None, seed=None, ini=None, region=None, terrain=None, prep=None, deadline=None, result=None, played_at=None, tournament_id=None, game_id=None, round=None)
                row.update(body); DB['m'][row['id']] = row; return out([{"id": row['id']}], 201)
            vis = [pub(m) for m in DB['m'].values() if me in (m['player_a'], m['player_b'])]
            if 'id' in q: vis = [m for m in vis if m['id'] == q['id'][0][3:]]
            if q.get('tournament_id') == ['not.is.null']: vis = [m for m in vis if m.get('tournament_id')]
            return out(vis)
        if path == 'adlg_vmatch_plan':
            if req.method == 'POST':
                m = DB['m'][body['match_id']]
                if m['status'] != 'setup' or body['user_id'] != me: return out({"message": "rls"}, 403)
                DB['plan'][(body['match_id'], me)] = body; return out(None, 201)
            mid = q['match_id'][0][3:]; p = DB['plan'].get((mid, me)); return out([p] if p else [])
        if path == 'adlg_sfida_access': return out([{"user_id": me}])  # entrambi hanno inserito la password
        if path == 'tournaments': return out([{"id": "tv1", "name": "Coppa virtuale", "virtual": True, "vdays": 3, "points": 200, "list_mode": "all", "rules": [], "published": True, "event_date": "2027-01-10"}])
        if path == 'profiles': return out([{"id": me, "display_name": NAMES.get(me, "?"), "first_name": NAMES.get(me, "?"), "last_name": "Rossi", "club": "Club", "is_admin": False}])
        return out([])
    return rest
with sync_playwright() as p:
    br = p.chromium.launch()
    def page(uid, lang='it'):
        ctx = br.new_context(locale='it-IT', viewport={"width": 1300, "height": 1000}); pg = ctx.new_page(); E = []
        pg.on('pageerror', lambda e: E.append(str(e)))
        pg.route('**/rest/v1/**', mk_handler()); pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESS[uid]['user'])))
        pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
        pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s); localStorage.setItem('adlg-lang','%s')" % (json.dumps(json.dumps(SESS[uid])), lang))
        pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_selector('html[data-ready=user]', timeout=30000); pg.wait_for_timeout(800)
        return pg, E
    pa, EA = page(UA); pb, EB = page(UB, 'es')
    # Anna crea la sfida con una lista valida (lista 155) e l'email di Bruno
    pa.evaluate("()=>ADLG_TEST.useArmy(window.__SFIDA_BOT(155))")
    pa.goto('http://localhost:8771/?test=1#sfida-pvp'); pa.wait_for_selector('#vmCreate', timeout=15000)
    pa.fill('[data-vm="email"]', 'bruno@example.com'); pa.locator('[data-vm="email"]').dispatch_event('change'); pa.wait_for_timeout(500)
    if pa.locator('#vmCreate').is_disabled(): errs.append('crea disabilitato con una lista valida: ' + pa.inner_text('.vmcreate')[:300])
    pa.click("#vmCreate"); pa.wait_for_selector('#vmLink', timeout=10000)
    link = pa.input_value('#vmLink'); m = list(DB['m'].values())[0]; print('link', link, m['status'], m['invite_email'])
    if not link.endswith('#sfida-i-' + m['invite_token']) or m['invite_email'] != 'bruno@example.com': errs.append('link o email dell\'invito errati')
    # Bruno apre l'invito con una lista di 200 punti (87) e accetta
    pb.evaluate("()=>ADLG_TEST.useArmy(window.__SFIDA_BOT(87))")
    pb.goto(link.replace('http://localhost:8771/', 'http://localhost:8771/?test=1')); pb.wait_for_selector('#vmAccept', timeout=15000)
    print('invito', pb.inner_text('.vminv')[:160].replace('\n', ' | '))
    if pb.locator('#vmAccept').is_disabled(): errs.append('accetta disabilitato: ' + pb.inner_text('.vminv')[:300])
    pb.click('#vmAccept'); pb.wait_for_selector('.prprep', timeout=15000); pb.wait_for_timeout(800)
    if m['seed'] is None or not m.get('prep'): errs.append('preparazione da regolamento non creata')
    URL = 'http://localhost:8771/?test=1#sfida-m-' + m['id']
    PG = {'A': pa, 'B': pb}; NM = {'A': 'Anna', 'B': 'Bruno'}
    def load(page):
        page.goto(URL); page.reload()
        try: page.wait_for_selector('.prprep, #vmUnlaunch, .sfres', timeout=15000)
        except Exception:
            print('DBGERR', EA[-3:], EB[-3:], 'page', 'A' if page is pa else 'B', page.evaluate("()=>{const P=window.__SFIDA.prep;return P?JSON.stringify({s:P.stage,dt:P.disTurn,ver:P.ver,rem:P.remote}):'none'}"), page.url); print('DBG load', m['prep'].get('stage'), m['prep'].get('actor'), m['prep'].get('disTurn'), m['prep'].get('disDone'), PREPLOG[-5:], calls[-12:], page.evaluate("()=>{const t=document.getElementById('toast');return t?t.textContent:''}"), page.inner_text('#sfidaBody')[:300]); raise
        page.wait_for_timeout(400)
    def act(page, flank=False):
        st = page.evaluate("()=>{const P=window.__SFIDA.prep;return {s:P.stage, pend:!!(P.ctrl&&P.ctrl.pend), mv:P.ctrl&&P.ctrl.pend?P.ctrl.pend.move:0}}"); s_ = st['s']
        if page.locator('[data-pr="role"]').count(): page.click('[data-pr="role"][data-v="def"]')
        elif page.locator('[data-pr="region"]').count():
            opts = page.eval_on_selector_all('#prRegion option', 'o=>o.map(x=>x.value)')
            defl = page.evaluate("()=>{const ST=window.__SFIDA,P=ST.prep;return window.ADLG_SIM.regionsOf(window.ADLG_APP.LISTS[ST[P.def].army.list])}")
            if sorted(opts) != sorted(defl): errs.append('regioni non del difensore %s %s' % (opts, defl))
            page.click('[data-pr="region"]')
        elif page.locator('[data-pr="pickok"]').count():
            k = page.evaluate("()=>window.__SFIDA.prep.pickTurn"); n = page.evaluate("(k)=>window.__SFIDA.prep.pick[k].length", k)
            if n >= 2: page.click('[data-pr="pickok"]')
            else: page.locator('[data-pr="pick+"]:not([disabled])').first.click(); page.wait_for_timeout(200); return act(page, flank)
        elif s_ == 'terrPlace' and page.locator('[data-pr="roll"]').count(): page.click('[data-pr="roll"]')
        elif s_ == 'terrPlace' and page.locator('[data-pr="road"]').count(): page.click('[data-pr="road"][data-v="40"]')
        elif s_ == 'terrPlace':
            page.locator('#prBoard').scroll_into_view_if_needed()
            if page.evaluate("()=>!!(window.__SFIDA.prep.cur&&window.__SFIDA.prep.cur.water)"): bb = page.locator('#prBoard').bounding_box(); page.mouse.click(bb['x'] + bb['width'] * .9, bb['y'] + bb['height'] / 2)
            else: bb = page.locator('#prBoard .prsec.on rect').bounding_box(); page.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        elif s_ == 'terrCtrl':
            if st['pend']: page.click('[data-pr="ckeep"]')
            else: page.click('[data-pr="skip"]')
        elif s_ == 'plan':
            opts = page.eval_on_selector_all('#prFlankCi option', 'o=>o.map(x=>x.value)')
            if flank and len(opts) > 1: page.select_option('#prFlankCi', opts[1])
            page.click('[data-pr="plan"]')
        elif s_ == 'deploy': page.click('[data-pr="corps"]')
        elif s_ == 'dismount':
            if page.locator('[data-pr="disok"]').count(): page.click('[data-pr="disok"]')
        elif s_ == 'ambush':
            if page.locator('[data-pr="ambok"]').count(): page.click('[data-pr="ambok"]')
            elif not page.evaluate("()=>(window.__SFIDA.prep.amb.A||[]).length") and page.evaluate("""(()=>{const P=window.__SFIDA.prep,T=window.__SFIDA_T,k=(P.ambTurn);for(let x=0;x<=116;x+=2)for(let y=36;y<=76;y+=2){if(!T.ambProblem(k,x,y,[])){const svg=document.getElementById('prBoard'),bx=k==='A'?x+2:120-x-2,by=k==='A'?y+2:80-y-2,q=new DOMPoint(bx,by).matrixTransform(svg.getScreenCTM());svg.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:q.x,clientY:q.y}));return true}}return false})()"""): page.wait_for_timeout(300); page.click('[data-pr="ambok"]')
            else: page.click('[data-pr="ambdone"]')
        page.wait_for_timeout(700)
    # i due giocatori si alternano: muove chi è di turno (o tutti e due, nel piano)
    for it in range(80):
        P = m['prep']; stg = P['stage']; actor = P.get('actor')
        if stg == 'strategy': break
        sides = ['A', 'B'] if actor == '*' else [actor]
        for sd in sides:
            if stg == 'plan' and P['planned'].get(sd): continue
            load(PG[sd])
            # chi aspetta vede che decide l'avversario
            other = 'B' if sd == 'A' else 'A'
            if actor in ('A', 'B') and it % 7 == 0 and stg != 'dismount':  # nello smontaggio chi non ha nulla da smontare passa da solo: il turno può cambiare mentre si carica
                load(PG[other]); t = PG[other].inner_text('.prprep')
                if '⏳' not in t or NM[sd] not in t: errs.append('chi aspetta non vede il turno di %s (%s): %s' % (NM[sd], stg, [l for l in t.split('\n') if '⏳' in l or '👉' in l] or t[-500:]))
                if PG[other].locator('[data-pr="role"], [data-pr="pickok"], [data-pr="corps"]').count(): errs.append('comandi disponibili fuori turno')
            if m['prep'].get('actor') not in (sd, '*') or m['prep']['stage'] == 'strategy': continue  # ha già passato da solo
            v0 = m['prep']['ver']; act(PG[sd], flank=(sd == 'B'))
            if m['prep']['ver'] == v0: errs.append('mossa di %s non salvata al passo %s' % (NM[sd], stg)); break
    print('preparazione', m['prep']['stage'], 'versioni', m['prep']['ver'], 'mosse', len(PREPLOG), 'attaccante', m['prep'].get('att'))
    if m['prep']['stage'] != 'strategy': errs.append('preparazione non conclusa: %s' % m['prep']['stage'])
    if not m['region'] or not m['terrain']: errs.append('regione o terreno non salvati sulla partita')
    plB = DB['plan'].get((m['id'], UB)); fB = plB and plB['deploy'].get('flank')
    if 'flank' in json.dumps(m['prep']) and fB and json.dumps(fB) in json.dumps(m['prep']): errs.append('marcia sul fianco di Bruno nello stato condiviso')
    # stesso tavolo per tutti e due (Bruno lo vede ruotato)
    load(pa); load(pb)
    ta = pa.evaluate("()=>window.__SFIDA.prep.terrain.map(t=>[t.t,t.x,t.y,t.w,t.h])"); tb = pb.evaluate("()=>window.__SFIDA.prep.terrain.map(t=>[t.t,120-t.x-t.w,80-t.y-t.h,t.w,t.h])")
    if ta != tb: errs.append('terreno diverso per i due giocatori')
    if fB:
        if pa.locator('#sfDeploy [data-us="B"][data-dc="%d"], #sfDeploy .sfu[data-us="B"][data-uk^="%d|"]' % (fB['ci'], fB['ci'])).count(): errs.append('Anna vede il corpo di Bruno in marcia sul fianco')
        if '🐎' not in pb.inner_text('#sfidaBody'): errs.append('Bruno non vede la sua marcia sul fianco')
    if pa.locator('#sfDeploy .sfbot').count() < 8: errs.append('Anna non vede lo schieramento di Bruno')
    # strategia: Bruno cambia un ordine e conferma; Anna conferma; la battaglia è la stessa
    sel = pb.locator('[data-sf="ord"][data-k="A"]').first; ci = sel.get_attribute('data-ci'); sel.select_option('flankL'); pb.wait_for_timeout(500)
    pb.click('#vmLaunch'); pb.wait_for_selector('#vmUnlaunch', timeout=10000); pb.wait_for_timeout(500)
    plB = DB['plan'].get((m['id'], UB))
    if not plB or not plB['confirmed'] or plB['orders'].get(ci) != 'flankL': errs.append('conferma o ordine di Bruno non salvati')
    if pb.locator('.sfres').count(): errs.append('battaglia giocata prima della conferma di Anna')
    load(pa)
    if 'Bruno' not in pa.inner_text('.sfgo'): errs.append('stato di Bruno non mostrato ad Anna')
    pa.click('#vmLaunch'); pa.wait_for_timeout(1500)
    if not pa.locator('.sfres').count(): load(pa)
    pa.wait_for_selector('.sfres', timeout=15000); pa.wait_for_timeout(800)
    hA = pa.inner_text('.sfhead'); print('A:', hA.replace('\n', ' | ')[:200])
    if m['status'] != 'played' or not m['result']: errs.append('risultato non salvato')
    # Bruno vede la stessa battaglia (stesso punteggio)
    pb.goto('http://localhost:8771/?test=1#sfida-m-' + m['id']); pb.reload(); pb.wait_for_selector('.sfres', timeout=15000); pb.wait_for_timeout(500)
    hB = pb.inner_text('.sfhead'); print('B:', hB.replace('\n', ' | ')[:200])
    sa = re.search(r'(\d+)\s*[–-]\s*(\d+)', hA); sb_ = re.search(r'(\d+)\s*[–-]\s*(\d+)', hB)
    if not sa or not sb_ or sa.groups() != sb_.groups() or [int(x) for x in sa.groups()] != m['result']['score']: errs.append('battaglia diversa per i due giocatori %s %s %s' % (sa and sa.groups(), sb_ and sb_.groups(), m['result']['score']))
    # le mie partite
    pb.goto('http://localhost:8771/?test=1#sfida-mine'); pb.wait_for_selector('.vmtab', timeout=10000)
    row = pb.inner_text('.vmtab tbody'); print('mie', row.replace('\n', ' ').replace('\t', ' '))
    if 'Anna' not in row: errs.append('partita assente in «Mis partidas»')
    # tornei virtuali: il torneo aperto e la partita del turno 2 assegnata dal torneo
    tm = dict(m); tm.update(id=str(uuid.uuid4()), tournament_id='tv1', round=2, status='setup', result=None, seed=None, deadline='2099-01-01T00:00:00Z'); DB['m'][tm['id']] = tm
    pb.goto('http://localhost:8771/?test=1#sfida-tour'); pb.wait_for_selector('.vmtour', timeout=10000); pb.wait_for_timeout(500)
    tt = pb.inner_text('#sfidaBody'); print('tornei', tt.replace('\n', ' | ')[:300])
    if 'Coppa virtuale' not in tt or pb.locator('.vmtourtab tbody tr').count() != 1: errs.append('pagina tornei virtuali incompleta')
    pb.click('.vmtourtab a'); pb.wait_for_timeout(3000); print('pagina', pb.url, pb.inner_text('#sfidaBody')[:400].replace('\n',' | '))
    print('tm', tm['status'], tm['seed'], tm['result'] and 1, calls[-8:])
    pb.wait_for_selector('.prprep', timeout=5000)
    if tm['seed'] is None: errs.append('partita di torneo non creata all\'apertura')
    errs += ['A: ' + e for e in EA] + ['B: ' + e for e in EB]
    br.close()
print('errs', errs); sys.exit(1 if errs else 0)
