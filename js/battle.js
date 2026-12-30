// Battaglia astratta ADLG giocata dal sistema, per la «sfida di prova» e il torneo virtuale.
// Ogni giocatore fornisce: esercito schierato sul tavolo (posizioni in cm sul proprio bordo) e una strategia per ogni corpo.
// Il motore gioca fino a 12 fasi: movimento secondo le strategie, tiro, contatto, mischia e recupero. Come nel regolamento
// non ci sono rotte né arretramenti: le unità restano a combattere finché perdono l'ultima coesione e vengono eliminate;
// la partita finisce quando un esercito raggiunge il punto di rottura. I combattimenti usano i fattori del simulatore
// (js/sim.js); il movimento è astratto (niente zone di controllo né conformazione: settori e distanze).
// Ogni fase viene registrata (posizioni ed eventi) per il replay e il resoconto.
(function (root) {
  "use strict";
  const SIM = root.ADLG_SIM || (typeof require !== "undefined" ? require("./sim.js") : null);

  // strategie dei corpi: attacco, difesa, schermaglia, aggiramento a sinistra/destra, avanzata cauta, impegno, riserva
  const ORDERS = ["attack", "hold", "skirmish", "flankL", "flankR", "cautious", "pin", "reserve", "feint", "shootback", "obliqueL", "obliqueR", "weak", "camp", "defend"];
  // condizioni per passare alla seconda strategia: dalla fase n, quando il nemico ha perso n% della coesione, quando il corpo ha perso n% delle unità
  const WHEN = ["ph", "foe", "own"];
  const POSTURES = ["cautious", "balanced", "aggressive"];
  const BW = 4; // larghezza di una basetta (1 UD = 4 cm)
  // movimento per fase in UD (semplificato dal regolamento)
  const SPEED = { LI: 3, LMI: 3, MI: 3, HI: 2, WWg: 2, Art: 2, LH: 5, Cv: 4, HCh: 3, Ct: 3, Kn: 3, El: 3, SCh: 4 };
  // capacità di movimento in UD (pag. 29): terreno aperto / accidentato / difficile; 0 = impraticabile
  const MOVE = { LI: [3, 3, 3], MI: [3, 3, 2], HI: [2, 2, 1], LH: [5, 4, 2], Cv: [4, 3, 1], Kn: [3, 2, 1], LCh: [4, 2, 0], HCh: [3, 1, 0], El: [3, 3, 1], WWg: [2, 1, 0] };
  const moveKind = (p) => (p.cat === "LMI" ? "MI" : p.cat === "Ct" ? "HCh" : p.cat === "SCh" ? "LCh" : p.cat === "Art" ? "WWg" : p.cat === "Cv" && /^light chariot/i.test(p.type || "") ? "LCh" : MOVE[p.cat] ? p.cat : "MI");
  // gittata in UD
  const RANGE = { bow: 4, longbow: 4, xbow: 4, firearm: 3, sling: 3, javelin: 1, art: 8 };
  // terreno: 1 = accidentato, 2 = difficile (per il combattimento e il movimento)
  // categoria (pag. 70-73): 0 aperto, 1 accidentato, 2 difficile, 3 intransitabile
  // hill = collina dolce, hillS = collina ripida, plant = piantagione, dunes = dune di sabbia, gully = dirupo, imp = intransitabile
  const TERR_LEVEL = { wood: 2, marsh: 2, village: 2, hillS: 2, dunes: 2, rough: 1, field: 1, plant: 1, gully: 1, river: 1, hill: 0, road: 0, imp: 3, coast: 3 };
  // livello del singolo pezzo: il fiume ha la difficoltà tirata al piazzamento (t.lv: 0 in secca … 3 in piena, pag. 71)
  const LV = (t) => (t.t === "road" ? 0 : t.lv != null ? t.lv : TERR_LEVEL[t.t] || 0);
  // tabella dei terreni per regione (pag. 74): massimo di pezzi per tipo; mand = terreno obbligatorio del difensore
  const REGION_TABLE = {
    // river e coast insieme al massimo 1 («fiume o zona costiera»); road = strada
    Pianura: { mand: "field", max: { river: 1, coast: 1, hill: 1, field: 4, plant: 2, marsh: 1, gully: 1, road: 1, village: 1 } },
    Foresta: { mand: "wood", max: { river: 1, coast: 1, hill: 2, hillS: 2, rough: 3, wood: 4, marsh: 2, gully: 1, road: 1, village: 1, imp: 1 } },
    Montagna: { mand: "hillS", max: { river: 1, coast: 1, hillS: 4, rough: 2, wood: 2, marsh: 1, gully: 2, road: 1, village: 1, imp: 1 } },
    Deserto: { mand: "dunes", max: { hill: 2, hillS: 2, rough: 2, plant: 1, dunes: 4, gully: 1, road: 1, imp: 1 } },
    Steppa: { mand: "hill", max: { river: 1, hill: 4, rough: 3, marsh: 1, gully: 1, road: 1 } },
  };
  // pezzi di terreno tipici di ogni regione (pag. 74, semplificato)
  const REGION_PIECES = {
    Pianura: ["field", "hill", "rough", "village"], Foresta: ["wood", "wood", "marsh", "hill"], Montagna: ["hill", "hill", "rough", "wood"],
    Steppa: ["hill", "rough"], Deserto: ["rough", "hill", "village"],
  };
  // terreno che non disordina: le colline per tutti; boschi, paludi, villaggi e terreno accidentato solo per la fanteria leggera e media
  const FOOT_OK = { LI: 1, LMI: 1, MI: 1 };
  const goodFor = (u, t) => t.t === "hill" || (LV(t) < 3 && FOOT_OK[u.p.cat] && LV(t) >= 1);
  // dimensioni in cm (un terreno sta in un cerchio di 6 UD e contiene un rettangolo di almeno 2×3 UD, pag. 70)
  const SIZE = { hill: [16, 10], hillS: [14, 10], wood: [14, 10], field: [16, 12], plant: [14, 10], marsh: [14, 9], rough: [14, 9], dunes: [16, 10], gully: [14, 8], imp: [12, 8], village: [12, 8], river: [6, 80], coast: [16, 80], road: [3, 40] };
  const HIGH = { hill: 1, hillS: 1 }; // colline: +1 a chi sta più in alto

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ovl = (a, b) => Math.min(a.x + BW, b.x + BW) - Math.max(a.x, b.x); // sovrapposizione laterale in cm

  // terreno automatico della regione: 2-4 pezzi nella fascia centrale, mai sulle zone di schieramento
  function makeTerrain(region, W, H, rnd) {
    const kinds = REGION_PIECES[region] || REGION_PIECES.Pianura; const n = region === "Steppa" ? 2 : 2 + Math.floor(rnd() * 3);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = kinds[Math.floor(rnd() * kinds.length)]; const [w, h] = SIZE[t];
      for (let k = 0; k < 20; k++) {
        const x = Math.round(4 + rnd() * (W - w - 8)), y = Math.round(H / 2 - h / 2 + (rnd() - 0.5) * 24);
        if (!out.some((o) => x < o.x + o.w + 4 && o.x < x + w + 4 && y < o.y + o.h + 4 && o.y < y + h + 4)) { out.push({ t, x, y, w, h }); break; }
      }
    }
    return out;
  }

  // schieramento automatico: comando per comando lungo il proprio bordo (come il tavolo libero del costruttore)
  function autoDeploy(units, W, H) {
    const corps = [...new Set(units.map((u) => u.corps))]; const order = corps.length >= 2 ? [corps[1], corps[0], ...corps.slice(2)] : corps;
    const seg = W / Math.max(1, order.length); const pos = {};
    order.forEach((ci, i) => {
      const mine = units.filter((u) => u.corps === ci); const light = mine.filter((u) => u.p.light), main = mine.filter((u) => !u.p.light);
      const perRow = Math.max(1, Math.floor((seg - 2) / BW));
      const row = (arr, y) => { let x = Math.max(1, i * seg + (seg - arr.length * BW) / 2); arr.forEach((u) => { pos[u.key] = { x: Math.min(W - BW, x), y }; x += BW; }); };
      for (let r = 0; r * perRow < main.length; r++) row(main.slice(r * perRow, (r + 1) * perRow), H - 20 + r * 4.5);
      for (let r = 0; r * perRow < light.length; r++) row(light.slice(r * perRow, (r + 1) * perRow), H - 28 + r * 4.5);
    });
    return pos;
  }

  // ---------- truppe smontate (pag. 21) ----------
  // tipo a piedi in cui smonta un montato, se la lista non dice altro; la qualità resta quella da montato.
  // Elefanti, carri falcati e carriaggi non smontano mai
  function dismountOf(p) {
    if (!p || !p.mounted || ["El", "SCh", "WWg", "Art"].includes(p.cat)) return null;
    const sh = p.shoot && p.shoot !== "javelin" ? p.shoot : null, jav = p.shoot === "javelin", imp = p.impact || p.imp; const mods = []; let type, coh = null;
    const shotType = sh === "xbow" ? "Crossbowmen" : sh === "firearm" ? "Handgunners" : "Bowmen";
    if (p.cat === "LH") type = p.impact || jav ? "Light infantry javelin" : "Light infantry " + (sh === "xbow" ? "crossbow" : "bow"); // fanteria leggera con la stessa arma
    else if (p.cat === "Cv" && p.camel) { type = sh ? "Bowmen" : "Medium swordsmen"; if (p.imp) mods.push("impetuous"); } // cammello medio
    else if (p.cat === "Cv" && !p.armour) { if (sh) { type = shotType; } else if (imp) { type = "Medium spearmen"; } else type = "Medium swordsmen"; if (p.imp) mods.push("impetuous"); } // cavalleria media, carro leggero
    else if (p.cat === "Cv") { mods.push("armour"); if (sh) type = shotType; else if (imp) { type = "Heavy spearmen"; coh = 3; } else { type = "Heavy swordsmen"; coh = 3; } } // cavalleria pesante
    else if (p.cat === "HCh") { type = "Medium swordsmen"; mods.push("impact", "armour"); } // carro pesante
    else if (p.cat === "Ct") { type = "Heavy spearmen"; mods.push("heavyarmour"); coh = 3; } // catafratto
    else if (p.cat === "Kn") { if (p.armour >= 2) { type = "Knight on foot"; coh = 3; } else { type = "Heavy swordsmen"; mods.push("2hw", "armour"); coh = 3; } } // cavaliere pesante / medio
    else return null;
    const f = SIM.profile(type, p.q, mods); if (coh) f.coh = coh; f.dismounted = true; f.from = p.type; return f; }

  // ---------- la partita ----------
  // side = { S: SIM.armyUnits(...) con u.key e u.d (profondità in cm), place: { key: {x,y} } (cm, bordo proprio in basso),
  //          orders: { corpsIndex: "attack"|... }, posture: "balanced", name }
  // opt = { seed, W, H, terrain, maxPhases }
  function play(sideA, sideB, opt) {
    opt = opt || {}; const W = opt.W || 120, H = opt.H || 80, MAXP = opt.maxPhases || 12;
    const rnd = SIM.rng(opt.seed || 1);
    const terrain = opt.terrain || makeTerrain(opt.region || "Pianura", W, H, rnd);
    const mk = (side, tag) => {
      const auto = autoDeploy(side.S.units, W, H);
      return side.S.units.map((u, i) => {
        const d = u.d || 3; const p0 = (side.place && side.place[u.key]) || auto[u.key] || { x: W / 2, y: H - 20 };
        const x = tag === "A" ? p0.x : W - p0.x - BW, y = tag === "A" ? p0.y : H - p0.y - d; // B guarda dall'altro lato del tavolo
        return { id: tag + i, side: tag, key: u.key, p: u.p, corps: u.corps, label: u.label, troop: u.troop, it: u.it, list: u.list, d, x, y, coh: u.p.coh,
          gone: false, opp: null, first: false, flanked: false, moved: 0, flankDone: false };
      });
    };
    const A = mk(sideA, "A"), B = mk(sideB, "B"); const ALL = [...A, ...B];
    // imboscate (pag. 77-78): segnalini di 1 UD con fino a 4 unità nascoste (o nessuna: esca); cfg.amb = [{ x, y, keys }] dal proprio bordo
    const AMB = []; [["A", sideA, A], ["B", sideB, B]].forEach(([tag, cfg, arr]) => (cfg.amb || []).forEach((a, i) => {
      const x = tag === "A" ? a.x : W - a.x - BW, y = tag === "A" ? a.y : H - a.y - BW;
      const units = arr.filter((u) => (a.keys || []).includes(u.key) && !u.off); units.forEach((u) => { u.hid = true; });
      AMB.push({ side: tag, i, x, y, units, rev: false, behind: !!a.behind }); }));
    // marcia sul fianco (pag. 79-80): il corpo indicato non è sul tavolo finché non arriva da un bordo laterale
    // cfg.flank = { ci, side: "L"|"R" } (sinistra/destra dal punto di vista del giocatore)
    const FM = {}; [["A", sideA, A], ["B", sideB, B]].forEach(([tag, cfg, arr]) => { const f = cfg.flank; if (!f || f.ci == null) return;
      const us = arr.filter((u) => u.corps === +f.ci); if (!us.length) return; us.forEach((u) => { u.off = true; });
      // lato del tavolo (sistema di A): la sinistra di B è la destra di A
      const edge = (f.side === "R") === (tag === "A") ? "R" : "L";
      FM[tag] = { ci: +f.ci, side: f.side, edge, tries: 0, due: 0, arrived: false, repelled: false, onlyLH: us.every((u) => u.p.cat === "LH"), size: us.reduce((a, u) => a + (u.p.light ? .5 : 1), 0) }; });
    // stesso lato del tavolo per tutti e due: è respinto il corpo più piccolo (le truppe leggere contano mezza unità); pari = entrambi
    if (FM.A && FM.B && FM.A.edge === FM.B.edge) { if (FM.A.size <= FM.B.size) FM.A.repelled = true; if (FM.B.size <= FM.A.size) FM.B.repelled = true; }
    const SIDE = { A: { arr: A, foe: B, cfg: sideA, dir: -1, foeTag: "B" }, B: { arr: B, foe: A, cfg: sideB, dir: 1, foeTag: "A" } };
    // accampamenti (pag. 7, 66, 69, 76): basetta 1×2 UD (fino a 2×3) sul proprio bordo; std = normale, fort = fortificato, sacred = sacro
    const campOf = (cfg, tag) => { const c = cfg.camp; if (!c) return null; const w = c.w || 2 * BW, d = c.d || BW;
      const x = c.x != null ? c.x : W / 2 - w / 2, y = c.y != null ? c.y : H - d; // posizione sul proprio bordo (in basso)
      return { x: tag === "A" ? x : W - x - w, y: tag === "A" ? y : H - y - d, w, d, kind: c.kind || "std", taken: false, by: null }; };
    SIDE.A.camp = campOf(sideA, "A"); SIDE.B.camp = campOf(sideB, "B");
    const campLoss = (c) => (c && c.taken ? (c.kind === "std" ? 4 : 6) : 0); // accampamento catturato 4, fortificato o sacro 6
    const inCamp = (u) => ["A", "B"].map((k) => SIDE[k].camp).find((c) => c && u.x + BW > c.x + 0.2 && u.x < c.x + c.w - 0.2 && u.y + u.d > c.y + 0.2 && u.y < c.y + c.d - 0.2);
    // generali: la basetta schierata (cfg.genAt[corpo] = {x,y} sul proprio bordo) si aggrega all'unità del corpo più vicina;
    // senza posizione, alla prima unità non leggera del corpo
    const gensOf = (cfg, arr, tag) => cfg.S.gens.map((g) => { const pool = arr.filter((u) => u.corps === g.corps); let pick = null;
      const at = cfg.genAt && cfg.genAt[g.corps];
      if (at && pool.length) { const gx = tag === "A" ? at.x : W - at.x - BW, gy = tag === "A" ? at.y : H - at.y - BW;
        pick = pool.reduce((b, u) => { const d = Math.hypot(u.x + BW / 2 - gx - BW / 2, u.y + u.d / 2 - gy - BW / 2); return !b || d < b.d ? { u, d } : b; }, null).u; }
      pick = pick || pool.find((u) => !u.p.light && !u.p.expendable) || pool[0]; return { ...g, unit: pick || null, lost: false }; });
    SIDE.A.gens = gensOf(sideA, A, "A"); SIDE.B.gens = gensOf(sideB, B, "B");
    // coesione: le unità in marcia sul fianco non contano finché non arrivano (pag. 69)
    const cohTot = (s) => SIDE[s].arr.filter((u) => !u.p.expendable && !u.off).length + (SIDE[s].cfg.S.camp ? 1 : 0);
    SIDE.A.coh = cohTot("A"); SIDE.B.coh = cohTot("B");
    const lossOf = (s) => SIDE[s].arr.reduce((a, u) => a + (u.p.expendable || u.off || u.fmLost ? 0 : u.gone ? 2 : u.coh < u.p.coh ? 1 : 0), 0) + SIDE[s].gens.reduce((a, g) => a + (g.lost ? 1 + g.value : 0), 0) + campLoss(SIDE[s].camp);
    const alive = (arr) => arr.filter((u) => !u.gone && !u.off && !u.hid);
    const front = (u) => (u.side === "A" ? u.y : u.y + u.d); // bordo anteriore
    const gap = (a, b) => (a.side === "A" ? a.y - (b.y + b.d) : b.y - (a.y + a.d)); // distanza tra i fronti (cm)
    // strade (uno o due tratti) e ponti: dove la strada attraversa il fiume non c'è penalità (pag. 71-73)
    const ROADS = terrain.filter((t) => t.t === "road").flatMap((t) => t.segs || [t]);
    const onRoad = (x, y, d) => ROADS.some((r) => x + BW > r.x + .2 && x < r.x + r.w - .2 && y + d > r.y + .2 && y < r.y + r.h - .2);
    const counts = (t, x, y, d) => !(t.t === "river" && onRoad(x, y, d)) && t.t !== "road";
    const terrAt = (u) => { let lv = 0; terrain.forEach((t) => { if (counts(t, u.x, u.y, u.d) && u.x + BW > t.x && u.x < t.x + t.w && u.y + u.d > t.y && u.y < t.y + t.h) lv = Math.max(lv, LV(t)); }); return lv; };
    const onHill = (u) => terrain.some((t) => HIGH[t.t] && u.x + BW > t.x && u.x < t.x + t.w && u.y + u.d > t.y && u.y < t.y + t.h);
    const inRiver = (u) => terrain.some((t) => t.t === "river" && LV(t) > 0 && u.x + BW > t.x && u.x < t.x + t.w && u.y + u.d > t.y && u.y < t.y + t.h); // chi difende l'argine: +1 anche contro chi è sul ponte (errata 2024)
    const inGully = (u) => terrain.some((t) => t.t === "gully" && u.x + BW > t.x && u.x < t.x + t.w && u.y + u.d > t.y && u.y < t.y + t.h); // dirupo: +1 a chi sta fuori
    const phases = []; const events = []; let phase = 0;
    const ev = (k, o) => events.push({ ph: phase, k, ...o });
    const GENS = () => [...SIDE.A.gens, ...SIDE.B.gens];
    const snap = () => phases.push({ ph: phase, u: ALL.map((u) => [Math.round(u.x * 10) / 10, Math.round(u.y * 10) / 10, u.coh, u.off ? 2 : u.hid ? 3 : u.gone ? 1 : 0, u.opp ? 1 : 0]), lossA: lossOf("A"), lossB: lossOf("B"),
      g: GENS().map((g) => [g.unit ? ALL.indexOf(g.unit) : -1, g.lost ? 1 : 0]), ct: [SIDE.A.camp && SIDE.A.camp.taken ? 1 : 0, SIDE.B.camp && SIDE.B.camp.taken ? 1 : 0], mk: AMB.filter((m) => !m.rev).map((m) => [m.x, m.y, m.side === "A" ? 0 : 1]) }); // generali: unità a cui sono aggregati, perso
    snap();

    // ordine effettivo di un corpo in questa fase (atteggiamento e riserva)
    const orderOf = (u) => {
      const cfg = SIDE[u.side].cfg; let o = (cfg.orders && cfg.orders[u.corps]) || "attack"; const post = cfg.posture || "balanced";
      // seconda strategia: quando la condizione si verifica il corpo cambia piano (e non torna indietro)
      const th = (cfg.then || (cfg.orders && cfg.orders.then) || {})[u.corps]; const sw = SIDE[u.side].sw || (SIDE[u.side].sw = {});
      if (th && th.o && !sw[u.corps]) { const n = +th.n || 0; const own = SIDE[u.side].arr.filter((x) => x.corps === u.corps && !x.p.expendable);
        if ((th.when === "ph" && phase >= n) || (th.when === "foe" && lossOf(SIDE[u.side].foeTag) >= SIDE[SIDE[u.side].foeTag].coh * n / 100)
          || (th.when === "own" && own.length && own.filter((x) => x.gone).length >= own.length * n / 100)) { sw[u.corps] = th.o; ev("switch", { s: u.side, c: u.corps, o: th.o }); } }
      if (sw[u.corps]) o = sw[u.corps];
      if (o === "camp" && SIDE[SIDE[u.side].foeTag].camp && SIDE[SIDE[u.side].foeTag].camp.taken) o = "attack";
      const corpsHurt = SIDE[u.side].arr.some((x) => x.corps === u.corps && (x.gone || x.coh < x.p.coh));
      if (o === "reserve" && (phase >= 4 || corpsHurt)) o = "attack";
      if (o === "hold" && post === "aggressive" && phase >= 4) o = "attack";
      if (o === "attack" && post === "cautious" && phase <= 1) o = "hold";
      if (o === "pin" && phase >= 7) o = "attack"; // dopo aver tenuto impegnato il nemico, attacca
      if (u.p.light && !["flankL", "flankR", "reserve", "feint", "shootback", "camp", "defend"].includes(o)) o = o === "hold" ? "hold" : "skirmish";
      if (o === "shootback" && !u.p.shoot) o = "holdT"; // chi non tira resta fermo dietro ai tiratori
      if (o === "skirmish" && !u.p.light) o = "holdT"; // in schermaglia le truppe non leggere restano ferme (o entrano nel terreno)
      return o;
    };
    // velocità: la capacità del terreno peggiore attraversato (dove si trova e dove arriverebbe); la fanteria pesante in terreno aperto
    // fa 3 UD se parte in zona operativa (a 4 UD o più dal nemico); davanti a un terreno impraticabile si ferma al bordo
    const lvRect = (x, y, d) => { let lv = 0; terrain.forEach((t) => { if (counts(t, x, y, d) && x + BW > t.x && x < t.x + t.w && y + d > t.y && y < t.y + t.h) lv = Math.max(lv, LV(t)); }); return lv; };
    const speedOf = (u) => {
      const mv = MOVE[moveKind(u.p)] || MOVE.MI; const dir = SIDE[u.side].dir; const here = terrAt(u);
      if (onRoad(u.x, u.y, u.d) && onRoad(u.x, u.y + dir * mv[0] * BW, u.d)) { const r = (mv[0] + 1) * BW; return u.spCap ? Math.min(r, u.spCap) : r; } // lungo la strada: come in terreno aperto, +1 UD
      let open = mv[0]; if (moveKind(u.p) === "HI" && SIDE[u.side].foe.some((e) => !e.gone) && Math.min(...alive(SIDE[u.side].foe).map((e) => Math.max(0, gap(u, e)))) >= 4 * BW) open = 3;
      const full = Math.max(open, mv[here]) * BW; const ahead = lvRect(u.x, u.y + dir * full, u.d);
      const lv = Math.max(here, ahead); let s = (lv ? mv[lv] : open) * BW;
      if (!s) { // impraticabile più avanti: avanza fino al bordo
        let edge = (mv[here] || open) * BW; terrain.forEach((t) => { if (!(LV(t) >= 1) || mv[LV(t)] || t.t === "road" || !(u.x + BW > t.x && u.x < t.x + t.w)) return;
          const d = dir < 0 ? u.y - (t.y + t.h) : t.y - (u.y + u.d); if (d >= 0) edge = Math.min(edge, d - 0.1); }); s = Math.max(0, edge); }
      if (u.spCap) s = Math.min(s, u.spCap); return s; };
    // nemico più vicino lungo il fronte (preferisce chi è davanti)
    const nearestFoe = (u, filt) => { let best = null, bd = 1e9; alive(SIDE[u.side].foe).forEach((e) => { if (filt && !filt(e)) return; const dx = Math.abs(e.x - u.x), dy = Math.max(0, gap(u, e)); const d = dy + dx * 1.5; if (d < bd) { bd = d; best = e; } }); return best; };
    const engage = (u, e, flank) => {
      if (e.opp && e.opp !== u) { // già impegnato di fronte: chi arriva appoggia o colpisce sul fianco
        if (flank && !e.flanked) { makeReliable(e.side, hesG(e), "attack"); e.flanked = u; u.helpFlank = e; ev("flank", { a: u.id, b: e.id }); }
        else { u.helpSup = e; }
        return;
      }
      makeReliable(e.side, hesG(e), "attack"); u.opp = e; e.opp = u; u.first = e.first = true; u.chg = true; e.chg = false; if (flank) { e.flanked = u; ev("flank", { a: u.id, b: e.id }); } else ev("charge", { a: u.id, b: e.id });
    };
    const evade = (u, from) => { // le truppe leggere sfuggono alla carica (pag. 46)
      const x0 = u.x, y0 = u.y; const back = speedOf(u) * 0.8; u.y = clamp(u.y - SIDE[u.side].dir * back, 0, H - u.d); settle(u, x0, y0); ev("evade", { a: u.id, b: from.id });
    };
    const corpsDone = new Set();
    const rout = (u, by) => { // unità eliminata (nel regolamento non c'è rotta)
      if (u.gone) return; u.gone = true; u.coh = 0; ev("rout", { a: u.id, b: by ? by.id : null });
      ALL.forEach((x) => { if (x.opp === u) { x.opp = null; x.first = false; } if (x.helpSup === u) x.helpSup = null; if (x.helpFlank === u) x.helpFlank = null; if (x.flanked === u) x.flanked = false; });
      u.opp = null; u.flanked = false;
      const g = SIDE[u.side].gens.find((g) => g.unit === u && !g.lost); if (g && rnd() < 1 / 3) { g.lost = true; ev("genLost", { a: u.id, c: g.corps }); }
      // il resoconto racconta la «rotta» di un corpo quando ne ha perso più della metà delle unità
      const k = u.side + u.corps; if (!corpsDone.has(k)) { const mine = SIDE[u.side].arr.filter((x) => x.corps === u.corps && !x.p.expendable);
        if (mine.length >= 2 && mine.filter((x) => x.gone).length * 2 > mine.length) { corpsDone.add(k); ev("corpsRout", { s: u.side, c: u.corps }); } }
    };
    // pezzo di terreno favorevole raggiungibile davanti (o accanto) all'unità, non oltre il centro del tavolo nemico
    const terrainFor = (u, far) => { let best = null, bd = 1e9; const sp = speedOf(u);
      terrain.forEach((t) => { if (!goodFor(u, t)) return; const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        const ahead = u.side === "A" ? u.y - cy : cy - (u.y + u.d); if (ahead < -t.h) return; // già superato
        const enemyHalf = u.side === "A" ? cy < H * 0.35 : cy > H * 0.65; if (enemyHalf) return;
        const d = Math.max(0, ahead) + Math.abs(cx - (u.x + BW / 2)) * 0.8; if (d > (far ? sp * 4 : sp * 1.6)) return;
        const pri = d - (t.t === "hill" ? sp : 0); if (pri < bd) { bd = pri; best = t; } });
      return best; };
    const inside = (u, t) => u.x + BW > t.x + 0.5 && u.x < t.x + t.w - 0.5 && u.y + u.d > t.y + 0.5 && u.y < t.y + t.h - 0.5;
    const goInto = (u, t) => { const sp = speedOf(u); const tx = clamp(u.x, t.x, t.x + t.w - BW), ty = clamp(u.y, t.y, t.y + t.h - u.d);
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy); if (d < 0.1) return true; const f = Math.min(1, sp / d); u.x = clamp(u.x + dx * f, 0, W - BW); u.y = clamp(u.y + dy * f, 0, H - u.d); return f >= 1; };
    // difesa: contrattacca chi arriva a portata, altrimenti resta fermo (o entra nel terreno favorevole vicino)
    const holdMove = (u, s, sp, withTerrain) => {
      const dir = SIDE[s].dir;
      const near = alive(SIDE[s].foe).filter((e) => gap(u, e) <= sp * 0.5 && gap(u, e) > -e.d && Math.abs(e.x - u.x) <= BW * 1.25)
        .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
      if (near) { const g1 = gap(u, near); u.y += dir * Math.max(0, g1); u.x += clamp(near.x - u.x, -BW / 2, BW / 2); engage(u, near, !!near.opp && Math.abs(near.x - u.x) >= BW * 0.75); return; }
      if (withTerrain && !terrain.some((t) => goodFor(u, t) && inside(u, t))) { const t = u.tgtT || terrainFor(u, false); if (t) { u.tgtT = t; goInto(u, t); } }
    };

    // difesa di un pezzo di terreno scelto dal giocatore (lettera A, B, C… sul tavolo): il corpo vi si dispone in linea e lo tiene,
    // contrattaccando chi arriva a portata. Chi in quel terreno si disordinerebbe si schiera subito davanti, sul lato verso il nemico.
    const pieceOf = (u) => { const cfg = SIDE[u.side].cfg; const tg = (cfg.orders && cfg.orders.tgt) || cfg.tgt || {}; const i = tg[u.corps]; return i != null && terrain[+i] ? terrain[+i] : null; };
    const defendSpot = (u, t) => {
      if (u.dSpot && u.dSpot.t === t) return u.dSpot;
      const mates = SIDE[u.side].arr.filter((x) => x.corps === u.corps && !x.gone).sort((a, b) => a.x - b.x || a.id - b.id);
      const n = mates.length, i = Math.max(0, mates.indexOf(u)); const span = Math.max(t.w, n * BW); const x0 = t.x + t.w / 2 - span / 2;
      const x = clamp(x0 + (i + 0.5) * span / n - BW / 2, 0, W - BW); const good = goodFor(u, t) && x + BW > t.x + 0.5 && x < t.x + t.w - 0.5;
      const y = u.side === "A" ? (good ? t.y : t.y - u.d) : (good ? t.y + t.h - u.d : t.y + t.h);
      return (u.dSpot = { t, x, y: clamp(y, 0, H - u.d) }); };
    const defendMove = (u, s, sp) => {
      const t = pieceOf(u); if (!t) { holdMove(u, s, sp, true); return; }
      const p = defendSpot(u, t); const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy);
      if (d < 0.3) { holdMove(u, s, sp, false); return; }
      // sulla strada verso il terreno da difendere: carica solo chi gli si para davanti a portata
      const near = alive(SIDE[s].foe).filter((e) => gap(u, e) >= -0.1 && gap(u, e) <= Math.min(sp, Math.abs(dy) + 0.5) && ovl(u, e) > BW * 0.3)[0];
      if (near) { holdMove(u, s, sp, false); return; }
      const f = Math.min(1, sp / d); u.x = clamp(u.x + dx * f, 0, W - BW); u.y = clamp(u.y + dy * f, 0, H - u.d); };
    // terreno che disordina l'unità (accidentato o difficile, se non le è favorevole)
    const badPiece = (u) => terrain.find((t) => LV(t) >= 1 && counts(t, u.x, u.y, u.d) && !goodFor(u, t) && u.x + BW > t.x + 0.3 && u.x < t.x + t.w - 0.3 && u.y + u.d > t.y + 0.3 && u.y < t.y + t.h - 0.3) || null;
    // ci entra solo se il confronto con il nemico che va ad affrontare è nettamente favorevole (almeno 2 punti di fattore)
    const worthIt = (u) => { const e = u.opp || nearestFoe(u, (x) => !x.p.light); if (!e || (!u.opp && gap(u, e) > speedOf(u) * 2)) return false;
      const edge = SIM.cf(u.p, e.p, false) - SIM.cf(e.p, u.p, false) + (e.coh < e.p.coh ? 1 : 0); return edge >= 2; };
    const undoMove = (u, x0, y0, evN) => {
      const e = u.opp; if (e && e.opp === u) { e.opp = null; e.first = false; if (e.flanked === u) e.flanked = false; }
      if (u.helpFlank && u.helpFlank.flanked === u) u.helpFlank.flanked = false;
      u.opp = null; u.first = false; u.chg = false; u.helpFlank = null; u.helpSup = null; u.x = x0; u.y = y0;
      for (let i = events.length - 1; i >= evN; i--) if ((events[i].k === "charge" || events[i].k === "flank") && events[i].a === u.id) events.splice(i, 1); };
    // invece di entrare nel terreno: prosegue diritto se così lo evita, altrimenti lo aggira di lato
    const sidestep = (u, x0, y0, y1, t, sp, charged) => {
      const ok = (x, y) => { const sx = u.x, sy = u.y; u.x = x; u.y = y; const b = badPiece(u); u.x = sx; u.y = sy; return !b; };
      if (!charged && y1 !== y0 && ok(x0, y1)) { u.y = y1; return; }
      const l = t.x - BW - 0.3 - x0, r = t.x + t.w + 0.3 - x0; const opts = [l, r].filter((d) => x0 + d >= 0 && x0 + d <= W - BW).sort((a, b) => Math.abs(a) - Math.abs(b));
      for (const d of opts) { const x = x0 + clamp(d, -sp, sp); if (ok(x, y0)) { u.x = x; return; } } };

    // ---------- niente basette sovrapposte (amiche o nemiche) ----------
    // un'unità che si muove si ferma prima di entrare in un'altra; il contatto (bordi che si toccano) è ammesso
    const IMP = terrain.filter((t) => LV(t) >= 3);
    const hitsAny = (u, x, y) => IMP.some((t) => !(t.t === "river" && onRoad(x, y, u.d)) && x < t.x + t.w - 0.3 && t.x < x + BW - 0.3 && y < t.y + t.h - 0.3 && t.y < y + u.d - 0.3) || ALL.some((o) => o !== u && !o.gone && !o.off && x < o.x + BW - 0.3 && o.x < x + BW - 0.3 && y < o.y + o.d - 0.3 && o.y < y + u.d - 0.3);
    const settle = (u, x0, y0) => { if (!hitsAny(u, u.x, u.y)) return true; const x1 = u.x, y1 = u.y;
      if (hitsAny(u, x0, y0)) return false; // partiva già sovrapposta: resta dov'è (non dovrebbe accadere)
      let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (hitsAny(u, x0 + (x1 - x0) * m, y0 + (y1 - y0) * m)) hi = m; else lo = m; }
      u.x = x0 + (x1 - x0) * lo; u.y = y0 + (y1 - y0) * lo; return false; };
    // unità in imboscata: una sul segnalino, le altre accanto in gruppo, senza sovrapporsi
    AMB.forEach((m) => { const back = m.side === "A" ? 1 : -1;
      m.units.forEach((u, j) => { const cand = [[0, 0], [-BW, 0], [BW, 0], [0, back * (u.d + .2)], [-BW, back * (u.d + .2)], [BW, back * (u.d + .2)], [-2 * BW, 0], [2 * BW, 0]];
        u.x = -99; u.y = -99; for (const [dx, dy] of cand) { const x = clamp(m.x + dx, 0, W - BW), y = clamp(m.y + dy, 0, H - u.d); if (!hitsAny(u, x, y)) { u.x = x; u.y = y; break; } }
        if (u.x < 0) { u.x = clamp(m.x, 0, W - BW); u.y = clamp(m.y, 0, H - u.d); } }); });
    const markerGap = (u, m) => Math.max(Math.max(0, Math.abs(u.x - m.x) - BW), Math.max(0, u.y < m.y ? m.y - (u.y + u.d) : u.y - (m.y + BW)));
    const reveal = (m, how) => { if (m.rev) return; m.rev = true; m.units.forEach((u) => { u.hid = false; }); if (how !== "own" && m.units.length) makeReliable(m.side, hesG(m.units[0]), "ambush"); ev("ambush", { s: m.side, n: m.units.length, how }); };
    // un nemico arriva entro 1 UD da un segnalino: l'imboscata si scopre e chi l'ha scoperta si ferma
    const revealNear = (u) => { let hit = false; AMB.forEach((m) => { if (m.rev) return;
      if (m.side !== u.side && markerGap(u, m) <= BW + .05) { reveal(m, "near"); hit = true; }
      else if (m.side === u.side && !m.units.includes(u) && markerGap(u, m) <= 0) reveal(m, "pass"); }); return hit; }; // un'unità amica che passa sul segnalino lo scopre (p. 39)
    // chi è entro 4 UD da un segnalino nemico non fa il secondo o il terzo movimento
    const nearMarker = (u) => AMB.some((m) => !m.rev && m.side !== u.side && markerGap(u, m) <= 4 * BW);
    // chi l'ha piazzata la scopre quando un nemico è entro 4 UD, per poter agire (pag. 78)
    // ---------- generale alleato o inaffidabile (pag. 80) ----------
    // nel primo turno di ogni esercito: con 1 al dado il corpo è riluttante (non muove, non tira, non recupera, non rivela le sue imboscate,
    // la sua marcia sul fianco non entra). Torna affidabile con 6 al dado dei PC (+1 se il generale in capo spende 2 PC),
    // oppure subito se il nemico gli arriva entro 4 UD, lo attacca o gli tira addosso.
    const hesG = (u) => SIDE[u.side].gens.find((g) => g.corps === u.corps && g.hes);
    const isHes = (u) => !!hesG(u);
    const makeReliable = (s, g, how) => { if (!g || !g.hes) return; g.hes = false; ev("reliable", { s, c: g.corps, how }); };
    const testHesitant = (s) => { if (SIDE[s].tested) return; SIDE[s].tested = true;
      SIDE[s].gens.forEach((g) => { if (!(g.ally || g.unreliable) || g.lost) return; const d = 1 + Math.floor(rnd() * 6); if (d === 1) { g.hes = true; ev("hesitant", { s, c: g.corps }); } }); };
    const nearHes = (s) => SIDE[s].gens.forEach((g) => { if (!g.hes) return;
      const mine = SIDE[s].arr.filter((u) => u.corps === g.corps && !u.gone && !u.off && !u.hid);
      if (mine.some((u) => alive(SIDE[s].foe).some((e) => gap2(u, e) <= 4 * BW))) makeReliable(s, g, "near"); });
    const gap2 = (u, e) => Math.max(Math.abs(u.x - e.x) - BW, Math.abs((u.y + u.d / 2) - (e.y + e.d / 2)) - (u.d + e.d) / 2, 0);
    // imboscata dietro un terreno: si rivela appena un nemico la vede (linea di vista non bloccata da bosco, piantagione, villaggio o collina)
    const LOSB = terrain.filter((t) => ["wood", "plant", "village", "hill", "hillS"].includes(t.t));
    const segHit = (x1, y1, x2, y2, r) => { let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
      for (const [p, q] of [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]) {
        if (Math.abs(p) < 1e-9) { if (q <= 0) return false; continue; } const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
      return t1 - t0 > 1e-3; };
    const revealSeen = () => AMB.forEach((m) => { if (m.rev || !m.behind) return; const cx = m.x + BW / 2, cy = m.y + BW / 2;
      if (alive(SIDE[m.side].foe).some((e) => { const fx = e.x + BW / 2, fy = e.side === "A" ? e.y : e.y + e.d; return !LOSB.some((t) => segHit(fx, fy, cx, cy, t)); })) reveal(m, "los"); });
    const revealOwn = (s) => AMB.forEach((m) => { if (!m.rev && m.side === s && !m.units.some(isHes) && alive(SIDE[s].foe).some((e) => markerGap(e, m) <= 4 * BW)) reveal(m, "own"); });
    const touching = (u, e) => { const gx = Math.max(0, Math.abs(u.x - e.x) - BW), gy = Math.max(0, u.y < e.y ? e.y - (u.y + u.d) : u.y - (e.y + e.d)); return gx <= 0.4 && gy <= 0.4; };
    const dropEngage = (u, evN) => { const e = u.opp; if (e && e.opp === u) { e.opp = null; e.first = false; if (e.flanked === u) e.flanked = false; }
      if (u.helpFlank && u.helpFlank.flanked === u) u.helpFlank.flanked = false;
      u.opp = null; u.first = false; u.chg = false; u.helpFlank = null; u.helpSup = null;
      for (let i = events.length - 1; i >= evN; i--) if ((events[i].k === "charge" || events[i].k === "flank") && events[i].a === u.id) events.splice(i, 1); };
    // dopo un passo: chi carica si allinea al nemico (se c'è posto); nessuna sovrapposizione; la mischia vale solo se le basette si toccano
    // ---------- zona di controllo (pag. 35-38, errata 2024) ----------
    // ogni unità controlla la fascia di 1 UD davanti al suo fronte. Non la esercitano accampamento, artiglieria, carri da guerra,
    // chi è in mischia, chi è in un terreno che lo penalizza in combattimento; la fanteria leggera in terreno aperto solo su ciò
    // che può caricare (LI, LH, El, SCh, Art), su tutti se è in un terreno accidentato o difficile e il nemico pure.
    const zocBand = (e) => (e.side === "A" ? { x: e.x, y: e.y - BW, w: BW, h: BW } : { x: e.x, y: e.y + e.d, w: BW, h: BW });
    const inBand = (x, y, d, b) => Math.min(x + BW, b.x + b.w) - Math.max(x, b.x) > 0.05 && Math.min(y + d, b.y + b.h) - Math.max(y, b.y) > 0.05;
    const exertsZoc = (e, u) => { if (e.gone || e.off || e.hid || e.opp || e.flanked || e.p.cat === "Art" || e.p.cat === "WWg") return false;
      const te = terrAt(e); if (SIM.terrPen(e.p, te) < 0) return false;
      if (e.p.cat === "LI") return (te >= 1 && terrAt(u) >= 1) || ["LI", "LH", "El", "SCh", "Art"].includes(u.p.cat);
      return true; };
    // nemico più minaccioso per l'unità nella posizione (x, y): il più vicino tra quelli che la tengono nella loro ZdC
    const threatAt = (u, x, y) => { const sx = u.x, sy = u.y; u.x = x; u.y = y; let best = null, bd = 1e9;
      alive(SIDE[u.side].foe).forEach((e) => { if (!inBand(x, y, u.d, zocBand(e)) || !exertsZoc(e, u)) return; const d = Math.max(0, gap(u, e)) - ovl(u, e) * 0.01; if (d < bd) { bd = d; best = e; } });
      u.x = sx; u.y = sy; return best; };
    // ---------- interpenetrazione (pag. 39) ----------
    const isShot = (p) => p.cat === "LMI" && p.sub === "shot";
    const swordFoot = (p) => !p.mixed && !p.imp && (p.cat === "MI" || p.cat === "HI") && p.sub === "sword";
    const canPass = (u, o) => { if (o.side !== u.side || u.opp || o.opp || o.helpSup || o.helpFlank) return false;
      if (isHes(o) && (SIDE[o.side].gens.find((g) => g.corps === o.corps) || {}).ally) return false; // alleato inaffidabile: non si attraversa
      const a = u.p, b = o.p; if (a.cat === "LI" || b.cat === "LI") return true;
      if ((a.cat === "LH" && b.mounted) || (a.mounted && b.cat === "LH")) return true;
      if (a.cat === "LMI" && b.cat === "LMI") return true;
      if ((swordFoot(a) && isShot(b)) || (isShot(a) && swordFoot(b))) return true;
      return a.foot && (b.cat === "Art" || b.cat === "WWg"); };
    const overAt = (x, y, d, o) => x < o.x + BW - 0.3 && o.x < x + BW - 0.3 && y < o.y + o.d - 0.3 && o.y < y + d - 0.3;
    // il percorso si ferma davanti a un nemico o a un amico che non si può attraversare
    const pathClip = (u, x0, y0) => { const x1 = u.x, y1 = u.y; if (Math.hypot(x1 - x0, y1 - y0) < 0.05) return;
      const block = (t) => { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        return ALL.some((o) => o !== u && !o.gone && !o.off && overAt(x, y, u.d, o) && !overAt(x0, y0, u.d, o) && !canPass(u, o)); };
      const N = 16; let k = 1; while (k <= N && !block(k / N)) k++; if (k > N) return;
      let lo = (k - 1) / N, hi = k / N; for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (block(m)) hi = m; else lo = m; }
      // bloccata da un amico che non si può attraversare: prova a girargli intorno di lato (se non è in una ZdC nemica)
      if (lo < 0.7 && !u.opp && !threatAt(u, x0, y0)) for (const off of [BW, -BW, 2 * BW, -2 * BW]) { const xa = clamp(x1 + off, 0, W - BW);
        const ok = (t) => { const x = x0 + (xa - x0) * t, y = y0 + (y1 - y0) * t; return !ALL.some((o) => o !== u && !o.gone && !o.off && overAt(x, y, u.d, o) && !overAt(x0, y0, u.d, o) && !canPass(u, o)); };
        let free = true; for (let j = 1; j <= N && free; j++) free = ok(j / N); if (free && !hitsAny(u, xa, y1) && !threatAt(u, xa, y1)) { u.x = xa; u.y = y1; return; } }
      u.x = x0 + (x1 - x0) * lo; u.y = y0 + (y1 - y0) * lo; };
    // nella ZdC del nemico più minaccioso: si può solo restare, caricarlo o avvicinarsi allineandosi (niente scivolare di lato
    // o allontanarsi); chi entra in una ZdC prosegue diritto. Le truppe leggere ne escono evadendo.
    const zocFix = (u, x0, y0, evN) => { if (u.p.light) return;
      const z = threatAt(u, x0, y0);
      if (z) {
        const tgt = u.opp || u.helpFlank || u.helpSup;
        if (tgt && tgt !== z && !(z.opp || z.flanked)) { undoMove(u, x0, y0, evN); ev("zoc", { a: u.id, b: z.id });
          const g0 = gap(u, z); if (g0 >= 0 && g0 <= speedOf(u) && ovl(u, z) > 0.05) { u.y += SIDE[u.side].dir * g0; if (!hitsAny(u, z.x, u.y)) u.x = z.x; if (!hitsAny(u, u.x, u.y)) engage(u, z, false); else { u.x = x0; u.y = y0; } }
          return; }
        if (!tgt) { if (Math.abs(u.x - z.x) > Math.abs(x0 - z.x) + 0.05) u.x = x0; // non meno allineata di prima
          const sx = u.x, sy = u.y; u.x = x0; u.y = y0; const g0 = gap(u, z); u.x = sx; u.y = sy; if (gap(u, z) > g0 + 0.05) u.y = y0; } // non più lontana dal fronte nemico
        return; }
      // entra in una ZdC durante il movimento: da lì prosegue diritto
      const x1 = u.x, y1 = u.y; if (Math.abs(x1 - x0) < 0.05) return; const N = 12; let k = 1;
      while (k <= N && !threatAt(u, x0 + (x1 - x0) * k / N, y0 + (y1 - y0) * k / N)) k++; if (k > N) return;
      const e = threatAt(u, x0 + (x1 - x0) * k / N, y0 + (y1 - y0) * k / N); const tgt = u.opp || u.helpFlank || u.helpSup;
      if (tgt === e) return; u.x = x0 + (x1 - x0) * (k - 1) / N; if (tgt && !touching(u, tgt)) dropEngage(u, evN); };
    const fixUp = (u, x0, y0, evN, sp) => {
      const fresh = events.slice(evN).some((e) => (e.k === "charge" || e.k === "flank") && e.a === u.id) || ((u.helpSup || u.helpFlank) && !u.opp);
      const e = u.opp; if (fresh && e && e.opp === u && !e.flanked && Math.abs(e.x - u.x) > 0.05 && !hitsAny(u, e.x, u.y)) u.x = e.x; // si conforma
      if (!fresh && sp != null) { const d = Math.hypot(u.x - x0, u.y - y0); if (d > sp + 0.05) { const f = sp / d; u.x = x0 + (u.x - x0) * f; u.y = y0 + (u.y - y0) * f; } } // distanza di movimento
      zocFix(u, x0, y0, evN); pathClip(u, x0, y0);
      settle(u, x0, y0);
      if (fresh) { const t = u.opp || u.helpSup || u.helpFlank; if (t && !touching(u, t)) dropEngage(u, evN); } };

    // ---------- marcia sul fianco (pag. 79-80) ----------
    // ogni fase di movimento si tira 1D6: 6 al primo tentativo, 5-6 ai successivi (+1 se solo cavalleria leggera) = arriva nel turno dopo;
    // all'arrivo entra dal bordo laterale con un movimento perpendicolare (anche una carica); i nemici entro 4 UD fuggono
    // (perdono 1 punto coesione se non possono), artiglieria e carri da guerra sono eliminati. Chi non trova posto è perso
    const flankStep = (s) => { const f = FM[s]; if (!f || f.arrived) return;
      if (SIDE[s].gens.some((g) => g.corps === f.ci && g.hes)) return; // corpo riluttante: deve prima tornare affidabile
      if (!f.due) { const r = 1 + Math.floor(rnd() * 6) + (f.onlyLH ? 1 : 0); const need = f.tries ? 5 : 6; f.tries++;
        if (r >= need) { f.due = phase + 1; ev("fmRoll", { s, r, ok: 1, side: f.side }); } else ev("fmRoll", { s, r, ok: 0 }); return; }
      if (phase < f.due) return; f.arrived = true;
      const us = SIDE[s].arr.filter((u) => u.off); const left = f.edge === "L", dirIn = left ? 1 : -1; const xe = left ? 0 : W - BW;
      // dove entrare: all'altezza della linea nemica (respinta: entro 5 UD dal proprio bordo lungo)
      const foes = alive(SIDE[s].foe); const ownY = s === "A" ? H - 12 : 12;
      // entra all'altezza del nemico più vicino a quel bordo laterale (meglio se non è già in mischia)
      const nearE = foes.slice().sort((a, b) => (left ? a.x - b.x : b.x - a.x) + (a.opp ? 20 : 0) - (b.opp ? 20 : 0))[0];
      const yT = f.repelled || !nearE ? ownY : nearE.y + nearE.d / 2;
      const placed = [];
      us.forEach((u) => { u.off = false; let ok = false;
        for (let col = 0; col < 3 && !ok; col++) for (let k = 0; k < 24 && !ok; k++) { const dy = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (u.d + .2);
          const x = xe + dirIn * col * (BW + .2), y = clamp(yT - u.d / 2 + dy, 0, H - u.d);
          if (f.repelled && (s === "A" ? y < H - 20 : y + u.d > 20)) continue;
          if (!hitsAny(u, x, y)) { u.x = x; u.y = y; ok = true; } }
        if (ok) placed.push(u); else { u.gone = true; u.fmLost = true; ev("fmLost", { a: u.id }); } });
      SIDE[s].coh += placed.filter((u) => !u.p.expendable).length; ev(f.repelled ? "fmRepelled" : "fmArrive", { s, side: f.side, n: placed.length });
      if (!f.repelled) alive(SIDE[s].foe).forEach((e) => { // panico all'arrivo
        const near = placed.some((u) => Math.max(0, Math.abs(e.x - u.x) - BW) <= 16 && Math.max(0, e.y > u.y ? e.y - (u.y + u.d) : u.y - (e.y + e.d)) <= 16); if (!near) return;
        if (e.p.cat === "Art" || moveKind(e.p) === "WWg") { rout(e, null); ev("fmPanic", { a: e.id, how: "lost" }); return; }
        if (e.opp || ALL.some((x) => x.helpSup === e || x.opp && x.opp.opp === e && x === e)) return; // in mischia: continua a combattere
        const x0 = e.x, y0 = e.y, want = speedOf(e) || BW; e.x = clamp(e.x + dirIn * want, 0, W - BW); settle(e, x0, y0);
        if (Math.abs(e.x - x0) < want / 2) { e.coh -= 1; ev("fmPanic", { a: e.id, how: "coh" }); if (e.coh <= 0) rout(e, null); } else ev("fmPanic", { a: e.id, how: "evade" }); });
      // primo movimento perpendicolare al bordo: avanzata diritta o carica sul primo nemico che incontra
      placed.forEach((u) => { if (u.gone) return; u.moves = 0; const sp = speedOf(u) || BW; const x0 = u.x, y0 = u.y;
        const tgt = f.repelled ? null : alive(SIDE[s].foe).filter((e) => Math.min(u.y + u.d, e.y + e.d) - Math.max(u.y, e.y) > .3 && (e.x - u.x) * dirIn > 0 && Math.abs(e.x - u.x) - BW <= sp)
          .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
        if (tgt) { u.x = tgt.x - dirIn * BW; settle(u, x0, y0); if (touching(u, tgt)) engage(u, tgt, true); }
        else { u.x = clamp(u.x + dirIn * sp, 0, W - BW); settle(u, x0, y0); } }); };

    // ---------- punti comando (pag. 25-28) ----------
    // ogni corpo, quando si attiva, tira 1D6 + valore del generale, diviso 2 per eccesso = PC. Ogni PC muove un'unità o un gruppo
    // (unità affiancate dello stesso tipo, montate o a piedi); +1 PC se il gruppo è fuori dal raggio di comando (4/6/8 UD, doppio
    // per le truppe leggere) o se il generale è perso. Il generale ha 1 PC gratuito per il gruppo della sua unità. Lontano dal
    // nemico (più di 4 UD) un gruppo può ricevere fino a 3 ordini. Chi non riceve ordini resta fermo: può solo caricare
    // spontaneamente un nemico entro 1 UD davanti (gratis), e le truppe impetuose caricano da sole chi è a portata.
    const CMD_R = [4, 6, 8, 8];
    const dist = (a, b) => Math.hypot(Math.max(0, Math.abs(a.x - b.x) - BW), Math.max(0, Math.abs(a.y - b.y) - Math.max(a.d, b.d)));
    const minGapFoe = (u, s) => Math.min(1e9, ...alive(SIDE[s].foe).map((e) => Math.max(0, gap(u, e)) + Math.max(0, Math.abs(e.x - u.x) - BW)));
    const groupsOf = (us) => { const par = us.map((_, i) => i); const f = (i) => (par[i] === i ? i : (par[i] = f(par[i])));
      for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const a = us[i], b = us[j];
        if (!!a.p.mounted !== !!b.p.mounted) continue;
        const side = Math.abs(a.y - b.y) < 1.5 && Math.abs(a.x - b.x) <= BW + 0.8; // affiancate
        const col = Math.abs(a.x - b.x) < 0.8 && Math.min(Math.abs(a.y + a.d - b.y), Math.abs(b.y + b.d - a.y)) <= 1; // in colonna, una dietro l'altra
        if (side || col) par[f(i)] = f(j); }
      const m = {}; us.forEach((u, i) => (m[f(i)] = m[f(i)] || []).push(u)); return Object.values(m); };
    const wantsOrder = (grp) => { const o = orderOf(grp[0]); if (o === "reserve") return false;
      if (o === "hold" || o === "holdT") return grp.some((u) => { const sp = speedOf(u);
        const near = alive(SIDE[u.side].foe).some((e) => gap(u, e) <= sp * 0.5 && gap(u, e) > BW && Math.abs(e.x - u.x) <= BW * 1.25);
        return near || (o === "holdT" || o === "hold") && !terrain.some((t) => goodFor(u, t) && inside(u, t)) && !!terrainFor(u, false); });
      return true; };
    const commandPhase = (s) => {
      SIDE[s].arr.forEach((u) => { u.moves = 0; u.spCap = null; u.grp = null; u.rallied = false; u.sackHold = false;
        if (u.sack && !u.gone) { if (1 + Math.floor(rnd() * 6) >= 4) u.sack = false; else u.sackHold = true; } });
      const corpsIds = [...new Set(alive(SIDE[s].arr).map((u) => u.corps))].sort((a, b) => a - b);
      // corpi riluttanti (anche quello in marcia sul fianco): il generale in capo può spendere 2 PC per dare +1 a uno di loro
      const hesList = SIDE[s].gens.filter((g) => g.hes && !g.lost); let msg = null;
      hesList.forEach((g) => { if (corpsIds.includes(g.corps)) return; // fuori tavolo (marcia sul fianco): tira qui
        const d = 1 + Math.floor(rnd() * 6); if (d >= 6) makeReliable(s, g, "roll"); });
      corpsIds.forEach((ci) => {
        const g = SIDE[s].gens.find((x) => x.corps === ci); const ok = g && !g.lost;
        if (ok && (!g.unit || g.unit.gone)) { const pool = alive(SIDE[s].arr).filter((u) => u.corps === ci); g.unit = pool.find((u) => !u.p.light && !u.p.expendable) || pool[0] || null; }
        let d = 1 + Math.floor(rnd() * 6);
        if (g && g.hes) { if (d + (msg === ci ? 1 : 0) >= 6) { makeReliable(s, g, msg === ci ? "msg" : "roll"); d = 1 + Math.floor(rnd() * 6); } // ritira il dado dei PC
          else { ev("hesStay", { s, c: ci, d }); return; } }
        let pc = Math.ceil((d + (ok ? g.value : 0)) / 2); const pc0 = pc; let freePc = ok && g.unit ? 1 : 0;
        if (ci === 0 && pc >= 3 && hesList.some((h) => h.hes && corpsIds.includes(h.corps))) { pc -= 2; msg = hesList.find((h) => h.hes && corpsIds.includes(h.corps)).corps; ev("messenger", { s, c: msg }); }
        const genMelee = ok && g.unit && g.unit.opp; // generale impegnato in mischia: +1 PC per ogni ordine
        const us = alive(SIDE[s].arr).filter((u) => u.corps === ci && !u.opp && !u.sackHold && !(u.p.cat === "Art" && phase > 1));
        const grps = groupsOf(us);
        const range = (grp) => CMD_R[Math.min(3, ok ? g.value : 0)] * BW * (grp.every((u) => u.p.light) ? 2 : 1);
        const costOf = (grp) => 1 + (!ok || !g.unit || Math.min(...grp.map((u) => dist(u, g.unit))) > range(grp) ? 1 : 0) + (genMelee ? 1 : 0);
        const hasGen = (grp) => ok && g.unit && grp.includes(g.unit);
        const need = grps.filter(wantsOrder).sort((a, b) => (hasGen(b) - hasGen(a)) || (b.length - a.length) || (Math.min(...a.map((u) => minGapFoe(u, s))) - Math.min(...b.map((u) => minGapFoe(u, s)))));
        let moved = 0;
        need.forEach((grp) => { let c = costOf(grp); if (hasGen(grp) && freePc) { c = Math.max(0, c - 1 - (genMelee ? 1 : 0)); freePc = 0; } if (pc < c) return; pc -= c; grp.mv = 1; moved++; });
        // PC avanzati: altri ordini (fino a 3) ai gruppi ancora lontani dal nemico
        need.filter((grp) => grp.mv).forEach((grp) => { while (grp.mv < 3 && grp.every((u) => minGapFoe(u, s) > 4 * BW + speedOf(u) * grp.mv) && pc >= costOf(grp)) { pc -= costOf(grp); grp.mv++; } });
        need.forEach((grp) => { if (!grp.mv) return; const cap = grp.length > 1 ? Math.min(...grp.map((u) => speedOf(u))) : null; grp.forEach((u) => { u.moves = grp.mv; u.spCap = cap; u.grp = grp; }); });
        // recupero (pag. 55): lontano dal nemico 3+ gratis; entro 4 UD 4+ con 1 PC; in mischia 5+ con 2 PC (+1 fuori raggio). Chi recupera non muove.
        alive(SIDE[s].arr).filter((u) => u.corps === ci && u.coh < u.p.coh && u.coh > 0 && u.p.cat !== "El" && !u.p.expendable).forEach((u) => {
          const far = !u.opp && minGapFoe(u, s) > 4 * BW;
          if (far) { if (u.moves) return; u.rallied = true; const r = 1 + Math.floor(rnd() * 6); if (r >= 3) { u.coh += 1; ev("rally", { a: u.id, r }); } return; }
          const c = (u.opp ? 2 : 1) + (!ok || !g.unit || dist(u, g.unit) > CMD_R[Math.min(3, ok ? g.value : 0)] * BW ? 1 : 0);
          if (pc < c || u.moves) return; pc -= c; u.rallied = true; const r = 1 + Math.floor(rnd() * 6); if (r >= (u.opp ? 5 : 4)) { u.coh += 1; ev("rally", { a: u.id, r }); } });
        ev("pc", { s, c: ci, d, n: pc0, g: grps.length, m: moved, left: pc });
      });
    };
    // attacco al campo (pag. 66): quello normale o sacro è preso appena attaccato; quello fortificato non può essere attaccato dai leggeri
    // e cade con 5-6 al dado per fanti ed elefanti, con 6 per i montati. Chi lo prende si ferma a saccheggiarlo.
    const touchCamp = (u, c) => u.x + BW > c.x + 0.5 && u.x < c.x + c.w - 0.5 && (u.side === "A" ? Math.abs(u.y - (c.y + c.d)) <= 0.6 : Math.abs(u.y + u.d - c.y) <= 0.6);
    const assaultCamp = (u, c) => { if (c.taken || u.p.expendable) return; if (c.kind === "fort" && u.p.light) return;
      if (u.side === "A") u.y = c.y + c.d; else u.y = c.y - u.d;
      if (c.kind === "fort") { const r = 1 + Math.floor(rnd() * 6); ev("campAssault", { a: u.id, r }); if (r < (u.p.mounted && u.p.cat !== "El" ? 6 : 5)) return; }
      c.taken = true; c.by = u.id; u.sack = true; ev("campTaken", { a: u.id, s: u.side === "A" ? "B" : "A", kind: c.kind }); };
    // senza ordini: carica spontanea su un nemico entro 1 UD davanti, carica incontrollata delle truppe impetuose a portata
    const spontaneous = (u, s) => { if (u.rallied || u.p.light) return; const dir = SIDE[s].dir; const sp = speedOf(u);
      const reach = u.p.imp && orderOf(u) !== "reserve" ? sp : BW;
      const e = alive(SIDE[s].foe).filter((x) => gap(u, x) >= -0.1 && gap(u, x) <= reach && ovl(u, x) > BW * 0.3).sort((a, b) => gap(u, a) - gap(u, b))[0];
      if (!e) return; u.y += dir * Math.max(0, gap(u, e));
      if (e.p.light && !e.opp && !u.p.light) { const pe = e.p.cat === "LH" ? 0.85 : u.p.mounted ? 0.4 : 0.65; if (rnd() < pe) { evade(e, u); return; } }
      engage(u, e, false); };

    let result = "D", broke = null;
    for (phase = 1; phase <= MAXP; phase++) {
      ALL.forEach((u) => { u.helpSup = null; u.helpFlank = null; });
      // ---------- movimento ----------
      // prima chi ha vinto l'iniziativa (A se opt.initA), poi l'altro
      const sides = opt.initA === false ? ["B", "A"] : ["A", "B"];
      for (const s of sides) {
        testHesitant(s); nearHes(s); nearHes(SIDE[s].foeTag); revealSeen(); revealOwn(s); commandPhase(s); flankStep(s);
        // conformazione delle unità già in mischia che non si erano potute allineare (pag. 50): la fa il giocatore di fase
        alive(SIDE[s].arr).forEach((u) => { const e = u.opp; if (!e || e.opp !== u || e.flanked === u || u.helpFlank) return; if (Math.abs(u.x - e.x) > 0.05 && !hitsAny(u, e.x, u.y)) u.x = e.x; });
        const done = new Set(); const foeCamp = SIDE[SIDE[s].foeTag].camp;
        const campTouch = (u) => { if (foeCamp && !foeCamp.taken && !u.opp && !u.gone && touchCamp(u, foeCamp)) assaultCamp(u, foeCamp); };
        // un passo di una singola unità: ordine del corpo, accampamento, terreno che disordina, distanza, nessuna sovrapposizione
        const stepUnit = (u) => { const x0 = u.x, y0 = u.y, was = badPiece(u), evN = events.length, sp0 = speedOf(u); moveOnce(u, s); const c = inCamp(u);
          if (c) { u.x = x0; u.y = y0; if (c === foeCamp) assaultCamp(u, c); return false; }
          // le truppe che il terreno disordina non ci entrano volentieri: solo con un netto vantaggio sul nemico
          const t = !was && badPiece(u); if (t && !worthIt(u)) { const y1 = u.y, charged = !!u.opp; undoMove(u, x0, y0, evN); sidestep(u, x0, y0, y1, t, sp0, charged); ev("avoid", { a: u.id, t: t.t }); }
          fixUp(u, x0, y0, evN, sp0); if (revealNear(u)) return false; return true; };
        // gruppo (unità affiancate o in colonna che hanno ricevuto lo stesso ordine): lontano dal nemico si muove in blocco,
        // con lo stesso spostamento per tutti e alla velocità del più lento; vicino al nemico ognuno carica per conto suo
        const groupMove = (grp) => { const n = Math.max(...grp.map((m) => m.moves));
          for (let k = 0; k < n; k++) { const live = grp.filter((m) => !m.gone && !m.opp && !m.sackHold); if (!live.length) return;
            if (k > 0 && live.some(nearMarker)) return;
            const near = live.some((m) => minGapFoe(m, s) <= speedOf(m) + BW * 1.5);
            if (near) { live.forEach((m) => { if (!m.opp && !m.gone) stepUnit(m); }); continue; }
            const byX = [...live].sort((a, b) => a.x - b.x); const L = byX[Math.floor((byX.length - 1) / 2)];
            const lx = L.x, ly = L.y; moveOnce(L, s); let dx = L.x - lx, dy = L.y - ly; L.x = lx; L.y = ly;
            const cap = Math.min(...live.map((m) => speedOf(m))); const d = Math.hypot(dx, dy); if (d > cap && d > 0) { dx *= cap / d; dy *= cap / d; }
            if (Math.hypot(dx, dy) < 0.05) continue;
            live.sort((a, b) => (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy)).forEach((m) => { // prima chi sta davanti nella direzione di marcia
              const x0 = m.x, y0 = m.y, was = badPiece(m); m.x = clamp(m.x + dx, 0, W - BW); m.y = clamp(m.y + dy, 0, H - m.d);
              const c = inCamp(m); if (c) { m.x = x0; m.y = y0; if (c === foeCamp) assaultCamp(m, c); return; }
              const t = !was && badPiece(m); if (t && !worthIt(m)) { const y1 = m.y; m.x = x0; m.y = y0; sidestep(m, x0, y0, y1, t, speedOf(m), false); ev("avoid", { a: m.id, t: t.t }); }
              pathClip(m, x0, y0); settle(m, x0, y0); revealNear(m); }); } };
        alive(SIDE[s].arr).forEach((u) => {
          if (done.has(u) || u.opp || u.p.cat === "Art" && phase > 1) return;
          if (u.sackHold) return; // sta saccheggiando il campo
          if (!u.moves) { const x0 = u.x, y0 = u.y, evN = events.length; spontaneous(u, s); if (u.x !== x0 || u.y !== y0) fixUp(u, x0, y0, evN, null); return; }
          const grp = (u.grp || []).filter((m) => !m.gone && !m.opp && !m.sackHold && m.moves && !done.has(m) && !(m.p.cat === "Art" && phase > 1));
          if (grp.length > 1) { grp.forEach((m) => done.add(m)); groupMove(grp); grp.forEach(campTouch); return; }
          done.add(u); for (let k = 0; k < u.moves && !u.opp; k++) { if (k > 0 && nearMarker(u)) break; if (!stepUnit(u)) break; }
          campTouch(u); // a contatto con il campo nemico (davanti) lo attacca anche senza esserci entrato
        });
        SIDE[s].arr.forEach((u) => { u.spCap = null; });
      }
      function moveOnce(u, s) {
        {
          const dir = SIDE[s].dir;
          const o = orderOf(u), sp = speedOf(u);
          if (o === "reserve") return;
          const foe = nearestFoe(u); if (!foe) return;
          const g0 = gap(u, foe);
          if (o === "skirmish") {
            // resta a portata di tiro, ma fuori dalla carica del nemico più vicino (le truppe leggere non cercano la mischia)
            const reach = foe.p.light ? 0 : speedOf(foe) + 1;
            const want = Math.max(BW, ((RANGE[u.p.shoot] || 1) - 0.5) * BW, reach);
            if (g0 > want) { const step = Math.min(sp, g0 - want); u.y += dir * step; u.x += clamp(foe.x - u.x, -sp / 2, sp / 2) * 0.5; }
            else if (g0 < want - 1 && !foe.p.light) { const back = Math.min(sp, want - g0); u.y = clamp(u.y - dir * back, 0, H - u.d); }
            return;
          }
          if (o === "hold" || o === "holdT") { holdMove(u, s, sp, true); return; }
          if (o === "defend") { defendMove(u, s, sp); return; }
          if (o === "cautious") {
            // avanza fino a un terreno favorevole (meglio una collina) e da lì difende; senza terreno si ferma a metà tavolo.
            // Attacca solo se il nemico vicino è già indebolito o se il confronto gli è favorevole.
            const e = nearestFoe(u, (x) => !x.p.light);
            if (e && gap(u, e) <= sp) { const edge = SIM.cf(u.p, e.p, true) + SIM.firstTurn(u.p, e.p, 0) - SIM.cf(e.p, u.p, true) - SIM.firstTurn(e.p, u.p, 0) + (e.coh < e.p.coh ? 1 : 0);
              if (edge >= 1.5 && ovl(u, e) > BW * 0.3) { u.y += dir * Math.max(0, gap(u, e)); engage(u, e, false); return; } }
            if (terrain.some((t) => goodFor(u, t) && inside(u, t))) { holdMove(u, s, sp, false); return; }
            const t = u.tgtT || terrainFor(u, true); if (t) { u.tgtT = t; goInto(u, t); return; }
            const stop = u.side === "A" ? H / 2 + 6 - u.y : u.y + u.d - (H / 2 - 6); // fino a poco prima del centro
            if (stop > 0.5 && (!e || gap(u, e) > speedOf(e) + 2)) u.y += dir * Math.min(sp, stop); else holdMove(u, s, sp, false);
            return;
          }
          if (o === "pin") {
            // impegno: si porta appena fuori dalla carica del nemico, tira se può e contrattacca chi lo carica
            const e = nearestFoe(u); if (!e) return; const reach = speedOf(e) + 1.5; const g1 = gap(u, e);
            if (g1 > reach + 0.5) u.y += dir * Math.min(sp, g1 - reach); else holdMove(u, s, sp, false);
            u.x += clamp(e.x - u.x, -sp / 4, sp / 4); u.x = clamp(u.x, 0, W - BW);
            return;
          }
          if (o === "feint") {
            // finta ritirata: si avvicina fino a provocare il nemico (entro la sua carica), poi ripiega due volte per attirarlo fuori
            // posizione; dopo aver ripiegato, o se il nemico che lo insegue è rimasto isolato o disordinato, contrattacca
            u.fb = u.fb || 0; const reach = speedOf(foe) + 0.5;
            const lured = alive(SIDE[s].foe).filter((e) => !e.opp && gap(u, e) <= reach && Math.abs(e.x - u.x) <= BW * 2);
            if (u.fb >= 2 && lured.length) { const t = lured.sort((a, b) => (a.coh < a.p.coh ? -1 : 0) - (b.coh < b.p.coh ? -1 : 0) || gap(u, a) - gap(u, b))[0];
              const gt = gap(u, t); u.x = clamp(u.x + clamp(t.x - u.x, -sp / 2, sp / 2), 0, W - BW); if (gt <= sp && ovl(u, t) > BW * 0.3) { u.y += dir * Math.max(0, gt); engage(u, t, false); } return; }
            if (lured.length && u.fb < 2) { u.fb++; ev("feint", { a: u.id }); u.y = clamp(u.y - dir * sp, 0, H - u.d); return; }
            if (g0 > reach + 0.3) u.y += dir * Math.min(sp, g0 - reach + 0.2); // si porta appena dentro la portata della carica nemica
            u.x = clamp(u.x + clamp(foe.x - u.x, -sp / 3, sp / 3), 0, W - BW);
            return;
          }
          if (o === "shootback") {
            // tiro e ripiegamento: i tiratori restano alla loro gittata e fuori dalla carica nemica; se il nemico si avvicina indietreggiano.
            // Caricano solo un nemico già disordinato contro cui il confronto non è sfavorevole.
            const reach = foe.p.light ? BW : speedOf(foe) + 1; const rg = ((RANGE[u.p.shoot] || 1) - 0.3) * BW;
            if (foe.coh < foe.p.coh && g0 <= sp && ovl(u, foe) > BW * 0.3 && SIM.cf(u.p, foe.p, true) >= SIM.cf(foe.p, u.p, true) - 1) { u.y += dir * Math.max(0, g0); engage(u, foe, false); return; }
            const want = Math.max(reach, Math.min(rg, reach + BW)); // il più vicino possibile per tirare, ma fuori dalla sua carica
            if (g0 > want + 0.3) u.y += dir * Math.min(sp, g0 - want);
            else if (g0 < want - 0.3) u.y = clamp(u.y - dir * Math.min(sp, want - g0), 0, H - u.d);
            u.x = clamp(u.x + clamp(foe.x - u.x, -sp / 3, sp / 3), 0, W - BW);
            return;
          }
          if (o === "obliqueL" || o === "obliqueR") {
            // ordine obliquo: l'ala indicata avanza per prima, le altre unità partono una dopo l'altra (l'ultima resta indietro: fianco rifiutato)
            const mine = alive(SIDE[s].arr).filter((x) => x.corps === u.corps && !x.p.light).sort((a, b) => a.x - b.x);
            const leftFirst = (o === "obliqueL") === (s === "A"); const i = mine.indexOf(u); const n = Math.max(1, mine.length - 1);
            const r = i < 0 ? 0 : (leftFirst ? i : mine.length - 1 - i) / n; // 0 = ala di testa, 1 = ala rifiutata
            if (phase < 1 + Math.round(r * 4)) { holdMove(u, s, sp, false); return; }
          }
          if (o === "camp") {
            // presa del campo: punta all'accampamento nemico evitando di fermarsi a combattere; lo attacca appena ci arriva
            const c = SIDE[SIDE[s].foeTag].camp;
            if (c && !c.taken && !(c.kind === "fort" && u.p.light)) {
              // diritto verso il fronte del campo (spostamento in diagonale con tutta la capacità di movimento)
              const tx = clamp(clamp(u.x, c.x - BW + 1, c.x + c.w - 1), 0, W - BW), ty = s === "A" ? c.y + c.d : c.y - u.d;
              const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy); const f = d > 0 ? Math.min(1, sp / d) : 0;
              u.x = clamp(u.x + dx * f, 0, W - BW); u.y = clamp(u.y + dy * f, 0, H - u.d);
              if (touchCamp(u, c)) assaultCamp(u, c); return;
            }
          }
          if ((o === "flankL" || o === "flankR") && !u.flankDone) {
            // sposta il corpo verso il bordo indicato, poi piega verso l'interno sul fianco della linea nemica
            const left = o === "flankL"; const toward = (s === "A") === left ? -1 : 1; // sinistra di A = x minori; per B è il contrario
            const foes = alive(SIDE[s].foe).filter((e) => !e.p.light); const edgeX = foes.length ? (toward < 0 ? Math.min(...foes.map((e) => e.x)) : Math.max(...foes.map((e) => e.x))) : u.x;
            const beyond = toward < 0 ? u.x + BW <= edgeX : u.x >= edgeX + BW;
            if (!beyond) { const lat = Math.min(sp * 0.7, Math.abs((toward < 0 ? edgeX - BW - 1 : edgeX + BW + 1) - u.x)); u.x = clamp(u.x + toward * lat, 0, W - BW); u.y += dir * sp * 0.3; }
            else {
              const tgt = nearestFoe(u, (e) => !e.p.light); if (!tgt) return;
              const gg = gap(u, tgt);
              if (gg > -tgt.d) u.y += dir * Math.min(sp, gg + tgt.d * 0.5); // arriva all'altezza del bersaglio
              u.x += clamp(tgt.x - u.x, -sp, sp);
              if (Math.abs(tgt.x - u.x) <= BW + 0.5 && gap(u, tgt) <= tgt.d) { u.flankDone = true; engage(u, tgt, tgt.opp ? true : rnd() < 0.7); }
            }
            return;
          }
          // attacco: avanza verso il nemico più vicino e carica se lo raggiunge
          const post = SIDE[s].cfg.posture || "balanced";
          // bersaglio: il nemico libero più vicino (le linee si accoppiano unità contro unità); se sono tutti impegnati, il più vicino
          const okT = (e) => !(u.p.cat === "El" && e.p.light);
          // attacco al punto debole: cerca le unità più fragili (disordinate, mediocri, leggere, di un corpo già provato) entro una certa distanza
          const weakScore = (e) => { const d = Math.max(0, gap(u, e)) + Math.abs(e.x - u.x) * 0.7; const corpsLoss = alive(SIDE[s].foe).filter((x) => x.corps === e.corps).length < SIDE[s].foe.filter((x) => x.corps === e.corps).length;
            return d - (e.coh < e.p.coh ? 14 : 0) - (e.p.q === "M" ? 10 : 0) - (e.p.light ? 6 : 0) - (corpsLoss ? 5 : 0) + (e.p.q === "E" ? 8 : 0) - (e.opp ? 4 : 0); };
          const target = o === "weak" ? (u.tgtW && !u.tgtW.gone ? u.tgtW : (u.tgtW = alive(SIDE[s].foe).filter(okT).sort((a, b) => weakScore(a) - weakScore(b))[0]))
            : nearestFoe(u, (e) => okT(e) && !e.opp) || nearestFoe(u, okT);
          if (!target) return; const gt = gap(u, target);
          // prudente: non carica un nemico contro cui parte svantaggiato, lo aspetta
          if (post === "cautious" && gt <= sp && !target.p.light) { const edge = SIM.cf(u.p, target.p, true) + SIM.firstTurn(u.p, target.p, 0) - SIM.cf(target.p, u.p, true) - SIM.firstTurn(target.p, u.p, 0); if (edge < 0) { u.y += dir * Math.max(0, gt - sp - 1); return; } }
          // aggressivo: se il bersaglio è già impegnato di fronte, lo aggira e lo colpisce sul fianco
          if (post === "aggressive" && target.opp && gt <= sp && !u.p.light) { u.y += dir * Math.max(0, gt); u.x = clamp(target.x + (u.x < target.x ? -BW : BW), 0, W - BW); engage(u, target, true); return; }
          const lat = clamp(target.x - u.x, -sp * (o === "weak" ? 0.8 : 0.5), sp * (o === "weak" ? 0.8 : 0.5)); u.x = clamp(u.x + lat, 0, W - BW);
          if (o === "weak" && target.opp && gt <= sp && !u.p.light && Math.abs(target.x - u.x) > BW * 0.6) { u.y += dir * Math.max(0, gt); engage(u, target, true); return; } // già impegnato: lo prende sul fianco
          if (gt <= sp && ovl(u, target) > BW * 0.3) {
            u.y += dir * Math.max(0, gt);
            if (target.p.light && !target.opp && !u.p.light) { // le truppe leggere evitano lo scontro (LH quasi sempre, LI spesso)
              const p = target.p.cat === "LH" ? 0.85 : u.p.mounted ? 0.4 : 0.65; if (rnd() < p) { evade(target, u); return; } }
            // i montati non impetuosi evitano una mischia sfavorevole contro fanti, se possono tirare (come nel simulatore)
            engage(u, target, false);
          } else u.y += dir * Math.min(sp, Math.max(0, gt - 0.5));
          u.y = clamp(u.y, 0, H - u.d);
        }
      }
      // ---------- niente basette amiche una sopra l'altra: chi è libero si sposta di lato ----------
      for (const s of ["A", "B"]) { const arr = alive(SIDE[s].arr);
        for (let it = 0; it < 3; it++) for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i], b = arr[j]; const ox = ovl(a, b); if (ox <= 0.3 || Math.abs(a.y - b.y) >= (a.d + b.d) / 2) continue;
          const mv = a.opp && b.opp ? null : a.opp ? b : b.opp ? a : (a.x <= b.x ? b : a); if (!mv) continue;
          const other = mv === a ? b : a; const dirx = mv.x >= other.x ? 1 : -1;
          let nx = mv.x + dirx * ox; if (nx < 0 || nx > W - BW) nx = mv.x - dirx * (BW + ox); nx = clamp(nx, 0, W - BW); if (!hitsAny(mv, nx, mv.y)) mv.x = nx;
        } }
      // ---------- tiro ----------
      const hits = new Set();
      for (const s of ["A", "B"]) alive(SIDE[s].arr).forEach((u) => {
        if (!u.p.shoot || u.opp || u.helpSup || u.helpFlank || isHes(u)) return;
        const r = (RANGE[u.p.shoot] || 2) * BW;
        const tg = alive(SIDE[s].foe).filter((e) => !e.opp && gap(u, e) <= r && gap(u, e) >= 0 && Math.abs(e.x - u.x) <= r);
        if (!tg.length) return; tg.sort((a, b) => gap(u, a) + Math.abs(a.x - u.x) - gap(u, b) - Math.abs(b.x - u.x));
        const t = tg[0]; makeReliable(t.side, hesG(t), "shot"); const h = SIM.shoot(u, t, rnd, 0); const sr = SIM.shoot.last || {};
        const hit = h && !hits.has(t.id); if (hit) { hits.add(t.id); t.coh -= 1; }
        ev("shot", { a: u.id, b: t.id, hit: hit ? 1 : 0, dS: sr.dS, dT: sr.dT, r: sr.r, d: sr.d });
      });
      ALL.forEach((u) => { if (!u.gone && u.coh <= 0) rout(u, null); });
      // ---------- mischia ----------
      const seen = new Set(); const fights = [];
      ALL.forEach((u) => { if (!u.gone && u.opp && !seen.has(u.id)) { seen.add(u.id); seen.add(u.opp.id); fights.push(u.side === "A" ? [u, u.opp] : [u.opp, u]); } });
      fights.forEach(([a, b]) => {
        // appoggio: unità amiche affiancate che aiutano contro lo stesso nemico, o subito dietro (al massimo 2)
        // appoggi (pag. 60), al massimo uno per lato e tre in tutto:
        // semplice +1 = unità amica non in mischia affiancata in linea (fronti allineati) o a contatto con il fianco del nemico;
        // di mischia 1 + fattore = unità con il fronte sul fianco del nemico (qui: chi lo attacca sul fianco senza esserne l'avversario principale)
        const supOf = (x) => { const e = x.opp; if (!e) return 0; const L = { l: 0, r: 0 }; const put = (side, v) => { L[side] = Math.max(L[side], v); };
          alive(SIDE[x.side].arr).forEach((h) => { if (h === x || h.opp) return;
            if (Math.abs(front(h) - front(x)) < 1 && Math.abs(Math.abs(h.x - x.x) - BW) < 0.8) put(h.x < x.x ? "l" : "r", 1); // affiancata in linea
            if (h.helpSup === e) put(h.x < x.x ? "l" : "r", 1);
            if (h.helpFlank === e && e.flanked === h) put(h.x < e.x ? "l" : "r", 1 + Math.max(0, SIM.cf(h.p, e.p, !terrAt(e)))); });
          return Math.min(3, L.l + L.r); };
        // terreno di ciascuna unità; chi ha caricato un nemico sul bordo di un terreno prende il terreno peggiore (pag. 64)
        const tA = terrAt(a), tB = terrAt(b);
        const genOf = (x) => SIDE[x.side].gens.find((g) => g.unit === x && !g.lost);
        const gA = genOf(a), gB = genOf(b);
        const ctx = { first: a.first, terrA: a.chg ? Math.max(tA, tB) : tA, terrB: b.chg ? Math.max(tA, tB) : tB, supA: supOf(a), supB: supOf(b),
          flankA: !!a.flanked && !a.flanked.p.light, flankB: !!b.flanked && !b.flanked.p.light, noAbilA: !!a.flanked, noAbilB: !!b.flanked, // fattore 0 solo se chi è sul fianco non è leggero
          sitA: b.flanked === a ? 1 : 0, sitB: a.flanked === b ? 1 : 0, // unità principale sul fianco o retro del nemico
          hiA: (onHill(a) && !onHill(b)) || (inGully(b) && !inGully(a)) || (inRiver(b) && !inRiver(a)) ? 1 : 0, hiB: (onHill(b) && !onHill(a)) || (inGully(a) && !inGully(b)) || (inRiver(a) && !inRiver(b)) ? 1 : 0, // altezza
          genA: gA ? 1 : 0, genB: gB ? 1 : 0 }; // il generale aggregato combatte con la sua unità
        const r = SIM.melee(a, b, ctx, rnd);
        // il generale che combatte rischia: se la sua unità perde coesione, con 1 al dado viene ucciso (pag. 28)
        [[gA, r.lossA, a], [gB, r.lossB, b]].forEach(([g, l, x]) => { if (g && l > 0 && 1 + Math.floor(rnd() * 6) === 1) { g.lost = true; ev("genLost", { a: x.id, c: g.corps }); } });
        a.first = b.first = false;
        ev("melee", { a: a.id, b: b.id, la: r.lossA, lb: r.lossB, fl: ctx.flankA ? "A" : ctx.flankB ? "B" : "", ro: r.roll || null,
          mods: { tA: ctx.terrA, tB: ctx.terrB, sA: ctx.supA, sB: ctx.supB, fA: ctx.flankA ? 1 : 0, fB: ctx.flankB ? 1 : 0, sitA: ctx.sitA, sitB: ctx.sitB, hA: ctx.hiA, hB: ctx.hiB, gA: ctx.genA, gB: ctx.genB, first: ctx.first ? 1 : 0, auto: r.auto || "" } });
        a.coh -= r.lossA; b.coh -= r.lossB;
        // nessun arretramento: le unità restano a contatto finché una delle due viene eliminata
      });
      ALL.forEach((u) => { if (!u.gone && u.coh <= 0) rout(u, u.opp); });
      ALL.forEach((u) => { if (u.flanked && (u.flanked.gone || !u.opp)) u.flanked = false; });
      snap();
      // ---------- punto di rottura dell'esercito (sconfitta) ----------
      const brA = lossOf("A") >= SIDE.A.coh, brB = lossOf("B") >= SIDE.B.coh;
      if (brA || brB) { result = brA && brB ? "D" : brA ? "L" : "W"; broke = brA && brB ? "AB" : brA ? "A" : "B"; ev("break", { s: broke }); break; }
    }
    const lossA = lossOf("A"), lossB = lossOf("B");
    // a fine partita senza rotta: vince chi ha inflitto almeno il 25% di perdite in più rispetto al punto di rottura avversario
    if (!broke) { const fa = lossA / SIDE.A.coh, fb = lossB / SIDE.B.coh; result = fb - fa > 0.25 ? "W" : fa - fb > 0.25 ? "L" : "D"; }
    return {
      result, broke, phases: Math.min(phase, MAXP), lossA, lossB, cohA: SIDE.A.coh, cohB: SIDE.B.coh, terrain, W, H, seed: opt.seed || 1,
      units: ALL.map((u) => ({ id: u.id, side: u.side, corps: u.corps, label: u.label, troop: u.troop, type: u.p.type, q: u.p.q, cat: u.p.cat, d: u.d, it: u.it, list: u.list, key: u.key })),
      frames: phases, events, camps: { A: SIDE.A.camp && { x: SIDE.A.camp.x, y: SIDE.A.camp.y, w: SIDE.A.camp.w, d: SIDE.A.camp.d, kind: SIDE.A.camp.kind }, B: SIDE.B.camp && { x: SIDE.B.camp.x, y: SIDE.B.camp.y, w: SIDE.B.camp.w, d: SIDE.B.camp.d, kind: SIDE.B.camp.kind } }, gens: GENS().map((g, i) => ({ side: i < SIDE.A.gens.length ? "A" : "B", corps: g.corps, value: g.value })),
    };
  }

  // punteggio di torneo standard (10 punti a partita): vittoria per rotta 10-0 meno le perdite del vincitore in proporzione,
  // altrimenti in proporzione alle perdite inflitte
  function score(r) {
    const fa = Math.min(1, r.lossA / r.cohA), fb = Math.min(1, r.lossB / r.cohB);
    if (r.broke === "B") return [10 - Math.min(4, Math.floor(fa * 5)), Math.min(4, Math.floor(fa * 5))];
    if (r.broke === "A") return [Math.min(4, Math.floor(fb * 5)), 10 - Math.min(4, Math.floor(fb * 5))];
    const a = clamp(Math.round(5 + (fb - fa) * 5), 1, 9); return [a, 10 - a];
  }

  const api = { play, score, makeTerrain, autoDeploy, goodFor, ORDERS, POSTURES, REGION_PIECES, REGION_TABLE, SIZE, TERR_LEVEL, LV, MOVE, dismountOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_BATTLE = api;
})(typeof window !== "undefined" ? window : globalThis);
