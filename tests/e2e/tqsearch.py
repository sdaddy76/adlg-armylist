# ricerca lista: suggerimenti per numero e per nome (anche senza accenti / in spagnolo), Invio apre la prima
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    for lang in ['it','es']:
        pg=b.new_page(viewport={"width":360,"height":740}, locale="it-IT"); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
        pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
        pg.goto('http://localhost:8771/?test=1'); pg.evaluate(f"()=>{{localStorage.clear();localStorage.setItem('adlg-lang','{lang}')}}")
        pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500)
        pg.fill('#q',''); pg.type('#q','130'); pg.wait_for_timeout(200)
        first=pg.locator('#qSug [data-qpick]').first.get_attribute('data-qpick'); print(lang,'130 ->',first); assert first=='130'
        pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
        assert pg.evaluate("()=>ADLG_TEST.army().list")==130
        pg.type('#q','arabes' if lang=='es' else 'conquista araba'); pg.wait_for_timeout(200)
        ids=[x.get_attribute('data-qpick') for x in pg.locator('#qSug [data-qpick]').all()]; print(lang,'name ->',ids[:8]); assert '130' in ids
        bb=pg.locator('#qSug').bounding_box(); assert bb['x']>=0 and bb['x']+bb['width']<=361, bb
        pg.locator('#qSug [data-qpick="130"]').tap() if False else pg.locator('#qSug [data-qpick="130"]').click(); pg.wait_for_timeout(400)
        assert pg.locator('#qSug').is_hidden()
        pg.close()
    print('errs', errs); b.close()
