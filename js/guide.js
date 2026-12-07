// Guida per organizzatori di tornei (pagina #guida). Testo in italiano.
(function (root) {
  "use strict";
  const ico = {
    org: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="10" width="32" height="30" rx="4" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M8 18h32M16 6v8M32 6v8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M16 27l5 5 11-11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chk: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 6h18l8 8v28H12z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 6v8h8M18 22h14M18 28h14M18 34h8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    ref: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M24 14v10l7 5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    ply: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="17" cy="17" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="33" cy="17" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M6 40c1-7 6-11 11-11s10 4 11 11M22 40c1-7 6-11 11-11s9 4 10 11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    eye: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 24s8-13 20-13 20 13 20 13-8 13-20 13S4 24 4 24z" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  };
  // ciclo di un turno, con i colori del sito
  const cycle = `<svg class="gcycle" viewBox="0 0 760 300" role="img" aria-label="Ogni turno: solo il risultato convalidato entra in classifica">
    <defs><marker id="g-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#8a7a5c"/></marker></defs>
    <g fill="none" stroke="#8a7a5c" stroke-width="1.6">
      <path d="M175 130H200" marker-end="url(#g-arrow)"/><path d="M350 130H375" marker-end="url(#g-arrow)"/><path d="M525 130H562" marker-end="url(#g-arrow)"/>
      <path d="M626 170V222" marker-end="url(#g-arrow)"/><path d="M626 90V66H450V102" marker-end="url(#g-arrow)"/><path d="M531 250H100V158" marker-end="url(#g-arrow)"/>
    </g>
    <g font-family="IBM Plex Sans, system-ui, sans-serif" text-anchor="middle">
      <rect x="25" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="100" y="127" font-size="14" font-weight="600" fill="#2a241c">Abbinamenti</text><text x="100" y="146" font-size="12" fill="#7a6f60">arbitro</text>
      <rect x="200" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="275" y="127" font-size="14" font-weight="600" fill="#2a241c">Partita al tavolo</text><text x="275" y="146" font-size="12" fill="#7a6f60">giocatori</text>
      <rect x="375" y="102" width="150" height="56" rx="8" fill="#fffaf0" stroke="#b99862" stroke-width="1.5"/><text x="450" y="127" font-size="14" font-weight="600" fill="#2a241c">Invio dal QR</text><text x="450" y="146" font-size="12" fill="#7a6f60">un giocatore del tavolo</text>
      <polygon points="562,130 626,90 690,130 626,170" fill="#f3e7c8" stroke="#a8812f" stroke-width="1.6"/><text x="626" y="135" font-size="14" font-weight="600" fill="#2a241c">Convalida?</text>
      <rect x="531" y="222" width="190" height="56" rx="8" fill="#2c4a3e" stroke="#2c4a3e"/><text x="626" y="247" font-size="14" font-weight="600" fill="#f6e7c4">Classifica aggiornata</text><text x="626" y="266" font-size="12" fill="#d8e3d2">visibile a tutti</text>
      <text x="538" y="58" font-size="12" fill="#7a6f60">scarta: nuovo invio o correzione a mano</text>
      <text x="660" y="200" font-size="12" fill="#7a6f60">convalida</text>
      <text x="315" y="241" font-size="12" fill="#7a6f60">turno successivo</text>
    </g></svg>`;
  const shot = (f, alt, cls) => `<figure class="gshot ${cls || ""}"><img src="img/guida/${f}.webp" alt="${alt}" loading="lazy"><figcaption>${alt}</figcaption></figure>`;

  function html(opts) {
    const note = opts.lang !== "it" ? `<p class="gnote">${opts.itOnly}</p>` : "";
    return `
  <div class="hhero ghero"><div class="wrap">
    ${note}
    <h1>Organizzare un torneo</h1>
    <p class="hlead">Dalla creazione alla classifica finale, tutto si fa dal sito: iscrizioni con le liste, controllo del list checker, abbinamenti svizzeri, risultati inviati dai tavoli con il QR code e punteggi calcolati con le formule ufficiali ADLG V4.</p>
    <div class="row hcta"><a class="btn pri" href="#tournaments" id="gStart">Organizza un torneo</a><a class="btn" href="#tournaments">Vedi i tornei</a></div>
  </div></div>
  <div class="wrap hbody guide">

    <section><h2>Chi fa cosa</h2>
      <div class="groles">
        <div class="grole"><span class="gico">${ico.org}</span><h3>Organizzatore</h3><p>Chi crea il torneo. Gestisce tutto: dati, liste ricevute, abbinamenti, risultati, classifica.</p></div>
        <div class="grole"><span class="gico">${ico.chk}</span><h3>List checker</h3><p>Indicato dall'organizzatore. Approva, rifiuta e sblocca le liste; può gestire abbinamenti e risultati.</p></div>
        <div class="grole"><span class="gico">${ico.ref}</span><h3>Arbitro</h3><p>Indicato dall'organizzatore. Fa gli abbinamenti, convalida i risultati, corregge e decide gli ex-aequo.</p></div>
        <div class="grole"><span class="gico">${ico.ply}</span><h3>Giocatori</h3><p>Inviano la lista prima del torneo e il risultato della propria partita dal QR del tavolo.</p></div>
        <div class="grole"><span class="gico">${ico.eye}</span><h3>Tutti</h3><p>Anche senza account vedono tornei, abbinamenti, risultati convalidati e classifica, senza poter modificare nulla.</p></div>
      </div>
    </section>

    <section><h2>Le fasi del torneo</h2>
      <ol class="hsteps gsteps">
        <li><h3>Crea il torneo</h3><p>Dati, sede, programma, liste ammesse, staff.</p></li>
        <li><h3>Raccogli le liste</h3><p>I giocatori inviano, il list checker controlla.</p></li>
        <li><h3>Prepara la gara</h3><p>Importa gli iscritti, imposta i punteggi, stampa i QR.</p></li>
        <li><h3>Gioca i turni</h3><p>Abbinamenti, invio dai tavoli, convalida.</p></li>
        <li><h3>Classifica</h3><p>Aggiornata a ogni convalida, visibile a tutti.</p></li>
      </ol>
    </section>

    <section class="gsec"><h2><span class="gnum">1</span> Crea il torneo</h2>
      <p>Accedi, apri <b>Tornei → I miei tornei</b> e clicca <b>Organizza un torneo</b>. Il modulo chiede:</p>
      <div class="gcols">
        <ul class="glist">
          <li><b>Dati principali</b>: nome, città, date di inizio e fine, punti (100, 200 o 300), descrizione.</li>
          <li><b>Sede</b>: indirizzo e punto sulla mappa; il torneo compare nella mappa dei tornei.</li>
          <li><b>Scadenza delle liste</b>: dopo questa data e ora le liste sono bloccate.</li>
          <li><b>Programma</b>: per ogni giorno le partite e l'orario di inizio.</li>
        </ul>
        <ul class="glist">
          <li><b>Liste ammesse</b>: tutte, alcune (es. 1-20, 53), un periodo storico o entrambi; alleati ammessi, vietati o obbligatori.</li>
          <li><b>Regole aggiuntive</b>: minimi, massimi o esclusioni per tipo di truppa.</li>
          <li><b>Staff</b>: nome dell'organizzatore, nome ed email di list checker e arbitro. L'email serve a dare l'accesso e non viene mostrata.</li>
          <li><b>Pubblicato</b>: spento è una bozza visibile solo allo staff; acceso, il torneo compare a tutti.</li>
        </ul>
      </div>
      <p class="gtip">Usa una bozza per provare tutta la procedura prima del giorno della gara.</p>
    </section>

    <section class="gsec"><h2><span class="gnum">2</span> Raccogli le liste</h2>
      <ol class="glist num">
        <li>Il giocatore indica nel <b>profilo</b> nome, cognome e <b>club o città</b>: senza club la lista non si può inviare.</li>
        <li>Dalla scheda del torneo clicca <b>Crea una lista per questo torneo</b>: il costruttore mostra solo gli eserciti ammessi e controlla le regole.</li>
        <li>Salva la lista e la invia con <b>Invia al list checker</b>, che la riceve anche per email.</li>
        <li>Il list checker, dall'area <b>List checker</b>, la approva o la rifiuta e può pubblicare l'elenco degli iscritti.</li>
        <li>Dopo la scadenza le liste sono bloccate. Uno <b>sblocco</b> permette al giocatore di correggerla e reinviarla una volta, con lo stesso esercito.</li>
      </ol>
    </section>

    <section class="gsec"><h2><span class="gnum">3</span> Prepara la gara</h2>
      <p>Apri <b>🏆 Abbinamenti e classifica</b> dal torneo.</p>
      <div class="gcols">
        <div>
          <h3>Impostazioni</h3>
          <ul class="glist">
            <li><b>Unità</b> per i punteggi: <i>fisse</i> (quelle della lista) o <i>variabili</i> (indicate a ogni partita).</li>
            <li><b>Numero di turni</b>, proposto dal programma.</li>
            <li><b>Stesso club o città</b>: possono incontrarsi sempre, non il primo giorno, oppure mai.</li>
            <li><b>Turno di riposo</b>: punti proposti (60), modificabili per ogni giocatore.</li>
          </ul>
          <h3>Giocatori</h3>
          <ul class="glist">
            <li><b>Importa gli iscritti</b>: nome, club, esercito e unità dalla lista di ognuno.</li>
            <li><b>Aggiungi giocatore</b> per chi si iscrive sul posto.</li>
            <li><b>Aggiust.</b> (es. −10 per lista in ritardo), <b>Ex-aequo</b>, <b>Ritirato</b>.</li>
          </ul>
        </div>
        ${shot("giocatori", "Scheda Giocatori: club, esercito e unità di ogni iscritto")}
      </div>
      <h3>QR code dei tavoli</h3>
      <div class="gcols">
        <p>Nella scheda <b>Turni</b> il pulsante <b>▦ QR code dei tavoli</b> apre un foglio da stampare, un QR per tavolo. Ogni QR vale per tutto il torneo e porta sempre alla partita del turno in corso su quel tavolo: si stampano una volta sola.</p>
        ${shot("qr", "Il foglio dei QR code, uno per tavolo")}
      </div>
    </section>

    <section class="gsec"><h2><span class="gnum">4</span> Gioca i turni</h2>
      <p>Ogni turno ripete lo stesso ciclo. Un invio scartato torna al tavolo; solo un risultato convalidato aggiorna la classifica.</p>
      <div class="gfig">${cycle}</div>
      <div class="gcols">
        <div>
          <h3>Abbinamenti</h3>
          <p>L'arbitro clicca <b>Calcola abbinamenti</b>. Il primo turno è casuale; dal secondo si incontrano giocatori con punti simili, senza rivincite (sistema svizzero). Con giocatori dispari riposa l'ultimo in classifica che non ha ancora riposato.</p>
          <p>Prima di salvare si può cambiare qualsiasi coppia: i problemi compaiono in rosso (<i>già incontrati</i>, <i>stesso club/città</i>, <i>giocatore ripetuto</i>). Poi <b>Salva e pubblica abbinamenti</b> e, se serve, <b>Stampa abbinamenti</b>.</p>
        </div>
        ${shot("abbinamenti", "Abbinamento proposto, modificabile prima di salvare")}
      </div>
      <div class="gcols gphone">
        ${shot("tavolo", "La pagina del tavolo sul telefono", "phone")}
        <div>
          <h3>Risultato dal tavolo</h3>
          <p>A fine partita un giocatore inquadra il QR del tavolo e inserisce esito, perdite (punti coesione), generali persi, accampamento perso e una nota.</p>
          <ul class="glist">
            <li>Si può inviare solo il risultato della partita di quel tavolo.</li>
            <li>Se i giocatori hanno un account, bisogna accedere con il proprio; per chi è stato aggiunto a mano basta il QR e il nome.</li>
            <li>Il risultato non conta finché l'arbitro non lo convalida.</li>
          </ul>
          <h3>Convalida</h3>
          <p>Nella scheda Turni compare <b>📩 risultati da convalidare</b>. Sotto ogni partita l'arbitro vede gli invii, con l'indicazione se i due giocatori hanno scritto la stessa cosa, e sceglie <b>Convalida</b> o <b>Scarta</b>. Può sempre correggere a mano esito, perdite, generali e accampamenti.</p>
        </div>
      </div>
      ${shot("convalida", "Un risultato inviato dal tavolo, in attesa di convalida", "wide")}
    </section>

    <section class="gsec"><h2><span class="gnum">5</span> Punteggi e classifica</h2>
      <p>I punti si calcolano con le formule del foglio ufficiale ADLG V4, arrotondando per difetto. Le perdite sono punti coesione, le unità sono il punto di rottura dell'esercito.</p>
      <div class="gformula">
        <div><b>Vittoria</b><span>100 − 20 × perdite proprie ÷ unità proprie</span></div>
        <div><b>Sconfitta</b><span>10 + 20 × perdite inflitte ÷ unità avversarie</span></div>
        <div><b>Pareggio</b><span>40 + 2 × (10 × perdite inflitte ÷ unità avversarie) − 10 × perdite proprie ÷ unità proprie <small>(58 se l'esercito arriva alla rotta)</small></span></div>
        <div><b>Riposo</b><span>punti scelti dall'organizzatore, 60 di partenza</span></div>
      </div>
      <p class="gtip">Esempio: chi vince perdendo 5 punti coesione su 24 unità prende 100 − 4 = 96 punti. Le perdite dell'esercito sconfitto e in rotta si possono lasciare vuote.</p>
      <div class="gcols">
        <div>
          <h3>Ordine di classifica</h3>
          <ol class="glist num"><li>Punti totali, con gli aggiustamenti.</li><li>Somma dei punti degli avversari incontrati.</li><li>Ex-aequo deciso dall'arbitro.</li></ol>
        </div>
        <p>La classifica mostra anche vittorie, pareggi, sconfitte, <b>generali uccisi</b>, <b>accampamenti catturati</b> e i punti di ogni turno. Si ordina cliccando le intestazioni e si scarica in CSV per Excel.</p>
      </div>
      ${shot("classifica", "La classifica dopo il primo turno", "wide")}
    </section>

    <section class="gsec"><h2><span class="gnum">6</span> Cosa vedono i giocatori</h2>
      <div class="gcols">
        <ul class="glist">
          <li><b>Scheda del torneo</b>: date, sede sulla mappa, programma, liste ammesse, regole, nomi di organizzatore, arbitro e list checker.</li>
          <li><b>Turni</b>: abbinamenti, esiti, generali e accampamenti, punti di ogni partita.</li>
          <li><b>Classifica</b> completa, aggiornata a ogni convalida.</li>
        </ul>
        <div class="horg"><h3>Riservato allo staff</h3><p>Unità degli eserciti, perdite, invii non ancora convalidati ed email di arbitro e list checker.</p></div>
      </div>
    </section>

    <footer class="hfoot"><img src="img/logo-fiw.png" alt="" width="44" height="44"><div><b>Federazione Italiana Wargame</b><p class="mut">ADLG Armylist · guida per organizzatori</p></div></footer>
  </div>`;
  }
  root.ADLG_GUIDE = { html };
})(window);
