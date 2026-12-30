// Guerra dei Cent'anni (1337–1360): Inghilterra contro Francia
export const N = [
  ["london", "Londra", -0.13, 51.51, "plain", "E", 1, 0, "Londra", 0, 1], ["dover", "Dover", 1.31, 51.13, "hill", "E", 1, 0, "Dover", 0, 1], ["southa", "Southampton", -1.4, 50.9, "plain", "E", 1, 0, "Southampton", 0, 1],
  ["york", "York", -1.08, 53.96, "plain", "E", 1, 0, "York", 0, 0], ["bristol", "Bristol", -2.59, 51.45, "hill", "E", 1, 0, "Bristol", 0, 1], ["oxford", "Oxford", -1.26, 51.75, "plain", "E", 1, 0, "Oxford", 0, 0],
  ["calais", "Calais", 1.86, 50.95, "plain", "F", 1, 1, "Calais", 0, 1], ["boulog", "Boulogne", 1.61, 50.73, "hill", "F", 1, 1, "Boulogne", 0, 1], ["abbev", "Abbeville", 1.83, 50.1, "plain", "E", 1, 1, "Abbeville", 0, 1],
  ["amiens", "Amiens", 2.3, 49.89, "plain", "F", 1, 1, "Amiens", 0, 0], ["tournai", "Tournai", 3.39, 50.6, "plain", "F", 1, 1, "Tournai", 0, 0], ["bruges", "Bruges", 3.22, 51.21, "plain", null, 1, 1, "Bruges", 1, 1],
  ["ghent", "Gand", 3.72, 51.05, "plain", null, 1, 1, "Gand", 1, 0], ["rouen", "Rouen", 1.1, 49.44, "plain", "F", 1, 1, "Rouen", 1, 1], ["caen", "Caen", -0.37, 49.18, "plain", "F", 1, 1, "Caen", 0, 1],
  ["cherb", "Cherbourg", -1.62, 49.64, "hill", "F", 1, 0, "Cherbourg", 0, 1], ["paris", "Parigi", 2.35, 48.86, "plain", "F", 1, 0, "Parigi", 0, 0], ["reims", "Reims", 4.03, 49.26, "plain", "F", 1, 1, "Reims", 0, 0],
  ["troyes", "Troyes", 4.07, 48.3, "plain", "F", 1, 1, "Troyes", 0, 0], ["dijon", "Digione", 5.04, 47.32, "hill", null, 1, 0, "Digione", 0, 0], ["orleans", "Orléans", 1.9, 47.9, "plain", "F", 1, 0, "Orléans", 0, 0],
  ["chartr", "Chartres", 1.49, 48.45, "plain", "F", 1, 0, "Chartres", 0, 0], ["lemans", "Le Mans", 0.2, 48.0, "forest", "F", 1, 1, "Le Mans", 0, 0], ["angers", "Angers", -0.55, 47.47, "forest", "F", 1, 1, "Angers", 0, 0],
  ["tours", "Tours", 0.69, 47.39, "plain", "F", 1, 0, "Tours", 0, 0], ["rennes", "Rennes", -1.68, 48.11, "forest", null, 1, 1, "Rennes", 0, 0], ["nantes", "Nantes", -1.55, 47.22, "plain", null, 1, 1, "Nantes", 0, 1],
  ["brest", "Brest", -4.49, 48.39, "forest", null, 1, 0, "Brest", 0, 1], ["vannes", "Vannes", -2.76, 47.66, "forest", null, 1, 0, "Vannes", 0, 1], ["bourges", "Bourges", 2.4, 47.08, "plain", "F", 1, 0, "Bourges", 0, 0],
  ["poitie", "Poitiers", 0.34, 46.58, "plain", "F", 1, 0, "Poitiers", 0, 0], ["larochel", "La Rochelle", -1.15, 46.16, "plain", "F", 1, 0, "La Rochelle", 0, 1], ["limog", "Limoges", 1.26, 45.83, "hill", "F", 1, 0, "Limoges", 0, 0],
  ["clermo", "Clermont", 3.09, 45.78, "mountain", "F", 1, 0, "Clermont", 0, 0], ["lyon", "Lione", 4.84, 45.76, "plain", "F", 1, 0, "Lione", 1, 0], ["bordea", "Bordeaux", -0.58, 44.84, "plain", "E", 1, 0, "Bordeaux", 1, 1],
  ["bayonne", "Bayonne", -1.47, 43.49, "hill", "E", 1, 0, "Bayonne", 0, 1], ["agen", "Agen", 0.62, 44.2, "plain", "E", 1, 0, "Agen", 0, 0], ["toulou", "Tolosa", 1.44, 43.6, "hill", "F", 1, 0, "Tolosa", 1, 0],
  ["avign", "Avignone", 4.81, 43.95, "plain", null, 1, 0, "Avignone", 1, 0], ["montpe", "Montpellier", 3.88, 43.61, "plain", null, 1, 0, "Montpellier", 0, 0], ["perig", "Périgueux", 0.72, 45.18, "hill", "F", 1, 0, "Périgueux", 0, 0],
];
export const E = [
  ["london", "dover"], ["london", "southa"], ["london", "oxford"], ["oxford", "bristol"], ["oxford", "york"], ["london", "york"], ["southa", "bristol"],
  ["calais", "boulog"], ["calais", "bruges"], ["calais", "tournai"], ["boulog", "abbev"], ["abbev", "amiens"], ["abbev", "rouen"], ["amiens", "tournai"], ["amiens", "paris"], ["amiens", "reims"], ["tournai", "ghent"], ["bruges", "ghent"],
  ["tournai", "reims"], ["rouen", "caen"], ["rouen", "paris"], ["caen", "cherb"], ["caen", "lemans"], ["cherb", "rennes"], ["paris", "reims"], ["paris", "troyes"], ["paris", "chartr"], ["paris", "orleans"], ["reims", "troyes"],
  ["troyes", "dijon"], ["dijon", "lyon"], ["dijon", "bourges"], ["orleans", "chartr"], ["orleans", "tours"], ["orleans", "bourges"], ["chartr", "lemans"], ["lemans", "angers"], ["lemans", "rennes"], ["angers", "tours"],
  ["angers", "nantes"], ["rennes", "nantes"], ["rennes", "brest"], ["brest", "vannes"], ["vannes", "nantes"], ["vannes", "rennes"], ["tours", "poitie"], ["bourges", "poitie"], ["bourges", "clermo"], ["bourges", "limog"],
  ["poitie", "larochel"], ["poitie", "limog"], ["nantes", "larochel"], ["larochel", "bordea"], ["limog", "perig"], ["limog", "clermo"], ["perig", "bordea"], ["perig", "agen"], ["bordea", "agen"], ["bordea", "bayonne"],
  ["agen", "toulou"], ["bayonne", "toulou"], ["toulou", "montpe"], ["montpe", "avign"], ["avign", "lyon"], ["clermo", "lyon"], ["clermo", "toulou"],
  ["dover", "calais", 1], ["dover", "boulog", 1], ["london", "bruges", 1, [[1.2, 51.5], [2.3, 51.4]]], ["southa", "cherb", 1], ["southa", "caen", 1], ["southa", "rouen", 1, [[0.1, 49.6]]], ["bristol", "brest", 1, [[-5.6, 50.4]]], ["southa", "brest", 1, [[-3.6, 50.0], [-4.9, 48.9]]], ["bristol", "bordea", 1, [[-5.8, 50.6], [-5.6, 48.6], [-3.2, 46.4], [-1.5, 45.6]]],
  ["southa", "bordea", 1, [[-3.4, 49.9], [-5.6, 48.6], [-3.2, 46.4], [-1.5, 45.6]]], ["brest", "nantes", 1, [[-4.7, 47.7], [-2.6, 47.2]]], ["larochel", "bordea", 1, [[-1.4, 45.6]]], ["bayonne", "bordea", 1, [[-1.6, 44.4], [-1.4, 45.4]]], ["abbev", "dover", 1],
];
export const LAB = { dover: "e", london: "w", southa: "s", oxford: "w", bristol: "w", calais: "n", boulog: "w", abbev: "w", amiens: "s", tournai: "e", bruges: "n", ghent: "e", rouen: "n", caen: "s", cherb: "n",
  paris: "e", reims: "e", troyes: "e", chartr: "w", orleans: "e", lemans: "n", angers: "w", tours: "s", rennes: "n", nantes: "s", vannes: "w", brest: "s", larochel: "w", poitie: "e", bordea: "w", agen: "e", perig: "n",
  bayonne: "w", toulou: "s", montpe: "s", avign: "n", lyon: "e", clermo: "e", limog: "w", bourges: "e", dijon: "e" };
export const OPT = { W: 900, parallels: [45, 52], rotate: [1, 0], start: "paris" };
