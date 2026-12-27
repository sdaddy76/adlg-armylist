# quota d'iscrizione con early bird: modulo, link di pagamento con l'importo, vista del giocatore
import json, base64, time, urllib.parse as up
from playwright.sync_api import sync_playwright
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
exp=int(time.time())+36000
jwt=b64({"alg":"HS256","typ":"JWT"})+'.'+b64({"sub":"u1","exp":exp,"role":"authenticated","email":"t@t.it"})+'.x'
sess={"access_token":jwt,"refresh_token":"r","expires_at":exp,"expires_in":36000,"token_type":"bearer","user":{"id":"u1","email":"t@t.it","aud":"authenticated","role":"authenticated"}}
TID="11111111-1111-1111-1111-111111111111"
TO=[{"id":TID,"name":"Akra","location":"Alicante","event_date":"2027-01-15","end_date":"2027-01-17","points":200,"list_mode":"lists","allowed_lists":[89,160],"period_from":-105,"period_to":950,"rules":[{"kind":"yearRequired"},{"kind":"mountedPts","n":60}],"published":True,"created_by":"u1","allies_allowed":True,"schedule":[{"date":"2027-01-15","games":[{"time":"19:00"}]},{"date":"2027-01-16","games":[{"time":""},{"time":""},{"time":""}]}],"lists_deadline":"2027-01-06T22:59:00Z","lists_closed":False,"closed":False,"pairing":{"mode":"fixed","rounds":6,"club":"custom","clubUntil":4,"clubTop":20}}]
SAVED=[]
def handle(route):
    req=route.request; path=up.urlparse(req.url).path.split('/rest/v1/')[-1]; body='[]'
    if path.startswith('rpc/'):
        if 'set_pairing' in path: SAVED.append(req.post_data)
        if 'my_registrations' in path: body=json.dumps([{'tournament_id':TID,'dropped':False,'list_id':None,'withdraw_req':None,'team':None,'paid':False}]); route.fulfill(status=200, content_type='application/json', body=body); return
        body='true' if 'is_' in path else json.dumps({"players":[],"games":[]}) if 'tournament_public' in path else '[]'
    elif path.startswith('tournaments'):
        if req.method in ('POST','PATCH'): SAVED.append(req.post_data); body=json.dumps({'id':TID})
        else: body=json.dumps(TO)
    elif path.startswith('profiles'): body=json.dumps([{"id":"u1","is_admin":True,"first_name":"T","last_name":"T","country":"IT","country_at":"2026-12-01T00:00:00Z"}])
    route.fulfill(status=200, content_type='application/json', body=body)
import datetime
tomorrow=(datetime.date.today()+datetime.timedelta(days=1)).isoformat(); yesterday=(datetime.date.today()-datetime.timedelta(days=1)).isoformat()
TO[0].update({"fee":25,"fee_early":20,"fee_early_until":tomorrow,"fee_link":"https://paypal.me/clubtest","country":"es","national_ranking":True,"published":True,"closed":False,"event_date":"2027-01-15","lists_deadline":"2027-01-06T22:59:00Z"})
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1300,"height":1100}, locale="it-IT"); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/rest/v1/**', handle); pg.route('**/functions/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{}'))
    pg.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(sess["user"])))
    pg.route('**/tile.openstreetmap.org/**', lambda r: r.abort())
    pg.goto('http://localhost:8771/?test=1'); pg.add_init_script("localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', %s);localStorage.setItem('adlg-lang','it')" % json.dumps(json.dumps(sess))); pg.evaluate("s=>{localStorage.setItem('sb-zqhyoxayjeffffbxesww-auth-token', s);localStorage.setItem('adlg-lang','it')}", json.dumps(sess))
    pg.goto('http://localhost:8771/?test=1#tournaments-%s'%TID); pg.wait_for_timeout(2500)
    card=pg.inner_text('#tc-%s'%TID); print('info', '20' in card and 'Early bird' in card)
    href=pg.get_attribute('#reg-%s a.btnlink.pri'%TID, 'href'); print('pay', href)
    # dopo la scadenza dell'early bird torna il prezzo normale
    TO[0]["fee_early_until"]=yesterday; pg.reload(); pg.wait_for_timeout(2500)
    print('pay2', pg.get_attribute('#reg-%s a.btnlink.pri'%TID, 'href'))
    # Stripe: link fisso con l'email del giocatore
    TO[0].update({"fee_link":"https://buy.stripe.com/test_abc","fee_link_early":"https://buy.stripe.com/test_early","fee_early_until":tomorrow}); pg.reload(); pg.wait_for_timeout(2500)
    print('stripe', pg.get_attribute('#reg-%s a.btnlink.pri'%TID, 'href'))
    # modulo: Stripe con early bird senza secondo link non si salva
    pg.goto('http://localhost:8771/?test=1#tournaments'); pg.wait_for_selector('html[data-ready=user]', timeout=45000); pg.wait_for_timeout(1500)
    pg.evaluate("()=>ADLG_TEST.tourForm(null)"); pg.wait_for_timeout(800)
    pg.fill('#tfName','Prova quota'); pg.fill('#tfDate','2027-02-01'); pg.fill('#tfEnd','2027-02-01'); pg.fill('#tfDead','2027-01-25T20:00'); pg.check('input[name=tfNat][value="0"]')
    pg.fill('#tfFee','30'); pg.fill('#tfFeeEarly','25'); pg.fill('#tfFeeEarlyUntil','2027-01-10'); pg.fill('#tfFeeLink','https://buy.stripe.com/x')
    n=len(SAVED); pg.click('#tfSave'); pg.wait_for_timeout(500); print('stripe-blocked', len(SAVED)==n)
    pg.fill('#tfFeeLink','https://example.com/pay'); pg.click('#tfSave'); pg.wait_for_timeout(500); print('other-blocked', len(SAVED)==n)
    pg.check('#tfVirt'); pg.select_option('#tfVDays','3')
    pg.fill('#tfFeeLink','www.paypal.com/ncp/payment/ABC123'); pg.click('#tfSave'); pg.wait_for_timeout(1000) # link PayPal normale, anche senza https://
    d=json.loads(SAVED[-1]) if len(SAVED)>n else {}; d=d[0] if isinstance(d,list) else d
    if d.get('fee_link') != 'https://www.paypal.com/ncp/payment/ABC123': errs.append('link PayPal normale non accettato: %s' % d.get('fee_link'))
    print('saved', d.get('fee'), d.get('fee_early'), d.get('fee_early_until'), d.get('fee_link'))
    if d.get('virtual') is not True or d.get('vdays') != 3: errs.append('torneo virtuale non salvato: %s %s' % (d.get('virtual'), d.get('vdays')))
    print('errs', errs); b.close()
