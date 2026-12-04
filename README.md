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
