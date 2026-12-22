# Telefono (360 px, spagnolo): nessuna pagina deve essere più larga dello schermo, altrimenti il browser rimpicciolisce tutto
from playwright.sync_api import sync_playwright
import sys
W=int(sys.argv[1]) if len(sys.argv)>1 else 360; big=len(sys.argv)>2 and sys.argv[2]=='big'
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch()
    for h in ['builder','home','tournaments','stats','trova','libreria','ranking','partita']:
        pg = b.new_page(viewport={"width": W, "height": 800}, is_mobile=True)
        pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
        pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
        pg.add_init_script("localStorage.setItem('adlg-lang','es')" + (";document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='120%')" if big else ""))
        pg.goto('http://localhost:8771/?test=1#'+h); pg.wait_for_timeout(2200)
        if h=='builder': pg.select_option('#selList','87'); pg.wait_for_timeout(1000)
        r = pg.evaluate(f"""(()=>{{const bad=[...document.querySelectorAll('body *')].filter(e=>{{if(e instanceof SVGElement||e.closest('.toolbar,.fboardwrap,.tybox,svg,.leaflet-container'))return false; const r=e.getBoundingClientRect(); return r.width>0&&r.right>{W}+1}}); const top=bad.filter(e=>!bad.includes(e.parentElement)); return top.slice(0,3).map(e=>e.tagName+'.'+String(e.className).slice(0,30)+'#'+e.id+' r='+Math.round(e.getBoundingClientRect().right))}})()""")
        print(W, 'big' if big else '', h, r or 'ok'); pg.close()
        if r and h!='stats': errs.append((h,r))
    b.close()
print('errs', errs); sys.exit(1 if errs else 0)
