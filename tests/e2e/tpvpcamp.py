# Partita a distanza nata da una campagna: la regione è fissata dalla città, nessuno la sceglie; il resto della preparazione come in tpvp
src = open('tests/e2e/tpvp.py').read()
a = "    pb.click('#vmAccept');"; assert src.count(a) == 1
src = src.replace(a, "    m['camp'] = {'reg': 'Montagna', 'place': 'Genua'}\n" + a)
b = "            page.click('[data-pr=\"region\"]')"; assert src.count(b) == 1
src = src.replace(b, "            errs.append('la regione si può ancora scegliere')\n" + b)
c = "        elif page.locator('[data-pr=\"pickok\"]').count():"; assert src.count(c) == 1
src = src.replace(c, c + "\n            if m['region'] != 'Montagna' or 'Genua' not in page.inner_text('.prfix'): errs.append('regione della campagna: %s' % m['region'])")
exec(src)
