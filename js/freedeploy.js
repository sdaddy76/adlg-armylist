// Basette dell'esercito e posizioni di partenza sul tavolo: le usano il costruttore, la Sfida e il server delle campagne (senza pagina web).
window.ADLG_FREEDEP = ({ lists, unitProf, troopName, order }) => {
const A = window.ADLG, G = window.GLYPHS;
unitProf = unitProf || (() => null);
// ordine dei comandi lungo il bordo: quello scelto, altrimenti 2 a sinistra, 1 al centro, 3 a destra
order = order || ((ar) => { const N = ar.corps.length, L0 = ar.layout; if (Array.isArray(L0) && L0.length === N && [...L0].sort((a, b) => a - b).every((v, i) => v === i)) return { order: [...L0] }; return { order: N === 1 ? [0] : [1, 0, ...[...Array(N).keys()].slice(2)] }; });
const freeKey = (ci, u, k) => `${ci}|${u.slot}|${u.item}|${[...(u.upgrades || [])].sort().join("+")}#${k}`;
function freeBases(ar) {
  const out = [];
  ar.corps.forEach((c, ci) => { const CL = lists()[c.ally ? c.ally.list : ar.list];
    (c.units || []).forEach((u, ui) => { const x = A.slotById(CL, u.slot); const it = x && x.slot.items[u.item]; if (!it) return;
      const f = G.family(it); const pr = unitProf(it, u); const name = troopName(it);
      for (let k = 0; k < u.qty; k++) out.push({ ci, ui, u, it, f, CL, pr, name, key: freeKey(ci, u, k), w: 4, d: Math.max(1, G.depthOf(f, it) / 10) }); }); });
  return out;
}
// posizioni di partenza: come la vista in linea, comando per comando lungo il proprio bordo
function freeDefaults(ar, bases, W, H) {
  const { order: ord } = order(ar); const seg = W / ord.length; const pos = {};
  ord.forEach((ci, i) => { const mine = bases.filter((b) => b.ci === ci); const light = mine.filter((b) => b.f === "li" || b.f === "lh" || b.f === "lcamel"); const main = mine.filter((b) => !light.includes(b));
    const row = (arr, y) => { const w = arr.length * 4; let x = Math.max(1, i * seg + (seg - w) / 2);
      arr.forEach((b) => { pos[b.key] = { x: Math.min(W - 4, x), y }; x += 4; }); };
    // schieramento: il fronte delle truppe sulla linea a 5 UD (20 cm) dal proprio bordo, le truppe leggere sulla linea a 7 UD (28 cm);
    // le file successive (se il comando non sta in una riga) si dispongono dietro
    const perRow = Math.max(1, Math.floor((seg - 2) / 4));
    for (let r = 0; r * perRow < main.length; r++) row(main.slice(r * perRow, (r + 1) * perRow), H - 20 + r * 4.5);
    for (let r = 0; r * perRow < light.length; r++) row(light.slice(r * perRow, (r + 1) * perRow), H - 28 + r * 4.5); });
  return pos;
}
return { freeKey, freeBases, freeDefaults };
};
