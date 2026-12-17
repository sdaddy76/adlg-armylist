import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":900}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    lib=[]
    def rest(r):
        if 'adlg_public_lists' in r.request.url: return r.fulfill(status=200, content_type='application/json', body=json.dumps(lib))
        return r.fulfill(status=200, content_type='application/json', body='[]')
    pg.route('**/rest/v1/**', rest)
    pg.goto('http://localhost:8771/?test=1#home'); pg.wait_for_timeout(1200)
    pg.evaluate("()=>ADLG_TEST.setArmy(58)")
    army=pg.evaluate("()=>ADLG_TEST.army()")
    lib[:]=[{"id":"a1","name":"Cirene da Alicante","list_id":58,"points":200,"total":199,"note":"Leggeri sulle ali","published_at":"2026-12-10T10:00:00Z","data":{"army":army},"mine":False,"author":"Mario R.","results":[{"tournament":"Coppa Roma","date":"2026-11-01","w":3,"d":1,"l":1}]}]
    pg.goto('http://localhost:8771/?test=1#libreria'); pg.wait_for_timeout(1500)
    print(pg.inner_text('#libBody')[:400].replace('\n',' | '))
    pg.click('[data-libview="0"]'); pg.wait_for_timeout(200); print('dlg', pg.inner_text('#dlgText')[:80].replace('\n',' '))
    pg.keyboard.press('Escape')
    pg.click('[data-libcopy="0"]'); pg.wait_for_timeout(800); print('hash', pg.evaluate('location.hash'), pg.input_value('#armyName'))
    pg.goto('http://localhost:8771/?test=1#ranking'); pg.wait_for_timeout(1500); print('rank', pg.inner_text('#rankBody')[:200].replace('\n',' | '))
    print('errs', errs); b.close()
