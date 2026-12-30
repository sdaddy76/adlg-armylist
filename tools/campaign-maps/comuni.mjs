// Comuni d'Italia (1154–1183): la Lega Lombarda contro l'Impero di Federico Barbarossa.
// [id, nome, lon, lat, terreno, padrone (L Lega, I Impero), città, fango, città, ricca, porto]
export const N = [
  ["milano", "Milano", 9.19, 45.46, "plain", "L", 1, 0, "Milano", 1, 0], ["pavia", "Pavia", 9.16, 45.19, "plain", "I", 1, 1, "Pavia", 0, 0], ["como", "Como", 9.09, 45.81, "hill", "I", 1, 0, "Como", 0, 0],
  ["lodi", "Lodi", 9.5, 45.31, "plain", "I", 1, 1, "Lodi", 0, 0], ["cremona", "Cremona", 10.02, 45.13, "plain", "I", 1, 1, "Cremona", 0, 0], ["crema", "Crema", 9.69, 45.36, "plain", "L", 1, 1, "Crema", 0, 0],
  ["bergamo", "Bergamo", 9.67, 45.7, "hill", "L", 1, 0, "Bergamo", 0, 0], ["brescia", "Brescia", 10.22, 45.54, "hill", "L", 1, 0, "Brescia", 0, 0], ["piacenza", "Piacenza", 9.69, 45.05, "plain", "L", 1, 1, "Piacenza", 0, 0],
  ["parma", "Parma", 10.33, 44.8, "plain", null, 1, 1, "Parma", 0, 0], ["reggio", "Reggio", 10.63, 44.7, "plain", null, 1, 0, "Reggio", 0, 0], ["modena", "Modena", 10.93, 44.65, "plain", null, 1, 0, "Modena", 0, 0],
  ["bologna", "Bologna", 11.34, 44.49, "plain", null, 1, 0, "Bologna", 1, 0], ["ferrara", "Ferrara", 11.62, 44.84, "plain", null, 1, 1, "Ferrara", 0, 0], ["mantova", "Mantova", 10.79, 45.16, "plain", null, 1, 1, "Mantova", 0, 0],
  ["verona", "Verona", 10.99, 45.44, "plain", null, 1, 0, "Verona", 1, 0], ["vicenza", "Vicenza", 11.55, 45.55, "hill", null, 1, 0, "Vicenza", 0, 0], ["padova", "Padova", 11.88, 45.41, "plain", null, 1, 1, "Padova", 0, 0],
  ["treviso", "Treviso", 12.24, 45.67, "plain", null, 1, 0, "Treviso", 0, 0], ["venezia", "Venezia", 12.33, 45.44, "plain", null, 1, 1, "Venezia", 1, 1], ["aquileia", "Aquileia", 13.37, 45.77, "plain", null, 1, 1, "Aquileia", 0, 1],
  ["trento", "Trento", 11.12, 46.07, "mountain", "I", 1, 0, "Trento", 0, 0], ["brenner", "Brennero", 11.5, 47.0, "mountain", "I", 0, 0, "Passo del Brennero", 0, 0], ["aosta", "Aosta", 7.32, 45.74, "mountain", null, 1, 0, "Aosta", 0, 0],
  ["torino", "Torino", 7.69, 45.07, "plain", null, 1, 0, "Torino", 0, 0], ["asti", "Asti", 8.21, 44.9, "hill", null, 1, 0, "Asti", 0, 0], ["alessan", "Alessandria", 8.61, 44.91, "plain", null, 1, 1, "Alessandria", 0, 0],
  ["novara", "Novara", 8.62, 45.45, "plain", "I", 1, 0, "Novara", 0, 0], ["vercelli", "Vercelli", 8.42, 45.32, "plain", null, 1, 1, "Vercelli", 0, 0], ["tortona", "Tortona", 8.87, 44.9, "hill", "L", 1, 0, "Tortona", 0, 0],
  ["genova", "Genova", 8.93, 44.41, "mountain", null, 1, 0, "Genova", 1, 1], ["pisa", "Pisa", 10.4, 43.72, "plain", "I", 1, 0, "Pisa", 1, 1], ["lucca", "Lucca", 10.5, 43.84, "plain", null, 1, 0, "Lucca", 0, 0],
  ["firenze", "Firenze", 11.25, 43.77, "hill", null, 1, 0, "Firenze", 1, 0], ["siena", "Siena", 11.33, 43.32, "hill", null, 1, 0, "Siena", 0, 0], ["arezzo", "Arezzo", 11.88, 43.46, "hill", null, 1, 0, "Arezzo", 0, 0],
  ["perugia", "Perugia", 12.39, 43.11, "hill", null, 1, 0, "Perugia", 0, 0], ["ancona", "Ancona", 13.52, 43.62, "hill", null, 1, 0, "Ancona", 0, 1], ["ravenna", "Ravenna", 12.2, 44.42, "plain", null, 1, 1, "Ravenna", 0, 1],
  ["rimini", "Rimini", 12.57, 44.06, "plain", null, 1, 0, "Rimini", 0, 1], ["spoleto", "Spoleto", 12.74, 42.73, "mountain", null, 1, 0, "Spoleto", 0, 0], ["viterbo", "Viterbo", 12.1, 42.42, "hill", null, 1, 0, "Viterbo", 0, 0],
  ["roma", "Roma", 12.48, 41.9, "plain", null, 1, 0, "Roma", 1, 1], ["capua", "Capua", 14.25, 41.08, "plain", null, 1, 0, "Capua", 0, 0], ["napoli", "Napoli", 14.25, 40.84, "hill", null, 1, 0, "Napoli", 1, 1],
  ["benev", "Benevento", 14.78, 41.13, "mountain", null, 1, 0, "Benevento", 0, 0],
];
export const E = [
  ["torino", "asti"], ["torino", "vercelli"], ["torino", "aosta"], ["aosta", "vercelli"], ["vercelli", "novara"], ["novara", "milano"], ["novara", "pavia"], ["vercelli", "pavia"], ["asti", "alessan"], ["alessan", "tortona"],
  ["alessan", "pavia"], ["tortona", "piacenza"], ["tortona", "genova"], ["pavia", "milano"], ["pavia", "lodi"], ["pavia", "piacenza"], ["milano", "como"], ["milano", "lodi"], ["milano", "bergamo"], ["milano", "crema"],
  ["lodi", "crema"], ["lodi", "piacenza"], ["lodi", "cremona"], ["crema", "cremona"], ["crema", "bergamo"], ["bergamo", "brescia"], ["bergamo", "como"], ["brescia", "cremona"], ["brescia", "mantova"], ["brescia", "verona"],
  ["cremona", "mantova"], ["cremona", "piacenza"], ["piacenza", "parma"], ["parma", "reggio"], ["parma", "cremona"], ["reggio", "modena"], ["modena", "bologna"], ["modena", "mantova"], ["mantova", "verona"], ["mantova", "ferrara"],
  ["bologna", "ferrara"], ["ferrara", "padova"], ["ferrara", "ravenna"], ["bologna", "ravenna"], ["bologna", "firenze"], ["parma", "lucca"], ["verona", "vicenza"], ["vicenza", "padova"], ["padova", "treviso"], ["padova", "venezia"],
  ["treviso", "venezia"], ["treviso", "aquileia"], ["verona", "trento"], ["trento", "brenner"], ["vicenza", "trento"], ["genova", "pisa"], ["pisa", "lucca"], ["lucca", "firenze"], ["firenze", "siena"], ["firenze", "arezzo"],
  ["siena", "arezzo"], ["siena", "viterbo"], ["arezzo", "perugia"], ["perugia", "spoleto"], ["spoleto", "roma"], ["viterbo", "roma"], ["ravenna", "rimini"], ["rimini", "ancona"], ["ancona", "spoleto"], ["rimini", "perugia"],
  ["roma", "capua"], ["capua", "napoli"], ["capua", "benev"], ["napoli", "benev"], ["como", "brenner"],
  ["genova", "pisa", 1], ["pisa", "roma", 1], ["venezia", "ravenna", 1], ["venezia", "ancona", 1], ["venezia", "aquileia", 1], ["roma", "napoli", 1], ["genova", "roma", 1], ["ravenna", "ancona", 1],
];
export const LAB = { milano: "e", pavia: "s", como: "w", lodi: "e", cremona: "s", crema: "e", bergamo: "n", brescia: "e", piacenza: "s", parma: "w", reggio: "s", modena: "n", bologna: "s", ferrara: "e",
  mantova: "n", verona: "n", vicenza: "n", padova: "s", treviso: "n", venezia: "e", aquileia: "e", trento: "e", brenner: "e", aosta: "n", torino: "w", asti: "s", alessan: "s", novara: "n", vercelli: "w",
  tortona: "e", genova: "s", pisa: "w", lucca: "n", firenze: "e", siena: "w", arezzo: "e", perugia: "e", ancona: "e", ravenna: "e", rimini: "e", spoleto: "e", viterbo: "w", roma: "w", capua: "n", napoli: "s", benev: "e" };
export const OPT = { W: 900, parallels: [41, 46], rotate: [-11, 0], start: "milano", seas: [["Mare Adriatico", "Adriatic Sea", 13.4, 44.3, 1], ["Mar Tirreno", "Tyrrhenian Sea", 11.2, 41.8, 1]] };
