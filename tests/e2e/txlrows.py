# Esportazione Excel: corpi con più righe di quelle del foglio ufficiale. Nessuna unità va persa e il totale del foglio è quello del sito.
from playwright.sync_api import sync_playwright
JS = """async(points)=>{
  const load=(s)=>new Promise((ok,ko)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=ko;document.head.appendChild(e)});
  for(const s of ['js/vendor/jszip.min.js','js/vendor/xlsx.full.min.js','js/xlsxexport.js','js/xlsximport.js'])await load(s);
  const G=ADLG_APP,A=G.A,L=G.LISTS[53],a=A.newArmy(53,points,G.LISTS);a.year=-200;
  // righe diverse: ogni combinazione tipo+qualità è una riga del foglio
  const rows=[],seen=new Set();for(const l of [L,G.LISTS[55],G.LISTS[126]]){}
  L.sections.forEach(S=>S.slots.forEach(sl=>sl.items.forEach((it,i)=>{if(!it.type)return;const k=it.type+it.quality;if(seen.has(k))return;seen.add(k);rows.push({slot:sl.id,item:i,qty:1,upgrades:[]})})));
  a.corps.forEach((c,i)=>{c.general.quality=['Stratega','Brillante','Competente','Ordinario'][i];c.units=rows.slice(0,[rows.length,4,rows.length-1,rows.length][i]).map(u=>({...u,upgrades:[]}))});
  const r=await ADLG_XLSX.exportArmy({army:a,LISTS:G.LISTS,A,listOf:()=>L,troopName:G.troopName,upName:(n)=>n,listName:G.listName,T:G.T,armyName:'',player:'Prova'});
  const wb=XLSX.read(await r.blob.arrayBuffer()),s=wb.Sheets[wb.SheetNames[{200:0,100:1,300:2}[points]]];
  let tot=null,un=null,pl=null,bad=[];Object.keys(s).forEach(k=>{const v=s[k]&&s[k].v;if(typeof v==='string'&&/otal budget/.test(v)){const n=k.replace(/\\D/g,'');tot=s['J'+n].v;un=s['A'+n].v;pl=(s['D'+n]||{}).v}if(typeof v==='string'&&/^#(REF|N\\/A|VALUE|NAME)/.test(v))bad.push(k)});
  const back=ADLG_XLSX_IMPORT.parseWorkbook(wb,{LISTS:G.LISTS,A});const c=A.armyCost(a,G.LISTS);const q=(x)=>x.corps.reduce((t,k)=>t+k.units.reduce((m,u)=>m+u.qty,0),0);
  return {righe:rows.length,sito:typeof c==='number'?c:c.total,tot,un,pl,qty:q(a),back:q(back.army),salt:back.skipped,bad,warn:r.warn}}"""
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for pts in (200, 100, 300):
        pg = b.new_page(); pg.goto("http://localhost:8771/?test=1"); pg.wait_for_function("()=>window.ADLG_APP&&ADLG_APP.LISTS&&ADLG_APP.LISTS[53]", timeout=30000)
        r = pg.evaluate(JS, pts); print(pts, r)
        if r["righe"] < 9: errs.append("prova poco significativa: %d righe" % r["righe"])
        if r["tot"] != r["sito"] or r["un"] != r["qty"] or r["back"] != r["qty"] or r["salt"] or r["bad"] or r["pl"] != "Prova": errs.append("foglio da %d punti: %s" % (pts, r))
        pg.close()
    b.close()
print("errs", errs)
