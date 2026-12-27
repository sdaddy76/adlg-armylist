# elenco iscritti sulla pagina del torneo, tre fasi:
#  liste aperte -> nomi, ID, ELO e semaforo (senza esercito); liste chiuse -> solo nomi, ID, ELO; liste pubblicate -> anche l'esercito
import json, urllib.parse as up
from playwright.sync_api import sync_playwright
TID = "55555555-5555-4555-8555-555555555555"
BASE = {"id": TID, "name": "Torneo Semaforo", "location": "Roma", "event_date": "2027-05-01", "end_date": "2027-05-01", "points": 200, "list_mode": "all", "rules": [],
        "published": True, "created_by": "zz", "schedule": [], "pairing": {"mode": "fixed"}}
CASES = [
  ("open", dict(BASE, lists_deadline="2027-04-20T20:00:00Z", list_mode="lists", allowed_lists=[9, 53]), {"show": True, "phase": "open", "complete": False, "players": [
      {"name": "Anna Verdi", "elo_no": 101, "elo": 1500, "st": "approved"}, {"name": "Bruno Neri", "elo_no": 102, "elo": 1450, "st": "pending"},
      {"name": "Carlo Blu", "elo_no": 103, "elo": 1400, "st": "rejected"}, {"name": "Dario Gialli", "elo_no": 104, "elo": 1350, "st": "missing"}]}),
  ("closed", dict(BASE, lists_closed=True), {"show": True, "phase": "closed", "complete": True, "players": [
      {"name": "Anna Verdi", "elo_no": 101, "elo": 1500}, {"name": "Bruno Neri", "elo_no": 102, "elo": 1450}]}),
  ("staff", dict(BASE, lists_deadline="2027-04-20T20:00:00Z"), {"show": True, "phase": "open", "complete": False, "players": [
      {"name": "Anna Verdi", "elo_no": 101, "elo": 1500, "st": "pending", "pid": "p1", "sent": True, "list_id": 126}]}),
  ("public", dict(BASE, lists_closed=True, entries_public=True), {"show": True, "phase": "public", "complete": True, "players": [
      {"name": "Anna Verdi", "elo_no": 101, "elo": 1500, "list_id": 53}, {"name": "Bruno Neri", "elo_no": 102, "elo": 1450, "list_id": 9}]}),
]
A126 = json.loads('{"list": 126, "points": 200, "year": 905, "options": [2], "tournament": null, "corps": [\n  {"ally": null, "general": {"quality": "Stratega", "included": true, "includedIn": 0}, "units": [{"slot": "cavalleria-tematica", "item": 0, "qty": 6, "upgrades": []}, {"slot": "skoutatoi", "item": 0, "qty": 4, "upgrades": []}, {"slot": "kataphraktoi", "item": 0, "qty": 1, "upgrades": []}]},\n  {"ally": null, "general": {"quality": "Competente", "unreliable": true}, "units": [{"slot": "cursores", "item": 0, "qty": 2, "upgrades": []}, {"slot": "arcieri", "item": 0, "qty": 2, "upgrades": []}]},\n  {"ally": {"list": 158, "options": []}, "general": {"quality": "Ordinario"}, "units": [{"slot": "guerrieri-slavi", "item": 0, "qty": 3, "upgrades": []}, {"slot": "cavalleria-slava", "item": 0, "qty": 1, "upgrades": []}]}]}')  # esercito di prova (Bizantini tematici, 157 punti)
LISTS_RPC = [{"player_id": "p1", "name": "Anna Verdi", "lists": [{"id": "s1", "list_no": 1, "list_id": 126, "total": 157, "data": {"army": A126}}]}]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, to, ent in CASES:
        pg = b.new_page(viewport={"width": 1300, "height": 900}, locale="it-IT"); pg.on('pageerror', lambda e: errs.append(str(e)))
        def mk(to, ent):
          def handle(route):
            path = up.urlparse(route.request.url).path.split('/rest/v1/')[-1]; body = '[]'
            if path.startswith('rpc/'): body = json.dumps(ent) if 'entrants' in path else json.dumps(LISTS_RPC) if 'tournament_lists' in path else 'false' if 'is_' in path else 'null'
            elif path.startswith('tournaments'): body = json.dumps([to])
            route.fulfill(status=200, content_type='application/json', body=body)
          return handle
        pg.route('**/rest/v1/**', mk(to, ent)); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
        pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
        pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>localStorage.setItem('adlg-lang','it')")
        pg.goto('http://localhost:8771/?test=1#tournaments-%s' % TID); pg.wait_for_selector('#ent-%s table' % TID, timeout=15000)
        txt = pg.inner_text('#ent-%s' % TID); n_l = pg.locator('#ent-%s td .light' % TID).count(); head = pg.inner_text('#ent-%s thead' % TID)
        print(name, n_l, txt.replace('\n', ' | ')[:220])
        if '101' not in txt or '1500' not in txt: errs.append(name + ': mancano ID/ELO')
        if name == "open":
            if n_l != 4: errs.append('open: semafori %d' % n_l)
            for k in ("green", "yellow", "red"):
                if pg.locator('#ent-%s td .light.%s' % (TID, k)).count() == 0: errs.append('open: manca ' + k)
            if 'Esercito' in head or 'Lista' in head and 'Romani' in txt: errs.append('open: esercito visibile')
        if name == "closed" and (n_l or 'Romani' in txt): errs.append('closed: semaforo o esercito visibili')
        if name == "public" and 'Romani Repubblicani' not in txt: errs.append('public: manca esercito')
        pg.locator('#entw-%s' % TID).screenshot(path='/tmp/ent_%s.png' % name)
        if name == "staff" and A126:
            with pg.expect_download(timeout=15000) as dl: pg.click('[data-entdl="p1"]')
            print('download', dl.value.suggested_filename)
            if not dl.value.suggested_filename.endswith('.xlsx'): errs.append('staff: download non xlsx')
        if name == "open":
            pg.click('.chipbtn[data-tlist="53"]'); pg.wait_for_timeout(800)
            info = pg.evaluate("()=>[location.hash, ADLG_TEST.army().list]")
            print('chip', info)
            if info[0] != '#builder' or info[1] != 53: errs.append('chip lista non apre il costruttore: %s' % info)
        pg.close()
    b.close()
print('errs', errs)
