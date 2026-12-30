# #130 Arabi della Conquista: «Sostituisci tutti i guerrieri fanatici» — scegliendo la fanteria regolare
# tutti i guerrieri fanatici (in tutti i corpi) diventano fanteria regolare, l'élite «tutti o nessuno» resta
import json
from playwright.sync_api import sync_playwright
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>localStorage.setItem('adlg-lang','it')")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_function('()=>window.ADLG_TEST', timeout=20000); pg.wait_for_timeout(800)
    pg.evaluate("""()=>{ADLG_TEST.setArmy(130); const a=ADLG_TEST.army(); a.year=650;
      a.corps[0].units=[{slot:'guerrieri-fanatici',item:0,qty:5,upgrades:['Promuovi ad élite']}];
      a.corps[1].units=[{slot:'guerrieri-fanatici',item:0,qty:3,upgrades:['Promuovi ad élite']},{slot:'cavalleria-cittadina',item:0,qty:2,upgrades:[]}];
      ADLG_TEST.useArmy(a)}""")
    pg.evaluate("()=>{location.hash='#mine'}"); pg.wait_for_timeout(300); pg.evaluate("()=>{location.hash='#builder'}"); pg.wait_for_timeout(900)
    pg.evaluate("()=>document.querySelector('[data-add=\"130|fanteria-regolare|0|0\"]').click()"); pg.wait_for_timeout(600)
    u = pg.evaluate("()=>JSON.stringify(ADLG_TEST.army().corps.map(c=>c.units))"); print(u)
    U = json.loads(u)
    if any(x['slot'] == 'guerrieri-fanatici' for c in U for x in c): errs.append('restano guerrieri fanatici')
    reg = [x for c in U for x in c if x['slot'] == 'fanteria-regolare']
    if sum(x['qty'] for x in reg) != 12: errs.append('fanteria regolare non 12 (5+3+4 del corpo 3): %s' % reg)
    if not all('Promuovi ad élite' in x['upgrades'] for x in reg): errs.append('élite persa')
    if not any(x['slot'] == 'cavalleria-cittadina' for c in U for x in c): errs.append('altre truppe toccate')
    v = pg.evaluate("()=>ADLG.validate(ADLG_TEST.army(), window.LISTS || {}).filter(x=>x.level==='err').map(x=>x.text)") if pg.evaluate("()=>!!window.LISTS") else []
    print('toast', pg.inner_text('body')[-200:].replace('\n', ' | ')[-120:])
    b.close()
print('errs', errs)
