# Mappe delle campagne

Genera `js/campaign-maps.js` (costa Natural Earth, dominio pubblico) dai file delle città `roman.mjs`, `punic.mjs`, `hyw.mjs`, `europe1066.mjs`, `comuni.mjs`, `diadochi.mjs`, `crociate.mjs`, `onin.mjs`, `mongoli.mjs`, `alessandro.mjs` e dagli elementi di terreno in `deco.mjs`.

```
npm i world-atlas@2 topojson-client d3-geo d3-delaunay
node gen3.mjs ../../js/campaign-maps.js            # tutte
node gen3.mjs ../../js/campaign-maps.js crociate   # solo quelle indicate
python3 imgmap.py                                  # poi strade, rotte e sfondi illustrati
node rivers.mjs                                    # infine i ponti sui fiumi
```
