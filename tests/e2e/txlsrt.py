# Excel ADLG: data, alleati e generali devono tornare uguali dopo «Esporta Excel» → «Carica Excel» (list checker e costruttore)
import json, base64, time
from playwright.sync_api import sync_playwright
army = {"list": 126, "points": 200, "year": 905, "options": [2], "tournament": None, "corps": [
  {"ally": None, "general": {"quality": "Stratega", "included": True, "includedIn": 0}, "units": [{"slot": "cavalleria-tematica", "item": 0, "qty": 6, "upgrades": []}, {"slot": "skoutatoi", "item": 0, "qty": 4, "upgrades": []}, {"slot": "kataphraktoi", "item": 0, "qty": 1, "upgrades": []}]},
  {"ally": None, "general": {"quality": "Competente", "unreliable": True}, "units": [{"slot": "cursores", "item": 0, "qty": 2, "upgrades": []}, {"slot": "arcieri", "item": 0, "qty": 2, "upgrades": []}]},
  {"ally": {"list": 158, "options": []}, "general": {"quality": "Ordinario"}, "units": [{"slot": "guerrieri-slavi", "item": 0, "qty": 3, "upgrades": []}, {"slot": "cavalleria-slava", "item": 0, "qty": 1, "upgrades": []}]}]}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(accept_downloads=True, locale="it-IT"); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=401, content_type='application/json', body='{}'))
    pg.add_init_script("localStorage.setItem('adlg-lang','it'); if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('adlg-army', %s)}" % json.dumps(json.dumps({"army": army})))
    pg.goto('http://localhost:8771/?test=1#builder'); pg.wait_for_timeout(1500)
    army = json.loads(pg.evaluate("()=>localStorage.getItem('adlg-army')"))["army"]  # come l'ha caricato il sito
    print('prima', [(c["general"], [(u["slot"], u["qty"]) for u in c["units"]]) for c in army["corps"]], army.get("options"), army.get("year"))
    with pg.expect_download() as d: pg.click('#bXlsx')
    path = '/tmp/rt126.xlsx'; d.value.save_as(path)
    import openpyxl; ws = openpyxl.load_workbook(path)['Standard format (200 pts)']
    print('comandanti', ws['E10'].value, ws['E22'].value, ws['E34'].value)
    # i risultati delle formule sono scritti nel file: punti e totali visibili anche senza ricalcolo
    wv = openpyxl.load_workbook(path, data_only=True)['Standard format (200 pts)']
    site = pg.evaluate("()=>{const r=ADLG.armyCost(ADLG_TEST.army(), window.__LISTS||ADLG_LISTS);return typeof r==='number'?r:r.total}") if pg.evaluate("()=>!!(window.ADLG&&ADLG.armyCost&&(window.__LISTS||window.ADLG_LISTS))") else None
    print('valori', wv['H12'].value, wv['J12'].value, wv['J19'].value, wv['J44'].value, wv['A44'].value, wv['J3'].value, wv['D3'].value, 'sito', site)
    if not isinstance(wv['J44'].value, (int, float)) or wv['J44'].value <= 0: errs.append('totale non scritto nel file: %s' % wv['J44'].value)
    if not isinstance(wv['H12'].value, (int, float)): errs.append('costo unità non scritto: %s' % wv['H12'].value)
    if ws['E10'].value != 'C-in-C' or ws['E22'].value or ws['E34'].value: errs.append('generale in capo non segnato nel primo corpo')
    # rilettura con lo stesso codice del sito
    pg.evaluate("()=>new Promise(ok=>{const s=document.createElement('script');s.src='js/vendor/xlsx.full.min.js';s.onload=()=>{const t=document.createElement('script');t.src='js/xlsximport.js';t.onload=ok;document.head.appendChild(t)};document.head.appendChild(s)})")
    pg.set_input_files('#bXlsIn', path); pg.wait_for_timeout(1500)
    got = json.loads(pg.evaluate("()=>localStorage.getItem('adlg-army')"))["army"]
    G = [(c["general"]["quality"], bool(c["general"].get("included")), bool(c["general"].get("unreliable")), (c.get("ally") or {}).get("list")) for c in got["corps"]]
    W = [(c["general"]["quality"], bool(c["general"].get("included")), bool(c["general"].get("unreliable")), (c.get("ally") or {}).get("list")) for c in army["corps"]]
    U = [sorted((u["slot"], u["qty"]) for u in c["units"]) for c in got["corps"]]; UW = [sorted((u["slot"], u["qty"]) for u in c["units"]) for c in army["corps"]]
    print('anno', got.get("year"), 'opzioni', got.get("options"), '\ngenerali', G, '\nunità ok', U == UW)
    if got.get("year") != 905: errs.append('anno non letto: %s' % got.get("year"))
    if 2 not in (got.get("options") or []): errs.append('opzione non letta')
    if G != W: errs.append('generali/alleati diversi: %s' % G)
    if U != UW: errs.append('unità diverse: %s' % U)
    print('errs', errs); b.close()
