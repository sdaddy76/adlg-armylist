# list checker: liste ricevute fuori dal sito (numero esercito + unità totali) per i giocatori senza lista
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp = int(time.time()) + 36000
jwt = b64({"alg": "HS256", "typ": "JWT"}) + '.' + b64({"sub": "u1", "exp": exp, "role": "authenticated", "email": "t@t.it"}) + '.x'
sess = {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 36000, "token_type": "bearer", "user": {"id": "u1", "email": "t@t.it", "aud": "authenticated", "role": "authenticated"}}
TID = "11111111-1111-1111-1111-111111111111"
TO = [{"id": TID, "name": "Torneo di Roma", "location": "Roma", "event_date": "2027-03-01", "end_date": "2027-03-01", "points": 200, "list_mode": "all", "rules": [], "published": True, "created_by": "u1", "schedule": [], "lists_deadline": "2027-02-20T20:00:00Z"}]
SUB = [{"id": "s1", "tournament_id": TID, "user_id": "u2", "player_name": "Mario Rossi", "list_id": 53, "total": 200, "valid": True, "text_export": "x", "review_status": "pending", "email_status": "sent", "created_at": "2026-12-10T10:00:00Z"}]
TP = [{"id": "p1", "tournament_id": TID, "user_id": "u2", "name": "Mario Rossi", "club": "Roma", "dropped": False},
      {"id": "p2", "tournament_id": TID, "user_id": "u3", "name": "Luca Bianchi", "club": "Napoli", "dropped": False},
      {"id": "p3", "tournament_id": TID, "user_id": None, "name": "Paolo Verdi", "club": "Bari", "dropped": False},
      {"id": "p4", "tournament_id": TID, "user_id": "u4", "name": "Ritirato", "club": "", "dropped": True}]
PATCH = []; OFFX = []
def handle(route):
    req = route.request; u = up.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'): body = json.dumps(TO) if 'checker_tournaments' in path else 'true' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    elif path.startswith('submissions'): body = json.dumps(SUB)
    elif path.startswith('adlg_offline_lists'):
        if req.method == 'POST': OFFX.append(json.loads(req.post_data))
        body = '[]'
    elif path.startswith('tournament_players'):
        if req.method == 'PATCH':
            pid = up.parse_qs(u.query)["id"][0][3:]; d = json.loads(req.post_data); PATCH.append((pid, d)); row = next(p for p in TP if p["id"] == pid); row.update(d)
            body = json.dumps(row if 'vnd.pgrst.object' in req.headers.get('accept', '') else [row])
        else: body = json.dumps(TP)
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1100}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#checker'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_selector('details.offl', timeout=15000)
    rows = pg.locator('[data-offrow]').count(); summ = pg.inner_text('details.offl summary')
    reds = pg.locator('[data-offrow] .light.red').count(); yel = pg.locator('#checkerBody tbody tr .light.yellow').count()
    print('senza lista', rows, summ, 'semafori', reds, yel)
    if reds != 2 or yel != 1: errs.append('semafori del list checker sbagliati')
    if rows != 2: errs.append('dovrebbero mancare 2 liste (Bianchi e Verdi), non %d' % rows)
    pg.fill('[data-offrow="p2"] .offl-l', '53'); pg.wait_for_timeout(200)
    name = pg.inner_text('[data-offrow="p2"] .offl-n'); pg.fill('[data-offrow="p2"] .offl-u', '12')
    pg.locator('details.offl').screenshot(path='/tmp/offl1.png')
    pg.click('[data-offsave="p2"]'); pg.wait_for_timeout(1500)
    print('nome lista', name, 'patch', PATCH)
    if not PATCH or PATCH[-1][0] != 'p2' or PATCH[-1][1].get('list_id') != 53 or PATCH[-1][1].get('units') != 12 or not PATCH[-1][1].get('list_offline_at'): errs.append('lista fuori dal sito non registrata')
    rows = pg.locator('[data-offrow]').count(); done = pg.locator('[data-offundo]').count()
    print('dopo', rows, done)
    if rows != 1 or done != 1: errs.append('elenchi non aggiornati')
    pg.fill('[data-offrow="p3"] .offl-l', '9999'); pg.click('[data-offsave="p3"]'); pg.wait_for_timeout(500)
    if len(PATCH) != 1: errs.append('numero di esercito non valido accettato')
    # lista arrivata in Excel: il list checker carica il file e il sito compila esercito e unità
    pg.set_input_files('[data-offxls="p3"]', 'tests/fixtures/romani_53.xlsx'); pg.wait_for_selector('[data-offrow="p3"] .offl-x:has-text("pt")', timeout=15000)
    l3 = pg.input_value('[data-offrow="p3"] .offl-l'); u3 = pg.input_value('[data-offrow="p3"] .offl-u'); info = pg.inner_text('[data-offrow="p3"] .offl-x')
    print('excel', l3, u3, info.replace('\n', ' ')[:160])
    if l3 != '53' or not u3 or 'romani_53' not in info: errs.append('Excel non convertito')
    pg.locator('details.offl').screenshot(path='/tmp/offl_xls.png')
    pg.click('[data-offsave="p3"]'); pg.wait_for_timeout(1500)
    print('salvato', PATCH[-1][0], PATCH[-1][1].get('list_id'), len(OFFX), OFFX and OFFX[-1].get('army', {}).get('list'), OFFX and bool(OFFX[-1].get('text_export')))
    if PATCH[-1][0] != 'p3' or not OFFX or OFFX[-1].get('army', {}).get('list') != 53 or OFFX[-1].get('player_id') != 'p3': errs.append('lista Excel non salvata')
    pg.evaluate("()=>document.querySelectorAll('details.offl').forEach(d=>d.open=true)"); pg.on('dialog', lambda d: d.accept()); pg.click('[data-offundo="p2"]'); pg.wait_for_timeout(1500)
    print('annulla', PATCH[-1])
    if PATCH[-1][1].get('list_offline_at', 'x') is not None: errs.append('annullamento non riuscito')
    pg.locator('details.offl').screenshot(path='/tmp/offl2.png')
    print('errs', errs); b.close()
