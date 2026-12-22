# generali nello schieramento (basetta rotonda Ø 1 UD, con la scheda come le unità) e «Mostra password» su entrambi i campi
import json
from playwright.sync_api import sync_playwright
army = {"list": 53, "points": 200, "options": [], "corps": [
  {"ally": None, "general": {"quality": "Competente"}, "units": [{"slot": "hastati-principes", "item": 0, "qty": 6, "upgrades": []}]},
  {"ally": None, "general": {"quality": "Ordinario", "included": True, "includedIn": 0}, "units": [{"slot": "equites", "item": 0, "qty": 2, "upgrades": []}]},
  {"ally": None, "general": {"quality": "Ordinario", "unreliable": True}, "units": [{"slot": "velites", "item": 0, "qty": 2, "upgrades": []}]}]}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % json.dumps(json.dumps({"army": army})))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('#deploy .dcorps', timeout=15000)
    nl = pg.locator('#deploy .dgen').count(); print('linea', nl)
    gfl = pg.locator('#deploy .genflag').count(); print('stendardo linea', gfl)
    if nl != 2 or gfl != 1: errs.append('generali nella vista in linea: %d segnalini, %d stendardi' % (nl, gfl))
    pg.click('[data-dmode="free"]'); pg.wait_for_selector('.fgen', timeout=5000)
    g = pg.locator('.fgen'); n = g.count(); bb = g.first.bounding_box(); u = pg.locator('.fbase:not(.fgen)').first.bounding_box()
    print('tavolo', n, 'gen', round(bb['width']), round(bb['height']), 'unità larga', round(u['width']))
    gff = pg.locator('.fbase .genflag').count(); print('stendardo tavolo', gff)
    ms = pg.locator('.fmatside').count(); bg = pg.evaluate("getComputedStyle(document.querySelector('.fboard')).backgroundImage"); print('tappeto', ms, bg[-30:])
    rap = pg.evaluate("(()=>{const w=e=>document.querySelector(e).getBoundingClientRect().width; return [w('.fboard')/w('.fbase:not(.fgen)'), [...document.querySelectorAll('.fmatside')].map(e=>e.getBoundingClientRect().width/w('.fboard')*120)]})()"); print('scala', rap)
    if abs(rap[0] - 30) > .2 or [round(x) for x in rap[1]] != [10, 5]: errs.append('tappeto fuori scala: %s' % rap)
    if ms != 2 or 'mats/desert.jpg' not in bg: errs.append('tappeto FIW mancante sul tavolo 120x80')
    if gff != 1: errs.append('stendardo del generale incluso mancante sul tavolo')
    if n != 2 or abs(bb['width'] - u['width']) > 1 or abs(bb['width'] - bb['height']) > 1: errs.append('basetta del generale non rotonda di 1 UD')
    g.first.hover(); pg.wait_for_timeout(300); g.first.focus(); pg.wait_for_timeout(400)
    tip = pg.inner_text('.unittip') if pg.locator('.unittip').count() else ''
    print('scheda', tip.replace('\n', ' | ')[:200])
    if 'Comandante in capo' not in tip or 'Ø 1 UD' not in tip: errs.append('scheda del generale mancante')
    # trascinamento della basetta del generale
    x0 = bb['x']; pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.mouse.move(bb['x'] + 80, bb['y'] - 60, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    moved = pg.evaluate("()=>JSON.parse(localStorage.getItem('adlg-army')).army.place['0|gen']")
    print('spostato', moved)
    if not moved: errs.append('il generale non si sposta')
    pg.screenshot(path='/tmp/gen_free.png', clip={'x': 0, 'y': max(0, bb['y'] - 300), 'width': 1300, 'height': 420})
    # «Mostra password» in registrazione
    pg.evaluate("()=>{ document.getElementById('bSignup').click() }"); pg.wait_for_selector('#aPass2', state='visible', timeout=5000)
    pg.check('#fShowPw input'); t1 = pg.get_attribute('#aPass', 'type'); t2 = pg.get_attribute('#aPass2', 'type'); print('password', t1, t2)
    if t1 != 'text' or t2 != 'text': errs.append('mostra password non vale per entrambi i campi')
    print('errs', errs); b.close()
