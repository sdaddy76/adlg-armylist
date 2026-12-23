# «Sfida di prova»: scelta degli eserciti, ordini, battaglia, replay e resoconto (PC in italiano, telefono in spagnolo)
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
  b=p.chromium.launch(); allerrs=[]
  for vp,lang,loc in [((1300,1000),'it','it-IT'),((360,740),'es','es-ES')]:
    pg=b.new_page(viewport={"width":vp[0],"height":vp[1]}, locale=loc); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'fonts' not in m.text and 'tile' not in m.text else None)
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','{lang}')}}")
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1000); pg.evaluate("()=>ADLG_TEST.setArmy(155)")
    pg.goto('http://localhost:8771/?test=1#sfida'); pg.wait_for_timeout(1500)
    print('body', pg.locator('#sfidaBody').inner_text()[:200], errs)
    # avversario: lista 87; ordini
    pg.select_option('[data-sf="list"][data-k="B"]', '87'); pg.wait_for_timeout(500)
    pg.select_option('[data-sf="ord"][data-k="A"][data-ci="2"]', 'flankR'); pg.wait_for_timeout(300)
    pg.click('#sfPrep'); pg.wait_for_timeout(800)
    if pg.locator('#sfDeploy .sfdrag').count() < 10: errs.append('tavolo di schieramento vuoto')
    # trascina il corpo 2 del proprio esercito di qualche centimetro a sinistra
    g=pg.locator('#sfDeploy .sfdrag[data-dk="A"][data-dc="1"]').first; bb=g.bounding_box()
    pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.mouse.move(bb['x']-30, bb['y']+bb['height']/2, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
    off=pg.evaluate("()=>JSON.stringify(window.__SFIDA.prep.off.A)")
    if '"1"' not in off: errs.append('spostamento del corpo non registrato '+off)
    terr=pg.evaluate("()=>window.__SFIDA.prep.terrain.length")
    pg.click('#sfGo'); pg.wait_for_timeout(2500)
    if pg.evaluate("()=>window.__SFIDA.res.res.terrain.length") != terr: errs.append('terreno diverso tra partita creata e battaglia')
    print(lang, pg.locator('.sfhead').inner_text().replace('\n',' | ')[:200])
    print('log', pg.locator('#sfLog > li').count(), pg.locator('#sfLog > li').first.inner_text()[:160].replace('\n',' '))
    pg.locator('#sfOut').scroll_into_view_if_needed(); pg.wait_for_timeout(3000)

    sw=pg.evaluate("()=>[document.documentElement.scrollWidth, innerWidth]")
    if sw[0] > sw[1] + 1: errs.append('scorrimento laterale')
    if pg.locator('#sfLog > li').count() < 2: errs.append('resoconto vuoto')
    errs[:] = [e for e in errs if 'Failed to load resource' not in e]
    allerrs.extend(errs)
  print('errs', allerrs); b.close()
