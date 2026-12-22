# Migliorie di blocco (lista 87, Auxilia Palatina): «Aggiungi supporto» vale per tutte e tre le truppe;
# con il + si sceglie a quale applicarla, e la riga dice «per tutte le truppe del blocco»
import json, sys
from playwright.sync_api import sync_playwright
army = {"list": 87, "points": 200, "options": [], "year": 380, "corps": [
  {"ally": None, "general": {"quality": "Ordinario"}, "units": [{"slot": "auxilia-palatina", "item": 0, "qty": 2, "upgrades": []}, {"slot": "auxilia-palatina", "item": 1, "qty": 2, "upgrades": []}]},
  {"ally": None, "general": {"quality": "Ordinario"}, "units": []}, {"ally": None, "general": {"quality": "Ordinario"}, "units": []}]}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT")
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % json.dumps(json.dumps({"army": army})))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('table.ref', timeout=15000); pg.wait_for_timeout(600)
    row = pg.locator('tr', has=pg.locator('[data-upadd="87|auxilia-palatina|0|0"]'))
    lab = row.inner_text(); print('riga', lab.replace('\n', ' ')[:90])
    if 'tutte le truppe del blocco' not in lab: errs.append('la riga del supporto non dice che vale per tutto il blocco')
    pg.click('[data-upadd="87|auxilia-palatina|0|0"]'); pg.wait_for_timeout(300)
    opts = pg.locator('#pickMenu button').all_inner_texts(); print('scelte', opts)
    if len(opts) != 3 or not any('medio' in o for o in opts) or not any('A2M' in o for o in opts): errs.append('menu di scelta errato: %s' % opts)
    pg.locator('#pickMenu button', has_text='medio').click(); pg.wait_for_timeout(400)
    st = pg.evaluate("JSON.parse(localStorage.getItem('adlg-army')).army.corps[0].units.map(u=>[u.item,u.qty,u.upgrades.join('+')])"); print('unità', st)
    if not any(u[0] == 0 and 'Aggiungi supporto' in u[2] for u in st): errs.append('il supporto non è andato allo spadaccino medio: %s' % st)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
