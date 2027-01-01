// La campagna risolta sul server: avvio senza pagina web, turno risolto, eserciti altrui nascosti nello stato che riceve ogni giocatore.
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."); const assert = require("assert");
require("../js/campaign-boot.js"); const code = Object.fromEntries(ADLG_CPBOOT.FILES.map((f) => [f, fs.readFileSync(path.join(root, "js", f), "utf8")]));
const lists = JSON.parse(fs.readFileSync(path.join(root, "data/lists.json"), "utf8"));
const calls = []; let orders = {}; const sb = { rpc: async (n, a) => { calls.push(n); if (n === "adlg_campaign_orders_all") return { data: orders }; if (n === "adlg_campaign_commit") { saved = a; return { error: null }; } return { data: [] }; }, from: () => { throw new Error("tabella"); } };
let saved = null;
(async () => {
  const t0 = Date.now(); code["campaign.js"] += "\n;globalThis.__SFA = window.__SFIDA_API;"; const X = ADLG_CPBOOT(code, lists, sb); const boot = Date.now() - t0;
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
  // battaglie d'ufficio sul server: combattute davvero (non sempre 5-5), sul terreno da regolamento della regione della città
  const SF = globalThis.__SFA; const A1 = ar(53, 200), B1 = ar(55, 200); const sc = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => SF.quickBattle(A1, B1, i * 977, "Montagna")); assert(new Set(sc.map((x) => x.score.join("-"))).size > 2, "punteggi tutti uguali");
  const MAND = { Pianura: "field", Foresta: "wood", Montagna: "hillS", Deserto: "dunes", Steppa: "hill" };
  for (const r of Object.keys(MAND)) for (let i = 1; i <= 20; i++) { const f = SF.ruleTerrain(A1, B1, r, i * 31); assert(f && f.region === r && f.att !== f.def, "terreno " + r); const n = {}; f.terrain.forEach((t) => (n[t.t] = (n[t.t] || 0) + 1)); const mx = SF.regTable(r).max; assert(n[MAND[r]] >= 1, "obbligatorio " + r); Object.keys(n).forEach((k) => assert(n[k] <= (mx[k] || 0), `${r}: troppi ${k}`)); assert((n.river || 0) + (n.coast || 0) <= 1); }
  assert.strictEqual(JSON.stringify(SF.ruleTerrain(A1, B1, "Steppa", 77)), JSON.stringify(SF.ruleTerrain(A1, B1, "Steppa", 77)), "stesso seme, stesso tavolo");
  // due eserciti che si incontrano a Capua: la partita porta con sé la regione della città
  const c2 = JSON.parse(JSON.stringify(c)); c2.state.armies.find((a) => a.side === "u2").region = "capua"; c2.state.owner.capua = "u2"; orders = { u1: { moves: { [c2.state.armies[0].id]: ["capua"] }, acts: [] }, u2: {}, u3: {} }; await api.resolve(c2); const pd = saved.p_state.pending[0]; assert(pd && pd.r === "capua" && pd.reg === "Pianura" && pd.place === "Capua", "regione della battaglia");
  // modalità con le risorse: scorte visibili solo al proprietario, cibo consumato, ordini pagati in legno e ferro
  const c3 = { id: "e", theme: "roman", status: "play", ver: 1, rules: { plus: true, eco: true, events: false, armyMax: 200 }, deadline: "2000-01-01" }; c3.state = api.initial(c3, P); delete c3.state.me; const k0 = c3.state.stock.u1; assert(c3.state.eco && k0.w === 10 && k0.f > 10, "scorte iniziali"); const r3 = api.redact(c3.state, "u1"); assert.deepStrictEqual(Object.keys(r3.stock), ["u1"]);
  orders = { u1: { moves: {}, newArmy: 1, acts: [{ t: "b", r: "roma", k: "saw" }, { t: "n", r: "roma" }, { t: "bx", k: "f" }] }, u2: {}, u3: {} }; await api.resolve(c3); const q3 = saved.p_state; assert(q3.bld.roma.saw === 1 && q3.armies.filter((a) => a.side === "u1").length === 1 && q3.stock.u1.w === 10 - 5 + 2 + 2 && q3.film.length === 2 && !JSON.stringify(q3.film).includes("corps"), "turno con le risorse: " + JSON.stringify(q3.stock));
  console.log("campagna sul server: ok (avvio " + boot + " ms)"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
