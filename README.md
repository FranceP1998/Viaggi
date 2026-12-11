# I miei viaggi: pianificatore

Sito statico (HTML, CSS e JavaScript, senza server) per GitHub Pages. Tutto si compila dal sito: non c'è nessun file di dati da modificare a mano.

## Come si usa

- **Menu a sinistra**: Panoramica, viaggi in programma, viaggi fatti (un viaggio passa in "Fatti" dopo la data di ritorno, oppure quando lo imposti tu in Modifica > Generale > Stato).
- **Nuovo viaggio**: scegli nome, date, persone e quali schede servono.
- **Aggiungi e Modifica dentro ogni scheda**: in ogni scheda (Itinerario, Voli, Treni/bus, Alloggi, Costi, Da prenotare, Valigia, Link) in alto c'è il pulsante "Aggiungi…" e su ogni voce c'è "Modifica". Si apre una finestra (sul telefono a tutto schermo) con tutti i campi: scorri, compili e premi **Fatto**. Le modifiche si salvano mentre scrivi: Fatto chiude e la voce è già nel programma. Se aggiungi qualcosa e poi premi Annulla (o chiudi senza scrivere nulla) la voce nuova sparisce. Dentro la finestra c'è anche "Elimina". Nelle schede Mappa, Altimetria e Km il pulsante "Aggiungi o modifica tappe" fa scegliere il giorno.
- **Stime**: in una spesa spunta "È una stima" (pasti, souvenir…). Una stima non è "da pagare" e non finisce in Da prenotare finché non la segni pagata. Nella scheda Costi l'interruttore **Con le stime / Senza le stime** cambia i totali, le categorie, il costo a testa e al giorno; nel riepilogo le stime restano sempre una voce a parte ("Costi certi", "Stime"). La scelta vale su quel dispositivo.
- **Alloggi, cancellazione gratuita**: nell'alloggio c'è "Cancellazione gratuita entro" (data e ora facoltativa). La scadenza compare nella scheda Alloggi e in Da prenotare, in rosa quando mancano 7 giorni o meno.
- **Impostazioni** (in alto nella pagina del viaggio): solo nome, date, persone, valute, stato, colore e schede visibili. Tutto il resto (giorni, voli, trasporti, alloggi, spese, valigia, link) si modifica solo dalle singole schede.
- **Pagato, acconto, prenotato**: se scrivi un importo in "Pagato tutto" o in "Acconto versato", la voce diventa automaticamente "Prenotata". Con un acconto il costo resta da pagare per la parte mancante (nei costi vedi "restano X €"); "Pagato tutto" chiude il conto. Nelle spese il tasto "Calcola" scrive il totale da importo, persone e volte.
- **Pagamenti in valuta straniera**: se la voce è in dollari, sol ecc., accanto all'acconto e al saldo compaiono i campi "euro addebitati": scrivi quanti euro ti ha tolto davvero Revolut (o la banca) quel giorno. I totali, il "già pagato" e il resoconto di fine viaggio usano quegli euro veri (nei costi la riga mostra "cambio reale"). Se li lasci vuoti il sito converte col cambio impostato. Puoi anche scrivere solo gli euro, senza l'importo in valuta. Per il saldo conta solo la parte pagata dopo l'acconto.
- **Da prenotare si compila da solo**: ci finiscono il volo scelto, treni/bus/auto, alloggi e le spese di tipo Attività e Ingressi che non sono segnati come pagati. Per ognuno scegli "Da prenotare" o "Prenotato" e, in Modifica, scrivi "Si apre il" e "Prenota entro" (con l'avviso di scadenza). Quando segni pagato, la riga si chiude. Restano anche le voci scritte a mano.
- **Pianifica / Modifica (vecchia pagina)**: compili tutto. Dai interruttori "Cosa include il viaggio" mostri o nascondi le schede (Itinerario, Voli, Treni/bus e altro, Alloggi, Costi, Da prenotare, Mappa, Altimetria, Km e tempi, Valigia, Link). Una scheda nascosta non cancella i dati e i suoi costi non contano nei totali.
- **Fatto: vedi la dashboard**: il viaggio si presenta come dashboard, con le sole schede attive.
- **Panoramica**: spese di tutti i viaggi fatti (totale, a testa, al giorno, per categoria) e costi previsti di quelli in programma.

## Scaletta con orari automatici

Nella scaletta di ogni giorno scrivi l'orario di **inizio** solo della prima voce e la **durata** di ognuna (per esempio `2h`, `1h30`, `45m`, `90` = 90 minuti, `1,5` = un'ora e mezza). Il sito calcola la fine (10:00 – 12:00) e la voce dopo parte da lì. Se scrivi un orario di inizio a mano su una voce, vale quello (utile per un pranzo fisso). Le voci di tipo "Nota" non contano nella catena.
Il tipo **Volo** ha invece **Decollo** e **Atterraggio**, che compaiono come due righe; la voce dopo parte dall'atterraggio. Se atterri il giorno dopo, spunta "Atterra il giorno dopo".

