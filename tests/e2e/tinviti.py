# Inviti a una campagna (server simulato): il creatore cerca e spunta i giocatori, li invita e può ritirare l'invito;
# l'invitato senza accesso alla Sfida vede l'avviso, entra senza password e vede solo quella campagna.
from playwright.sync_api import sync_playwright
import sys, json, base64, time
from urllib.parse import urlparse
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000; A, B, CID = 'u-aaa', 'u-bbb', '11111111-2222-3333-4444-555555555555'
U = [{"id": B, "name": "Bruno Bì", "club": "Club Uno"}, {"id": "u-ccc", "name": "Carla C", "club": "Club Due"}, {"id": "u-ddd", "name": "Dario D", "club": None}]
CAMP = {"id": CID, "created_at": "2026-12-30T10:00:00Z", "created_by": A, "name": "Guerra di prova", "theme": "roman", "open": False, "has_pass": True, "budget": 400, "lists": [43, 53, 55, 284], "max_players": 4, "turn_hours": 48, "rules": {"armyMax": 200, "year": -216}, "status": "signup", "state": None, "ver": 0, "deadline": None, "winner": None}
INV = set(); JOIN = []; errs = []
def sess(u): return {"access_token": b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": u, "exp": exp, "role": "authenticated"}) + ".x", "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": u, "email": u + "@example.com", "aud": "authenticated", "role": "authenticated"}}
def handler(me):
    def h(r):
        req = r.request; pu = urlparse(req.url); one = 'vnd.pgrst.object' in (req.headers.get('accept') or '')
        def out(x, st=200): return r.fulfill(status=st, content_type='application/json', body=json.dumps(x))
        def rows(l): return (out(l[0]) if l else out({"code": "PGRST116", "message": "0 rows"}, 406)) if one else out(l)
        see = me == A or me in INV
        if '/rpc/' in pu.path:
            fn = pu.path.split('/rpc/')[1]; a = json.loads(req.post_data or '{}')
            if fn == 'adlg_sfida_ok': return out(me == A)
            if fn == 'adlg_campaign_guest_any': return out(me in INV)
            if fn == 'adlg_campaign_my_invites': return out([{"id": CID, "name": CAMP['name'], "by": "Anna A"}] if me in INV and me not in JOIN else [])
            if fn == 'adlg_campaign_invitable': return out([dict(u, invited=u['id'] in INV, joined=u['id'] in JOIN) for u in U])
            if fn == 'adlg_campaign_invite_user': INV.add(a['p_user']); return out(None)
            if fn == 'adlg_campaign_uninvite': INV.discard(a.get('p_user') or me); return out(None)
            return out(None)
        if 'adlg_sfida_access' in pu.path: return rows([{"user_id": A}] if me == A else [])
        if 'profiles' in pu.path: return rows([{"id": me, "first_name": "X", "last_name": me, "club": "C", "is_admin": False}])
        if 'adlg_campaign_invite' in pu.path: return rows([{"campaign_id": CID, "user_id": me}] if me in INV else [])
        if pu.path.endswith('/adlg_campaign'): return rows([CAMP] if see else [])
        return rows([])
    return h
def page(b, me, w=1300):
    pg = b.new_context(viewport={"width": w, "height": 1000}, locale='it-IT').new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handler(me)); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess(me)["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("(s)=>{localStorage.clear();localStorage.setItem('adlg-lang','it');localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token',s)}", json.dumps(sess(me))); return pg
with sync_playwright() as p:
    b = p.chromium.launch(); pa = page(b, A)
    pa.goto(f'http://localhost:8771/?test=1#sfida-camp-{CID}'); pa.wait_for_selector('#cpInvQ', timeout=15000)
    if pa.locator('[data-cpinv]').count() != 3 or not pa.locator('#cpInvGo').is_disabled(): errs.append('elenco dei giocatori')
    pa.check('[data-cpinv=u-ccc]'); pa.fill('#cpInvQ', 'bi uno')
    if pa.locator('[data-cpinv]').count() != 1: errs.append('ricerca per nome e club')
    pa.check('[data-cpinv=u-bbb]'); print(pa.inner_text('#cpInvGo')); pa.click('#cpInvGo'); pa.wait_for_timeout(600)
    if INV != {B, 'u-ccc'} or pa.locator('[data-cpuninv]').count() != 2: errs.append('inviti: %s' % INV)
    pa.click('[data-cpuninv=u-ccc]'); pa.wait_for_timeout(400); pa.fill('#cpInvQ', ''); pa.screenshot(path='/tmp/inv_a.png', full_page=True)
    if INV != {B} or pa.locator('[data-cpinv]').count() != 2: errs.append('ritiro dell\'invito: %s' % INV)
    for w in (1300, 390):
        pb = page(b, B, w); pb.goto('http://localhost:8771/?test=1#home'); pb.reload(); pb.wait_for_selector('#cpInvBar', timeout=15000); print(pb.inner_text('#cpInvBar'))
        pb.click('#cpInvBar a'); pb.wait_for_selector('#cjL', timeout=15000); t = pb.inner_text('#sfidaBody')
        if pb.locator('#cjPass, .sftabs, #cpInvQ, #sfPass').count() or 'Sei invitato' not in t: errs.append('pagina dell\'invitato')
        for l, cap in (('43', 'Alexandria'), ('53', 'Roma'), ('55', 'Carthago')):
            pb.select_option('#cjL', l); pb.wait_for_timeout(200)
            if cap not in pb.inner_text('#cjCap'): errs.append('capitale di %s' % l)
        pb.select_option('#cjL', '284'); pb.wait_for_timeout(200); o = pb.locator('#cjC option').all_inner_texts()
        if len(o) < 20 or {'Alexandria', 'Roma', 'Carthago'} & set(o): errs.append('capitali a scelta: %s' % o)
        pb.select_option('#cjL', '43'); pb.wait_for_timeout(200)
        pb.screenshot(path=f'/tmp/inv_b{w}.png', full_page=True)
        if pb.evaluate("()=>document.documentElement.scrollWidth>innerWidth+1"): errs.append('pagina più larga dello schermo a %d' % w)
        pb.goto('http://localhost:8771/?test=1#sfida-camp'); pb.wait_for_selector('.vminv', timeout=10000)
        if pb.locator('#cnGo, .sftabs, [href="#sfida-camp-solo"]').count(): errs.append('l\'invitato vede il resto della Sfida')
        for h in ('#sfida', '#sfida-camp-solo', '#sfida-pvp', '#sfida-tour'):
            pb.goto('http://localhost:8771/?test=1' + h); pb.wait_for_timeout(700)
            if not pb.locator('#sfPass').count(): errs.append('area riservata aperta: ' + h)
    pb.goto(f'http://localhost:8771/?test=1#sfida-camp-{CID}'); pb.wait_for_selector('#cpInvNo'); pb.once('dialog', lambda d: d.accept()); pb.click('#cpInvNo'); pb.wait_for_timeout(600)
    if INV: errs.append('rifiuto non registrato')
    pc = page(b, 'u-ddd'); pc.goto(f'http://localhost:8771/?test=1#sfida-camp-{CID}'); pc.reload(); pc.wait_for_selector('#sfPass', timeout=15000)
    if 'Guerra' in pc.inner_text('#sfidaBody') or pc.locator('#cpInvBar').count(): errs.append('chi non è invitato vede la campagna')
    print('errs', errs); b.close(); sys.exit(1 if errs else 0)
