// Seconda guerra punica (218–202 a.C.): Roma contro Cartagine. [id, nome, lon, lat, terreno, padrone, città, fango, nome città, ricca, porto]
export const N = [
  ["roma", "Roma", 12.48, 41.9, "plain", "R", 1, 0, "Roma", 0, 1], ["capua", "Capua", 14.25, 41.08, "plain", "R", 1, 0, "Capua", 1, 0], ["neap", "Neapolis", 14.25, 40.84, "hill", "R", 1, 0, "Neapolis", 0, 1],
  ["benev", "Beneventum", 14.78, 41.13, "mountain", "R", 1, 0, "Beneventum", 0, 0], ["cannae", "Cannae", 16.13, 41.3, "plain", "R", 1, 0, "Cannae", 0, 0], ["arret", "Arretium", 11.88, 43.46, "hill", "R", 1, 0, "Arretium", 0, 0],
  ["perus", "Perusia", 12.39, 43.11, "hill", "R", 1, 0, "Perusia", 0, 0], ["pisae", "Pisae", 10.4, 43.72, "plain", "R", 1, 0, "Pisae", 0, 1], ["arim", "Ariminum", 12.57, 44.06, "plain", "R", 1, 0, "Ariminum", 0, 1],
  ["taren", "Tarentum", 17.24, 40.47, "plain", "R", 1, 0, "Tarentum", 1, 1], ["brund", "Brundisium", 17.94, 40.63, "plain", "R", 1, 0, "Brundisium", 0, 1], ["croton", "Croton", 17.12, 39.08, "mountain", "R", 1, 0, "Croton", 0, 1],
  ["rheg", "Rhegium", 15.65, 38.11, "mountain", "R", 1, 0, "Rhegium", 0, 1], ["plac", "Placentia", 9.69, 45.05, "plain", "R", 1, 1, "Placentia", 0, 0], ["cremo", "Cremona", 10.02, 45.13, "plain", "R", 1, 1, "Cremona", 0, 0],
  ["medio", "Mediolanum", 9.19, 45.46, "plain", null, 1, 1, "Mediolanum", 0, 0], ["tauri", "Taurasia", 7.68, 45.07, "hill", null, 1, 0, "Taurasia", 0, 0], ["genua", "Genua", 8.93, 44.41, "mountain", null, 1, 0, "Genua", 0, 1],
  ["syrac", "Syracusae", 15.29, 37.07, "hill", null, 1, 0, "Syracusae", 1, 1], ["mess", "Messana", 15.55, 38.19, "hill", "R", 1, 0, "Messana", 0, 1], ["panor", "Panormus", 13.36, 38.12, "hill", "R", 1, 0, "Panormus", 0, 1],
  ["lilyb", "Lilybaeum", 12.44, 37.8, "plain", "R", 1, 0, "Lilybaeum", 0, 1], ["agrig", "Agrigentum", 13.58, 37.31, "hill", "R", 1, 0, "Agrigentum", 0, 1],
  ["caral", "Carales", 9.11, 39.22, "hill", "R", 1, 0, "Carales", 0, 1], ["aler", "Aleria", 9.51, 42.1, "mountain", "R", 1, 0, "Aleria", 0, 1],
  ["massa", "Massalia", 5.37, 43.3, "hill", null, 1, 0, "Massalia", 1, 1], ["arel", "Arelate", 4.63, 43.68, "plain", null, 1, 0, "Arelate", 0, 0], ["narbo", "Narbo", 3.0, 43.18, "plain", null, 1, 1, "Narbo", 0, 1],
  ["empor", "Emporiae", 3.12, 42.13, "hill", "R", 1, 0, "Emporiae", 0, 1], ["tarra", "Tarraco", 1.25, 41.12, "hill", null, 1, 0, "Tarraco", 0, 1], ["ilerd", "Ilerda", 0.62, 41.62, "hill", null, 1, 0, "Ilerda", 0, 0],
  ["sagun", "Saguntum", -0.27, 39.68, "plain", "C", 1, 0, "Saguntum", 0, 1], ["cnova", "Carthago Nova", -0.98, 37.6, "hill", "C", 1, 0, "Carthago Nova", 1, 1], ["castu", "Castulo", -3.63, 38.04, "mountain", "C", 1, 0, "Castulo", 0, 0],
  ["gades", "Gades", -6.29, 36.53, "plain", "C", 1, 0, "Gades", 1, 1], ["cordu", "Corduba", -4.78, 37.88, "plain", "C", 1, 0, "Corduba", 0, 0], ["tolet", "Toletum", -4.02, 39.86, "hill", null, 1, 0, "Toletum", 0, 0],
  ["numan", "Numantia", -2.44, 41.81, "mountain", null, 1, 0, "Numantia", 0, 0],
  ["carth", "Carthago", 10.32, 36.85, "plain", "C", 1, 0, "Carthago", 1, 1], ["utica", "Utica", 10.06, 37.06, "plain", "C", 1, 0, "Utica", 0, 1], ["hadru", "Hadrumetum", 10.64, 35.83, "plain", "C", 1, 0, "Hadrumetum", 0, 1],
  ["zama", "Zama", 9.2, 36.08, "steppe", "C", 1, 0, "Zama", 0, 0], ["hippo", "Hippo Regius", 7.77, 36.9, "hill", "C", 1, 0, "Hippo Regius", 0, 1], ["cirta", "Cirta", 6.61, 36.37, "hill", null, 1, 0, "Cirta", 0, 0],
  ["siga", "Siga", -1.47, 35.27, "steppe", null, 1, 0, "Siga", 0, 1], ["tingis", "Tingis", -5.8, 35.77, "hill", null, 1, 0, "Tingis", 0, 1], ["iol", "Iol", 2.19, 36.6, "hill", null, 1, 0, "Iol", 0, 1],
  ["leptm", "Leptis Minor", 10.86, 35.67, "plain", "C", 1, 0, "Leptis Minor", 0, 1],
  ["apoll", "Apollonia", 19.47, 40.72, "hill", "R", 1, 0, "Apollonia", 0, 1], ["dyrr", "Dyrrhachium", 19.45, 41.32, "hill", "R", 1, 0, "Dyrrhachium", 0, 1], ["pella", "Pella", 22.52, 40.76, "plain", null, 1, 0, "Pella", 1, 0],
];
export const E = [
  ["tauri", "medio"], ["tauri", "plac"], ["tauri", "genua"], ["tauri", "arel"], ["medio", "cremo"], ["medio", "plac"], ["plac", "cremo"], ["plac", "genua"], ["plac", "arim"], ["cremo", "arim"], ["genua", "pisae"], ["pisae", "arret"],
  ["arim", "arret"], ["arim", "perus"], ["arret", "perus"], ["perus", "roma"], ["pisae", "roma"], ["roma", "capua"], ["capua", "neap"], ["capua", "benev"], ["benev", "cannae"], ["cannae", "taren"], ["benev", "taren"], ["taren", "brund"],
  ["cannae", "brund"], ["taren", "croton"], ["croton", "rheg"], ["neap", "rheg"], ["arim", "cannae"],
  ["genua", "massa"], ["massa", "arel"], ["arel", "narbo"], ["narbo", "empor"], ["empor", "tarra"], ["tarra", "ilerd"], ["empor", "ilerd"], ["tarra", "sagun"], ["ilerd", "numan"], ["sagun", "cnova"], ["sagun", "tolet"], ["cnova", "castu"],
  ["castu", "cordu"], ["cordu", "gades"], ["castu", "tolet"], ["tolet", "numan"],
  ["tingis", "siga"], ["siga", "iol"], ["iol", "cirta"], ["cirta", "hippo"], ["cirta", "zama"], ["hippo", "utica"], ["utica", "carth"], ["zama", "carth"], ["zama", "hadru"], ["carth", "hadru"], ["hadru", "leptm"], ["zama", "leptm"],
  ["mess", "syrac"], ["mess", "panor"], ["panor", "lilyb"], ["lilyb", "agrig"], ["agrig", "syrac"], ["dyrr", "apoll"], ["apoll", "pella"], ["dyrr", "pella"],
  ["roma", "aler", 1], ["pisae", "aler", 1], ["aler", "caral", 1], ["caral", "carth", 1], ["caral", "roma", 1], ["neap", "panor", 1], ["lilyb", "carth", 1], ["rheg", "mess", 1], ["brund", "apoll", 1], ["taren", "apoll", 1],
  ["massa", "aler", 1], ["cnova", "siga", 1], ["gades", "tingis", 1], ["syrac", "leptm", 1], ["tarra", "caral", 1], ["empor", "massa", 1], ["cnova", "carth", 1], ["croton", "syrac", 1],
];
export const LAB = { capua: "n", benev: "ne", neap: "sw", cannae: "n", utica: "nw", carth: "e", hadru: "ne", leptm: "s", zama: "s", panor: "n", lilyb: "w", agrig: "s", mess: "ne", rheg: "w", syrac: "se",
  pisae: "w", arret: "ne", perus: "e", arim: "n", plac: "s", cremo: "ne", medio: "n", genua: "s", tauri: "w", taren: "s", brund: "e", croton: "e", roma: "w", aler: "e", caral: "w",
  massa: "s", arel: "n", narbo: "w", empor: "e", ilerd: "n", hippo: "n", cirta: "w", dyrr: "n", apoll: "w", pella: "n" };
export const OPT = { W: 1400, parallels: [35, 44], rotate: [-8, 0], start: "roma" };
