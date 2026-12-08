// Guida per organizzatori di tornei (pagina #guida), in 5 lingue.
// I nomi dei pulsanti vengono dalle traduzioni dell'interfaccia (T), così coincidono con il sito.
(function (root) {
  "use strict";
  const ico = {
    org: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M8 18h32M16 6v8M32 6v8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M16 27l5 5 11-11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chk: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 6h18l8 8v28H12z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 6v8h8M18 22h14M18 28h14M18 34h8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    ref: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M24 14v10l7 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    ply: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="17" cy="17" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="33" cy="17" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M6 40c1-7 6-11 11-11s10 4 11 11M22 40c1-7 6-11 11-11s9 4 10 11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    eye: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 24s8-13 20-13 20 13 20 13-8 13-20 13S4 24 4 24z" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ciclo di un turno, con i colori del sito; c = etichette nella lingua
  const cycle = (c) => `<svg class="gcycle" viewBox="0 0 760 300" role="img" aria-label="${esc(c.title)}">
    <defs><marker id="g-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8a7a5c"/></marker></defs>
    <g fill="none" stroke="#8a7a5c" stroke-width="1.6">
      <path d="M175 130H200" marker-end="url(#g-arrow)"/><path d="M350 130H375" marker-end="url(#g-arrow)"/><path d="M525 130H562" marker-end="url(#g-arrow)"/>
      <path d="M626 170V222" marker-end="url(#g-arrow)"/><path d="M626 90V66H450V102" marker-end="url(#g-arrow)"/><path d="M531 250H100V158" marker-end="url(#g-arrow)"/>
    </g>
    <g font-family="IBM Plex Sans, system-ui, sans-serif" text-anchor="middle">
      <rect x="25" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="100" y="127" font-size="14" font-weight="600" fill="#2a241c">${esc(c.pair)}</text><text x="100" y="146" font-size="12" fill="#7a6f60">${esc(c.pairWho)}</text>
      <rect x="200" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="275" y="127" font-size="14" font-weight="600" fill="#2a241c">${esc(c.game)}</text><text x="275" y="146" font-size="12" fill="#7a6f60">${esc(c.gameWho)}</text>
      <rect x="375" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="450" y="127" font-size="14" font-weight="600" fill="#2a241c">${esc(c.send)}</text><text x="450" y="146" font-size="12" fill="#7a6f60">${esc(c.sendWho)}</text>
      <polygon points="562,130 626,90 690,130 626,170" fill="#f3e7c8" stroke="#a8812f" stroke-width="1.6"/><text x="626" y="135" font-size="14" font-weight="600" fill="#2a241c">${esc(c.check)}</text>
      <rect x="531" y="222" width="190" height="56" rx="8" fill="#2c4a3e" stroke="#2c4a3e"/><text x="626" y="247" font-size="14" font-weight="600" fill="#f6e7c4">${esc(c.stand)}</text><text x="626" y="266" font-size="12" fill="#d8e3d2">${esc(c.standWho)}</text>
      <text x="538" y="58" font-size="12" fill="#7a6f60">${esc(c.reject)}</text>
      <text x="676" y="200" font-size="12" fill="#7a6f60">${esc(c.ok)}</text>
      <text x="315" y="241" font-size="12" fill="#7a6f60">${esc(c.next)}</text>
    </g></svg>`;

  // ---------- testi ----------
  // b(k) = nome del pulsante come appare nel sito, in grassetto
  const TX = {
    it: (b) => ({
      title: "Organizzare un torneo",
      lead: "Dalla creazione alla classifica finale, tutto si fa dal sito: iscrizioni con le liste, controllo del list checker, abbinamenti svizzeri, risultati inviati dai tavoli con il QR code e punteggi calcolati con le formule ufficiali ADLG V4.",
      see: "Vedi i tornei", rolesT: "Chi fa cosa",
      roles: [["Organizzatore", "Chi crea il torneo. Gestisce tutto: dati, liste ricevute, abbinamenti, risultati, classifica."],
        ["List checker", "Indicato dall'organizzatore. Approva, rifiuta e sblocca le liste; può gestire abbinamenti e risultati."],
        ["Arbitro", "Indicato dall'organizzatore. Fa gli abbinamenti, convalida i risultati, corregge e decide gli ex-aequo."],
        ["Giocatori", "Inviano la lista prima del torneo e il risultato della propria partita dal QR del tavolo."],
        ["Tutti", "Anche senza account vedono tornei, abbinamenti, risultati convalidati e classifica, senza poter modificare nulla."]],
      phasesT: "Le fasi del torneo",
      phases: [["Crea il torneo", "Dati, sede, programma, liste ammesse, staff."], ["Raccogli le liste", "I giocatori inviano, il list checker controlla."], ["Prepara la gara", "Importa gli iscritti, imposta i punteggi, stampa i QR."], ["Gioca i turni", "Abbinamenti, invio dai tavoli, convalida."], ["Classifica", "Aggiornata a ogni convalida, visibile a tutti."]],
      s1: "Crea il torneo", s1i: `Accedi, apri ${b("navTour")} → ${b("myTours")} e clicca ${b("orgNew")}. Il modulo chiede:`,
      s1a: ["<b>Dati principali</b>: nome, città, date di inizio e fine, punti (100, 200 o 300), descrizione.", "<b>Sede</b>: indirizzo e punto sulla mappa; il torneo compare nella mappa dei tornei.", "<b>Scadenza delle liste</b>: dopo questa data e ora le liste sono bloccate.", "<b>Programma</b>: per ogni giorno le partite e l'orario di inizio."],
      s1b: ["<b>Liste ammesse</b>: tutte, alcune (es. 1-20, 53), un periodo storico o entrambi; alleati ammessi, vietati o obbligatori.", "<b>Regole aggiuntive</b>: minimi, massimi o esclusioni per tipo di truppa.", "<b>Staff</b>: nome dell'organizzatore; list checker e arbitro si scelgono cercandoli tra gli utenti registrati (nome, club o email) oppure si invitano con la loro email: ricevono un'email e hanno l'accesso appena si registrano. Le email non vengono mostrate.", "<b>Pubblicato</b>: spento è una bozza visibile solo allo staff; acceso, il torneo compare a tutti."],
      s1tip: "Usa una bozza per provare tutta la procedura prima del giorno della gara.",
      s2: "Raccogli le liste",
      s2l: ["Il giocatore indica nel <b>profilo</b> nome, cognome e <b>club o città</b>: senza club la lista non si può inviare.", `Dalla scheda del torneo clicca ${b("createForT")}: il costruttore mostra solo gli eserciti ammessi e controlla le regole.`, `Salva la lista e la invia con ${b("sendChecker")}; il list checker la riceve anche per email.`, `Il list checker, dall'area ${b("navChecker")}, la approva o la rifiuta e può pubblicare l'elenco degli iscritti.`, "Dopo la scadenza le liste sono bloccate. Uno <b>sblocco</b> permette al giocatore di correggerla e reinviarla una volta, con lo stesso esercito."],
      s3: "Prepara la gara", s3i: `Apri ${b("tgManage", "🏆 ")} dal torneo.`,
      setT: "Impostazioni", setL: ["<b>Unità</b> per i punteggi: <i>fisse</i> (quelle della lista) o <i>variabili</i> (indicate a ogni partita).", "<b>Numero di turni</b>, proposto dal programma.", "<b>Stesso club o città</b>: possono incontrarsi sempre, non il primo giorno, oppure mai.", "<b>Turno di riposo</b>: punti proposti (60), modificabili per ogni giocatore."],
      plT: "Giocatori", plL: [`${b("tgImport")}: nome, club, esercito e unità dalla lista di ognuno.`, `${b("tgAdd")} per chi si iscrive sul posto.`, `${b("tgAdjust")} (es. −10 per lista in ritardo), ${b("tgTie")}, ${b("tgDropped")}.`],
      shPl: "Scheda Giocatori: club, esercito e unità di ogni iscritto",
      qrT: "QR code dei tavoli", qr: `Nella scheda ${b("tg_rounds")} il pulsante ${b("tbQrBtn", "▦ ")} apre un foglio da stampare, un QR per tavolo. Ogni QR vale per tutto il torneo e porta sempre alla partita del turno in corso su quel tavolo: si stampano una volta sola.`, shQr: "Il foglio dei QR code, uno per tavolo",
      s4: "Gioca i turni", s4i: "Ogni turno ripete lo stesso ciclo. Un invio scartato torna al tavolo; solo un risultato convalidato aggiorna la classifica.",
      cyc: { title: "Ogni turno: solo il risultato convalidato entra in classifica", pair: "Abbinamenti", pairWho: "arbitro", game: "Partita al tavolo", gameWho: "giocatori", send: "Invio dal QR", sendWho: "un giocatore del tavolo", check: "Convalida?", stand: "Classifica aggiornata", standWho: "visibile a tutti", reject: "scarta: nuovo invio o correzione a mano", ok: "convalida", next: "turno successivo" },
      pairT: "Abbinamenti", pair1: `L'arbitro clicca ${b("tgPairBtn", "", { n: 1 })}. Il primo turno è casuale; dal secondo si incontrano giocatori con punti simili, senza rivincite (sistema svizzero). Con giocatori dispari riposa l'ultimo in classifica che non ha ancora riposato.`,
      pair2: `Prima di salvare si può cambiare qualsiasi coppia: i problemi compaiono in rosso (<i>già incontrati</i>, <i>stesso club/città</i>, <i>giocatore ripetuto</i>). Poi ${b("tgSavePair")} e, se serve, ${b("tgPrint")}.`, shPair: "Abbinamento proposto, modificabile prima di salvare",
      shTab: "La pagina del tavolo sul telefono", tabT: "Risultato dal tavolo", tab1: "A fine partita un giocatore inquadra il QR del tavolo e inserisce esito, perdite (punti coesione), generali persi, accampamento perso e una nota.",
      tabL: ["Si può inviare solo il risultato della partita di quel tavolo.", "Se i giocatori hanno un account, bisogna accedere con il proprio; per chi è stato aggiunto a mano bastano il QR e il nome.", "Il risultato non conta finché l'arbitro non lo convalida."],
      valT: "Convalida", val: `Nella scheda ${b("tg_rounds")} compare <b>📩 risultati da convalidare</b>. Sotto ogni partita l'arbitro vede gli invii, con l'indicazione se i due giocatori hanno scritto la stessa cosa, e sceglie ${b("tbValidate")} o ${b("tbReject")}. Può sempre correggere a mano esito, perdite, generali e accampamenti.`, shVal: "Un risultato inviato dal tavolo, in attesa di convalida",
      s5: "Punteggi e classifica", s5i: "I punti si calcolano con le formule del foglio ufficiale ADLG V4, arrotondando per difetto. Le perdite sono punti coesione, le unità sono il punto di rottura dell'esercito.",
      f: [["Vittoria", "100 − 20 × perdite proprie ÷ unità proprie"], ["Sconfitta", "10 + 20 × perdite inflitte ÷ unità avversarie"], ["Pareggio", "40 + 2 × (10 × perdite inflitte ÷ unità avversarie) − 10 × perdite proprie ÷ unità proprie <small>(58 se l'esercito arriva alla rotta)</small>"], ["Riposo", "punti scelti dall'organizzatore, 60 di partenza"]],
      ex: "Esempio: chi vince perdendo 5 punti coesione su 24 unità prende 100 − 4 = 96 punti. Le perdite dell'esercito sconfitto e in rotta si possono lasciare vuote.",
      ordT: "Ordine di classifica", ord: ["Punti totali, con gli aggiustamenti.", "Somma dei punti degli avversari incontrati.", "Ex-aequo deciso dall'arbitro."],
      ord2: `La classifica mostra anche vittorie, pareggi, sconfitte, <b>generali uccisi</b>, <b>accampamenti catturati</b> e i punti di ogni turno. Si ordina cliccando le intestazioni e si scarica con ${b("tgCsv")}.`, shSt: "La classifica dopo il primo turno",
      s6: "Cosa vedono i giocatori", s6l: ["<b>Scheda del torneo</b>: date, sede sulla mappa, programma, liste ammesse, regole, nomi di organizzatore, arbitro e list checker.", "<b>Turni</b>: abbinamenti, esiti, generali e accampamenti, punti di ogni partita.", "<b>Classifica</b> completa, aggiornata a ogni convalida."],
      privT: "Riservato allo staff", priv: "Unità degli eserciti, perdite, invii non ancora convalidati ed email di arbitro e list checker.",
      foot: "ADLG Armylist · guida per organizzatori", shotsNote: "",
    }),
    en: (b) => ({
      title: "Organising a tournament",
      lead: "From set-up to final standings, everything happens on the site: entries with army lists, list checking, Swiss pairings, results sent from the tables with a QR code and scores calculated with the official ADLG V4 formulas.",
      see: "See tournaments", rolesT: "Who does what",
      roles: [["Organiser", "Whoever creates the tournament. Manages everything: details, received lists, pairings, results, standings."],
        ["List checker", "Named by the organiser. Approves, rejects and unlocks lists; can manage pairings and results."],
        ["Umpire", "Named by the organiser. Makes the pairings, validates results, corrects them and settles ties."],
        ["Players", "Send their list before the tournament and their game result from the table's QR code."],
        ["Everyone", "Even without an account they see tournaments, pairings, validated results and standings, but can't change anything."]],
      phasesT: "Tournament stages",
      phases: [["Create the tournament", "Details, venue, schedule, allowed lists, staff."], ["Collect the lists", "Players send them, the list checker reviews them."], ["Prepare the event", "Import entrants, set scoring, print the QR codes."], ["Play the rounds", "Pairings, results from the tables, validation."], ["Standings", "Updated at every validation, visible to all."]],
      s1: "Create the tournament", s1i: `Log in, open ${b("navTour")} → ${b("myTours")} and click ${b("orgNew")}. The form asks for:`,
      s1a: ["<b>Main details</b>: name, city, start and end dates, points (100, 200 or 300), description.", "<b>Venue</b>: address and point on the map; the tournament appears on the tournaments map.", "<b>List deadline</b>: after this date and time lists are locked.", "<b>Schedule</b>: the games of each day and their start times."],
      s1b: ["<b>Allowed lists</b>: all, some (e.g. 1-20, 53), a historical period or both; allies allowed, forbidden or compulsory.", "<b>Extra rules</b>: minimums, maximums or exclusions by troop type.", "<b>Staff</b>: organiser's name; the list checker and the umpire are picked by searching registered users (name, club or email) or invited by email: they get an email and have access as soon as they sign up. Emails are never shown.", "<b>Published</b>: off, it's a draft only the staff can see; on, everyone sees it."],
      s1tip: "Use a draft to rehearse the whole procedure before the event.",
      s2: "Collect the lists",
      s2l: ["The player enters first and last name and <b>club or home city</b> in their <b>profile</b>: without a club the list can't be sent.", `From the tournament card they click ${b("createForT")}: the builder shows only allowed armies and checks the rules.`, `They save the list and send it with ${b("sendChecker")}; the list checker also gets it by email.`, `In the ${b("navChecker")} area the list checker approves or rejects it and can publish the list of entrants.`, "After the deadline lists are locked. An <b>unlock</b> lets the player fix and resend it once, with the same army."],
      s3: "Prepare the event", s3i: `Open ${b("tgManage", "🏆 ")} from the tournament.`,
      setT: "Settings", setL: ["<b>Units</b> for scoring: <i>fixed</i> (from the list) or <i>variable</i> (entered for each game).", "<b>Number of rounds</b>, suggested by the schedule.", "<b>Same club or city</b>: may always meet, not on the first day, or never.", "<b>Bye</b>: suggested points (60), changeable for each player."],
      plT: "Players", plL: [`${b("tgImport")}: name, club, army and units from each list.`, `${b("tgAdd")} for walk-in entrants.`, `${b("tgAdjust")} (e.g. −10 for a late list), ${b("tgTie")}, ${b("tgDropped")}.`],
      shPl: "Players tab: club, army and units of every entrant",
      qrT: "Table QR codes", qr: `In the ${b("tg_rounds")} tab the ${b("tbQrBtn", "▦ ")} button opens a printable sheet, one QR per table. Each QR works for the whole tournament and always leads to the current round's game on that table: print them once.`, shQr: "The QR code sheet, one per table",
      s4: "Play the rounds", s4i: "Every round repeats the same cycle. A discarded submission goes back to the table; only a validated result updates the standings.",
      cyc: { title: "Each round: only validated results reach the standings", pair: "Pairings", pairWho: "umpire", game: "Game at the table", gameWho: "players", send: "Send via QR", sendWho: "a player at the table", check: "Validate?", stand: "Standings updated", standWho: "visible to all", reject: "discard: new submission or manual fix", ok: "validate", next: "next round" },
      pairT: "Pairings", pair1: `The umpire clicks ${b("tgPairBtn", "", { n: 1 })}. Round one is random; from round two players on similar points meet, with no rematches (Swiss system). With an odd number of players the lowest-ranked player who hasn't had one gets the bye.`,
      pair2: `Before saving any pairing can be changed: problems show in red (<i>already met</i>, <i>same club/city</i>, <i>repeated player</i>). Then ${b("tgSavePair")} and, if needed, ${b("tgPrint")}.`, shPair: "Proposed pairings, editable before saving",
      shTab: "The table page on a phone", tabT: "Result from the table", tab1: "After the game a player scans the table's QR code and enters the result, losses (cohesion points), generals lost, camp lost and a note.",
      tabL: ["Only the result of that table's game can be sent.", "If players have accounts they must log in with their own; for players added by hand the QR and a name are enough.", "The result doesn't count until the umpire validates it."],
      valT: "Validation", val: `The ${b("tg_rounds")} tab shows <b>📩 results to validate</b>. Under each game the umpire sees the submissions, whether both players reported the same thing, and chooses ${b("tbValidate")} or ${b("tbReject")}. Result, losses, generals and camps can always be corrected by hand.`, shVal: "A result sent from a table, waiting for validation",
      s5: "Scoring and standings", s5i: "Points use the formulas of the official ADLG V4 sheet, rounded down. Losses are cohesion points, units are the army's break point.",
      f: [["Win", "100 − 20 × own losses ÷ own units"], ["Loss", "10 + 20 × losses inflicted ÷ enemy units"], ["Draw", "40 + 2 × (10 × losses inflicted ÷ enemy units) − 10 × own losses ÷ own units <small>(58 if the army breaks)</small>"], ["Bye", "points chosen by the organiser, 60 by default"]],
      ex: "Example: winning with 5 cohesion points lost out of 24 units gives 100 − 4 = 96 points. A beaten, broken army's losses can be left empty.",
      ordT: "Ranking order", ord: ["Total points, including adjustments.", "Sum of the opponents' points.", "Ex-aequo set by the umpire."],
      ord2: `The standings also show wins, draws, losses, <b>generals killed</b>, <b>camps taken</b> and the points of each round. Sort by clicking the headers and download with ${b("tgCsv")}.`, shSt: "Standings after round one",
      s6: "What players see", s6l: ["<b>Tournament card</b>: dates, venue on the map, schedule, allowed lists, rules, names of organiser, umpire and list checker.", "<b>Rounds</b>: pairings, results, generals and camps, points of each game.", "<b>Standings</b> in full, updated at every validation."],
      privT: "Staff only", priv: "Army units, losses, submissions not yet validated and the umpire's and list checker's emails.",
      foot: "ADLG Armylist · organiser's guide", shotsNote: "Screenshots show the site in Italian.",
    }),
    fr: (b) => ({
      title: "Organiser un tournoi",
      lead: "De la création au classement final, tout se fait sur le site : inscriptions avec les listes, contrôle du list checker, appariements suisses, résultats envoyés depuis les tables par QR code et points calculés avec les formules officielles ADLG V4.",
      see: "Voir les tournois", rolesT: "Qui fait quoi",
      roles: [["Organisateur", "Celui qui crée le tournoi. Il gère tout : informations, listes reçues, appariements, résultats, classement."],
        ["List checker", "Désigné par l'organisateur. Approuve, refuse et débloque les listes ; peut gérer appariements et résultats."],
        ["Arbitre", "Désigné par l'organisateur. Fait les appariements, valide les résultats, les corrige et tranche les égalités."],
        ["Joueurs", "Envoient leur liste avant le tournoi et le résultat de leur partie via le QR de la table."],
        ["Tout le monde", "Même sans compte, voit tournois, appariements, résultats validés et classement, sans rien pouvoir modifier."]],
      phasesT: "Les étapes du tournoi",
      phases: [["Créer le tournoi", "Informations, lieu, programme, listes admises, staff."], ["Recevoir les listes", "Les joueurs envoient, le list checker contrôle."], ["Préparer l'événement", "Importer les inscrits, régler les points, imprimer les QR."], ["Jouer les rondes", "Appariements, envoi depuis les tables, validation."], ["Classement", "Mis à jour à chaque validation, visible par tous."]],
      s1: "Créer le tournoi", s1i: `Connectez-vous, ouvrez ${b("navTour")} → ${b("myTours")} et cliquez sur ${b("orgNew")}. Le formulaire demande :`,
      s1a: ["<b>Informations</b> : nom, ville, dates de début et de fin, points (100, 200 ou 300), description.", "<b>Lieu</b> : adresse et point sur la carte ; le tournoi apparaît sur la carte des tournois.", "<b>Date limite des listes</b> : après cette date et heure, les listes sont bloquées.", "<b>Programme</b> : les parties de chaque jour et leur heure de début."],
      s1b: ["<b>Listes admises</b> : toutes, certaines (ex. 1-20, 53), une période historique ou les deux ; alliés admis, interdits ou obligatoires.", "<b>Règles supplémentaires</b> : minimums, maximums ou exclusions par type de troupe.", "<b>Staff</b> : nom de l'organisateur ; le list checker et l'arbitre se choisissent en cherchant parmi les inscrits (nom, club ou e-mail) ou s'invitent par e-mail : ils reçoivent un e-mail et ont l'accès dès leur inscription. Les e-mails ne sont jamais affichés.", "<b>Publié</b> : désactivé, c'est un brouillon visible par le staff seulement ; activé, tout le monde le voit."],
      s1tip: "Utilisez un brouillon pour tester toute la procédure avant le jour J.",
      s2: "Recevoir les listes",
      s2l: ["Le joueur indique dans son <b>profil</b> prénom, nom et <b>club ou ville</b> : sans club, la liste ne peut pas être envoyée.", `Depuis la fiche du tournoi, il clique sur ${b("createForT")} : le constructeur ne montre que les armées admises et contrôle les règles.`, `Il enregistre la liste et l'envoie avec ${b("sendChecker")} ; le list checker la reçoit aussi par email.`, `Dans l'espace ${b("navChecker")}, le list checker l'approuve ou la refuse et peut publier la liste des inscrits.`, "Après la date limite, les listes sont bloquées. Un <b>déblocage</b> permet au joueur de la corriger et de la renvoyer une fois, avec la même armée."],
      s3: "Préparer l'événement", s3i: `Ouvrez ${b("tgManage", "🏆 ")} depuis le tournoi.`,
      setT: "Paramètres", setL: ["<b>Unités</b> pour les points : <i>fixes</i> (celles de la liste) ou <i>variables</i> (saisies à chaque partie).", "<b>Nombre de rondes</b>, proposé par le programme.", "<b>Même club ou ville</b> : peuvent toujours se rencontrer, pas le premier jour, ou jamais.", "<b>Exempt</b> : points proposés (60), modifiables pour chaque joueur."],
      plT: "Joueurs", plL: [`${b("tgImport")} : nom, club, armée et unités depuis chaque liste.`, `${b("tgAdd")} pour les inscriptions sur place.`, `${b("tgAdjust")} (ex. −10 pour liste en retard), ${b("tgTie")}, ${b("tgDropped")}.`],
      shPl: "Onglet Joueurs : club, armée et unités de chaque inscrit",
      qrT: "QR codes des tables", qr: `Dans l'onglet ${b("tg_rounds")}, le bouton ${b("tbQrBtn", "▦ ")} ouvre une feuille à imprimer, un QR par table. Chaque QR vaut pour tout le tournoi et mène toujours à la partie de la ronde en cours sur cette table : on les imprime une seule fois.`, shQr: "La feuille des QR codes, un par table",
      s4: "Jouer les rondes", s4i: "Chaque ronde répète le même cycle. Un envoi écarté retourne à la table ; seul un résultat validé met à jour le classement.",
      cyc: { title: "Chaque ronde : seul le résultat validé entre au classement", pair: "Appariements", pairWho: "arbitre", game: "Partie à la table", gameWho: "joueurs", send: "Envoi par QR", sendWho: "un joueur de la table", check: "Valider ?", stand: "Classement à jour", standWho: "visible par tous", reject: "écarter : nouvel envoi ou correction", ok: "valider", next: "ronde suivante" },
      pairT: "Appariements", pair1: `L'arbitre clique sur ${b("tgPairBtn", "", { n: 1 })}. La première ronde est aléatoire ; ensuite les joueurs aux points proches se rencontrent, sans revanche (système suisse). Avec un nombre impair, l'exempt est le dernier au classement qui ne l'a pas encore été.`,
      pair2: `Avant d'enregistrer, chaque paire peut être changée : les problèmes s'affichent en rouge (<i>déjà rencontrés</i>, <i>même club/ville</i>, <i>joueur répété</i>). Puis ${b("tgSavePair")} et, si besoin, ${b("tgPrint")}.`, shPair: "Appariements proposés, modifiables avant d'enregistrer",
      shTab: "La page de la table sur un téléphone", tabT: "Résultat depuis la table", tab1: "Après la partie, un joueur scanne le QR de la table et saisit le résultat, les pertes (points de cohésion), les généraux perdus, le camp perdu et une note.",
      tabL: ["Seul le résultat de la partie de cette table peut être envoyé.", "Si les joueurs ont un compte, il faut se connecter avec le sien ; pour les joueurs ajoutés à la main, le QR et un nom suffisent.", "Le résultat ne compte qu'après validation par l'arbitre."],
      valT: "Validation", val: `L'onglet ${b("tg_rounds")} affiche <b>📩 résultats à valider</b>. Sous chaque partie, l'arbitre voit les envois, s'ils concordent, et choisit ${b("tbValidate")} ou ${b("tbReject")}. Résultat, pertes, généraux et camps peuvent toujours être corrigés à la main.`, shVal: "Un résultat envoyé depuis une table, en attente de validation",
      s5: "Points et classement", s5i: "Les points suivent les formules de la feuille officielle ADLG V4, arrondies à l'inférieur. Les pertes sont des points de cohésion, les unités le point de rupture de l'armée.",
      f: [["Victoire", "100 − 20 × pertes subies ÷ unités propres"], ["Défaite", "10 + 20 × pertes infligées ÷ unités adverses"], ["Nul", "40 + 2 × (10 × pertes infligées ÷ unités adverses) − 10 × pertes subies ÷ unités propres <small>(58 en cas de déroute)</small>"], ["Exempt", "points choisis par l'organisateur, 60 par défaut"]],
      ex: "Exemple : une victoire avec 5 points de cohésion perdus sur 24 unités donne 100 − 4 = 96 points. Les pertes d'une armée battue et en déroute peuvent rester vides.",
      ordT: "Ordre du classement", ord: ["Points totaux, ajustements compris.", "Somme des points des adversaires.", "Ex-aequo fixé par l'arbitre."],
      ord2: `Le classement montre aussi victoires, nuls, défaites, <b>généraux tués</b>, <b>camps pris</b> et les points de chaque ronde. Triez en cliquant les en-têtes et téléchargez avec ${b("tgCsv")}.`, shSt: "Le classement après la première ronde",
      s6: "Ce que voient les joueurs", s6l: ["<b>Fiche du tournoi</b> : dates, lieu sur la carte, programme, listes admises, règles, noms de l'organisateur, de l'arbitre et du list checker.", "<b>Rondes</b> : appariements, résultats, généraux et camps, points de chaque partie.", "<b>Classement</b> complet, mis à jour à chaque validation."],
      privT: "Réservé au staff", priv: "Unités des armées, pertes, envois non validés et emails de l'arbitre et du list checker.",
      foot: "ADLG Armylist · guide de l'organisateur", shotsNote: "Les captures d'écran montrent le site en italien.",
    }),
    es: (b) => ({
      title: "Organizar un torneo",
      lead: "Desde la creación hasta la clasificación final, todo se hace en el sitio: inscripciones con las listas, control del list checker, emparejamientos suizos, resultados enviados desde las mesas con un código QR y puntos calculados con las fórmulas oficiales de ADLG V4.",
      see: "Ver torneos", rolesT: "Quién hace qué",
      roles: [["Organizador", "Quien crea el torneo. Lo gestiona todo: datos, listas recibidas, emparejamientos, resultados, clasificación."],
        ["List checker", "Designado por el organizador. Aprueba, rechaza y desbloquea listas; puede gestionar emparejamientos y resultados."],
        ["Árbitro", "Designado por el organizador. Hace los emparejamientos, valida los resultados, los corrige y decide los empates."],
        ["Jugadores", "Envían su lista antes del torneo y el resultado de su partida desde el QR de la mesa."],
        ["Todos", "Incluso sin cuenta ven torneos, emparejamientos, resultados validados y clasificación, sin poder cambiar nada."]],
      phasesT: "Las fases del torneo",
      phases: [["Crear el torneo", "Datos, sede, programa, listas admitidas, staff."], ["Recibir las listas", "Los jugadores envían, el list checker controla."], ["Preparar el evento", "Importar inscritos, ajustar los puntos, imprimir los QR."], ["Jugar las rondas", "Emparejamientos, envío desde las mesas, validación."], ["Clasificación", "Actualizada con cada validación, visible para todos."]],
      s1: "Crear el torneo", s1i: `Inicia sesión, abre ${b("navTour")} → ${b("myTours")} y pulsa ${b("orgNew")}. El formulario pide:`,
      s1a: ["<b>Datos principales</b>: nombre, ciudad, fechas de inicio y fin, puntos (100, 200 o 300), descripción.", "<b>Sede</b>: dirección y punto en el mapa; el torneo aparece en el mapa de torneos.", "<b>Plazo de las listas</b>: después de esta fecha y hora las listas quedan bloqueadas.", "<b>Programa</b>: las partidas de cada día y su hora de inicio."],
      s1b: ["<b>Listas admitidas</b>: todas, algunas (p. ej. 1-20, 53), un periodo histórico o ambos; aliados admitidos, prohibidos u obligatorios.", "<b>Reglas adicionales</b>: mínimos, máximos o exclusiones por tipo de tropa.", "<b>Staff</b>: nombre del organizador; el list checker y el árbitro se eligen buscando entre los usuarios registrados (nombre, club o correo) o se invitan por correo: reciben un correo y tienen acceso en cuanto se registran. Los correos nunca se muestran.", "<b>Publicado</b>: apagado es un borrador que solo ve el staff; encendido, lo ve todo el mundo."],
      s1tip: "Usa un borrador para ensayar todo el proceso antes del día del torneo.",
      s2: "Recibir las listas",
      s2l: ["El jugador indica en su <b>perfil</b> nombre, apellido y <b>club o ciudad</b>: sin club no se puede enviar la lista.", `Desde la ficha del torneo pulsa ${b("createForT")}: el constructor muestra solo los ejércitos admitidos y controla las reglas.`, `Guarda la lista y la envía con ${b("sendChecker")}; el list checker también la recibe por email.`, `En el área ${b("navChecker")}, el list checker la aprueba o la rechaza y puede publicar la lista de inscritos.`, "Tras el plazo las listas quedan bloqueadas. Un <b>desbloqueo</b> permite al jugador corregirla y reenviarla una vez, con el mismo ejército."],
      s3: "Preparar el evento", s3i: `Abre ${b("tgManage", "🏆 ")} desde el torneo.`,
      setT: "Ajustes", setL: ["<b>Unidades</b> para los puntos: <i>fijas</i> (las de la lista) o <i>variables</i> (indicadas en cada partida).", "<b>Número de rondas</b>, propuesto por el programa.", "<b>Mismo club o ciudad</b>: pueden enfrentarse siempre, no el primer día, o nunca.", "<b>Descanso</b>: puntos propuestos (60), modificables para cada jugador."],
      plT: "Jugadores", plL: [`${b("tgImport")}: nombre, club, ejército y unidades de cada lista.`, `${b("tgAdd")} para quien se inscribe en el momento.`, `${b("tgAdjust")} (p. ej. −10 por lista tardía), ${b("tgTie")}, ${b("tgDropped")}.`],
      shPl: "Pestaña Jugadores: club, ejército y unidades de cada inscrito",
      qrT: "Códigos QR de las mesas", qr: `En la pestaña ${b("tg_rounds")} el botón ${b("tbQrBtn", "▦ ")} abre una hoja para imprimir, un QR por mesa. Cada QR vale para todo el torneo y lleva siempre a la partida de la ronda en curso en esa mesa: se imprimen una sola vez.`, shQr: "La hoja de códigos QR, uno por mesa",
      s4: "Jugar las rondas", s4i: "Cada ronda repite el mismo ciclo. Un envío descartado vuelve a la mesa; solo un resultado validado actualiza la clasificación.",
      cyc: { title: "Cada ronda: solo el resultado validado entra en la clasificación", pair: "Emparejamientos", pairWho: "árbitro", game: "Partida en la mesa", gameWho: "jugadores", send: "Envío por QR", sendWho: "un jugador de la mesa", check: "¿Validar?", stand: "Clasificación al día", standWho: "visible para todos", reject: "descartar: nuevo envío o corrección", ok: "validar", next: "ronda siguiente" },
      pairT: "Emparejamientos", pair1: `El árbitro pulsa ${b("tgPairBtn", "", { n: 1 })}. La primera ronda es aleatoria; desde la segunda se enfrentan jugadores con puntos parecidos, sin revanchas (sistema suizo). Con jugadores impares descansa el último de la clasificación que aún no ha descansado.`,
      pair2: `Antes de guardar se puede cambiar cualquier pareja: los problemas aparecen en rojo (<i>ya se enfrentaron</i>, <i>mismo club/ciudad</i>, <i>jugador repetido</i>). Después ${b("tgSavePair")} y, si hace falta, ${b("tgPrint")}.`, shPair: "Emparejamiento propuesto, modificable antes de guardar",
      shTab: "La página de la mesa en el móvil", tabT: "Resultado desde la mesa", tab1: "Al terminar la partida un jugador escanea el QR de la mesa e indica resultado, pérdidas (puntos de cohesión), generales perdidos, campamento perdido y una nota.",
      tabL: ["Solo se puede enviar el resultado de la partida de esa mesa.", "Si los jugadores tienen cuenta, hay que entrar con la propia; para los añadidos a mano bastan el QR y el nombre.", "El resultado no cuenta hasta que el árbitro lo valida."],
      valT: "Validación", val: `En la pestaña ${b("tg_rounds")} aparece <b>📩 resultados por validar</b>. Bajo cada partida el árbitro ve los envíos, si coinciden, y elige ${b("tbValidate")} o ${b("tbReject")}. Resultado, pérdidas, generales y campamentos siempre se pueden corregir a mano.`, shVal: "Un resultado enviado desde una mesa, pendiente de validación",
      s5: "Puntos y clasificación", s5i: "Los puntos siguen las fórmulas de la hoja oficial ADLG V4, redondeando hacia abajo. Las pérdidas son puntos de cohesión, las unidades el punto de ruptura del ejército.",
      f: [["Victoria", "100 − 20 × pérdidas propias ÷ unidades propias"], ["Derrota", "10 + 20 × pérdidas infligidas ÷ unidades rivales"], ["Empate", "40 + 2 × (10 × pérdidas infligidas ÷ unidades rivales) − 10 × pérdidas propias ÷ unidades propias <small>(58 si el ejército se desbanda)</small>"], ["Descanso", "puntos elegidos por el organizador, 60 por defecto"]],
      ex: "Ejemplo: quien gana perdiendo 5 puntos de cohesión sobre 24 unidades obtiene 100 − 4 = 96 puntos. Las pérdidas de un ejército derrotado y en desbandada pueden quedar vacías.",
      ordT: "Orden de la clasificación", ord: ["Puntos totales, con los ajustes.", "Suma de los puntos de los rivales.", "Ex-aequo decidido por el árbitro."],
      ord2: `La clasificación muestra también victorias, empates, derrotas, <b>generales muertos</b>, <b>campamentos capturados</b> y los puntos de cada ronda. Se ordena pulsando los encabezados y se descarga con ${b("tgCsv")}.`, shSt: "La clasificación tras la primera ronda",
      s6: "Qué ven los jugadores", s6l: ["<b>Ficha del torneo</b>: fechas, sede en el mapa, programa, listas admitidas, reglas, nombres del organizador, del árbitro y del list checker.", "<b>Rondas</b>: emparejamientos, resultados, generales y campamentos, puntos de cada partida.", "<b>Clasificación</b> completa, actualizada con cada validación."],
      privT: "Reservado al staff", priv: "Unidades de los ejércitos, pérdidas, envíos no validados y emails del árbitro y del list checker.",
      foot: "ADLG Armylist · guía para organizadores", shotsNote: "Las capturas muestran el sitio en italiano.",
    }),
    de: (b) => ({
      title: "Ein Turnier veranstalten",
      lead: "Von der Anlage bis zur Endrangliste läuft alles über die Seite: Anmeldung mit Armeelisten, Prüfung durch den List Checker, Schweizer Paarungen, Ergebnisse per QR-Code vom Tisch und Punkte nach den offiziellen ADLG-V4-Formeln.",
      see: "Turniere ansehen", rolesT: "Wer macht was",
      roles: [["Veranstalter", "Wer das Turnier anlegt. Verwaltet alles: Daten, eingegangene Listen, Paarungen, Ergebnisse, Rangliste."],
        ["List Checker", "Vom Veranstalter benannt. Genehmigt, lehnt ab und entsperrt Listen; kann Paarungen und Ergebnisse verwalten."],
        ["Schiedsrichter", "Vom Veranstalter benannt. Erstellt die Paarungen, bestätigt und korrigiert Ergebnisse, entscheidet Gleichstände."],
        ["Spieler", "Senden ihre Liste vor dem Turnier und ihr Spielergebnis über den QR-Code des Tisches."],
        ["Alle", "Auch ohne Konto sehen sie Turniere, Paarungen, bestätigte Ergebnisse und Rangliste, können aber nichts ändern."]],
      phasesT: "Die Phasen des Turniers",
      phases: [["Turnier anlegen", "Daten, Ort, Programm, erlaubte Listen, Team."], ["Listen sammeln", "Spieler senden, der List Checker prüft."], ["Turnier vorbereiten", "Anmeldungen importieren, Wertung einstellen, QR-Codes drucken."], ["Runden spielen", "Paarungen, Ergebnisse vom Tisch, Bestätigung."], ["Rangliste", "Bei jeder Bestätigung aktualisiert, für alle sichtbar."]],
      s1: "Turnier anlegen", s1i: `Melde dich an, öffne ${b("navTour")} → ${b("myTours")} und klicke ${b("orgNew")}. Das Formular fragt nach:`,
      s1a: ["<b>Grunddaten</b>: Name, Stadt, Beginn und Ende, Punkte (100, 200 oder 300), Beschreibung.", "<b>Ort</b>: Adresse und Punkt auf der Karte; das Turnier erscheint auf der Turnierkarte.", "<b>Listenschluss</b>: danach sind die Listen gesperrt.", "<b>Programm</b>: die Spiele jedes Tages mit Startzeit."],
      s1b: ["<b>Erlaubte Listen</b>: alle, einige (z. B. 1-20, 53), ein historischer Zeitraum oder beides; Verbündete erlaubt, verboten oder Pflicht.", "<b>Zusatzregeln</b>: Minima, Maxima oder Ausschlüsse je Truppentyp.", "<b>Team</b>: Name des Veranstalters; List Checker und Schiedsrichter werden unter den registrierten Nutzern gesucht (Name, Verein oder E-Mail) oder per E-Mail eingeladen: sie erhalten eine E-Mail und haben Zugriff, sobald sie sich registrieren. E-Mails werden nie angezeigt.", "<b>Veröffentlicht</b>: aus ist es ein Entwurf nur für das Team; an sehen es alle."],
      s1tip: "Probiere den ganzen Ablauf vor dem Turniertag mit einem Entwurf aus.",
      s2: "Listen sammeln",
      s2l: ["Der Spieler trägt im <b>Profil</b> Vor- und Nachname sowie <b>Verein oder Heimatstadt</b> ein: ohne Verein kann die Liste nicht gesendet werden.", `Auf der Turnierkarte klickt er ${b("createForT")}: der Baukasten zeigt nur erlaubte Armeen und prüft die Regeln.`, `Er speichert die Liste und sendet sie mit ${b("sendChecker")}; der List Checker erhält sie auch per E-Mail.`, `Im Bereich ${b("navChecker")} genehmigt oder lehnt der List Checker sie ab und kann die Teilnehmerliste veröffentlichen.`, "Nach dem Listenschluss sind die Listen gesperrt. Eine <b>Entsperrung</b> erlaubt dem Spieler, sie einmal zu korrigieren und erneut zu senden, mit derselben Armee."],
      s3: "Turnier vorbereiten", s3i: `Öffne ${b("tgManage", "🏆 ")} im Turnier.`,
      setT: "Einstellungen", setL: ["<b>Einheiten</b> für die Wertung: <i>fest</i> (aus der Liste) oder <i>variabel</i> (pro Spiel eingegeben).", "<b>Anzahl der Runden</b>, vom Programm vorgeschlagen.", "<b>Gleicher Verein oder Stadt</b>: dürfen immer, nicht am ersten Tag oder nie gegeneinander spielen.", "<b>Freilos</b>: vorgeschlagene Punkte (60), pro Spieler änderbar."],
      plT: "Spieler", plL: [`${b("tgImport")}: Name, Verein, Armee und Einheiten aus jeder Liste.`, `${b("tgAdd")} für Nachmeldungen vor Ort.`, `${b("tgAdjust")} (z. B. −10 für verspätete Liste), ${b("tgTie")}, ${b("tgDropped")}.`],
      shPl: "Reiter Spieler: Verein, Armee und Einheiten jeder Anmeldung",
      qrT: "QR-Codes der Tische", qr: `Im Reiter ${b("tg_rounds")} öffnet ${b("tbQrBtn", "▦ ")} ein Druckblatt mit einem QR-Code pro Tisch. Jeder Code gilt für das ganze Turnier und führt immer zum Spiel der laufenden Runde an diesem Tisch: einmal drucken genügt.`, shQr: "Das QR-Code-Blatt, ein Code pro Tisch",
      s4: "Runden spielen", s4i: "Jede Runde wiederholt denselben Ablauf. Eine verworfene Meldung geht an den Tisch zurück; nur ein bestätigtes Ergebnis ändert die Rangliste.",
      cyc: { title: "Jede Runde: nur bestätigte Ergebnisse kommen in die Rangliste", pair: "Paarungen", pairWho: "Schiedsrichter", game: "Spiel am Tisch", gameWho: "Spieler", send: "Meldung per QR", sendWho: "ein Spieler am Tisch", check: "Bestätigen?", stand: "Rangliste aktuell", standWho: "für alle sichtbar", reject: "verwerfen: neue Meldung oder Korrektur", ok: "bestätigen", next: "nächste Runde" },
      pairT: "Paarungen", pair1: `Der Schiedsrichter klickt ${b("tgPairBtn", "", { n: 1 })}. Die erste Runde wird ausgelost; ab der zweiten spielen Spieler mit ähnlichen Punkten gegeneinander, ohne Revanchen (Schweizer System). Bei ungerader Zahl erhält der Letztplatzierte ohne bisheriges Freilos das Freilos.`,
      pair2: `Vor dem Speichern lässt sich jede Paarung ändern: Probleme erscheinen rot (<i>schon gespielt</i>, <i>gleicher Verein/Stadt</i>, <i>doppelter Spieler</i>). Dann ${b("tgSavePair")} und bei Bedarf ${b("tgPrint")}.`, shPair: "Vorgeschlagene Paarungen, vor dem Speichern änderbar",
      shTab: "Die Tischseite auf dem Handy", tabT: "Ergebnis vom Tisch", tab1: "Nach dem Spiel scannt ein Spieler den QR-Code des Tisches und gibt Ergebnis, Verluste (Kohäsionspunkte), verlorene Generäle, verlorenes Lager und eine Notiz ein.",
      tabL: ["Gemeldet werden kann nur das Ergebnis des Spiels an diesem Tisch.", "Haben die Spieler ein Konto, muss man sich mit dem eigenen anmelden; für von Hand hinzugefügte Spieler genügen QR-Code und Name.", "Das Ergebnis zählt erst nach Bestätigung durch den Schiedsrichter."],
      valT: "Bestätigung", val: `Im Reiter ${b("tg_rounds")} erscheint <b>📩 Ergebnisse zu bestätigen</b>. Unter jedem Spiel sieht der Schiedsrichter die Meldungen, ob sie übereinstimmen, und wählt ${b("tbValidate")} oder ${b("tbReject")}. Ergebnis, Verluste, Generäle und Lager lassen sich jederzeit von Hand korrigieren.`, shVal: "Ein vom Tisch gemeldetes Ergebnis, wartet auf Bestätigung",
      s5: "Wertung und Rangliste", s5i: "Die Punkte folgen den Formeln des offiziellen ADLG-V4-Blatts, abgerundet. Verluste sind Kohäsionspunkte, Einheiten der Bruchpunkt der Armee.",
      f: [["Sieg", "100 − 20 × eigene Verluste ÷ eigene Einheiten"], ["Niederlage", "10 + 20 × zugefügte Verluste ÷ gegnerische Einheiten"], ["Unentschieden", "40 + 2 × (10 × zugefügte Verluste ÷ gegnerische Einheiten) − 10 × eigene Verluste ÷ eigene Einheiten <small>(58 bei Flucht der Armee)</small>"], ["Freilos", "vom Veranstalter gewählte Punkte, Standard 60"]],
      ex: "Beispiel: Ein Sieg mit 5 verlorenen Kohäsionspunkten bei 24 Einheiten ergibt 100 − 4 = 96 Punkte. Die Verluste einer geschlagenen, geflohenen Armee können leer bleiben.",
      ordT: "Reihenfolge der Rangliste", ord: ["Gesamtpunkte inklusive Anpassungen.", "Summe der Punkte der Gegner.", "Ex-aequo des Schiedsrichters."],
      ord2: `Die Rangliste zeigt auch Siege, Unentschieden, Niederlagen, <b>getötete Generäle</b>, <b>eroberte Lager</b> und die Punkte jeder Runde. Sortieren per Klick auf die Überschriften, Download mit ${b("tgCsv")}.`, shSt: "Die Rangliste nach der ersten Runde",
      s6: "Was die Spieler sehen", s6l: ["<b>Turnierkarte</b>: Daten, Ort auf der Karte, Programm, erlaubte Listen, Regeln, Namen von Veranstalter, Schiedsrichter und List Checker.", "<b>Runden</b>: Paarungen, Ergebnisse, Generäle und Lager, Punkte jedes Spiels.", "<b>Rangliste</b> vollständig, bei jeder Bestätigung aktualisiert."],
      privT: "Nur für das Team", priv: "Einheiten der Armeen, Verluste, nicht bestätigte Meldungen und die E-Mails von Schiedsrichter und List Checker.",
      foot: "ADLG Armylist · Leitfaden für Veranstalter", shotsNote: "Die Bildschirmfotos zeigen die Seite auf Italienisch.",
    }),
  };

  function html(opts) {
    const T = opts.T;
    const b = (k, pre, p) => `<b>${pre || ""}${esc(T(k, p))}</b>`;
    const L = (TX[opts.lang] || TX.it)(b);
    const shot = (f, alt, cls) => `<figure class="gshot ${cls || ""}"><img src="img/guida/${f}.webp" alt="${esc(alt)}" loading="lazy"><figcaption>${esc(alt)}</figcaption></figure>`;
    const ul = (a) => `<ul class="glist">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
    const ol = (a) => `<ol class="glist num">${a.map((x) => `<li>${x}</li>`).join("")}</ol>`;
    const icons = [ico.org, ico.chk, ico.ref, ico.ply, ico.eye];
    return `
  <div class="hhero ghero"><div class="wrap">
    <h1>${L.title}</h1>
    <p class="hlead">${L.lead}</p>
    <div class="row hcta"><a class="btn pri" href="#tournaments" id="gStart">${esc(T("orgNew"))}</a><a class="btn" href="#tournaments">${L.see}</a></div>
  </div></div>
  <div class="wrap hbody guide">
    <section><h2>${L.rolesT}</h2>
      <div class="groles">${L.roles.map(([h, p], i) => `<div class="grole"><span class="gico">${icons[i]}</span><h3>${h}</h3><p>${p}</p></div>`).join("")}</div>
    </section>
    <section><h2>${L.phasesT}</h2>
      <ol class="hsteps gsteps">${L.phases.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join("")}</ol>
    </section>
    <section class="gsec"><h2><span class="gnum">1</span> ${L.s1}</h2>
      <p>${L.s1i}</p>
      <div class="gcols">${ul(L.s1a)}${ul(L.s1b)}</div>
      <p class="gtip">${L.s1tip}</p>
    </section>
    <section class="gsec"><h2><span class="gnum">2</span> ${L.s2}</h2>${ol(L.s2l)}</section>
    <section class="gsec"><h2><span class="gnum">3</span> ${L.s3}</h2>
      <p>${L.s3i}</p>
      <div class="gcols"><div><h3>${L.setT}</h3>${ul(L.setL)}<h3>${L.plT}</h3>${ul(L.plL)}</div>${shot("giocatori", L.shPl)}</div>
      <h3>${L.qrT}</h3>
      <div class="gcols"><p>${L.qr}</p>${shot("qr", L.shQr)}</div>
    </section>
    <section class="gsec"><h2><span class="gnum">4</span> ${L.s4}</h2>
      <p>${L.s4i}</p>
      <div class="gfig">${cycle(L.cyc)}</div>
      <div class="gcols"><div><h3>${L.pairT}</h3><p>${L.pair1}</p><p>${L.pair2}</p></div>${shot("abbinamenti", L.shPair)}</div>
      <div class="gcols gphone">${shot("tavolo", L.shTab, "phone")}<div><h3>${L.tabT}</h3><p>${L.tab1}</p>${ul(L.tabL)}<h3>${L.valT}</h3><p>${L.val}</p></div></div>
      ${shot("convalida", L.shVal, "wide")}
    </section>
    <section class="gsec"><h2><span class="gnum">5</span> ${L.s5}</h2>
      <p>${L.s5i}</p>
      <div class="gformula">${L.f.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join("")}</div>
      <p class="gtip">${L.ex}</p>
      <h3>${L.ordT}</h3>${ol(L.ord)}<p>${L.ord2}</p>
      ${shot("classifica", L.shSt, "wide")}
    </section>
    <section class="gsec"><h2><span class="gnum">6</span> ${L.s6}</h2>
      <div class="gcols">${ul(L.s6l)}<div class="horg"><h3>${L.privT}</h3><p>${L.priv}</p></div></div>
    </section>
    ${L.shotsNote ? `<p class="mut">${L.shotsNote}</p>` : ""}
    <footer class="hfoot"><img src="img/logo-fiw.png" alt="" width="44" height="44"><div><b>Federazione Italiana Wargame</b><p class="mut">${L.foot}</p></div></footer>
  </div>`;
  }
  root.ADLG_GUIDE = { html };
})(window);
