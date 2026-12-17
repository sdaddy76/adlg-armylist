from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":900}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1200)
    pg.evaluate("()=>{ADLG_TEST.setArmy(58); const a=ADLG_TEST.army(); a.corps[0].units.find(u=>u.slot==='opliti-mercenari').qty-=1;}")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500)
    print(pg.inner_text('#msgs').replace('\n',' | ')[:600])
    tot=pg.inner_text('#tot'); pg.locator('.tipadd').first.click(); pg.wait_for_timeout(300); print('tot', tot, '->', pg.inner_text('#tot'))
    print('errs', errs); b.close()
