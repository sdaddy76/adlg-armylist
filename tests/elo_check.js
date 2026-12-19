// Test: l'ID ADLG deve appartenere al giocatore giusto (tolleranza per accenti, diminutivi e piccoli errori di battitura)
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
const a = src.indexOf("const nrm = "), b = src.indexOf("const eloWho");
let ELO = new Map();
eval(src.slice(a, b).replace("function eloCheck", "global.eloCheck = function eloCheck").replace("function lev", "global.lev = function lev").replace("const nrm", "global.nrm"));
const E = [[2001,"Javier","URTIAGA BAONZA"],[2010,"Ben","NOONAN"],[2012,"Santiago","URTIAGA"],[603,"Florent","DEFOUR"],[274,"Etienne","DUFOUR"],[768,"David","ALLEN"],[910,"Dave","ALLEN"],[198,"Jean-yves","CASSAS"],[553,"Jose vicente","GARCIA"],[604,"Antonio","ALEMAN"],[495,"Rafael","TORTOSA"],[1885,"Albert","MARINO"],[682,"Stefano","D ADDINO"],[1659,"Mario","PINOS"],[142,"Jean-louis","MAISTRIAUX"],[1025,"Victor","CATALA"]];
E.forEach(([n,f,l]) => ELO.set(n, { first_name: f, last_name: l }));
global.ELO = ELO;
const T = [["Javier Urtiaga",2001,"ok"],["Santiago Urtiaga",2010,"other"],["Santiago Urtiaga",2012,"ok"],["Florent Dufour",603,"ok"],["Florent Dufour",274,"other"],["Dave Allen",768,"ok"],["Jean-Yves Casas",198,"ok"],["Josevi García",553,"ok"],["Toni Aleman",604,"ok"],["Rafa Tortosa",495,"ok"],["Albert Mariño",1885,"ok"],["Stefano D'Addino",682,"ok"],["Mario Pinòs",1659,"ok"],["Jean Louis Maistriaux",142,"ok"],["Víctor Català",1025,"ok"],["Javier Urtiaga",2012,"other"],["Mario Rossi",9999,"unknown"]];
let bad = 0; T.forEach(([n, no, exp]) => { const r = eloCheck(n, no); if (r !== exp) { bad++; console.log("ERRORE", n, no, r, "atteso", exp); } });
console.log(bad ? bad + " errori" : "ok"); process.exit(bad ? 1 : 0);
