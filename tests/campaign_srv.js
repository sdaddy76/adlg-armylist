// La campagna risolta sul server: avvio senza pagina web, turno risolto, eserciti altrui nascosti nello stato che riceve ogni giocatore.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."); const assert = require("assert");
require("../js/campaign-boot.js"); const code = Object.fromEntries(ADLG_CPBOOT.FILES.map((f) => [f, fs.readFileSync(path.join(root, "js", f), "utf8")]));
const lists = JSON.parse(fs.readFileSync(path.join(root, "data/lists.json"), "utf8"));
const calls = []; let orders = {}; const sb = { rpc: async (n, a) => { calls.push(n); if (n === "adlg_campaign_orders_all") return { data: orders }; if (n === "adlg_campaign_commit") { saved = a; return { error: null }; } return { data: [] }; }, from: () => { throw new Error("tabella"); } };
let saved = null;
(async () => {
  const t0 = Date.now(); const X = ADLG_CPBOOT(code, lists, sb); const boot = Date.now() - t0;
  const Sim = () => { const w = {}; return w; }; void Sim;
  // eserciti di prova: le due liste della guerra punica, generate dal motore stesso attraverso lo stato iniziale
  const api = X; const ar = api.build; const c = { id: "c", theme: "roman", status: "play", ver: 1, rules: { plus: true, events: false, armyMax: 200, diplo: true }, deadline: "2000-01-01" };
  const P = [["u1", 53, "roma"], ["u2", 55, "carth"], ["u3", 61, "corin"]].map(([u, l, cap]) => ({ user_id: u, name: u, list_id: l, cap, armies: [{ points: 200, army: ar(l, 200) }] }));
  c.state = api.initial(c, P); delete c.state.me;
  const v = api.redact(c.state, "u1"); const foe = v.armies.find((a) => a.side === "u2"), mine = v.armies.find((a) => a.side === "u1");
  assert(mine.army && !foe.army && !foe.base && foe.hid && !foe.rep && !foe.list && foe.points === undefined, "esercito nemico nascosto"); assert.deepStrictEqual(Object.keys(v.treasury), ["u1"]); assert(!JSON.stringify(v.armies.filter((a) => a.side !== "u1")).includes("corps"));
  // con gli scout a due città: solo percentuali
  const s2 = JSON.parse(JSON.stringify(c.state)); const a1 = s2.armies.find((a) => a.side === "u1"); a1.region = "lilyb"; a1.scout = true; const v2 = api.redact(s2, "u1").armies.find((a) => a.side === "u2"); assert(v2.hid && !v2.army && v2.rep.length > 2, "percentuali degli scout");
  const fc = api.forecast(s2, "u1", a1.id, v2.id); assert(/favorito|equilibrata|sfavorito/.test(fc) && !/%/.test(fc), "previsione a parole: " + fc); assert(!/favorit|equilibr/.test(String(api.forecast(c.state, "u1", a1.id, v2.id))), "nessuna previsione senza scout");
  // spettatore: non vede nessun esercito
  assert(api.redact(c.state, "x").armies.every((a) => a.hid));
  // risoluzione del turno: l'esercito di Roma va a Capua, il salvataggio passa dal server
  orders = { u1: { moves: { [c.state.armies[0].id]: ["capua"] }, acts: [] }, u2: {}, u3: {} }; const ok = await api.resolve(c); assert(ok && saved && saved.p_state.turn === 1 && saved.p_state.owner.capua === "u1", "turno risolto"); assert(saved.p_state.armies.every((a) => a.army));
  console.log("campagna sul server: ok (avvio " + boot + " ms)"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
