// Campagna, regole avanzate: generali e morale, marcia forzata, agguati, unire e dividere gli eserciti, previsione della battaglia,
// edifici, mura e assedi, guarnigioni, rivolte, risorse, mercenari, flotte e blocco dei porti, spionaggio, eventi, obiettivi.
// Ogni azione del giocatore è un piccolo oggetto {t: tipo, …} applicato da act(): contro il computer subito, a più giocatori
// viaggia negli ordini segreti e si riapplica quando si risolve il turno. X è il contesto passato da js/campaign.js.
(function () {
  "use strict";
  const COST = { wall: [30, 40, 50], market: [40], granary: [25], barracks: [40], harbour: [30], gar: 10, fleet: 40, army: 100, merc: 120, scout2: 10, fake: 15 };
  // modalità avanzata con le risorse (S.eco): legno, ferro e cibo oltre alle monete. ECOB: legno per gli edifici; YIELD: quanto rende una città
  // in ogni stagione (non d'inverno) secondo il territorio; HUNGRY: unità sfamate da un cibo
  const ECOB = { wall: [8, 11, 14], market: [10], granary: [6], barracks: [10], harbour: [8], farm: [6], saw: [5], forge: [8] };
  const YIELD = { plain: { f: 2 }, steppe: { f: 1, w: 0 }, desert: { f: 1 }, hill: { w: 1, i: 1 }, mountain: { i: 2, w: 1 }, forest: { w: 3 } }, RK = ["w", "i", "f"], HUNGRY = 6;
  const SIC = { c: "💰", w: "🪵", i: "⚒", f: "🍞" };
  const UPKEEP = 20, GAR_MAX = 3, FAKE_TURNS = 4, MERGE_MAX = 400;
  // risorse delle città: miniera (+15 monete), grano (+5 e niente fame d'inverno), cavalli ed elefanti (permettono certi mercenari)
  const RES = {
    roman: { cnova: "mine", tolet: "mine", pella: "mine", narbo: "horse", cirta: "horse", thess: "horse", zama: "eleph", antio: "eleph", syrac: "grain", alexa: "grain", hippo: "grain", capua: "grain" },
    punic: { cnova: "mine", castu: "mine", pella: "mine", narbo: "horse", cirta: "horse", ilerd: "horse", zama: "eleph", capua: "grain", syrac: "grain", leptm: "grain", agrig: "grain" },
    hyw: { bristol: "mine", clermo: "mine", bordea: "mine", caen: "horse", york: "horse", lyon: "horse", reims: "grain", toulou: "grain", oxford: "grain", ghent: "mine" },
    europe1066: { bohemia: "mine", saxony: "mine", jorvik: "mine", hungary: "horse", cherni: "horse", castil: "horse", armenia: "horse", normand: "horse", sicilia: "grain", misr: "grain", kiev: "grain", poitou: "grain" },
    comuni: { brescia: "mine", trento: "mine", siena: "mine", mantova: "horse", verona: "horse", spoleto: "horse", ferrara: "grain", capua: "grain", lodi: "grain" },
    diadochi: { pella: "mine", sardis: "mine", paphos: "mine", susa: "mine", ecbat: "horse", nisib: "horse", mazac: "horse", thess: "horse", babyl: "eleph", antig: "eleph", memph: "grain", alexa: "grain", cyren: "grain", byzan: "grain" },
    crociate: { aleppo: "mine", tarso: "mine", acri: "mine", harran: "horse", mosul: "horse", palmira: "horse", bosra: "horse", cairo: "grain", damiet: "grain", tiberia: "grain", hama: "grain" },
    onin: { iwami: "mine", sado: "mine", kai: "horse", shinano: "horse", nambu: "horse", musashi: "horse", omi: "grain", owari: "grain", echigo: "grain", higo: "grain", bizen: "mine" },
    mongoli: { samark: "mine", chengdu: "mine", dading: "mine", kerul: "horse", naiman: "horse", almaliq: "horse", liangz: "horse", kaifeng: "grain", yangz: "grain", hebei: "grain", ghazni: "eleph" },
    alessandro: { philipp: "mine", salam: "mine", sardis: "mine", larissa: "horse", armav: "horse", ecbat: "horse", bactra: "horse", marac: "horse", taxila: "eleph", nikaia: "eleph", memph: "grain", babyl: "grain", milet: "grain", zadrak: "grain" },
  };
  // mercenari: esercito da 100 punti di un'altra lista; need = risorsa che bisogna possedere
  const MERC = {
    roman: [{ l: 89 }, { l: 90 }, { l: 61 }, { l: 56, need: "horse" }, { l: 79, need: "eleph" }], punic: [{ l: 89 }, { l: 90 }, { l: 61 }, { l: 56, need: "horse" }, { l: 79, need: "eleph" }],
    hyw: [{ l: 235 }, { l: 233 }, { l: 243 }, { l: 238, need: "horse" }], europe1066: [{ l: 156 }, { l: 150 }, { l: 158 }, { l: 164, need: "horse" }, { l: 217, need: "horse" }], comuni: [{ l: 189 }, { l: 181 }, { l: 188, need: "horse" }, { l: 214, need: "horse" }],
    diadochi: [{ l: 63 }, { l: 76, need: "horse" }, { l: 69 }, { l: 79, need: "eleph" }, { l: 75 }], crociate: [{ l: 194 }, { l: 203, need: "horse" }, { l: 191 }, { l: 166 }, { l: 215, need: "horse" }],
    onin: [{ l: 280 }], mongoli: [{ l: 223 }, { l: 226 }, { l: 217, need: "horse" }, { l: 208, need: "horse" }, { l: 275, need: "eleph" }],
    alessandro: [{ l: 60 }, { l: 63 }, { l: 75 }, { l: 76, need: "horse" }, { l: 79, need: "eleph" }],
  };
  const BRIDGE = '<rect x="-8" y="-6" width="16" height="12" rx="3"/><path class="w" d="M-6,3.6 q1.5,-1.6 3,0 t3,0 t3,0 t3,0"/><path class="b" d="M-6.4,.6 V-1.4 H6.4 V.6 M-4,.6 a4,3.4 0 0 1 8,0"/>'; // ponte sul fiume
  const ICON = { mine: "⛏", grain: "🌾", horse: "🐎", eleph: "🐘" };
  const SICILY = ["panor", "lilyb", "agrig", "syrac", "mess"];
  // obiettivi: chi tiene tutte le città dell'elenco riceve le monete una volta sola (a più giocatori valgono per tutti: vince il primo)
  const OBJ = {
    roman: [["R", SICILY, 100, "Tutta la Sicilia", "All of Sicily"], ["R", ["caral", "aler"], 60, "Sardegna e Corsica", "Sardinia and Corsica"], ["R", ["cnova", "sagun", "tarra"], 80, "La costa iberica", "The Iberian coast"], ["C", SICILY, 100, "Tutta la Sicilia", "All of Sicily"], ["C", ["rheg", "taren"], 80, "Il sud dell'Italia", "Southern Italy"], ["C", ["massa", "narbo"], 60, "La Gallia del sud", "Southern Gaul"]],
    punic: [["R", ["sagun", "cnova"], 80, "La base cartaginese in Iberia", "The Carthaginian base in Iberia"], ["R", ["syrac", "mess", "agrig"], 60, "La Sicilia orientale", "Eastern Sicily"], ["R", ["gades", "cordu"], 80, "La Betica", "Baetica"], ["C", ["capua", "cannae", "taren"], 100, "Il sud dell'Italia", "Southern Italy"], ["C", ["massa", "arel", "narbo"], 60, "La via delle Gallie", "The road through Gaul"], ["C", ["syrac", "lilyb"], 80, "I porti della Sicilia", "The ports of Sicily"]],
    hyw: [["E", ["calais", "boulog"], 80, "La testa di ponte sulla Manica", "The Channel bridgehead"], ["E", ["rouen", "caen", "cherb"], 100, "La Normandia", "Normandy"], ["E", ["nantes", "rennes", "brest"], 80, "La Bretagna", "Brittany"], ["F", ["bordea", "bayonne", "agen"], 100, "La Guienna", "Guyenne"], ["F", ["dover", "southa"], 80, "I porti inglesi", "The English ports"], ["F", ["bruges", "ghent"], 80, "Le Fiandre", "Flanders"]],
    europe1066: [["N", ["wessex", "mercia"], 100, "Il cuore dell'Inghilterra", "The heart of England"], ["N", ["breizh", "blois"], 60, "I vicini della Normandia", "Normandy's neighbours"], ["N", ["salerno", "apulia", "sicilia"], 100, "Il Mezzogiorno normanno", "The Norman south"], ["E", ["cymru", "alba"], 60, "Galles e Scozia", "Wales and Scotland"], ["E", ["normand", "breizh"], 100, "La costa normanna", "The Norman coast"], ["E", ["mide", "munster"], 60, "L'Irlanda", "Ireland"]],
    comuni: [["L", ["como", "lodi", "cremona"], 80, "Le città filoimperiali", "The imperial cities"], ["L", ["parma", "reggio", "modena", "bologna"], 80, "La via Emilia", "The Via Emilia"], ["L", ["verona", "vicenza", "padova", "treviso"], 100, "La Lega Veronese", "The Veronese League"], ["I", ["crema", "brescia", "bergamo"], 100, "La Lombardia orientale", "Eastern Lombardy"], ["I", ["genova", "tortona"], 60, "La strada per Genova", "The road to Genoa"], ["I", ["bologna", "firenze"], 80, "La via per Roma", "The road to Rome"]],
    diadochi: [["A", ["salam", "paphos"], 80, "L'isola di Cipro", "The island of Cyprus"], ["A", ["ephes", "halic", "rhod"], 80, "Le città della Ionia", "The Ionian cities"], ["A", ["babyl", "seleuc"], 100, "Babilonia", "Babylon"], ["T", ["tyrus", "damas"], 80, "La Celesiria", "Coele-Syria"], ["T", ["corin", "athen"], 80, "La libertà dei Greci", "The freedom of the Greeks"], ["T", ["rhod", "halic"], 60, "Le basi nell'Egeo", "The Aegean bases"]],
    crociate: [["C", ["damasco", "bosra"], 100, "Damasco", "Damascus"], ["C", ["damiet", "bilbeis"], 100, "La porta dell'Egitto", "The gate of Egypt"], ["C", ["aleppo", "hama"], 80, "La Siria del nord", "Northern Syria"], ["S", ["acri", "tiro"], 100, "I porti franchi", "The Frankish ports"], ["S", ["ascalon", "jaffa"], 60, "La costa della Palestina", "The coast of Palestine"], ["S", ["krak", "tripoli"], 80, "La contea di Tripoli", "The county of Tripoli"]],
    onin: [["H", ["bizen", "harima"], 100, "Le terre degli Yamana", "The Yamana lands"], ["H", ["echizen", "mino"], 80, "La via dell'est", "The road east"], ["H", ["suo", "nagato"], 80, "Lo stretto di Kanmon", "The Kanmon strait"], ["Y", ["kyoto", "nara"], 80, "Le due capitali", "The two capitals"], ["Y", ["settsu", "kii"], 80, "La baia di Ōsaka", "Ōsaka bay"], ["Y", ["sanuki", "awaji"], 80, "Lo Shikoku degli Hosokawa", "Hosokawa Shikoku"]],
    mongoli: [["M", ["datong", "zhangj"], 80, "La Grande Muraglia", "The Great Wall"], ["M", ["xingq", "liangz"], 80, "Gli Xi Xia", "The Xi Xia"], ["M", ["samark", "bukhar"], 100, "La Corasmia", "Khwarazm"], ["J", ["karak"], 100, "Il cuore della steppa", "The heart of the steppe"], ["J", ["xingq", "liangz"], 80, "Gli Xi Xia", "The Xi Xia"], ["J", ["yangz", "linan"], 100, "I Song del sud", "The Southern Song"]],
    alessandro: [["A", ["sardis", "milet", "halic"], 80, "Libertà per le città della Ionia", "Freedom for the Ionian cities"], ["A", ["tyrus", "gaza", "memph"], 100, "La costa fenicia e l'Egitto", "The Phoenician coast and Egypt"], ["A", ["babyl", "susa", "persep"], 150, "Le capitali del Gran Re", "The Great King's capitals"], ["P", ["abydos", "sestos"], 80, "L'Ellesponto", "The Hellespont"], ["P", ["athen", "corin"], 100, "La Grecia in rivolta", "Greece in revolt"], ["P", ["pella", "amphi"], 100, "Il regno di Macedonia", "The kingdom of Macedon"]],
  };
  // eventi storici: [anno, stagione (0 primavera … 3 inverno), effetto, testo it, testo en]; quelli di una fazione valgono solo contro il computer
  const HIST = {
    roman: [[-255, 1, { storm: 1 }, "Tempesta a Camarina: le flotte affondano", "Storm off Camarina: the fleets are wrecked"], [-238, 0, { lose: ["C", 2] }, "Rivolta dei mercenari di Cartagine", "Carthage's mercenaries revolt"], [-225, 1, { coins: ["R", -30] }, "I Galli calano in Etruria: Roma paga la difesa", "The Gauls raid Etruria: Rome pays for its defence"], [-218, 2, { army: ["C", "medio", 100] }, "Annibale passa le Alpi", "Hannibal crosses the Alps"]],
    punic: [[-218, 2, { army: ["C", "medio", 100] }, "Annibale passa le Alpi", "Hannibal crosses the Alps"], [-216, 2, { flip: ["capua", "R", "C"] }, "Capua apre le porte ad Annibale", "Capua opens its gates to Hannibal"], [-214, 0, { flip: ["syrac", null, "C"] }, "Siracusa si schiera con Cartagine", "Syracuse sides with Carthage"], [-206, 0, { flip: ["cirta", null, "R"] }, "Massinissa passa dalla parte di Roma", "Masinissa goes over to Rome"]],
    hyw: [[1348, 0, { all: 3 }, "La Peste Nera", "The Black Death"], [1358, 1, { revolt: "F" }, "La Jacquerie: rivolta dei contadini francesi", "The Jacquerie: the French peasants revolt"]],
    europe1066: [[1066, 2, { flip: ["jorvik", "E", null] }, "Harald Hardrada sbarca a Jorvik", "Harald Hardrada lands at York"], [1095, 0, { coinsAll: 40 }, "Papa Urbano II bandisce la crociata: offerte a tutti i regni", "Pope Urban II preaches the crusade: offerings to every realm"]],
    comuni: [[1158, 1, { army: ["I", "trento", 100] }, "Federico Barbarossa scende in Italia", "Frederick Barbarossa comes down into Italy"], [1167, 0, { coins: ["L", 80] }, "Giuramento di Pontida", "The Oath of Pontida"], [1167, 1, { lose: ["I", 3] }, "Pestilenza nell'esercito imperiale", "Plague in the imperial army"]],
    diadochi: [[-312, 0, { coins: ["T", 60] }, "Tolomeo vince a Gaza", "Ptolemy wins at Gaza"], [-306, 1, { coins: ["A", 80] }, "Demetrio Poliorcete vince a Salamina di Cipro", "Demetrius Poliorcetes wins at Salamis in Cyprus"], [-301, 1, { lose: ["A", 3] }, "La coalizione dei re si riunisce contro Antigono a Ipso", "The coalition of kings gathers against Antigonus at Ipsus"]],
    crociate: [[1177, 2, { coins: ["C", 60] }, "Vittoria crociata a Montgisard", "Crusader victory at Montgisard"], [1183, 1, { coins: ["S", 60] }, "Saladino unisce Siria ed Egitto", "Saladin unites Syria and Egypt"], [1191, 1, { army: ["C", "acri", 200] }, "Riccardo Cuor di Leone sbarca ad Acri", "Richard the Lionheart lands at Acre"]],
    onin: [[1467, 2, { army: ["Y", "harima", 100] }, "Ōuchi Masahiro marcia in aiuto degli Yamana", "Ōuchi Masahiro marches to help the Yamana"], [1473, 0, { all: 1 }, "Muoiono Yamana Sōzen e Hosokawa Katsumoto", "Yamana Sōzen and Hosokawa Katsumoto die"], [1485, 2, { revolt: "H" }, "Rivolta di Yamashiro", "The Yamashiro uprising"]],
    mongoli: [[1215, 1, { lose: ["J", 2] }, "Carestia a Zhongdu", "Famine in Zhongdu"], [1219, 0, { coins: ["M", 60] }, "Bottino dalla Corasmia", "Plunder from Khwarazm"], [1227, 2, { coins: ["M", -40] }, "Muore Gengis Khan", "Genghis Khan dies"]],
    alessandro: [[-333, 0, { coins: ["P", 40] }, "Memnone di Rodi attacca le isole dell'Egeo", "Memnon of Rhodes strikes at the Aegean islands"], [-331, 0, { coins: ["A", 60] }, "L'oracolo di Siwa acclama Alessandro", "The oracle of Siwa hails Alexander"], [-330, 1, { revolt: "P" }, "Besso tradisce Dario", "Bessus betrays Darius"], [-325, 1, { lose: ["A", 3] }, "La marcia nel deserto di Gedrosia", "The march through the Gedrosian desert"]],
  };
  const TX = {
    b_wall: ["Mura", "Walls"], b_market: ["Mercato", "Market"], b_granary: ["Granaio", "Granary"], b_barracks: ["Caserma", "Barracks"], b_harbour: ["Arsenale", "Dockyard"],
    h_wall: ["un turno di assedio in più per livello; +1 a chi difende", "one more turn of siege per level; +1 to the defender"], h_market: ["+10 monete in primavera", "+10 coins in spring"], h_granary: ["gli eserciti qui e nelle città vicine non soffrono l'inverno", "armies here and in neighbouring cities don't suffer in winter"], h_barracks: ["si arruolano eserciti anche qui", "armies can be raised here too"], h_harbour: ["da qui gli eserciti fanno due spazi per mare", "from here armies move two spaces by sea"],
    b_farm: ["Fattoria", "Farm"], b_saw: ["Segheria", "Sawmill"], b_forge: ["Fonderia", "Foundry"], h_farm: ["+2 cibo a stagione (non d'inverno)", "+2 food each season (not in winter)"], h_saw: ["+2 legno a stagione (non d'inverno)", "+2 wood each season (not in winter)"], h_forge: ["+2 ferro a stagione (non d'inverno)", "+2 iron each season (not in winter)"],
    s_c: ["monete", "coins"], s_w: ["legno", "wood"], s_i: ["ferro", "iron"], s_f: ["cibo", "food"], perS: ["a stagione", "per season"],
    camp: ["Costruisci un campo fortificato", "Build a fortified camp"], campH: ["+1 se attaccato e metà delle perdite d'inverno, finché l'esercito non si muove", "+1 if attacked and half the winter losses, until the army moves"], campOn: ["Campo fortificato", "Fortified camp"], a_camp: ["campo fortificato", "fortified camp"],
    tax: ["Tasse", "Taxes"], tax0: ["basse", "low"], tax1: ["normali", "normal"], tax2: ["alte", "high"], taxH: ["Basse: 30% di monete in meno, le città conquistate non si ribellano. Alte: 30% in più, ma le città senza guarnigione né esercito possono ribellarsi.", "Low: 30% fewer coins, conquered cities do not revolt. High: 30% more, but cities without a garrison or army may revolt."],
    trade: ["Mercanti", "Merchants"], tradeH: ["5 unità per volta: si comprano a 15 monete e si vendono a 5", "5 units at a time: buy for 15 coins, sell for 5"], buyR: ["Compra 5", "Buy 5"], sellR: ["Vendi 5", "Sell 5"],
    l_hunger: ["fame a {r}: l'esercito di {f} perde {n} unità", "hunger at {r}: the army of {f} loses {n} units"], noRes: ["Non hai abbastanza risorse", "Not enough resources"], ecoT: ["Risorse: come funzionano", "Resources: how they work"],
    eco: ["<li><b>Monete.</b> Arrivano in primavera con le tasse. Servono per arruolare, per i mercenari e per i mercanti.</li><li><b>Legno.</b> Viene da boschi, colline e montagne. Serve per gli edifici, le navi e i campi fortificati.</li><li><b>Ferro.</b> Viene da montagne, colline e miniere. Serve per arruolare eserciti e ricomprare le unità.</li><li><b>Cibo.</b> Viene da pianure, steppe e grano. Ogni esercito collegato alla capitale ne consuma ogni stagione, il doppio d'inverno. Se finisce, l'esercito perde unità.</li><li>D'inverno le città non producono. La capitale dà sempre qualcosa in più.</li>",
      "<li><b>Coins.</b> They come in spring from taxes. You need them to recruit, for mercenaries and for merchants.</li><li><b>Wood.</b> It comes from forests, hills and mountains. You need it for buildings, ships and fortified camps.</li><li><b>Iron.</b> It comes from mountains, hills and mines. You need it to raise armies and buy back units.</li><li><b>Food.</b> It comes from plains, steppe and grain. Every army connected to the capital eats each season, twice as much in winter. If it runs out, the army loses units.</li><li>Cities produce nothing in winter. The capital always gives a little more.</li>"],
    // legenda: nome del simbolo (y_) e regola (Y_); Yp_ è la parte che vale solo con le regole avanzate
    legT: ["Legenda: tocca un simbolo per leggere la regola", "Legend: tap a symbol to read its rule"],
    y_land: ["Città di terra", "Inland city"], Y_land: ["Dà 5 o 10 monete in primavera, 25 se è ricca. Si raggiunge solo per strada.", "Gives 5 or 10 coins in spring, 25 if rich. It can only be reached by road."],
    y_sea: ["Città di mare", "Coastal city"], Y_sea: ["Dà 15 monete in primavera, 25 se è ricca. Da qui un esercito può andare per mare in un altro porto: uno spazio a turno, mai d'inverno.", "Gives 15 coins in spring, 25 if rich. From here an army can sail to another port: one space per turn, never in winter."],
    y_cap: ["Capitale", "Capital"], Y_cap: ["Dà 25 monete in primavera. Qui si arruolano i nuovi eserciti. I rifornimenti partono da qui: d'inverno chi è tagliato fuori perde unità. Chi perde la capitale è sconfitto.", "Gives 25 coins in spring. New armies are raised here. Supply starts here: in winter armies cut off from it lose units. Whoever loses the capital is defeated."], Yp_cap: ["Resiste due turni di assedio in più.", "It withstands two more turns of siege."],
    y_river: ["Ponte su un fiume", "Bridge over a river"], Y_river: ["Chi attacca passando da un ponte ha 1 punto di vantaggio in meno. Se la battaglia la risolve il computer e l'attaccante non la perde, c'è il 15% di probabilità che si rigiochi. Il ponte non rallenta gli eserciti e non conta se si entra in una città senza combattere.", "Attacking across a bridge costs 1 advantage point. If the computer resolves the battle and the attacker does not lose it, there is a 15% chance it is replayed. The bridge does not slow armies down and does not matter if you enter a city without a battle."],
    y_mud: ["Fango (solo in autunno)", "Mud (autumn only)"], Y_mud: ["In autunno chi entra in questa città si ferma: la cavalleria non può fare il secondo spazio. Nelle altre stagioni il fango non c'è.", "In autumn whoever enters this city stops there: cavalry cannot move a second space. There is no mud in the other seasons."], Yp_mud: ["Chi attacca qui in autunno ha 1 punto di vantaggio in meno, che si somma a quello del ponte.", "Attacking here in autumn costs 1 advantage point, on top of the one for a bridge."],
    y_wall: ["Mura", "Walls"], Y_wall: ["Un turno di assedio in più per ogni livello e 1 punto di vantaggio a chi difende. Più il cerchio è spesso, più le mura sono alte. Quando la città cade, perdono un livello.", "One more turn of siege per level and 1 advantage point to the defender. The thicker the ring, the higher the walls. When the city falls they lose one level."],
    y_siege: ["Assedio in corso", "Siege under way"], Y_siege: ["La città resiste ancora. L'esercito che assedia deve restare lì, altrimenti l'assedio finisce. Intanto in città non si costruisce e non si arruola.", "The city is still holding out. The besieging army has to stay there or the siege ends. Meanwhile nothing can be built or raised in the city."],
    y_mine: ["Miniera", "Mine"], Y_mine: ["+15 monete in primavera.", "+15 coins in spring."], Ye_mine: ["+2 ferro a stagione (non d'inverno).", "+2 iron each season (not in winter)."],
    y_grain: ["Grano", "Grain"], Y_grain: ["+5 monete in primavera. I tuoi eserciti in questa città e in quelle vicine non soffrono l'inverno.", "+5 coins in spring. Your armies in this city and in neighbouring ones do not suffer in winter."], Ye_grain: ["+2 cibo a stagione (non d'inverno).", "+2 food each season (not in winter)."],
    y_horse: ["Cavalli", "Horses"], Y_horse: ["Chi tiene la città può arruolare eserciti con più cavalleria e certi mercenari a cavallo.", "Whoever holds the city can raise armies with more cavalry and hire certain mounted mercenaries."],
    y_eleph: ["Elefanti", "Elephants"], Y_eleph: ["Chi tiene la città può arruolare eserciti con più elefanti, se la sua lista li ha, e certi mercenari.", "Whoever holds the city can raise armies with more elephants, if the list has them, and hire certain mercenaries."],
    y_fleet: ["Flotta", "Fleet"], Y_fleet: ["In un porto nemico lo blocca: niente rendita. Se in un porto c'è una flotta nemica e nessuna tua, lo sbarco fallisce.", "In an enemy port it blockades it: no income. If a port holds an enemy fleet and none of yours, the landing fails."],
    y_army: ["Esercito", "Army"], Y_army: ["Il numero dice quante unità ha. «?» vuol dire che non sai com'è fatto, «%» che i tuoi scout ne stimano le truppe: toccalo per vederle. Si muove di uno spazio a turno, di due se almeno il 70% è cavalleria.", "The number is how many units it has. “?” means you don't know its troops, “%” that your scouts estimate them: tap it to see. It moves one space per turn, two if at least 70% is cavalry."],
    y_scout: ["Scout", "Scouts"], Y_scout: ["L'esercito ha gli scout: vede in percentuale le truppe degli eserciti nemici fino a 2 città di distanza.", "The army has scouts: it sees the troops of enemy armies up to 2 cities away as percentages."],
    y_lane: ["Rotta per mare", "Sea route"], Y_lane: ["Collega due porti. Non si naviga d'inverno.", "Connects two ports. No sailing in winter."],
    bridgeB: ["Ponte tra {a} e {b}", "Bridge between {a} and {b}"], mudB: ["Fango: {a}", "Mud: {a}"],
    city: ["Gestisci {c}", "Manage {c}"], coins: ["monete", "coins"], build: ["Costruisci", "Build"], built: ["Costruiti", "Built"], garrison: ["Guarnigione", "Garrison"], garAdd: ["Rinforza la guarnigione", "Strengthen the garrison"], garHelp: ["un turno di assedio in più, niente rivolte, e chi prende la città perde altrettante unità", "one more turn of siege, no revolts, and whoever takes the city loses as many units"],
    recruit: ["Arruola un esercito da 100 punti", "Raise a 100-point army"], recHorse: ["Arruola un esercito con più cavalleria", "Raise an army with more cavalry"], recEleph: ["Arruola un esercito con più elefanti", "Raise an army with more elephants"], fleetBuy: ["Vara una flotta", "Launch a fleet"], merc: ["Mercenari", "Mercenaries"], mercHelp: ["100 punti, pronti nella capitale. Costano {u} monete ogni primavera: se non li paghi ti abbandonano.", "100 points, ready in the capital. They cost {u} coins every spring: if you don't pay, they leave."], mercNeed: ["serve {r}", "needs {r}"],
    r_mine: ["miniera", "mine"], r_grain: ["grano", "grain"], r_horse: ["cavalli", "horses"], r_eleph: ["elefanti", "elephants"], blocked: ["porto bloccato: nessuna rendita", "port blockaded: no income"],
    siege: ["Assedio: turno {n} di {k}", "Siege: turn {n} of {k}"], resist: ["Resiste {k} turni di assedio", "Withstands {k} turns of siege"],
    gen: ["Generale", "General"], gen0: ["alle prime armi", "untested"], gen1: ["esperto", "experienced"], gen2: ["veterano", "veteran"], gen3: ["leggendario", "legendary"], hurt: ["ferito", "wounded"], morale: ["Morale", "Morale"], mor_2: ["pessimo", "terrible"], mor_1: ["basso", "low"], mor0: ["normale", "normal"], mor1: ["alto", "high"], mor2: ["altissimo", "very high"],
    force: ["Marcia forzata", "Forced march"], forceH: ["uno spazio in più, ma perde 2 unità", "one more space, but loses 2 units"], hold: ["Tendi un agguato", "Set an ambush"], holdH: ["resta fermo: +1 se attaccato, e può piombare su chi entra in una città vicina", "stays put: +1 if attacked, and may fall on whoever enters a neighbouring city"],
    merge: ["Unisci con", "Merge with"], split: ["Dividi: stacca il corpo {n}", "Split: detach corps {n}"], scout2: ["Scout esperti", "Expert scouts"], scout2H: ["vedono a 3 città e con più precisione", "see 3 cities away and more precisely"], fake: ["Diffondi false informazioni", "Spread false information"], fakeH: ["per un anno gli scout nemici vedono percentuali sbagliate", "for a year enemy scouts see wrong percentages"], fakeOn: ["False informazioni attive", "False information active"],
    fc: ["Prevedi la battaglia", "Forecast the battle"], fcRes: ["Vittoria {w}% · pareggio {d}% · sconfitta {l}%", "Win {w}% · draw {d}% · loss {l}%"], fcW1: ["Nettamente favorito", "Clear favourite"], fcW2: ["Leggermente favorito", "Slight favourite"], fcW3: ["Battaglia equilibrata", "Even battle"], fcW4: ["Leggermente sfavorito", "Slight underdog"], fcW5: ["Nettamente sfavorito", "Clear underdog"], fcScout: ["stima degli scout", "scouts' estimate"], fcNone: ["Non conosci questo esercito: servono gli scout per una previsione.", "You don't know this army: you need scouts for a forecast."],
    a_river: ["attraversa un fiume", "crosses a river"], a_gen: ["generale", "general"], a_mor: ["morale", "morale"], a_hold: ["agguato", "ambush"], a_wall: ["mura", "walls"], a_hill: ["difende le alture", "defends high ground"], a_mud: ["attacca nel fango", "attacks through mud"], a_snow: ["attacca d'inverno", "attacks in winter"], a_hungry: ["senza rifornimenti", "unsupplied"], adv: ["Vantaggi", "Advantages"],
    fleet: ["Flotta", "Fleet"], fleetH: ["Clicca un porto evidenziato per spostarla (due spazi, mai d'inverno). In un porto nemico lo blocca: niente rendita e niente imbarchi.", "Click a highlighted port to move it (two spaces, never in winter). In an enemy port it blockades it: no income and no embarking."], fleets: ["Le mie flotte", "My fleets"],
    obj: ["Obiettivi", "Objectives"], objDone: ["raggiunto", "achieved"],
    l_rev: ["Rivolta a {r}: la città si libera", "Revolt in {r}: the city breaks free"], l_siege: ["{f} assedia {r} ({n}/{k})", "{f} besieges {r} ({n}/{k})"], l_harv: ["Buon raccolto per {f}: +30 monete", "Good harvest for {f}: +30 coins"], l_plag: ["Pestilenza a {r}: gli eserciti in città perdono 2 unità", "Plague in {r}: the armies in the city lose 2 units"], l_storm: ["Una tempesta affonda una flotta di {f}", "A storm sinks a fleet of {f}"],
    l_navy: ["Battaglia navale a {r}: {a} affonda la flotta di {b}", "Sea battle at {r}: {a} sinks the fleet of {b}"], l_turn: ["La flotta nemica respinge lo sbarco di {a} a {r}: perse 2 unità", "The enemy fleet turns back {a}'s landing at {r}: 2 units lost"], l_amb: ["Agguato! {a} piomba su {b} a {r}", "Ambush! {a} falls on {b} at {r}"], l_force: ["Marcia forzata di {a}: perse 2 unità", "Forced march by {a}: 2 units lost"],
    l_cap: ["Il generale di {l} è catturato: {w} ottiene 20 monete di riscatto", "{l}'s general is captured: {w} gains a ransom of 20 coins"], l_hurt: ["Il generale di {l} è ferito", "{l}'s general is wounded"], l_lvl: ["Il generale di {w} sale di livello", "{w}'s general gains a level"], l_merc: ["I mercenari di {f} non sono pagati e se ne vanno", "{f}'s mercenaries are unpaid and leave"], l_merc2: ["I mercenari di {f} non sono pagati e passano al nemico", "{f}'s mercenaries are unpaid and join the enemy"], l_obj: ["{f} raggiunge un obiettivo ({o}): +{n} monete", "{f} achieves an objective ({o}): +{n} coins"], l_hist: ["📜 {t}", "📜 {t}"],
    noCoin: ["Non hai abbastanza monete", "Not enough coins"], rulesT: ["Regole avanzate", "Advanced rules"],
    rules: ["<li><b>Assedi.</b> Le città neutrali si prendono subito. Quelle nemiche resistono un turno per ogni livello di mura, uno con una guarnigione e due se sono capitali: l'esercito deve restare lì.</li><li><b>Rivolte.</b> Una città conquistata da poco può ribellarsi se non c'è una guarnigione o un esercito.</li><li><b>Vantaggi.</b> Generale, morale, mura, alture, agguati, fango e inverno danno punti di vantaggio. In una battaglia risolta dal computer ogni punto in più dà il 15% di probabilità di rigiocarla se va male; in una giocata da te riduce le perdite.</li><li><b>Fiumi.</b> Chi attacca lungo una strada con il ponte ha uno svantaggio di 1.</li><li><b>Generali.</b> Vincendo fanno esperienza. In una sconfitta possono essere feriti o catturati.</li><li><b>Flotte.</b> Una flotta in un porto nemico lo blocca. Se in un porto c'è una flotta nemica e nessuna tua, lo sbarco fallisce.</li><li><b>Mercenari.</b> Certi mercenari richiedono una città con cavalli o elefanti.</li><li><b>Spie.</b> Un esercito nemico con gli scout confonde i tuoi: le percentuali sono meno precise.</li>",
      "<li><b>Sieges.</b> Neutral cities are taken at once. Enemy cities hold out one turn per level of walls, one with a garrison and two if they are capitals: the army has to stay there.</li><li><b>Revolts.</b> A recently conquered city may revolt if there is no garrison or army.</li><li><b>Advantages.</b> General, morale, walls, high ground, ambushes, mud and winter give advantage points. In a battle resolved by the computer each extra point gives a 15% chance to replay it if it goes badly; in one you play it reduces your losses.</li><li><b>Rivers.</b> Attacking along a road with a bridge costs 1 advantage point.</li><li><b>Generals.</b> They gain experience by winning. In defeat they may be wounded or captured.</li><li><b>Fleets.</b> A fleet in an enemy port blockades it. If a port holds an enemy fleet and none of yours, the landing fails.</li><li><b>Mercenaries.</b> Some need a city with horses or elephants.</li><li><b>Spies.</b> An enemy army with scouts confuses yours: the percentages are less precise.</li>"],
  };

  window.ADLG_CPPLUS = function (X) {
    const S = () => X.S(), en = () => X.T("cpLang") === "en", esc = X.esc;
    const tx = (k, p) => { let s = (TX[k] || [k, k])[en() ? 1 : 0]; if (p) s = s.replace(/\{(\w+)\}/g, (m, q) => (p[q] == null ? m : p[q])); return s; };
    const on = () => !!(S() && S().plus);
    const R = () => X.REG(S()), nm = (r) => { const q = R()[r]; return q ? q.name : r; };
    const bl = (r, k) => (((S().bld || {})[r] || {})[k] || 0);
    const gar = (r) => (S().gar || {})[r] || 0;
    const res = (r) => (on() ? (RES[S().theme] || {})[r] || "" : "");
    // ---------- risorse (modalità avanzata) ----------
    const eco = () => on() && !!S().eco;
    const BL = () => ["wall", "market", "granary", "barracks", "harbour", ...(eco() ? ["farm", "saw", "forge"] : [])];
    const stock = (f) => { const s = S(); s.stock = s.stock || {}; return s.stock[f] || (s.stock[f] = { w: 0, i: 0, f: 0 }); };
    const yieldOf = (r) => { const q = R()[r], o = { w: 0, i: 0, f: 0 }; if (!eco() || !q || blocked(r, X.owner(r))) return o; const y = YIELD[q.terrain] || { f: 1 }; RK.forEach((k) => (o[k] += y[k] || 0));
      if (X.isCap(S(), r)) RK.forEach((k) => (o[k] += 2)); if (res(r) === "mine") o.i += 2; if (res(r) === "grain") o.f += 2; o.w += 2 * bl(r, "saw"); o.i += 2 * bl(r, "forge"); o.f += 2 * bl(r, "farm"); return o; };
    const makes = (f) => { const t0 = Object.keys(S().owner).filter((r) => X.owner(r) === f).reduce((t, r) => { const y = yieldOf(r); RK.forEach((k) => (t[k] += y[k])); return t; }, { w: 0, i: 0, f: 0 }); const q = (S().tax || {})[f]; if (q) RK.forEach((k) => (t0[k] = Math.round(t0[k] * q))); return t0; }; // (S.tax: quota fissa di una fazione, es. i satrapi persiani)
    const eats = (a, winter) => Math.ceil(X.nUnits(a.army) / HUNGRY) * (winter ? 2 : 1);
    const eatsAll = (f, winter) => S().armies.filter((a) => a.side === f && !a.fresh && X.supplied(a)).reduce((t, a) => t + eats(a, winter), 0);
    const taxOf = (f) => { const v = (S().taxl || {})[f]; return v == null ? 1 : v; };
    const taxMul = (f) => (eco() ? [.7, 1, 1.3][taxOf(f)] : 1);
    // costo completo di un'azione: {c monete, w legno, i ferro, f cibo}
    const bill = (o) => { const n = price(o) || 0; if (!eco()) return { c: n }; switch (o.t) { case "b": return { w: n }; case "n": return { c: o.k ? 70 : 60, i: o.k ? 18 : 14 }; case "f": return { c: 20, w: 8 }; case "ca": return { w: 4 }; case "bx": return { c: 15 }; default: return { c: n }; } };
    const unitBill = (p) => (eco() ? { c: Math.ceil(p * .6), i: 1 } : { c: p });
    const afford = (f, b) => (S().treasury[f] || 0) >= (b.c || 0) && RK.every((k) => !b[k] || stock(f)[k] >= b[k]);
    const pay = (f, b) => { if (!afford(f, b)) return false; S().treasury[f] = (S().treasury[f] || 0) - (b.c || 0); RK.forEach((k) => { if (b[k]) stock(f)[k] -= b[k]; }); return true; };
    const billTxt = (b) => ["c", ...RK].filter((k) => b[k]).map((k) => `${SIC[k]}${b[k]}`).join(" ");
    // fine della stagione: le città producono, poi gli eserciti collegati alla capitale mangiano (chi è tagliato fuori si arrangia e d'inverno patisce come sempre)
    function feed(fs) { if (!eco()) return; const s = S(), winter = season() === "winter";
      fs.forEach((f) => { const k = stock(f); if (!winter) { const y = makes(f), m = !s.mp && f === s.bot ? [1, .8, 1, 1.3][s.diff || 2] : 1; RK.forEach((q) => (k[q] += Math.round(y[q] * m))); }
        s.armies.filter((a) => a.side === f && X.supplied(a)).sort((a, b) => X.cost(b.army) - X.cost(a.army)).forEach((a) => { const n = eats(a, winter); if (k.f >= n) { k.f -= n; return; } const short = (n - k.f) / n; k.f = 0;
          const lost = Math.max(1, Math.round(short * (winter ? 4 : 2))); X.lose(a, lost); X.log(tx("l_hunger", { r: nm(a.region), f: X.fN(f), n: lost })); }); }); }
    const hasRes = (f, k) => Object.entries(RES[S().theme] || {}).some(([r, x]) => x === k && X.owner(r) === f);
    const fleets = () => S().fleets || (S().fleets = []);
    const fleetAt = (r, f) => fleets().filter((x) => x.region === r && (!f || x.side === f));
    const foeAt = (r, f) => fleets().some((x) => x.region === r && X.enemy(x.side, f));
    const blocked = (r, f) => on() && foeAt(r, f) && !fleetAt(r, f).length;
    const bonus = (r) => (on() ? bl(r, "market") * 10 + ({ mine: 15, grain: 5 }[res(r)] || 0) : 0);
    const need = (r) => (X.owner(r) ? bl(r, "wall") + (gar(r) ? 1 : 0) + (X.isCap(S(), r) ? 2 : 0) : 0);
    // ---------- generali, morale, vantaggi ----------
    const gen = (a) => a.gen || (a.gen = { xp: 0 });
    const lvl = (a) => { const x = Math.max((a.gen || {}).xp || 0, (S().hero || {})[a.side] || 0); return x >= 6 ? 3 : x >= 3 ? 2 : x >= 1 ? 1 : 0; };
    const hurt = (a) => !!(a.gen && a.gen.hurt > S().turn);
    const season = () => X.season(S());
    function advs(a, b, r) { if (!on()) return []; const q = R()[r], L = []; const add = (k, v) => v && L.push({ k, v }); const mover = !!a.from, def = !mover && (X.owner(r) === a.side || !!(b && b.from));
      add("a_gen", hurt(a) ? 0 : lvl(a)); add("a_mor", a.mor || 0); if (a.amb || (a.hold && def)) add("a_hold", 1); if (a.camp === a.region && !mover) add("a_camp", 1);
      if (def && X.owner(r) === a.side && bl(r, "wall")) add("a_wall", 1); if (def && (q.terrain === "hill" || q.terrain === "mountain")) add("a_hill", 1);
      if (mover && byRiver(a, r)) add("a_river", -1); if (mover && season() === "autumn" && q.mud) add("a_mud", -1); if (mover && season() === "winter") add("a_snow", -1); if (!X.supplied(a)) add("a_hungry", -1); return L; }
    // ultimo passo di chi arriva: attraversa un fiume?
    const riverEdge = (x, y) => { const th = X.theme(), rv = th.map && th.map.riv; return !!rv && rv.some((i) => { const e = th.edges[i]; return (e[0] === x && e[1] === y) || (e[0] === y && e[1] === x); }); };
    const byRiver = (a, r) => { const t = Array.isArray(a.trail) && a.trail[a.trail.length - 1] === r ? a.trail : null; return !!a.from && riverEdge(t ? t[t.length - 2] : a.from, r); };
    const adv = (a, b, r) => advs(a, b, r).reduce((t, x) => t + x.v, 0);
    const edge = (a, b, r) => Math.max(-4, Math.min(4, adv(a, b, r) - adv(b, a, r)));
    // battaglia risolta dal computer: chi è in vantaggio può rigiocarla una volta se non la vince
    function fight(a, b, r) { const reg = X.region(r); const one = () => { try { return X.SF().quickBattle(a.army, b.army, 1 + X.rnd(999999), reg).score; } catch (e) { return [5, 5]; } };
      const s = one(), d = on() ? edge(a, b, r) : 0; if (d > 0 && s[0] <= s[1] && Math.random() < .15 * d) return one(); if (d < 0 && s[1] <= s[0] && Math.random() < -.15 * d) return one(); return s; }
    function forecast(a, b, r, n) { let w = 0, d = 0; n = n || 30; for (let i = 0; i < n; i++) { const s = fight(a, b, r); if (s[0] > s[1]) w++; else if (s[0] === s[1]) d++; } w = Math.round((100 * w) / n); d = Math.round((100 * d) / n); return { w, d, l: 100 - w - d }; }
    const word = (f) => { const x = f.w + f.d / 2; return tx(x >= 72 ? "fcW1" : x >= 57 ? "fcW2" : x > 43 ? "fcW3" : x > 28 ? "fcW4" : "fcW5"); };
    // testo della previsione secondo quello che si sa: percentuali se l'esercito è noto, a parole con gli scout, niente altrimenti
    function fcText(a, b, r) { const me = S().me; if (X.known(b, me)) return tx("fcRes", forecast(a, b, r)); if (X.scouted(b, me)) return `${word(forecast(a, b, r))} (${tx("fcScout")})`; return tx("fcNone"); }
    function after(w, l, draw) { if (!on()) return; const mor = (a, v) => (a.mor = Math.max(-2, Math.min(2, (a.mor || 0) + v)));
      [w, l].forEach((a) => { a.hold = false; a.amb = false; }); if (draw) return;
      mor(w, 1); mor(l, -1); const k0 = lvl(w); gen(w).xp++; if (lvl(w) > k0) X.log(tx("l_lvl", { w: X.fN(w.side) }));
      const d = X.rnd(6); if (d === 0 && lvl(l)) { l.gen = { xp: 0 }; S().treasury[w.side] = (S().treasury[w.side] || 0) + 20; X.log(tx("l_cap", { w: X.fN(w.side), l: X.fN(l.side) })); }
      else if (d <= 2) { gen(l).hurt = S().turn + 4; X.log(tx("l_hurt", { l: X.fN(l.side) })); } }
    // perdite di chi perde una battaglia giocata: il vantaggio le riduce, lo svantaggio le aumenta
    const losses = (w, l, r, n) => (on() ? Math.max(1, n - Math.round(edge(l, w, r) / 2)) : n);
    const extraMove = (a) => (on() && a.force ? 1 : 0);

    // truppe legate alle risorse: con i cavalli un esercito con molta cavalleria, con gli elefanti uno con più elefanti (se la propria lista li ha)
    const KIND = { horse: /cavalry|camelry|Cataphract|knight (impetuous|impact)|knight$/i, eleph: /^Elephant/ };
    const hasTroops = (l, k) => { const L = X.list(l); return !!L && (L.sections || []).some((q) => (q.slots || []).some((y) => (y.items || []).some((i) => KIND[k].test(i.type || "")))); };
    const share = (ar, k) => { const u = X.unitsOf(ar); return u.length ? u.filter((x) => KIND[k].test((x.it && x.it.type) || "")).length / u.length : 0; };
    function special(f, r, k) { let best = null, v = -1; for (let i = 0; i < 24; i++) { const a = X.newArmy(f, X.listOf(f), 100, r), q = share(a.army, k); if (q > v) { v = q; best = a; } } return best; }

    // ---------- azioni ----------
    const price = (o) => { const s = S(); switch (o.t) { case "b": return ((eco() ? ECOB : COST)[o.k] || [])[bl(o.r, o.k)]; case "g": return COST.gar; case "n": return COST.army + (o.k ? 10 : 0); case "f": return COST.fleet; case "m": return COST.merc; case "s2": return COST.scout2; case "fk": return COST.fake; default: return 0; } };
    function can(f, o) { const s = S(); if (!on()) return false; const q = o.r && R()[o.r]; const mineR = q && X.owner(o.r) === f; const a = o.id && s.armies.find((x) => x.id === o.id && x.side === f && !x.fresh);
      const sg = o.r && (s.siege || {})[o.r]; const p = price(o); if (p === undefined) return false;
      switch (o.t) {
        case "b": return BL().includes(o.k) && mineR && !sg && (o.k !== "harbour" || X.coastal(s, o.r));
        case "g": return mineR && gar(o.r) < GAR_MAX && !sg;
        case "n": return mineR && !sg && (o.r === X.capOf(f) || !!bl(o.r, "barracks")) && (!o.k || (KIND[o.k] && hasRes(f, o.k) && hasTroops(X.listOf(f), o.k)));
        case "f": return mineR && X.coastal(s, o.r) && !foeAt(o.r, f);
        case "m": { const m = (MERC[s.theme] || [])[o.i]; return !!m && X.owner(X.capOf(f)) === f && (!m.need || hasRes(f, m.need)) && !!X.list(m.l); }
        case "s2": return !!a && !!a.scout && a.scout !== 2; case "fk": return !!a && !(a.fake > s.turn);
        case "ca": return eco() && !!a && a.camp !== a.region; case "tx": return eco() && [0, 1, 2].includes(o.v) && taxOf(f) !== o.v;
        case "bx": case "sx": return eco() && RK.includes(o.k) && (o.t === "bx" || stock(f)[o.k] >= 5); case "rb": return eco() && season() === "spring" && !!a && X.supplied(a) && X.lostUnits(a).length > 0;
        case "fo": case "h": return !!a; case "sp": return !!a && a.army.corps.length > 1 && o.c > 0 && o.c < a.army.corps.length && !a.army.corps[o.c].ally && !!a.base.corps[o.c] && (a.army.corps[o.c].units || []).reduce((t, u) => t + u.qty, 0) >= 3 && X.nUnits(a.army) - (a.army.corps[o.c].units || []).reduce((t, u) => t + u.qty, 0) >= 3;
        case "mg": { const b = s.armies.find((x) => x.id === o.b && x.side === f && !x.fresh); return !!a && !!b && a !== b && a.region === b.region && a.list === b.list && !a.merc && !b.merc && a.army.corps.length + b.army.corps.length <= 6 && !!fit(joined(a, b)) && fit(joined(a, b)) <= Math.max(s.armyMax || 0, MERGE_MAX); }
        case "fm": { const x = fleets().find((y) => y.id === o.id && y.side === f); return !!x && !x.fresh && (!o.r || o.r === x.region || fleetReach(x).includes(o.r)); }
        default: return false; } }
    const clone = (x) => JSON.parse(JSON.stringify(x));
    // formato dell'esercito (il costo dei generali dipende dal formato): il più piccolo che contiene l'esercito completo
    const fit = (base) => { const y = clone(base); return [100, 200, 300, 400].find((p) => { y.points = p; return X.cost(y) <= p; }) || 0; };
    const joined = (a, b) => { const y = clone(a.base); y.corps.push(...clone(b.base.corps)); return y; };
    // applica un'azione; local = anteprima di un ordine a più giocatori (ciò che si crea è provvisorio fino alla risoluzione)
    function act(f, o, local) { const s = S(); if (!can(f, o)) return false; if (o.t === "rb") return X.buyBack(s.armies.find((x) => x.id === o.id), 0); if (!pay(f, bill(o))) return false;
      const a = o.id && s.armies.find((x) => x.id === o.id); const born = (x) => { if (local) x.fresh = true; s.armies.push(x); return x; };
      switch (o.t) {
        case "b": s.bld = s.bld || {}; (s.bld[o.r] = s.bld[o.r] || {})[o.k] = bl(o.r, o.k) + 1; break;
        case "g": s.gar = s.gar || {}; s.gar[o.r] = gar(o.r) + 1; break;
        case "n": born(o.k ? special(f, o.r, o.k) : X.newArmy(f, X.listOf(f), 100, o.r)); break;
        case "f": { const x = { id: "f" + s.turn + X.rnd(1e6).toString(36), side: f, region: o.r }; if (local) x.fresh = true; fleets().push(x); break; }
        case "m": born(X.newArmy(f, MERC[s.theme][o.i].l, 100, X.capOf(f))).merc = true; break;
        case "ca": a.camp = a.region; a.path = a.order = null; break; case "tx": (s.taxl = s.taxl || {})[f] = o.v; break;
        case "bx": stock(f)[o.k] += 5; break; case "sx": stock(f)[o.k] -= 5; s.treasury[f] += 5; break;
        case "s2": a.scout = 2; break; case "fk": a.fake = s.turn + FAKE_TURNS; break;
        case "fo": a.force = !!o.v; a.path = a.order = null; if (o.v) a.hold = false; break;
        case "h": a.hold = !!o.v; a.path = a.order = null; if (o.v) a.force = false; break;
        case "sp": { const c = a.army.corps.splice(o.c, 1)[0], b = a.base.corps.splice(o.c, 1)[0]; const mk = (src, k) => { const y = clone(src); y.corps = [k]; delete y.place; delete y.free; return y; };
          const n = { id: a.id + "s", side: f, region: a.region, army: mk(a.army, c), base: mk(a.base, b), list: a.list, order: null, from: null, mor: a.mor || 0, seenBy: (a.seenBy || []).slice() }; while (s.armies.some((x) => x.id === n.id)) n.id += "s";
          n.points = fit(n.base); a.points = fit(a.base); [n, a].forEach((x) => { x.army.points = x.base.points = x.points; delete x.army.place; delete x.army.free; x.path = x.order = null; }); s.armies.push(n); break; }
        case "mg": { const b = s.armies.find((x) => x.id === o.b); ["army", "base"].forEach((k) => { a[k].corps.push(...b[k].corps); delete a[k].place; delete a[k].free; }); a.points = fit(a.base); a.army.points = a.base.points = a.points;
          if (((b.gen || {}).xp || 0) > ((a.gen || {}).xp || 0)) a.gen = b.gen; a.mor = Math.round(((a.mor || 0) + (b.mor || 0)) / 2); a.scout = Math.max(+a.scout || 0, +b.scout || 0) || undefined; a.seenBy = [...new Set([...(a.seenBy || []), ...(b.seenBy || [])])]; a.path = a.order = null; s.armies.splice(s.armies.indexOf(b), 1); break; }
        case "fm": fleets().find((x) => x.id === o.id).to = o.r && o.r !== fleets().find((x) => x.id === o.id).region ? o.r : null; break; }
      return true; }

    // ---------- mare ----------
    const seaN = (r) => X.seaNbrs(r);
    function fleetReach(x) { if (season() === "winter") return []; const one = seaN(x.region), out = new Set(one); one.forEach((r) => { if (!foeAt(r, x.side)) seaN(r).forEach((q) => out.add(q)); }); out.delete(x.region); return [...out]; }
    function moveFleets() { if (!on()) return; const s = S(); fleets().forEach((x) => { if (x.to && fleetReach(x).includes(x.to)) x.next = x.to; x.to = null; }); fleets().forEach((x) => { if (x.next) x.region = x.next; delete x.next; });
      const ports = [...new Set(fleets().map((x) => x.region))];
      ports.forEach((r) => { for (let g = 0; g < 20; g++) { const L = fleetAt(r); const a = L[0], b = a && L.find((x) => X.enemy(x.side, a.side)) ; if (!b) { const c = L.find((x) => L.some((y) => X.enemy(x.side, y.side))); if (!c) break; duel(c, L.find((y) => X.enemy(c.side, y.side)), r); } else duel(a, b, r); } });
      if (season() === "autumn") fleets().slice().forEach((x) => { if (Math.random() < .08) { s.fleets = s.fleets.filter((y) => y !== x); X.log(tx("l_storm", { f: X.fN(x.side) })); } }); }
    function duel(a, b, r) { const n = (x) => fleetAt(r, x.side).length + (X.owner(r) === x.side ? .5 : 0); const win = Math.random() < n(a) / (n(a) + n(b)) ? a : b, lose = win === a ? b : a; S().fleets = S().fleets.filter((y) => y !== lose); X.log(tx("l_navy", { r: nm(r), a: X.fN(win.side), b: X.fN(lose.side) })); }
    // spostamento di un esercito: false se una flotta nemica lo respinge; segna le perdite della marcia forzata
    function marching(a, path) { if (!on()) return true; let r = a.region;
      for (const n of path) { if (X.isSea(S(), r, n) && ((foeAt(n, a.side) && !fleetAt(n, a.side).length) || (foeAt(r, a.side) && !fleetAt(r, a.side).length))) { X.lose(a, 2); X.log(tx("l_turn", { a: X.fN(a.side), r: nm(n) })); return false; } r = n; }
      if (a.force) { X.lose(a, 2); X.log(tx("l_force", { a: X.fN(a.side) })); } return true; }
    // agguati: chi è fermo in agguato può attaccare un nemico appena entrato in una città vicina (via terra)
    function ambushes() { if (!on()) return; const s = S(); s.armies.forEach((a) => (a.amb = false));
      s.armies.filter((a) => a.hold && !a.from).forEach((a) => { if (X.armiesIn(a.region).some((b) => X.enemy(b.side, a.side))) return;
        const t = s.armies.find((b) => X.enemy(b.side, a.side) && b.from && !X.isSea(s, a.region, b.region) && X.nbrs(s, a.region, "summer").includes(b.region)); if (!t || Math.random() > .5) return;
        a.from = a.region; a.region = t.region; a.amb = true; X.log(tx("l_amb", { a: X.fN(a.side), b: X.fN(t.side), r: nm(t.region) })); });
      s.armies.forEach((a) => (a.force = false)); }

    // ---------- conquiste, assedi, inverno, primavera ----------
    // true se la città cade in questo turno
    function conquer(r, f) { if (!on()) return true; const s = S(); s.siege = s.siege || {}; const k = need(r), g = s.siege[r]; const n = (g && g.f === f ? g.n : 0) + 1;
      if (n <= k) { s.siege[r] = { f, n }; X.log(tx("l_siege", { f: X.fN(f), r: nm(r), n, k })); return false; }
      const garn = gar(r); if (garn) { const a = X.armiesIn(r, f)[0]; if (a) X.lose(a, garn); delete s.gar[r]; }
      delete s.siege[r]; if (bl(r, "wall")) s.bld[r].wall--; s.taken = s.taken || {}; s.taken[r] = s.turn; return true; }
    function sweepSieges() { const s = S(); if (!on() || !s.siege) return; Object.keys(s.siege).forEach((r) => { const g = s.siege[r]; if (X.owner(r) === g.f || !X.armiesIn(r, g.f).length) delete s.siege[r]; }); }
    function winterSafe(a) { if (!on()) return false; const ok = (r) => X.owner(r) === a.side && (bl(r, "granary") || res(r) === "grain"); return ok(a.region) || X.nbrs(S(), a.region, "winter").some(ok); }
    const pick = (L) => L[X.rnd(L.length)];
    const free = (r) => { const s = S(); s.owner[r] = null; if (s.gar) delete s.gar[r]; X.log(tx("l_rev", { r: nm(r) })); };
    const weak = (f) => Object.keys(S().owner).filter((r) => X.owner(r) === f && !X.isCap(S(), r) && !gar(r) && !X.armiesIn(r).length);
    // dopo il cambio di stagione: rivolte, eventi, paghe, morale, obiettivi
    function newSeason(alive) { if (!on()) return; const s = S();
      Object.entries(s.taken || {}).forEach(([r, t]) => { if (s.turn - t > 6 || !X.owner(r)) return void delete s.taken[r]; if (!gar(r) && !X.armiesIn(r).length && !(eco() && taxOf(X.owner(r)) === 0) && Math.random() < .1) { free(r); delete s.taken[r]; } });
      if (eco()) alive.forEach((f) => { if (taxOf(f) === 2) weak(f).forEach((r) => { if (Math.random() < .03) free(r); }); }); s.armies.forEach((a) => { if (a.camp && a.camp !== a.region) delete a.camp; });
      if (season() === "spring") {
        s.armies.filter((a) => a.merc).forEach((a) => { if ((s.treasury[a.side] || 0) >= UPKEEP) s.treasury[a.side] -= UPKEEP; else if (s.mp) { X.log(tx("l_merc", { f: X.fN(a.side) })); a.gone = true; } else { X.log(tx("l_merc2", { f: X.fN(a.side) })); a.side = X.other(s, a.side); a.region = X.capOf(a.side); a.path = a.order = null; } });
        s.armies = s.armies.filter((a) => !a.gone); s.armies.forEach((a) => { if (X.supplied(a) && a.mor) a.mor -= Math.sign(a.mor); }); }
      if (s.events !== false) events(alive); objectives(alive); }
    function events(alive) { const s = S(), y = X.yearOf(s), q = s.turn % 4;
      (HIST[s.theme] || []).forEach((h) => { if (h[0] !== y || h[1] !== q) return; const fx = h[2]; const solo = fx.lose || fx.coins || fx.army || fx.flip || fx.revolt; if (solo && s.mp) return; const say = () => X.log(tx("l_hist", { t: h[en() ? 4 : 3] }));
        if (fx.storm) { if (!fleets().length) return; say(); s.fleets = []; } if (fx.all) { say(); s.armies.forEach((a) => X.lose(a, fx.all)); } if (fx.coinsAll) { say(); alive.forEach((f) => (s.treasury[f] = (s.treasury[f] || 0) + fx.coinsAll)); }
        if (fx.lose) { say(); s.armies.filter((a) => a.side === fx.lose[0]).forEach((a) => X.lose(a, fx.lose[1])); } if (fx.coins) { say(); s.treasury[fx.coins[0]] = Math.max(0, (s.treasury[fx.coins[0]] || 0) + fx.coins[1]); }
        if (fx.army) { const [f, r, p] = fx.army; if (X.armiesIn(r).some((a) => a.side !== f)) return; say(); s.armies.push(X.newArmy(f, X.listOf(f), p, r)); }
        if (fx.flip) { const [r, from, to] = fx.flip; if ((X.owner(r) || null) !== from || gar(r) || X.armiesIn(r).length) return; say(); s.owner[r] = to; } if (fx.revolt) { const L = weak(fx.revolt); if (L.length) { say(); free(pick(L)); } } });
      if (q === 0 && Math.random() < .35) { const k = X.rnd(3); if (k === 0) { const f = pick(alive); s.treasury[f] = (s.treasury[f] || 0) + 30; X.log(tx("l_harv", { f: X.fN(f) })); }
        else if (k === 1 && s.armies.length) { const r = pick(s.armies).region; X.log(tx("l_plag", { r: nm(r) })); X.armiesIn(r).forEach((a) => X.lose(a, 2)); } else { const L = weak(pick(alive)); if (L.length) free(pick(L)); } } }
    const objList = (f) => (OBJ[S().theme] || []).map((o, i) => ({ i, f: o[0], ids: o[1], n: o[2], t: o[en() ? 4 : 3] })).filter((o) => S().mp || !f || o.f === f);
    function objectives(alive) { const s = S(); s.obj = s.obj || {}; objList().forEach((o) => { if (s.obj[o.i]) return; const f = X.owner(o.ids[0]); if (!f || !alive.includes(f) || (!s.mp && f !== o.f) || !o.ids.every((r) => X.owner(r) === f)) return;
        s.obj[o.i] = f; s.treasury[f] = (s.treasury[f] || 0) + o.n; X.log(tx("l_obj", { f: X.fN(f), o: o.t, n: o.n })); }); }
    // quello che una fazione possiede già all'inizio non conta come obiettivo raggiunto
    function start() { const s = S(); s.obj = {}; s.bld = {}; Object.keys(X.facs()).forEach((f) => (s.bld[X.capOf(f)] = { wall: 1 })); // le capitali partono con le mura
      // modalità avanzata: una riserva iniziale per tutti, più cibo a chi ha più unità
      if (s.eco) { s.stock = {}; s.taxl = {}; Object.keys(X.facs()).forEach((f) => { const u = s.mp ? s.armies.filter((a) => a.side === f).reduce((t, a) => t + X.nUnits(a.army), 0) : Math.round((s.budget || 400) / 8); s.stock[f] = { w: 10, i: 14, f: Math.round(u / 2) + 5 }; }); }
      if (!s.mp && s.theme === "alessandro") { s.treasury.A = 200; s.hero = { A: 6 }; s.tax = { P: .28 }; } // Alessandro: generali leggendari e un tesoro; i satrapi versano al Gran Re solo una parte delle rendite
      if (!s.mp) objList().forEach((o) => { if (o.ids.every((r) => X.owner(r) === o.f)) s.obj[o.i] = "-"; }); }

    // ---------- computer ----------
    function dists(f) { const s = S(), out = {}; const from = (t) => { const d = { [t]: 0 }; let q = [t]; while (q.length) { const nx = []; q.forEach((r) => X.nbrs(s, r, season()).forEach((n) => { if (d[n] == null) { d[n] = d[r] + 1; nx.push(n); } })); q = nx; } return d; }; return (t) => out[t] || (out[t] = from(t)); }
    function botOrders(reachable) { const s = S(), f = s.bot, foe = s.me, D = dists(f), diff = s.diff || 2; const val = {}; Object.keys(s.owner).forEach((r) => { if (X.owner(r) === f) return; const c = X.coins(r); val[r] = (X.owner(r) === foe ? c * 1.3 : c) + (r === X.capOf(foe) ? 40 : 0); });
      const cap = X.capOf(f), threat = s.armies.some((a) => a.side === foe && (D(cap)[a.region] ?? 9) <= 2); let guard = X.armiesIn(cap, f).length > 0; const mineA = s.armies.filter((a) => a.side === f), home = diff > 1 && mineA.length > 1 && X.owner(cap) === f && X.armiesIn(cap, f).sort((x, y) => X.cost(x.army) - X.cost(y.army))[0]; // il più debole resta a guardia della capitale
      s.armies.filter((a) => a.side === f).sort((x, y) => X.cost(y.army) - X.cost(x.army)).forEach((a) => { a.order = null; a.path = null; const g = (s.siege || {})[a.region]; if (g && g.f === f) return; if (a === home) return; const reach = reachable(a); if (!reach.length) return;
        if (season() === "winter") { if (!X.supplied(a) && !winterSafe(a)) a.order = reach.find((r) => X.owner(r) === f) || null; return; }
        if (diff === 1 && Math.random() < .35) return;
        if (threat && diff > 1 && X.owner(cap) === f) { if (a.region === cap && X.armiesIn(cap, f)[0] === a) return; if (!guard) { const b = reach.slice().sort((x, y) => (D(cap)[x] ?? 99) - (D(cap)[y] ?? 99))[0]; if ((D(cap)[b] ?? 99) < (D(cap)[a.region] ?? 99)) { a.order = b; guard = true; return; } } }
        const score = (r) => { let m = 0; for (const t in val) { const d = D(t)[r]; if (d != null) m = Math.max(m, val[t] / (1 + d) / (1 + d * .5)); } const en = X.armiesIn(r, foe);
          if (en.length) { const str = en.reduce((t, b) => t + X.cost(b.army), 0); if (diff === 3) { const w = forecast(a, en[0], r, 8).w; m += w >= 55 && en.length < 2 ? 15 : -40; } else m += X.cost(a.army) >= str * 1.1 ? 10 : -30; } return m + Math.random() * (diff === 1 ? 12 : 2); };
        const here = score(a.region) - Math.random(); const best = reach.map((r) => [r, score(r)]).sort((x, y) => y[1] - x[1])[0]; if (best && best[1] > here) { a.order = best[0]; if (val[best[0]]) val[best[0]] *= .3; } }); }
    function botActs() { const s = S(), f = s.bot, diff = s.diff || 2; if (!on() || diff === 1) return; const cap = X.capOf(f); const gold = () => s.treasury[f] || 0; if (X.owner(cap) !== f) return;
      const near = Object.keys(s.owner).filter((r) => X.owner(r) === f && X.nbrs(s, r, "summer").some((n) => X.armiesIn(n, s.me).length)); near.slice(0, diff).forEach((r) => { if (!gar(r) && gold() >= 10) act(f, { t: "g", r }); });
      if (eco()) { const k = stock(f), m = makes(f), yr = eatsAll(f) * 3 + eatsAll(f, true); // non restare senza cibo, poi ferro e legno
        for (let g = 0; g < 6 && k.f < eatsAll(f, season() !== "spring") * 1.2 && gold() >= 15; g++) act(f, { t: "bx", k: "f" }); if (season() === "spring") for (let g = 0; g < 4 && k.i < 14 && gold() >= 120; g++) act(f, { t: "bx", k: "i" });
        const mine = Object.keys(s.owner).filter((r) => X.owner(r) === f), want = m.f * 3 < yr ? "farm" : m.i < 5 ? "forge" : m.w < 4 ? "saw" : "market"; const t = mine.find((r) => can(f, { t: "b", r, k: want })); if (t) act(f, { t: "b", r: t, k: want }); }
      if (near.includes(cap) && !bl(cap, "wall")) act(f, { t: "b", r: cap, k: "wall" });
      if (s.armies.filter((a) => a.side === f).length < 2 && afford(f, bill({ t: "n", r: cap }))) act(f, { t: "n", r: cap });
      if (diff === 3) { if (gold() >= 160 && !bl(cap, "market")) act(f, { t: "b", r: cap, k: "market" }); if (fleets().filter((x) => x.side === f).length < 1 && gold() >= 180) { const p = Object.keys(s.owner).find((r) => can(f, { t: "f", r })); if (p) act(f, { t: "f", r: p }); } }
      fleets().filter((x) => x.side === f).forEach((x) => { const t = fleetReach(x).filter((r) => X.owner(r) === s.me && !foeAt(r, f)).sort((p, q) => X.coins(q) - X.coins(p))[0]; if (t && X.owner(x.region) !== s.me) x.to = t; }); }

    // ---------- interfaccia ----------
    const MOR = (v) => tx(v < 0 ? "mor_" + -v : "mor" + v);
    const btn = (o, label, help, cls) => `<button type="button" class="cpact ${cls || ""}" data-cpact="${esc(JSON.stringify(o))}"${help ? ` title="${esc(help)}"` : ""}>${label}</button>`;
    const pr = (n) => (n ? ` <b class="pr">${typeof n === "object" ? billTxt(n) : "💰" + n}</b>` : "");
    function armyHtml(a, foes) { if (!on()) return ""; const s = S(), f = a.side, g = lvl(a);
      const mates = X.armiesIn(a.region, f).filter((b) => b !== a && can(f, { t: "mg", id: a.id, b: b.id })); const L = advs(a, null, a.region);
      const line = (b, o, k, v, n) => btn(o, `${v} ${tx(k)}${pr(n)}`, tx(k + "H"), b ? "on" : "");
      return `<p class="small">🎖 ${tx("gen")}: <b>${tx("gen" + g)}</b> ${"★".repeat(g)}${hurt(a) ? ` · 🩹 ${tx("hurt")}` : ""} · ${tx("morale")}: <b>${MOR(a.mor || 0)}</b></p>${L.length ? `<p class="small">${tx("adv")}: ${L.map((x) => `${tx(x.k)} ${x.v > 0 ? "+" : ""}${x.v}`).join(", ")}</p>` : ""}
        ${foes.map((b) => `<p class="small cpfc" data-cpfc="${a.id}|${b.id}"><button type="button">🎲 ${tx("fc")}: ${esc(nm(b.region))}</button></p>`).join("")}
        <div class="cpacts">${line(a.force, { t: "fo", id: a.id, v: !a.force }, "force", "👣")}${line(a.hold, { t: "h", id: a.id, v: !a.hold }, "hold", "🗡")}
        ${can(f, { t: "ca", id: a.id }) ? line(0, { t: "ca", id: a.id }, "camp", "⛺", bill({ t: "ca" })) : eco() && a.camp === a.region ? `<span class="small">⛺ ${tx("campOn")}</span>` : ""}
        ${can(f, { t: "s2", id: a.id }) ? line(0, { t: "s2", id: a.id }, "scout2", "🔭", COST.scout2) : ""}${a.fake > s.turn ? `<span class="small">🎭 ${tx("fakeOn")}</span>` : line(0, { t: "fk", id: a.id }, "fake", "🎭", COST.fake)}
        ${mates.map((b) => btn({ t: "mg", id: a.id, b: b.id }, `🔗 ${tx("merge")} ${X.nUnits(b.army)} ${X.T("unitsWord")}`)).join("")}${a.army.corps.map((c, i) => (can(f, { t: "sp", id: a.id, c: i }) ? btn({ t: "sp", id: a.id, c: i }, `✂ ${tx("split", { n: i + 1 })}`) : "")).join("")}</div>
        <ul class="cptips small">${["force", "hold", ...(eco() ? ["camp"] : []), "fake"].map((k) => `<li><b>${tx(k)}</b>: ${tx(k + "H")}</li>`).join("")}</ul>`; }
    function cityHtml(r) { if (!on() || X.owner(r) !== S().me) return ""; const s = S(), f = s.me; const B = BL();
      const rows = B.filter((k) => can(f, { t: "b", r, k })).map((k) => `<li>${btn({ t: "b", r, k }, `${tx("b_" + k)}${bl(r, k) ? " " + (bl(r, k) + 1) : ""}${pr(bill({ t: "b", r, k }))}`)}<small>${tx("h_" + k)}</small></li>`).join("");
      const have = B.filter((k) => bl(r, k)).map((k) => tx("b_" + k) + (k === "wall" && bl(r, k) > 1 ? " " + bl(r, k) : "")).join(", "); const big = (o, ic, k) => (can(f, o) ? `<li>${btn(o, `${ic} ${tx(k)}${pr(bill(o))}`)}${k === "garAdd" ? `<small>${tx("garHelp")}</small>` : ""}</li>` : "");
      return `<div class="cpsel cpcityp" id="cpCityP"><b>🏛 ${tx("city", { c: esc(nm(r)) })}</b><p class="small">${have ? `${tx("built")}: ${have} · ` : ""}${tx("garrison")}: ${gar(r)}/${GAR_MAX} · ${tx("resist", { k: need(r) })}</p>
        <ul class="cpbuild">${big({ t: "g", r }, "🛡", "garAdd")}${rows}${big({ t: "n", r }, "⚔", "recruit")}${big({ t: "n", r, k: "horse" }, "🐎", "recHorse")}${big({ t: "n", r, k: "eleph" }, "🐘", "recEleph")}${big({ t: "f", r }, "⛵", "fleetBuy")}</ul>
        ${r === X.capOf(f) ? `<details><summary>💰 ${tx("merc")}</summary><p class="small mut">${tx("mercHelp", { u: UPKEEP })}</p><ul class="cpbuild">${(MERC[s.theme] || []).filter((m) => X.list(m.l)).map((m, k) => { const i = MERC[s.theme].indexOf(m), o = { t: "m", i }; return `<li>${can(f, o) ? btn(o, `${esc(X.listName(m.l))}${pr(COST.merc)}`) : `<span class="mut">${esc(X.listName(m.l))} · ${ICON[m.need] || ""} ${tx("mercNeed", { r: tx("r_" + m.need) })}</span>`}</li>`; }).join("")}</ul></details>` : ""}</div>`; }
    function fleetsHtml(sel) { if (!on()) return ""; const L = fleets().filter((x) => x.side === S().me); if (!L.length) return ""; return `<h4>⛵ ${tx("fleets")}</h4>${sel ? `<p class="small mut">${tx("fleetH")}</p>` : ""}<ul class="cpmine">${L.map((x) => `<li><button type="button" data-cpfl="${x.id}"${x.fresh ? " disabled" : ""} class="${sel === x.id ? "on" : ""}"><span>⛵</span><span><b>${esc(nm(x.region))}</b>${x.to ? ` → <b>${esc(nm(x.to))}</b>` : ""}</span></button></li>`).join("")}</ul>`; }
    function objHtml() { if (!on()) return ""; const s = S(), L = objList(s.me).filter((o) => s.obj && s.obj[o.i] !== "-"); if (!L.length) return ""; return `<details class="cpobj"><summary>🏆 ${tx("obj")}</summary><ul>${L.map((o) => { const d = (s.obj || {})[o.i]; return `<li class="${d ? "done" : ""}">${esc(o.t)}: ${o.ids.map((r) => `<span class="${X.owner(r) === s.me ? "ok" : ""}">${esc(nm(r))}</span>`).join(", ")} · 💰${o.n}${d ? ` · ✓ ${tx("objDone")} (${esc(X.fN(d))})` : ""}</li>`; }).join("")}</ul></details>`; }
    const rulesHtml = () => (on() ? `<details class="cphelp"><summary>${tx("rulesT")}</summary><ul class="small">${tx("rules")}</ul></details>` : "");
    function cardHtml(r) { if (!on()) return ""; const s = S(), o = X.owner(r), g = (s.siege || {})[r], L = [];
      if (res(r)) L.push(`${ICON[res(r)]} ${tx("r_" + res(r))}`); if (o === s.me || !o) { BL().forEach((k) => bl(r, k) && L.push(tx("b_" + k) + (bl(r, k) > 1 ? " " + bl(r, k) : ""))); if (gar(r)) L.push(`${tx("garrison")} ${gar(r)}`); } else if (bl(r, "wall")) L.push(tx("b_wall") + " " + bl(r, "wall"));
      return `${L.length ? `<p class="small">${L.join(" · ")}</p>` : ""}${o && o !== s.me && need(r) ? `<p class="small">🏰 ${tx("resist", { k: need(r) })}</p>` : ""}${g ? `<p class="small"><b>🔥 ${tx("siege", { n: g.n, k: need(r) })}</b></p>` : ""}${o && blocked(r, o) ? `<p class="small">⛵ ${tx("blocked")}</p>` : ""}${fleetAt(r).length ? `<p class="small">⛵ ${[...new Set(fleetAt(r).map((x) => x.side))].map((f) => `${esc(X.fN(f))}: ${fleetAt(r, f).length}`).join(", ")}</p>` : ""}`; }
    // risorse: riga nell'intestazione, scheda nel regno (produzione, consumo, tasse, mercanti) e spiegazione
    const ecoBar = () => { if (!eco() || !X.facs()[S().me]) return ""; const k = stock(S().me), m = season() === "winter" ? { w: 0, i: 0, f: 0 } : makes(S().me); const e = eatsAll(S().me, season() === "winter"); return `<span class="cpstock">${RK.map((q) => { const d = m[q] - (q === "f" ? e : 0); return `<span title="${esc(tx("s_" + q))}"${q === "f" && k.f + d < 0 ? ' class="bad"' : ""}>${SIC[q]} ${k[q]} <small>(${d >= 0 ? "+" : "−"}${Math.abs(d)})</small></span>`; }).join("")}</span>`; };
    const ecoHelp = () => (eco() ? `<details class="cphelp"><summary>${SIC.w} ${tx("ecoT")}</summary><ul class="small">${tx("eco")}</ul></details>` : "");
    function ecoHtml(ord) { if (!eco()) return ""; const f = S().me, k = stock(f), m = makes(f), t = taxOf(f);
      return `<ul class="cpecol">${RK.map((q) => `<li><b>${SIC[q]} ${tx("s_" + q)}: ${k[q]}</b><small>+${m[q]} ${tx("perS")}${q === "f" ? ` · ${en() ? "armies eat" : "gli eserciti ne mangiano"} ${eatsAll(f)} (❄ ${eatsAll(f, true)})` : ""}</small>${ord ? `<span class="row wrapr">${btn({ t: "bx", k: q }, `${tx("buyR")}${pr({ c: 15 })}`)}${can(f, { t: "sx", k: q }) ? btn({ t: "sx", k: q }, `${tx("sellR")} <b class="pr">+💰5</b>`) : ""}</span>` : ""}</li>`).join("")}</ul><p class="small mut">${tx("trade")}: ${tx("tradeH")}.</p>
        <h4>💰 ${tx("tax")}: ${tx("tax" + t)}</h4>${ord ? `<p class="row wrapr">${[0, 1, 2].map((v) => (v === t ? `<button type="button" class="cpact on" disabled>${tx("tax" + v)}</button>` : btn({ t: "tx", v }, tx("tax" + v)))).join("")}</p>` : ""}<p class="small mut">${tx("taxH")}</p>${ecoHelp()}`; }
    // simboli presenti in questa campagna e regola di ognuno
    const symList = () => { const M = (X.theme().map) || {}, N = Object.values(R()), rs = new Set(Object.values(RES[S().theme] || {})); return ["land", "sea", "cap", "lane", "army", "scout", ...(on() && (M.riv || []).length ? ["river"] : []), ...(N.some((r) => r.mud) ? ["mud"] : []), ...(on() ? ["wall", "siege", "fleet", ...["mine", "grain", "horse", "eleph"].filter((k) => rs.has(k))] : [])]; };
    const symRule = (k) => [tx("Y_" + k), on() && TX["Yp_" + k] ? tx("Yp_" + k) : "", eco() && TX["Ye_" + k] ? tx("Ye_" + k) : ""].filter(Boolean).join(" ");
    // segni sulla mappa: mura attorno alla città, risorse, assedi, flotte
    function marks(Rg, K, selF) { if (!on()) return ""; const s = S(); let out = "";
      const M = X.theme().map; ((M && M.riv) || []).forEach((i) => { const d = M.roads && M.roads[i]; if (!d) return; const q = (d.match(/-?[\d.]+,-?[\d.]+/g) || []).map((z) => z.split(",").map(Number)); if (q.length < 2) return; let L = 0; const sg = q.slice(1).map((z, k) => Math.hypot(z[0] - q[k][0], z[1] - q[k][1])); L = sg.reduce((x, y) => x + y, 0) / 2; let k = 0; while (L > sg[k]) L -= sg[k++]; const t = L / (sg[k] || 1), x = q[k][0] + (q[k + 1][0] - q[k][0]) * t, y = q[k][1] + (q[k + 1][1] - q[k][1]) * t;
        out += `<g class="cpbridge" data-cpsy="river" data-cpe="${i}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(K * .8).toFixed(3)})"><circle class="hit" r="11"/>${BRIDGE}</g>`; });
      Object.values(Rg).forEach((r) => { const w = bl(r.id, "wall"); if (w) out += `<circle class="cpwall" cx="${r.x}" cy="${r.y}" r="${(X.isCap(s, r.id) ? 13.5 : 11.5) * K}" style="stroke-width:${(1.6 + w * .8) * K};stroke-dasharray:${3 * K} ${1.6 * K}"/>`;
        const k = res(r.id); if (k) out += `<g class="cpresb"><circle cx="${r.x + 10 * K}" cy="${r.y + 9.5 * K}" r="${6.4 * K}" style="stroke-width:${.9 * K}"/><text class="cpres" x="${r.x + 10 * K}" y="${r.y + 12.6 * K}" style="font-size:${8.6 * K}px">${ICON[k]}</text></g>`; if ((s.siege || {})[r.id]) out += `<text class="cpres" x="${r.x - 12 * K}" y="${r.y + 14 * K}" style="font-size:${12 * K}px">🔥</text>`; });
      const by = {}; fleets().forEach((x) => (by[x.region] = by[x.region] || []).push(x));
      Object.entries(by).forEach(([r, L]) => L.forEach((x, i) => { const q = Rg[r]; out += `<g class="cpship${x.side === s.me && !x.fresh ? " mine" : ""}${selF === x.id ? " sel" : ""}" data-cpship="${x.id}" data-cpat="${r}" transform="translate(${q.x + (19 + i * 13) * K} ${q.y - 1 * K}) scale(${K})"><path class="hull" d="M-8,2 H8 L5.4,7 H-5.4Z"/><path class="mast" d="M0,2 V-9"/><path class="sail" d="M.8,-8.6 C7,-7 7,-2 .8,.4Z M-.8,-8.6 C-5,-6 -5,-2 -.8,.4Z" fill="${X.color(x.side)}"/></g>${x.to ? `<path class="cporder o2" style="stroke:${X.color(x.side)}" stroke-dasharray="4 4" d="M${q.x},${q.y} L${Rg[x.to].x},${Rg[x.to].y}"/>` : ""}`; }));
      return out; }
    return { BRIDGE, symList, symRule, share, riverEdge, on, tx, act, can, price, bl, gar, res, need, bonus, blocked, adv, advs, edge, fight, forecast, fcText, after, losses, extraMove, lvl, fleets, fleetReach, moveFleets, marching, ambushes, conquer, sweepSieges, winterSafe, newSeason, objectives, start, botOrders, botActs, armyHtml, cityHtml, fleetsHtml, objHtml, rulesHtml, cardHtml, marks, MERC, RES, COST, ICON, UPKEEP, hurt, objList, eco, BL, stock, yieldOf, makes, eatsAll, taxOf, taxMul, bill, unitBill, afford, pay, billTxt, feed, ecoHtml, ecoBar, ecoHelp, SIC, RK };
  };
})();