## Voli, trasporti e alloggi vanno da soli nell'itinerario e nei costi

Compili una volta sola nei moduli **Voli**, **Treni e bus**, **Alloggi** (con le date) e il sito li usa dappertutto:
- **Itinerario**: il volo scelto compare come "Decollo" e "Atterraggio" con gli orari e lo scalo; il treno/bus con partenza e arrivo; l'hotel come "Check-in e notte", "Notte" nei giorni in mezzo e "Check-out". Queste righe sono segnate "automatico" e non toccano la catena degli orari che scrivi tu. In "Pianifica", dentro ogni giorno, c'è il riquadro azzurro con l'elenco di quello che arriva dagli altri moduli.
- **Costi**: ogni prezzo entra subito come **da pagare**. Nella tabella dei costi premi **segna pagato** (o **annulla**) sulla riga; il sito compila "Pagato" per te.
- **Mappa, dislivello, km**: per l'alloggio premi **Cerca** nella scheda dell'hotel (o inserisci le coordinate). Da quel momento l'hotel è una tappa della mappa nei giorni in cui dormi lì. Se nello stesso giorno hai già una tappa a meno di 3 km, quella viene solo segnata come "notte".
- **I voli non sono sulla mappa**: gli aeroporti non hanno coordinate. Per vedere il percorso aggiungi una tappa.

**Mappa e testo libero.** La mappa legge solo le **Tappe** con posizione, non il testo della scaletta. Se scrivi "trasferimento da Marrakech a Tangeri" nella scaletta resta testo. Per averlo sulla mappa: nel giorno aggiungi la tappa "Tangeri", premi **Cerca** e scegli "Come ci arrivi" (Auto/Bus/Treno). Il tragitto e i km si calcolano da soli.

## Voli: scali, fusi orari, tariffe ed extra

Dentro una tratta aggiungi le **offerte** (una per ogni volo che trovi). Per ogni offerta:
- **Da / A**: i codici aeroporto (TRN, RAK…) e gli orari di partenza e arrivo, **sempre all'ora locale** dei due aeroporti, come li vedi sul biglietto.
- **Scali**: da "Nessuno scalo" a "Più di 3". Per ogni scalo scrivi l'aeroporto, l'arrivo e la ripartenza. Il sito calcola la durata di ogni tratto, la sosta e la **durata totale**, tenendo conto dei fusi orari e dell'ora legale del giorno in cui voli. Se un aeroporto non è nel suo elenco ti chiede il fuso (per esempio `Europe/Rome`) e lo ricorda. I fusi vengono dal browser, quindi seguono le regole in vigore (il Marocco, per esempio, dal 20 settembre 2026 è su UTC+0 fisso).
- **Tariffe**: "Aggiungi tariffa" quante ne vuoi (Base, Light, Smart…, il nome lo scrivi tu). Per ognuna: prezzo **a testa**, se includono bagaglio a mano, stiva e posto scelto, e quanto costa **aggiungerli** (a pezzo; il posto a persona). C'è anche una nota libera su cosa è incluso.
- **Cosa vuoi portare** (per tratta): quanti bagagli a mano, quanti in stiva, quanti posti scelti, **in totale**. Per esempio 1 stiva su 2 persone: paghi un solo extra. Se la tariffa lo include già, non paghi nulla.

Il sito calcola per ogni offerta × tariffa il totale con le tue scelte, ti dice quale **conviene** e di quanto, e puoi cambiare i numeri anche dalla dashboard per provare. "Scegli" sceglie offerta e tariffa insieme: da lì partono itinerario (decollo, atterraggio e scali con gli orari) e costi (una riga "da pagare" con il dettaglio).

## Pubblicarlo su GitHub

1. Su github.com crea un repository nuovo (per esempio `Viaggi`), pubblico.
2. "Add file" > "Upload files": carica tutti i file di questa cartella (`index.html`, `config.js`, `core.js`, `flights.js`, `calc.js`, `editor.js`, `views.js`, `main.js`, `manifest.webmanifest`, `sw.js`, `icons/`, `README.md`). Fai commit.
3. Settings > Pages: Branch `main`, cartella `/ (root)`, Save. Dopo un minuto il sito è online.

## Salvataggio su Google Drive (consigliato)

Senza questo passaggio i viaggi restano nel browser di quel dispositivo. Con lo script li vedi uguali da telefono e computer. Non devi creare nessuna cartella: la crea lo script, con il nome "Pianificatore viaggi (salvataggio)".

