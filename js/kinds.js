/* Tipologie di truppa e di esercito per le statistiche dei giocatori.
   unitGroup(type)  → gruppo della truppa (cavalleria leggera, fanteria pesante…)
   armyMix(L)       → composizione tipica della lista (quote per gruppo, dai min/max di ogni voce)
   armyKind(L)      → tipologia dell'esercito stimata dalla lista (steppa, cavalleria d'urto, fanteria pesante…) */
(function (root) {
  const GROUPS = ["lh", "cv", "kn", "ch", "el", "hi", "mi", "lv", "sh", "li", "art"];
  function unitGroup(t) {
    t = String(t || "");
    if (/^Light (cavalry|camelry)/.test(t)) return "lh";
    if (/War wagon|artillery/i.test(t)) return "art";
    if (/chariot/i.test(t)) return "ch";
    if (/^Elephant/.test(t)) return "el";
    if (/knight/i.test(t) && !/on foot/i.test(t)) return "kn";
    if (/cavalry|camelry|Cataphract/.test(t)) return "cv";
    if (/^Light infantry/.test(t)) return "li";
    if (/^½ Heavy/.test(t)) return "hi";
    if (/^½ Medium/.test(t)) return "sh";
    if (/Heavy spearmen|Pikemen|Heavy swordsmen|Knight on foot/.test(t)) return "hi";
    if (/Bowmen|Crossbowmen|Longbowmen|Handgunner/.test(t)) return "sh";
    if (/Levy/.test(t)) return "lv";
    if (/Medium (swordsmen|spearmen)|Javelinmen/.test(t)) return "mi";
    return null;
  }
  const MIX = {};
  function armyMix(L) {
    if (!L) return null; if (MIX[L.id]) return MIX[L.id];
    const g = {}; let tot = 0; const ex = { bowcav: 0, shock: 0, impfoot: 0 };
    (L.sections || []).forEach((S) => (S.slots || []).forEach((sl) => {
      const items = (sl.items || []).filter((i) => i.type && unitGroup(i.type)); if (!items.length) return;
      const mn = typeof sl.min === "number" ? sl.min : 0, mx = typeof sl.max === "number" ? sl.max : mn;
      let w = (mn + mx) / 2 * (S.optional ? 0.5 : 1); if (!w) return;
      items.forEach((i) => {
        const k = unitGroup(i.type), v = w / items.length; g[k] = (g[k] || 0) + v; tot += v;
        if (/(cavalry|camelry) bow/.test(i.type) || k === "lh") ex.bowcav += v;
        if (k === "kn" || /Cataphract|cavalry impact|Heavy cavalry impetuous/.test(i.type)) ex.shock += v;
        if ((k === "mi" || k === "hi") && /impetuous|impact|2HW/.test(i.type)) ex.impfoot += v;
      });
    }));
    const r = {}; GROUPS.forEach((k) => (r[k] = tot ? (g[k] || 0) / tot : 0));
    r._bowcav = tot ? ex.bowcav / tot : 0; r._shock = tot ? ex.shock / tot : 0; r._impfoot = tot ? ex.impfoot / tot : 0;
    return (MIX[L.id] = r);
  }
  const KINDS = ["steppe", "shock", "elephants", "chariots", "mounted", "heavyfoot", "warband", "shooters", "skirmish", "combined", "foot"];
  function armyKind(L) {
    const m = armyMix(L); if (!m) return "foot";
    const mounted = m.lh + m.cv + m.kn + m.ch + m.el;
    if (m._bowcav >= 0.45) return "steppe";
    if (m._shock >= 0.25 && mounted >= 0.4) return "shock";
    if (m.el >= 0.12) return "elephants";
    if (m.ch >= 0.2) return "chariots";
    if (mounted >= 0.5) return "mounted";
    if (m._impfoot >= 0.3) return "warband";
    if (m.hi >= 0.35) return "heavyfoot";
    if (m.sh >= 0.25) return "shooters";
    if (m.li + m.lh >= 0.4) return "skirmish";
    return mounted >= 0.3 ? "combined" : "foot";
  }
  const api = { GROUPS, KINDS, unitGroup, armyMix, armyKind };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ADLG_KIND = api;
})(typeof window !== "undefined" ? window : globalThis);
