# costruttore aperto per la prima volta (nessun esercito salvato) senza errori
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.goto('http://localhost:8771/?test=1#home'); pg.evaluate("()=>localStorage.clear()")
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500); print('fresh', errs)
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_timeout(800); pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(800); print('errs', errs)
    b.close()
