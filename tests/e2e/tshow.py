from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(locale="it-IT"); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/turnstile/**', lambda r: r.abort())
    pg.goto('http://localhost:8771/'); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{localStorage.setItem('adlg-lang','it')}"); pg.reload(); pg.wait_for_timeout(1500)
    pg.click('#bAuth'); pg.wait_for_timeout(500)
    pg.fill('#aPass','segreta123'); print('type before', pg.get_attribute('#aPass','type'))
    pg.check('#fShowPw input'); print('type after', pg.get_attribute('#aPass','type'), 'label', pg.inner_text('#fShowPw'))
    pg.click('#aForgot'); print('showpw hidden in forgot', pg.is_hidden('#fShowPw'))
    pg.screenshot(path='/tmp/showpw.png')
    print('errs', errs); b.close()
