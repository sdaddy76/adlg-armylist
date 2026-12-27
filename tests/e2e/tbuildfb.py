# Suggerimenti dal costruttore: niente ✓/⚠ del catalogo per i giocatori, unità totali nella barra fissa,
# alleato nelle note porta al riquadro «Aggiungi alleato» già selezionato, #162 Serbi/Croati
import json
from playwright.sync_api import sync_playwright
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 420, "height": 900}, locale="es-ES"); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>localStorage.setItem('adlg-lang','es')")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_function('()=>window.ADLG_TEST', timeout=20000); pg.wait_for_timeout(800)
    pg.evaluate("()=>{ADLG_TEST.setArmy(105)}"); pg.evaluate("()=>{location.hash='#mine'}"); pg.wait_for_timeout(300); pg.evaluate("()=>{location.hash='#builder'}"); pg.wait_for_timeout(1000)
    body = pg.inner_text('#builder') if pg.locator('#builder').count() else pg.inner_text('body')
    n_ok = pg.evaluate("()=>[...document.querySelectorAll('span')].filter(s=>s.textContent.trim()==='✓' && getComputedStyle(s).color).length")
    print('spunte catalogo', n_ok)
    if n_ok: errs.append('ancora ✓ del catalogo per i giocatori')
    if 'coste igual al catálogo' in pg.inner_text('body'): errs.append('legenda ✓/⚠ ancora presente')
    st = pg.inner_text('.cpstat'); print('barra', st.replace('\n', ' | '))
    if 'unidades' not in st: errs.append('barra senza unità totali')
    # alleato nelle note
    a = pg.locator('[data-gotoally]').first
    if a.count():
        v = a.get_attribute('data-gotoally'); a.click(); pg.wait_for_timeout(900)
        got = pg.evaluate("()=>document.getElementById('allySel') && document.getElementById('allySel').value"); print('alleato', v, got)
        if got != v: errs.append('il link dell\'alleato non seleziona %s (%s)' % (v, got))
    else: errs.append('nessun link alleato nelle note di #105')
    pg.screenshot(path='/tmp/buildfb.png')
    b.close()
print('errs', errs)
