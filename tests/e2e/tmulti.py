# Selezione multipla: vista in linea (Ctrl+clic su due basette e trascinamento in un altro comando)
# e tavolo libero (Ctrl+clic, trascinamento di gruppo, riquadro di selezione, frecce)
import json, sys
from playwright.sync_api import sync_playwright
exec(open('tests/e2e/tgen.py').read().split('with sync_playwright')[0])
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1000}, locale="it-IT")
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % json.dumps(json.dumps({"army": army})))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_selector('#deploy .dcorps', timeout=15000); pg.wait_for_timeout(500)
    qty = lambda: pg.evaluate("JSON.parse(localStorage.getItem('adlg-army')).army.corps.map(c=>c.units.reduce((a,u)=>a+u.qty,0))")
    q0 = qty(); print('basette per comando', q0)
    src = pg.locator('#deploy .dcorps[data-ci="0"] .dbase.drag')
    src.nth(0).click(modifiers=['Control']); src.nth(1).click(modifiers=['Control']); pg.wait_for_timeout(200)
    n = pg.locator('#deploy .dbase.msel').count(); info = pg.inner_text('#dmSelInfo'); print('selezionate', n, info)
    if n != 2: errs.append('vista in linea: Ctrl+clic non seleziona (%d)' % n)
    a = src.nth(0).bounding_box(); t = pg.locator('#deploy .dcorps[data-ci="2"]').bounding_box()
    pg.mouse.move(a['x'] + a['width'] / 2, a['y'] + a['height'] / 2); pg.mouse.down(); pg.mouse.move(a['x'] + 40, a['y'] + 30, steps=4)
    pg.mouse.move(t['x'] + t['width'] / 2, t['y'] + t['height'] / 2, steps=8); pg.mouse.up(); pg.wait_for_timeout(500)
    q1 = qty(); print('dopo lo spostamento', q1)
    if not (q1[0] == q0[0] - 2 and q1[2] == q0[2] + 2): errs.append('vista in linea: il gruppo non si è spostato: %s → %s' % (q0, q1))
    # tavolo libero
    pg.click('[data-dmode="free"]'); pg.wait_for_timeout(600)
    pos = lambda: pg.evaluate("JSON.parse(localStorage.getItem('adlg-army')).army.place || {}")
    fb = pg.locator('.fbase:not(.fgen)')
    k = [fb.nth(i).get_attribute('data-fkey') for i in range(3)]
    fb.nth(0).click(modifiers=['Shift']); fb.nth(1).click(modifiers=['Shift']); pg.wait_for_timeout(200)
    before = [fb.nth(i).bounding_box() for i in range(3)]
    a = before[0]; pg.mouse.move(a['x'] + 5, a['y'] + 5); pg.mouse.down(); pg.mouse.move(a['x'] + 25, a['y'] - 60, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    after = [fb.nth(i).bounding_box() for i in range(3)]
    d = [(round(after[i]['x'] - before[i]['x']), round(after[i]['y'] - before[i]['y'])) for i in range(3)]; print('spostamenti', d)
    if d[0] != d[1] or d[0] == (0, 0) or d[2] != (0, 0): errs.append('tavolo libero: il gruppo non si è mosso insieme: %s' % d)
    pl = pos(); 
    if not (k[0] in pl and k[1] in pl): errs.append('tavolo libero: posizioni non salvate')
    # frecce sul gruppo
    fb.nth(0).focus(); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
    after2 = [fb.nth(i).bounding_box() for i in range(2)]; d2 = [round(after2[i]['x'] - after[i]['x']) for i in range(2)]; print('frecce', d2)
    if d2[0] != d2[1] or d2[0] <= 0: errs.append('tavolo libero: le frecce non spostano il gruppo: %s' % d2)
    # clic sul vuoto: deseleziona; riquadro: seleziona
    bd = pg.locator('.fboard').bounding_box(); pg.mouse.click(bd['x'] + bd['width'] - 30, bd['y'] + 30); pg.wait_for_timeout(200)
    if pg.locator('.fbase.msel').count(): errs.append('il clic sul vuoto non deseleziona')
    pg.mouse.move(bd['x'] + 5, bd['y'] + bd['height'] * 0.45); pg.mouse.down(); pg.mouse.move(bd['x'] + bd['width'] - 5, bd['y'] + bd['height'] - 5, steps=10); pg.mouse.up(); pg.wait_for_timeout(200)
    nb = pg.locator('.fbase.msel').count(); print('riquadro', nb, pg.inner_text('#dmSelInfo'))
    if nb < 3: errs.append('il riquadro non seleziona le basette: %d' % nb)
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
