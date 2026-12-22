# backup su Dropbox: turno completo (lo fa il server), a mano, alla chiusura; area admin con elenco, ripristino e istruzioni
import json, base64, time, urllib.parse as up, datetime
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "22222222-2222-2222-2222-222222222222"
TO = [{"id": TID, "name": "Akra", "event_date": "2027-01-15", "end_date": "2027-01-17", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "u1", "pairing": {"mode": "fixed", "rounds": 6}}]
PL = [{"id": "p%d" % i, "tournament_id": TID, "name": "Giocatore %02d" % i, "club": "C%d" % (i % 5), "list_id": 58, "units": 10, "dropped": False} for i in range(8)]
now = lambda: datetime.datetime.utcnow().isoformat() + "+00:00"
GAMES = [{"id": "g%d" % k, "tournament_id": TID, "round": 1, "table_no": k + 1, "p1": "p%d" % (2 * k), "p2": "p%d" % (2 * k + 1), "r1": None, "updated_at": now()} for k in range(4)]
STATUS = {'linked': True}
RPC = []
CALLS = []
def fn(route):
    b = json.loads(route.request.post_data or '{}'); CALLS.append(b)
    res = {'status': 'ok', 'players': 8, 'games': 4} if b.get('action') == 'restore' else {'status': 'ok', 'path': '/x.json'}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(res))
LOG = [{"id": 7, "tournament_id": TID, "round": 2, "reason": "turno 2 completo", "path": "/Akra/2027-01-15 18.00 - turno 2.json", "ok": True, "error": None, "created_at": "2027-01-15T17:00:00+00:00", "tournaments": {"name": "Akra"}},
       {"id": 6, "tournament_id": TID, "round": 1, "reason": "turno 1 completo", "path": None, "ok": False, "error": "dropbox token: expired", "created_at": "2027-01-15T14:00:00+00:00", "tournaments": {"name": "Akra"}}]
