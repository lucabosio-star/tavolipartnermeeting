# Tavoli Partner Meeting

Web app per assegnare gli ospiti ai tavoli della cena (OGR Torino) tramite QR code:
l'ospite sceglie il proprio nome, accetta l'informativa, risponde a 4 domande scherzose,
la slot machine gira e gli viene rivelato il tavolo e il suo "archetipo".
Le persone con risposte simili finiscono allo stesso tavolo, evitando di concentrare
persone della stessa azienda (per Danfoss: dello stesso dipartimento).

Stack: **Cloudflare Workers + D1 (SQLite) + Hono**, frontend statico senza build.

## Struttura

| Percorso | Cosa contiene |
| --- | --- |
| `src/index.ts` | API (ospiti + admin) |
| `src/quiz.ts` | dimensioni, banca domande (it/fr), archetipi: **modifica qui per cambiare il gioco** |
| `src/assign.ts` | algoritmo di assegnazione e ricalcolo globale |
| `migrations/` | schema D1 |
| `public/` | `index.html` app ospite, `admin.html` pannello admin, `board.html` tabellone |
| `scripts/loadtest.mjs` | test di carico e correttezza (110 persone concorrenti) |

## URL

- `/` app ospite: è l'indirizzo stampato sul QR code. **Non va mai cambiato né spostato**: ogni futura modifica deve
  lasciare la radice del sito come pagina del test.
