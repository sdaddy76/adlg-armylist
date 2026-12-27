# vista pubblica: mai il numero di unità; esercito principale accanto al giocatore negli abbinamenti e in classifica (con ID ed ELO);
# elenco iscritti sulla pagina del torneo con l'esercito quando il list checker ha pubblicato le liste
import json, urllib.parse as up
from playwright.sync_api import sync_playwright
TID = "44444444-4444-4444-4444-444444444444"
TO = [{"id": TID, "name": "Torneo Pubblico", "location": "Roma", "event_date": "2027-03-01", "end_date": "2027-03-01", "points": 200, "list_mode": "all", "rules": [], "published": True,
       "created_by": "zz", "schedule": [], "lists_closed": True, "entries_public": True, "lists_deadline": "2026-12-01T20:00:00Z", "pairing": {"mode": "fixed"}}]
PUB = {"players": [{"id": "a", "name": "Mario Rossi", "club": "Roma", "list_id": 53, "elo_no": 682, "elo": 1520, "dropped": False},
                   {"id": "b", "name": "Luca Bianchi", "club": "Napoli", "list_id": 9, "elo_no": 910, "elo": 1480, "dropped": False}],
       "games": [{"id": "g1", "round": 1, "table_no": 1, "p1": "a", "p2": "b", "r1": "W", "l1": 3, "l2": 12, "pts1": 95, "pts2": 15}]}
ENT = {"show": True, "phase": "public", "complete": True, "players": [{"name": "Luca Bianchi", "elo_no": 910, "elo": 1480, "list_id": 9}, {"name": "Mario Rossi", "elo_no": 682, "elo": 1520, "list_id": 53}]}
def handle(route):
    req = route.request; path = up.urlparse(req.url).path.split('/rest/v1/')[-1]; body = '[]'
    if path.startswith('rpc/'):
        body = json.dumps(PUB) if 'tournament_public' in path else json.dumps(ENT) if 'entrants' in path else 'false' if 'is_' in path else 'null'
    elif path.startswith('tournaments'): body = json.dumps(TO)
    route.fulfill(status=200, content_type='application/json', body=body)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#tgame-%s' % TID); pg.wait_for_selector('.tgr tbody tr', timeout=15000)
    row = pg.inner_text('.tgr tbody tr')
    print('abbinamento', row.replace('\n', ' | ')[:300])
    if 'Romani Repubblicani' not in row: errs.append('manca l\'esercito negli abbinamenti')
    if '/12' in row or '/10' in row: errs.append('negli abbinamenti si vede il numero di unità')
    pg.click('[data-tgtab="standings"]'); pg.wait_for_selector('.tgs tbody tr', timeout=5000)
    head = pg.inner_text('.tgs thead'); r1 = pg.inner_text('.tgs tbody tr')
    print('classifica', head.replace('\n', ' ')[:120], '||', r1.replace('\n', ' | ')[:200])
    if 'ID' not in head or '682' not in r1 or '1520' not in r1 or 'Romani' not in r1: errs.append('classifica senza ID/ELO/esercito')
    pg.locator('.tgr, .tgs').first.screenshot(path='/tmp/pub_stand.png')
    pg.goto('http://localhost:8771/?test=1#tournaments-%s' % TID); pg.wait_for_selector('#entw-%s:not([hidden]) table' % TID, timeout=15000)
    ent = pg.inner_text('#ent-%s' % TID)
    print('iscritti', ent.replace('\n', ' | ')[:200])
    if '910' not in ent or '1480' not in ent or 'Romani Repubblicani' not in ent: errs.append('elenco iscritti incompleto')
    pg.locator('#entw-%s' % TID).screenshot(path='/tmp/pub_ent.png')
    print('errs', errs); b.close()
