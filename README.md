# ADLG V4 – Armylist

Generatore di armylist per *L'Art de la Guerre* V4 (300 liste) con verifica automatica di costi, minimi/massimi e regole,
in 5 lingue (IT, EN, FR, ES, DE), account giocatore, armylist salvate e condivisibili, statistiche e area admin.

- Sito statico (nessuna build): `index.html`, `js/`, `css/`, `data/`, `assets/`.
- Backend: Supabase (progetto *ADLG Armylist*). Configurazione pubblica in `js/config.js`.
- Dati: `data/lists.json` (liste trascritte), `data/catalog.json` (costi dei tipi di truppa), `data/unit_names.json` (nomi predefiniti delle unità nelle 5 lingue; quelli caricati dall'admin nel database li sostituiscono).

## Rendere admin un utente
Dopo che l'utente si è registrato, nel SQL editor di Supabase:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'TUA-EMAIL');
```

## Impostazioni di Supabase Auth
Authentication → URL Configuration: imposta *Site URL* con l'indirizzo del sito e aggiungilo ai *Redirect URLs*,
così i link di conferma e di reset password riportano al sito.

## Tornei e invio al list checker
- L'admin crea i tornei (Admin → Tornei): luogo, data, punteggio, liste ammesse (tutte / elenco / periodo), alleati sì/no,
  regole su tipi di truppa (minimo, massimo, esclusione) e staff. List checker e arbitro si scelgono cercandoli tra gli utenti
  registrati (`adlg_search_users`) oppure si invitano con un'email (`adlg_set_staff`): la funzione `send-invite` manda un avviso
  ai registrati o un invito a registrarsi; il ruolo è legato all'email e si attiva appena l'invitato si registra.
- Il giocatore sceglie il torneo nel Costruttore: vede solo le liste ammesse e le regole vengono verificate; "Invia al list checker"
  salva la lista, la registra tra gli invii del torneo e chiama la funzione `send-list`.
- La funzione `supabase/functions/send-list` invia l'email via SMTP con i segreti `SMTP_HOST`, `SMTP_PORT` (465, SSL),
  `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Le porte 25 e 587 sono bloccate da Supabase: usare la 465.
  Senza segreti l'invio resta registrato e visibile nell'area admin.