1. Vai su script.google.com, "Nuovo progetto".
2. Cancella il codice di esempio e incolla tutto il contenuto di `Code.gs`. Salva.
3. "Distribuisci" > "Nuova distribuzione" > tipo "App web". Esegui come: **te stesso**. Chi può accedere: **Chiunque**. Distribuisci e autorizza l'accesso a Drive quando richiesto.
4. Copia l'indirizzo dell'app web (finisce con `/exec`).
5. Apri `config.js`, incolla l'indirizzo tra gli apici di `url` (il `code` è già compilato). Fai commit e sync.
6. Apri il sito una volta dal dispositivo che ha già i tuoi viaggi (per esempio il telefono): i viaggi vanno su Drive. Da lì in poi ogni dispositivo che apre il sito si collega da solo e scarica i viaggi, anche se reinstalli l'app. I viaggi già presenti su un dispositivo non si perdono: si aggiungono a quelli di Drive.

In alternativa, senza toccare `config.js`: Impostazioni nel menu, incolla l'indirizzo, "Crea un nuovo codice"; sugli altri dispositivi incolli lo stesso indirizzo e codice.

Se il sito dice che lo script è "già legato a un altro codice" (succede se lo avevi già usato con un altro codice), apri il progetto Apps Script, scegli la funzione `azzera` nel menu in alto e premi Esegui: non serve ripubblicare.

Se modifichi `Code.gs`, pubblica una nuova versione (Distribuisci > Gestisci distribuzioni > modifica > Nuova versione). Drive conserva da solo le versioni precedenti di `viaggi.json`.

Il sito è pubblico: chi conosce l'indirizzo può vedere e modificare. La pagina chiede ai motori di ricerca di non indicizzarla. Non inserire dati sensibili (numeri di documenti, carte).

### Se modifichi da più dispositivi
I salvataggi su Drive vanno uno alla volta: se cambi molte cose di fila, partono tutte, in ordine, e nessuna modifica si perde. Se due dispositivi cambiano nello stesso momento, le versioni vengono unite viaggio per viaggio (per ogni viaggio vince la modifica più recente) e un viaggio che hai eliminato non ricompare.

## Come app sul telefono (iPhone)

1. Apri l'indirizzo del sito con **Safari** (deve essere Safari, non Chrome).
2. Tocca il pulsante di condivisione (quadrato con la freccia), poi "Aggiungi alla schermata Home", poi "Aggiungi".
3. Si apre dall'icona come un'app, a schermo intero e senza barra di Safari. Funziona anche senza rete (le ultime cose caricate restano disponibili; mappa e ricerca luoghi hanno bisogno di internet).

L'app sul telefono ha una memoria sua, separata da quella di Safari: i viaggi compaiono perché si collegano a Drive. Per questo `url` e `code` in `config.js` devono essere compilati. Ogni modifica fatta sul telefono o sul computer si vede sull'altro dispositivo dopo pochi secondi, o aprendo l'app.

Quando aggiorni i file su GitHub, l'app si aggiorna da sola alla prima apertura con rete (a volte serve chiuderla e riaprirla).

## Stato del viaggio: In programma, Progetto, Fatto

In Impostazioni → Generale. **In programma** passa tra i "Fatti" da solo il giorno dopo la data di ritorno. **Fatto** lo scegli tu. **Progetto** è un viaggio ancora solo pensato: sta in una sezione a parte (nel menu e nella panoramica) e non conta nei costi previsti.

## Treni e bus: andata e ritorno

Nella scheda di un trasporto spunta "Andata e ritorno": compaiono data e orari del ritorno, che entra anche nell'itinerario. Il prezzo può essere una tariffa unica per andata e ritorno (default) oppure per ogni tratta (conta due volte).

## Auto a noleggio: ritiro, riconsegna e carburante

Nei Trasporti scegli "Auto a noleggio": non ha "Da A" ma **data e ora di ritiro** e **data e ora di riconsegna**. Nel programma compaiono il ritiro e, il giorno della riconsegna, "essere alla riconsegna" **45 minuti prima** dell'orario (si cambia con `CAR_RETURN_BUFFER` in `core.js`).

