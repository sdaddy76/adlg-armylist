from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":1300,"height":900}, locale="it-IT"); pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    ctx.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1200)
    pg.evaluate("()=>ADLG_TEST.setArmy(58)")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500)
    with ctx.expect_page() as pi:
        pg.evaluate("()=>{window.__p=window.print}"); pg.click('#bTableSheet')
    w=pi.value; w.wait_for_timeout(1200); w.set_viewport_size({"width":1120,"height":800})
    w.screenshot(path='/tmp/sheet.png', full_page=True); print('rows', w.locator('tbody tr').count())
    print('errs', errs); b.close()
