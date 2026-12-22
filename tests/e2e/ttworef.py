# due arbitri su due telefoni: inseriscono risultati insieme, si vedono i dati dell'altro, nessun turno doppio, conflitto sullo stesso tavolo segnalato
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
def handle(route):
    req = route.request; u = up.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; q = up.parse_qs(u.query); body = '[]'
    if path.startswith('rpc/'): body = 'true' if 'is_' in path else '[]'
    elif path.startswith('tournaments'): body = json.dumps(TO)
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
    elif path.startswith('profiles'): body = json.dumps([{"id": "u1", "is_admin": True, "first_name": "T", "last_name": "T", "country": "IT", "country_at": "2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; pages = []
    for _ in range(2):
        ctx = b.new_context(viewport={"width": 414, "height": 860}, locale="it-IT"); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
        pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
        pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
        pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('#tgSync', timeout=15000)
        pg.evaluate("()=>{const b=document.querySelector('[data-tgtab=rounds]'); if(b) b.click()}"); pg.wait_for_selector('tr[data-gid="g0"] [data-gk="r1"]', timeout=20000)
        pages.append(pg)
    A, B = pages
    # arbitro A inserisce i tavoli 1-2, arbitro B i tavoli 3-4, nello stesso momento
    A.select_option('tr[data-gid="g0"] [data-gk="r1"]', 'W'); B.select_option('tr[data-gid="g2"] [data-gk="r1"]', 'L')
    A.select_option('tr[data-gid="g1"] [data-gk="r1"]', 'D'); B.select_option('tr[data-gid="g3"] [data-gk="r1"]', 'W'); A.wait_for_timeout(600)
    print('db', [g["r1"] for g in GAMES if g["round"] == 1])
    # entro 15 secondi ognuno vede i risultati dell'altro
    # (si aspetta il dato, non un tempo fisso: i server di GitHub sono più lenti)
    for P, gid, want in ((A, "g2", "L"), (B, "g0", "W")):
        try: P.wait_for_function("([g,w])=>{const e=document.querySelector('tr[data-gid=\"'+g+'\"] [data-gk=\"r1\"]');return e&&e.value===w}", arg=[gid, want], timeout=35000)
        except Exception: pass
    va = A.input_value('tr[data-gid="g2"] [data-gk="r1"]'); vb = B.input_value('tr[data-gid="g0"] [data-gk="r1"]'); print('sync', va, vb)
    if (va, vb) != ('L', 'W'): errs.append('i telefoni non si sono aggiornati')
    # conflitto: entrambi cambiano il tavolo 1; il secondo viene avvisato e vede il dato aggiornato
    A.select_option('tr[data-gid="g0"] [data-gk="r1"]', 'L'); A.wait_for_timeout(400)
    B.select_option('tr[data-gid="g0"] [data-gk="r1"]', 'D'); B.wait_for_timeout(800)
    print('conflitto', GAMES[0]["r1"], B.input_value('tr[data-gid="g0"] [data-gk="r1"]'))
    if GAMES[0]["r1"] != 'L' or B.input_value('tr[data-gid="g0"] [data-gk="r1"]') != 'L': errs.append('conflitto non gestito')
    # turno 2: lo crea A; B prova subito dopo e non crea un doppione
    for pg in (A, B):
        pg.evaluate("()=>{const b=[...document.querySelectorAll('[data-tground]')].find(x=>x.dataset.tground==='2'); if(b) b.click()}"); pg.wait_for_timeout(400)
    A.click('#tgPair'); A.wait_for_selector('#tgSavePair', timeout=20000); B.click('#tgPair'); B.wait_for_timeout(600)
    A.click('#tgSavePair'); A.wait_for_timeout(800)
    B.evaluate("()=>{const b=document.getElementById('tgSavePair'); if(b) b.click()}"); B.wait_for_timeout(800)
    n2 = len([g for g in GAMES if g["round"] == 2]); print('turno2', n2)
    if n2 != 4: errs.append('turno 2 doppio o mancante: %d' % n2)
    print('errs', errs); b.close()