Se riconsegni in un posto diverso spunta **Riconsegna in un altro luogo** e scrivi dove. Scrivi il **consumo medio** (litri ogni 100 km), il **prezzo del carburante al litro** e la sua **valuta** (può essere diversa da quella del noleggio, per esempio dirham in Marocco). Il sito somma i km dei tragitti "Auto" delle tappe (strada vera calcolata da sola, oppure stima in linea d'aria, oppure i km scritti a mano nella tappa) tra ritiro e riconsegna e mette nei costi una voce **Carburante stimato**, tra le stime. "Km extra" sono i km in più rispetto alle tappe (giri locali, gite non inserite): si sommano per stimare il carburante.

## Alloggi: orari, colazione e sveglia

Nell'alloggio puoi scrivere l'**ora del check-in** e del **check-out** e spuntare **Colazione inclusa** (con l'orario della colazione in hotel). Compaiono nel programma dei giorni giusti. Nella scheda di un giorno, nel riquadro azzurro delle voci automatiche, gli orari con l'orologio si cambiano direttamente da lì e si aggiornano anche nell'alloggio (è lo stesso dato).

**Ordine automatico**: le voci della scaletta si mettono da sole in ordine di orario quando scrivi o cambi l'ora (una voce senza orario resta dopo quella che la precede). Il check-in compare all'ora scelta, e a fine giornata compare "Pernottamento" presso l'alloggio.

**Sveglia**: ogni giorno con orari ha una sveglia calcolata: 30 minuti prima della colazione in hotel, 45 minuti prima se la colazione è fuori (sveglia, 30 minuti dopo il check-out, 15 dopo la colazione), oppure 45 minuti prima della prima cosa del giorno se non c'è colazione. La colazione può essere quella inclusa dell'hotel o una voce "Pasto" che si chiama "Colazione". Nella scheda del giorno puoi scrivere tu l'ora della sveglia, o spuntare "Niente sveglia". I minuti sono `WAKE_HOTEL` e `WAKE_OUT` in `core.js`.

## Cancellazione gratuita

Per alloggi, trasporti, offerte di volo, spese da prenotare e voci di "Da prenotare" c'è la spunta **Cancellazione gratuita**. Non è spuntata di default; se la spunti compaiono "gratis fino al" e l'ora, e la scadenza si vede nella scheda e in "Da prenotare".

## Esperienze facoltative (scheda "Esperienze facoltative")

Attiva la scheda da Impostazioni → "Cosa include il viaggio". Un **extra** è un'attività o un'alternativa che puoi scegliere o togliere con un tocco: quando cambia, cambiano subito programma, giorni, costi, mappa e km. Ogni card dice quanto costa o fa risparmiare a testa e se aggiunge o toglie giorni.
- **Gruppo**: extra con lo stesso gruppo sono alternative (sceglierne una toglie le altre).
- **Effetti**: ogni extra ha uno o più effetti, uno per giorno: testo da aggiungere alla descrizione, voci della scaletta da aggiungere (anche "all'inizio" o "dopo" una voce) o da togliere, spese da aggiungere o da togliere.
- **Giorni che compaiono o spariscono**: nella scheda di un giorno scegli "compare solo se è scelto" / "sparisce se è scelto" un extra (per esempio una notte in più a Lima).
- Le spese possono essere "ogni giorno del viaggio" (si moltiplicano per i giorni effettivi) e possono comparire in "Da prenotare" con link e note.

## Modelli

"Nuovo viaggio" → **Perù, 15 giorni con esperienze facoltative**: crea un Progetto già compilato (giorni, scaletta, tappe con mappa e quote, spese con valute, extra). Il modello non conosce i tuoi voli: le decisioni che nel vecchio sito del Perù dipendevano dagli orari dei voli (notte a Lima all'arrivo e prima del rientro, bus o taxi) qui sono extra da scegliere a mano.

## Cosa fa da solo e cosa no

- **Luoghi e quote**: in ogni tappa, "Cerca" trova il luogo (OpenStreetMap), ne mette le coordinate e la quota (Open-Meteo).
- **Strade**: per auto e bus i km e i tempi veri si calcolano da soli (servizio pubblico OSRM) e si ricordano. Per gli altri mezzi sono stime in linea d'aria con velocità medie; puoi scrivere km e ore a mano nella tappa.
- **Cambi**: arrivano da open.er-api.com. "Blocca il cambio di oggi" lo fissa per quel viaggio; i viaggi passati si bloccano da soli.
- **Voli**: il sito non legge i prezzi delle compagnie (li blocca). Inserisci tu le offerte di ogni tratta, lui le confronta (totale a testa con bagaglio, più economico, più veloce); il volo scelto entra nei costi.

## File

- `index.html`: aspetto. `core.js`: dati e salvataggio. `flights.js`: scali, fusi orari, tariffe. `calc.js`: costi, km, itinerario automatico. `editor.js`: modalità Pianifica. `views.js`: dashboard. `templates.js`: modelli di viaggio (Perù). `main.js`: pulsanti e navigazione. `manifest.webmanifest`, `sw.js` e `icons/`: servono per usarlo come app e offline. `Code.gs`: script per Drive.

## Categorie dell'itinerario
Oltre a Visita, Spostamento, Volo, Pasto, Notte e Nota ci sono **Attività** (voce generica, per es. il controllo passaporti all'arrivo) e **Tempo libero** (se non scrivi nulla compare già la dicitura "Tempo libero"; puoi anche scrivere cosa fai).
I voli diretti non ripetono più la durata totale; l'atterraggio automatico mostra la città (es. "Marrakech (RAK)") per gli aeroporti più comuni, altrimenti solo il codice.
