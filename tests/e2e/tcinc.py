# «Affida al generale in capo»: le truppe del Corpo 2 passano al C-in-C e viceversa; generali e posizioni sul tavolo restano
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1'); pg.evaluate("()=>{localStorage.clear();localStorage.setItem('adlg-lang','it')}")
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1200); pg.evaluate("()=>ADLG_TEST.setArmy(58)")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500)
    st=lambda: pg.evaluate("()=>{const a=ADLG_TEST.army();return {n:a.corps.map(c=>c.units.reduce((s,u)=>s+u.qty,0)),q:a.corps.map(c=>c.general.quality),sig:a.corps.map(c=>c.units.map(u=>u.slot+':'+u.item+'x'+u.qty).join(',')),ord:a.layout}}")
    s0=st(); print('before', s0)
    assert pg.locator('[data-mkcinc="0"]').count()==0
    btn=pg.locator('[data-mkcinc="1"]'); assert btn.count()==1, 'button missing'
    btn.click(); pg.wait_for_timeout(600)
    s1=st(); print('after', s1)
    assert s1['sig'][0]==s0['sig'][1] and s1['sig'][1]==s0['sig'][0], 'units not swapped'
    assert s1['q']==s0['q'], 'generals moved'
    print('toast', pg.locator('.toast').last.inner_text() if pg.locator('.toast').count() else '-')
    # di nuovo: si torna come prima
    pg.locator('[data-mkcinc="1"]').click(); pg.wait_for_timeout(400)
    assert st()['sig']==s0['sig']
    assert not errs, errs
    print('errs', errs); b.close()
