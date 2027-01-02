# Mappe delle campagne

Le mappe del sito stanno tutte in `js/campaign-maps-img.js`, generato da `imgmap.py` e `rivers.mjs` (non serve altro):

```
python3 imgmap.py
node rivers.mjs
```

Gli sfondi illustrati sono in `img/<nome>-src.*`. Per quelli di Midjourney (hyw, comuni, diadochi, crociate, onin, mongoli, alessandro) le posizioni delle città sono in `pos-midjourney.json` e il mare è già separato in `img/<nome>-sea.png` (bianco = mare): per spostare una città o aprire un passaggio si ritoccano questi due file.

## Vecchie mappe disegnate (non più usate dal sito)

`js/campaign-maps.js` ora è solo un segnaposto: `gen3.mjs` serve per avere la costa vera come base da dare a Midjourney.

Genera `js/campaign-maps.js` (costa Natural Earth, dominio pubblico) dai file delle città `roman.mjs`, `punic.mjs`, `hyw.mjs`, `europe1066.mjs`, `comuni.mjs`, `diadochi.mjs`, `crociate.mjs`, `onin.mjs`, `mongoli.mjs`, `alessandro.mjs` e dagli elementi di terreno in `deco.mjs`.

```
npm i world-atlas@2 topojson-client d3-geo d3-delaunay
node gen3.mjs /tmp/campaign-maps.js            # tutte
node gen3.mjs /tmp/campaign-maps.js crociate   # solo quelle indicate
```

## Capitali storiche

`homes.mjs` contiene la sede di ogni lista e genera `js/campaign-homes.js`: chi si iscrive a una campagna parte dalla città della mappa più vicina alla sede della sua lista.
