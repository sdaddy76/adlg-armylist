# Mappe delle campagne

Genera `js/campaign-maps.js` (costa Natural Earth, dominio pubblico) dai file delle città `roman.mjs`, `punic.mjs`, `hyw.mjs`, `europe1066.mjs` e dagli elementi di terreno in `deco.mjs`.

```
npm i world-atlas@2 topojson-client d3-geo d3-delaunay
node gen3.mjs ../../js/campaign-maps.js
```