- `/admin` pannello admin (password)
- `/board` tabellone da proiettare (richiede login admin)
- `/qr` QR code a tutto schermo che punta alla pagina del test, da proiettare o stampare
- `/webapp` app dell'evento per gli ospiti (solo Partner Meeting operativi, 2-3 dicembre): Live (programma con barra del
  tempo e navigazione verso i luoghi), Info (luoghi, parcheggi, metro, dress code, contatto),
  Il mio tavolo (rimanda al test), Domande (gli ospiti scrivono, l'admin risponde dalla tab Domande), Foto (caricamento e galleria)
- `/timer` schermo per lo speaker (PC in sala, schermo intero, resta acceso): conto alla rovescia gigante che segue l'agenda (si aggancia allo slot e non avanza da solo: passa al successivo solo col telecomando)
  di entrambi gli eventi (Leadership 1-2 dicembre e Partner Meeting 2-3 dicembre; la webapp mostra solo il secondo),
  verde / giallo sotto i 5 minuti / rosso con tempo in negativo; dalla tab Timer in admin si comanda come un telecomando
- `/grafica` mappa della sala: tavoli con i posti intorno, iniziali di chi è seduto, elenco dei non assegnati (richiede login admin)

## Setup su Cloudflare (una volta sola)

1. **Crea il database D1** (dashboard → Storage & Databases → D1 → Create, nome `tavoli-db`),
   oppure da terminale: `npx wrangler d1 create tavoli-db`.
   Copia il `database_id` e incollalo in `wrangler.jsonc` al posto di `REPLACE_WITH_D1_DATABASE_ID`.
2. **Applica lo schema**: `npx wrangler d1 migrations apply tavoli-db --remote`
   (oppure incolla il contenuto di `migrations/0001_init.sql` nella console D1 del dashboard).
3. **Secrets** del Worker (dashboard → Workers → tavoli-partner-meeting → Settings → Variables and Secrets):
   - `ADMIN_PASSWORD` → la password del pannello admin
   - `SESSION_SECRET` → una stringa lunga e casuale (firma dei cookie admin)
   Da terminale: `npx wrangler secret put ADMIN_PASSWORD` e `npx wrangler secret put SESSION_SECRET`.
4. **Deploy**: `npx wrangler deploy`, oppure collega il repo GitHub al Worker
   (Workers & Pages → Create → Import a repository). Impostazioni di build:
   - Build command: *(vuoto)*
   - Deploy command: `npx wrangler d1 migrations apply tavoli-db --remote && npx wrangler deploy`
   - Branch di produzione: `main`

> Nota: il progetto è un **Worker con asset statici**, non un progetto "Pages".
> Se su Cloudflare era stato creato un progetto Pages, crea invece un Worker importando il repo.

## Foto in alta risoluzione (R2)

La galleria conserva nel database una versione ridotta (1600 px) e un'anteprima. Per conservare anche gli **originali**:

1. Dashboard Cloudflare → R2 Object Storage → Create bucket, nome `tavoli-foto` (10 GB gratuiti).
2. In `wrangler.jsonc` togli il commento alla riga `r2_buckets` e fai il deploy.
3. Da quel momento ogni foto caricata dalla webapp invia anche l'originale; in admin → Foto compare il link "Originale",
   la stella per le migliori e "Scarica le migliori".

Senza bucket tutto funziona lo stesso, con la sola versione ridotta.

## Sviluppo locale

```bash
npm install
cp .dev.vars.example .dev.vars      # imposta password e secret
npm run db:migrate:local
npm run dev                          # http://127.0.0.1:8787
npm run loadtest                     # in un altro terminale: ATTENZIONE, azzera i dati locali
npm run simulate -- state.json 1000  # Monte Carlo con la configurazione reale (vedi intestazione di scripts/simulate.ts)
# Nota: il server locale (Miniflare) può rispondere 503 con ~200 richieste simultanee; non succede su Cloudflare.
```

## Flusso operativo per l'evento

1. **Setup → Tavoli**: genera i tavoli (numero e posti) e dai a ciascuno un nome/tema (visibile anche all'ospite sotto il numero).
2. **Setup → Invitati**: importa il CSV `nome;cognome;azienda;dipartimento;genere;tavolo` (pronto in `data/invitati.csv`).
   Il genere (M/F) serve al bilanciamento ed è modificabile in admin.
   La colonna `tavolo` indica il numero del tavolo di cui la persona è **facilitatore**.
3. In **Setup → Tavoli** scegli il facilitatore di ogni tavolo e copia il suo **link personale** (`/?invite=…`): inviaglielo via email
   prima dell'evento. Aprendolo salta la ricerca del nome e fa subito il test; il suo profilo diventa il "seme" del tavolo.
4. Stampa il QR code con l'URL dell'app. Gli ospiti giocano, l'admin segue in **Tavoli live** o sul **Tabellone**.
5. Opzionale, prima della cena: **Ricalcola tutte le assegnazioni** per ottimizzare l'affinità (facilitatori fissi).
6. **Modalità consigliata**: durante la giornata tieni spento "Mostra tavolo subito" (gli ospiti vedono solo l'archetipo),
   prima della cena **Ricalcola tutte le assegnazioni** (garantisce tutte le regole) e poi accendi "Mostra tavolo subito".
   Spunta **Iscrizioni chiuse** quando vuoi congelare. **Export CSV** per i segnaposto.
7. Dopo l'evento: **Cancella tutti i dati personali**.

## Garanzie di stabilità

- Ogni assegnazione è un singolo `UPDATE` condizionale: scatta solo se la persona è ancora libera **e** il tavolo ha ancora posti.
  SQLite/D1 esegue le scritture in modo serializzato, quindi due richieste contemporanee non possono mai
  superare la capienza né assegnare due tavoli alla stessa persona.
- Il quiz è idempotente: doppio tap, refresh o richieste duplicate restituiscono sempre lo stesso risultato.
- Nessuno può rigiocare; solo l'admin può azzerare una persona (↺) o spostarla.
- Se tutti i tavoli sono pieni la persona vede "rivolgiti allo staff" e appare in alto nel pannello admin come "in attesa".
- Con iscrizioni chiuse nessuna nuova assegnazione viene accettata.

## Regole di assegnazione

Ogni tavolo con posti liberi riceve un costo; vince il più basso:

- **affinità**: distanza dal profilo del tavolo (il facilitatore, altrimenti la media degli occupanti);
- **stessa azienda / dipartimento**: penalità crescente, molto forte oltre la soglia (default 2 per tavolo);
- **genere**: penalità se al tavolo ci sarebbero più persone di quel genere di quante ne prevede la quota globale,
  così la minoranza viene distribuita su tutti i tavoli (disattivabile nella tab Regole);
- **almeno N esterni per tavolo** (default 2): i posti necessari a raggiungere il minimo restano riservati alle aziende
  esterne, un Danfoss non può occuparli; gli esterni sono attratti dai tavoli sotto il minimo;
- **stesso tavolo** (gruppi definiti in admin, tab Regole): il primo del gruppo che gioca sceglie il tavolo tenendo i posti
  per gli altri; gli altri lo raggiungono qualunque sia il loro quiz. Prevale su tutte le altre regole;
- **nessun esterno da solo**: i colleghi della stessa azienda esterna si siedono a coppie; chi resterebbe spaiato forma un
  trio (3 = trio, 5 = 2+3, 7 = 2+2+3). Il posto accanto a un esterno ancora solo resta riservato al collega in arrivo.
  Online la decisione è protetta da un controllo ottimistico (l'assegnazione fallisce e viene rifatta se un collega si è
  seduto nel frattempo) più un ricongiungimento di sicurezza; il ricalcolo globale la garantisce sempre;
- **riempimento**: leggera preferenza per i tavoli meno pieni.

## Il quiz

5 tratti ispirati ai Big Five in chiave conviviale, ciascuno con 6 domande da 6 opzioni; ogni persona riceve
1 domanda casuale per tratto (5 clic), in ordine mescolato. Il risultato mostra per ogni tratto il polo,
una frase di lettura e le risposte che l'hanno determinato.

| Tratto | Polo − | Polo + | Cosa misura |
| --- | --- | --- | --- |
| energia | Contemplativo | Esploratore | ricerca di stimoli e ritmo |
| gusto | Tradizione | Sperimentazione | apertura al nuovo |
| social | Salotto | Festa | estroversione |
| metodo | Pianificatore | Improvvisatore | bisogno di struttura |
| bussola | Testa | Pancia | stile decisionale |

L'archetipo combina energia×gusto (titolo: Esploratore Fusion, Sherpa del Barolo, Sommelier da Divano, Custode della Nonna)
con social×metodo (epiteto). Tutto in `src/quiz.ts`, bilingue italiano/francese; la lingua è rilevata dal telefono e cambiabile con il toggle IT/FR.