def handle(route):
    req = route.request; u = up.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; q = up.parse_qs(u.query); body = '[]'
    if path.startswith('rpc/'):
        RPC.append(path)
        body = (json.dumps(STATUS) if STATUS else 'null') if 'dropbox_status' in path else ('true' if 'is_' in path else '[]')
    elif path.startswith('tournaments'):
        if req.method == 'PATCH': TO[0].update(json.loads(req.post_data))
        body = json.dumps(TO)
    elif path.startswith('tournament_players'): body = json.dumps(PL)
    elif path.startswith('tournament_games'):
        if req.method == 'GET':
            rows = [g for g in GAMES if "id" not in q or g["id"] == q["id"][0][3:]]
            body = json.dumps(rows[0] if "id" in q and 'vnd.pgrst.object' in (req.headers.get('accept') or '') else sorted(rows, key=lambda g: (g["round"], g["table_no"] or 0)))
        elif req.method == 'PATCH':
            gid = q["id"][0][3:]; ua = q.get("updated_at", [None])[0]; g = next(x for x in GAMES if x["id"] == gid)
            if ua and ua[3:] != g["updated_at"]: body = '[]' if 'single' not in (req.headers.get('accept') or '') else 'null'
            else: g.update(json.loads(req.post_data)); g["updated_at"] = now(); body = json.dumps(g if 'vnd.pgrst.object' in (req.headers.get('accept') or '') else [g])
            if body in ('[]', 'null'): return route.fulfill(status=200, content_type='application/json', body='[]')
        elif req.method == 'POST':
            rows = json.loads(req.post_data); rnd = rows[0]["round"]
            if any(g["round"] == rnd for g in GAMES): return route.fulfill(status=409, content_type='application/json', body=json.dumps({"code": "23505", "message": "duplicate key value violates unique constraint"}))
            for i, r in enumerate(rows): GAMES.append({**r, "id": "n%d_%d" % (rnd, i), "r1": None, "updated_at": now()})
            body = '[]'
    elif path.startswith('adlg_backup_log'): body = json.dumps(LOG)
    elif path.startswith('profiles'): body = json.dumps([{"id": "u1", "is_admin": True, "first_name": "T", "last_name": "T", "country": "IT", "country_at": "2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    ctx = b.new_context(viewport={"width": 1200, "height": 900}, locale="it-IT"); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}')); pg.route('**/functions/v1/dropbox-backup', fn)
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('#tgSync', timeout=15000)
    pg.evaluate("()=>{const b=document.querySelector('[data-tgtab=rounds]'); if(b) b.click()}"); pg.wait_for_timeout(600)
    for k, r in enumerate(['W', 'L', 'D']): pg.select_option('tr[data-gid="g%d"] [data-gk="r1"]' % k, r); pg.wait_for_timeout(300)
    print('toast', pg.evaluate("()=>[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join('|')"), [g['r1'] for g in GAMES])
    n0 = len([c for c in CALLS if c.get('action') == 'backup'])
    pg.select_option('tr[data-gid="g3"] [data-gk="r1"]', 'W'); pg.wait_for_timeout(2500)
    bk = [c for c in CALLS if c.get('action') == 'backup']
    toast = pg.evaluate("()=>[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join('|')")
    print('turno completo', n0, len(bk), 'automatico' in toast)
    # il turno completo lo salva il server (trigger del database): il browser non manda doppioni
    if n0 != 0 or len(bk) != 0 or 'automatico' not in toast: errs.append('turno completo: avviso mancante o backup doppio dal browser')
    pg.evaluate("()=>{const b=document.querySelector('[data-tgtab=standings]'); b&&b.click()}"); pg.wait_for_timeout(800)
    pg.click('#tgBk'); pg.wait_for_timeout(2500); bk = [c for c in CALLS if c.get('action') == 'backup']
    print('manuale', len(bk), bk[-1].get('force'))
    if len(bk) != 1 or not bk[-1].get('force'): errs.append('backup manuale mancante')
    if not (bk[-1].get('games_csv') or '').count('\n') >= 4: errs.append('turni e punteggi mancanti nel backup')
    # chiusura del torneo: backup finale con tutti i turni, classifica e partecipanti
    pg.on('dialog', lambda d: d.accept())
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('[data-tclose="tour:1:%s"]' % TID, timeout=15000)
    pg.click('[data-tclose="tour:1:%s"]' % TID); pg.wait_for_timeout(3500)
    fin = [c for c in CALLS if c.get('action') == 'backup' and c.get('final')]
    print('finale', len(fin), fin and len(fin[-1].get('standings') or []), fin and (fin[-1].get('games_csv') or '').count('\n'))
    if not fin or len(fin[-1].get('standings') or []) != len(PL): errs.append('backup finale mancante o incompleto')
    # area admin con Dropbox collegato: elenco dei backup e ripristino
    pg.goto('http://localhost:8771/?test=1#admin'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('[data-bkrestore="7"]', timeout=15000)
    rows = pg.locator('.bklist tbody tr').count(); btns = pg.locator('[data-bkrestore]').count()
    pg.click('[data-bkrestore="7"]'); pg.wait_for_timeout(1500)
    rs = [c for c in CALLS if c.get('action') == 'restore']
    toast = pg.evaluate("()=>[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join('|')")
    print('ripristino', rows, btns, rs, 'ripristinato' in toast)
    if rows != 2 or btns != 1 or not rs or rs[-1].get('log_id') != 7 or 'ripristinato' not in toast: errs.append('elenco o ripristino dei backup non funziona')
    pg.locator('#adDbx').screenshot(path='/tmp/dbx_list.png')
    # area admin senza Dropbox collegato: istruzioni e campo App key
    STATUS.clear(); STATUS.update({})
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(800)
    pg.goto('http://localhost:8771/?test=1#admin'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('#dbxLink', timeout=15000)
    print('admin', pg.locator('#adDbx ol li').count())
    if pg.locator('#adDbx ol li').count() != 5: errs.append('istruzioni Dropbox mancanti')
    pg.locator('#adDbx').screenshot(path='/tmp/dbx_admin.png')
    print('errs', errs); b.close()
