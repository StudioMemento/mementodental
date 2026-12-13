# Memento Dental — Showroom V16 · Precision

Esperienza in inglese con 11 strumenti, 33 viste e una postazione animata. Il catalogo è dimostrativo. I testi descrivono i modelli forniti e non costituiscono indicazioni cliniche, istruzioni d’uso o certificazioni.

## Identità e finiture

Il logo unisce Giunto alla proposta tipografica 24, Modulo. La firma completa in argento apre l’esperienza e rimane sopra la postazione. Nella carrellata e nelle tre viste di ciascun prodotto resta solo Giunto in ciano. Il marchio intero compare su tutti i modelli, comprese la spatola Coricama, le pinzette e le forbici. L’incisione usa le proporzioni originali di 1340 × 192 e segue la superficie del singolo strumento.

Gli undici nomi della collezione sono Spatula, Mirror, Scissors, Sickle, Tweezers, Wedge, Probe, Scaler, Carver, Scalpel e Dissector. Le custodie riportano gli stessi nomi. Gli indirizzi precedenti delle schede restano validi.

I comandi **Silver**, **Black** ed **Elite** sono disponibili in tutte le viste. La prima visita mostra l’acciaio. La selezione resta associata al singolo strumento finché la pagina rimane aperta, anche nella carrellata, nelle miniature e nel monitor. Con il fuoco su una delle tre finiture, le frecce orizzontali cambiano serie.

- **Silver** abbina acciaio satinato, spigoli lucidi e incisione scura.
- **Black** ha un rivestimento antracite e l’incisione chiara. I riflessi radenti disegnano i bordi.
- **Elite** alterna oro champagne e argento. Le zone dorate sommano metà della lunghezza lungo l’asse di ciascun modello. Lo specchio mantiene il vetro riflettente.

## Griglia delle schede

I bordi esterni dei selettori Silver, Black ed Elite determinano la larghezza di nome, descrizione e navigazione. Il titolo si adatta alla colonna misurando i contorni delle lettere del carattere Inter, senza modificare le proporzioni. I pulsanti delle viste condividono le tre colonne delle finiture. Le due etichette esterne si allineano ai margini, la centrale ha lo stesso asse del simbolo e del comando di rotazione. Due righe di spazio per la descrizione mantengono ferme le finiture anche quando il testo è breve.

Le dimensioni si aggiornano quando il font è pronto, cambia lo strumento o viene ridimensionata la finestra. L’area 3D si adatta all’altezza effettiva dei controlli, anche nei formati orizzontali compatti. Hero e fondali restano quelli della V15.

## Interazione nelle schede

Il nome dello strumento è il titolo. La frase sotto il nome cambia con la vista. Le etichette delle tre finiture e delle tre viste rimangono disponibili. Il campo storico `heading` del catalogo resta nei dati per compatibilità.

Le miniature si spostano su una sola fila. Quando un elemento raggiunge la fine del percorso ricompare dall'altro lato fuori dalla zona visibile. Al rilascio, la velocità del gesto determina il movimento residuo. Se cambia lo strumento, il precedente si sposta e svanisce in 235 ms. Il successivo entra in 385 ms. Un altro swipe durante il cambio riparte dalla posizione e dall'opacità che si vedono in quel momento.

Nelle prime due viste il modello oscilla lentamente sul proprio asse longitudinale. Il periodo è di 18 secondi sulla punta e 16 sull'impugnatura. L'ampiezza massima è di 36° sulla punta e 24° sull'impugnatura. Specchio, forbici e pinzetta hanno limiti dedicati. La preferenza di sistema per il movimento ridotto disattiva l'oscillazione. La sfocatura progressiva in alto e in basso usa i colori della scena.

## Precision

In **Profile** il vassoio medicale in acciaio accoglie due cofanetti paralleli su un telo grigio con il marchio Giunto. Il primo è aperto e contiene il modello nella sua sede sagomata. Sul secondo appaiono nome, marchio e finitura. Le ombre di contatto restano all’interno del vassoio. Gli undici inserti seguono il profilo dei rispettivi modelli. Le custodie usano sei larghezze e diverse altezze per accogliere, fra gli altri, lo specchio e le forbici.

Il giro dura 35 secondi a regime. Prima del giro si calcola lo spazio occupato dalla composizione in tutti gli orientamenti. Centro, inclinazione, distanza e focale restano fissi mentre il piatto ruota, anche durante il trascinamento manuale. Un cambio di strumento o di formato può richiedere una nuova inquadratura. Con WebGL 2 lo strumento mantiene il modello tridimensionale, le incisioni e il materiale delle altre viste. Senza WebGL il browser proietta vassoio, cofanetti e coperchio con una proiezione ortografica e applica una vista prerenderizzata dello strumento alla sede. Anche questa versione consente il trascinamento.

## Cursore e chevron · 04 Taglio

Il puntatore in argento con taglio ciano si riduce sui pulsanti. Sul monitor della postazione e sugli strumenti apribili compare un piccolo “+”. Durante il trascinamento le due punte indicano lo spostamento orizzontale. In **Profile** due frecce curve seguono il mouse per suggerire la rotazione.

I chevron accompagnano **Explore instruments**, **Instruments** e **Next instrument**. Nella carrellata un solo chevron sotto il nome invita a scorrere in basso. Si muove con un respiro di 2,45 secondi e ha un’area cliccabile di almeno 72 × 44 px. Con la penna, con il movimento ridotto o con i colori forzati si usa il puntatore di sistema.

## Movimento di camera

Dalla firma si entra in un primo piano dello snodo del monitor. La camera percorre un arco di circa 64°, si alza e arretra. Il braccio scorre davanti alla seduta e i riflessi cambiano con la posizione dell’obiettivo. La profondità di campo aumenta mentre il monitor e la lampada si accendono. L’inquadratura finale e lo zoom verso la carrellata restano quelli della V12.

La ripresa occupa circa 2,33 secondi all’interno dell’apertura. Su uno schermo verticale la lente inquadra una porzione più ampia della postazione per tenere visibile lo snodo. La variante video usa lo stesso percorso della camera 3D. Su entrambe le versioni i controlli diventano disponibili all’arrivo della camera.

## Direzione visiva

La postazione è al centro di uno studio in penombra. Il controluce segue il profilo dei bracci metallici. Quando la poltrona si alza, la luce raggiunge il piano di lavoro e la lampada si accende. La posizione del bagliore deriva dalla proiezione della lampada nella camera 3D. Il monitor riflette un diffusore morbido che scompare mentre si entra nella collezione.

Il testo in Inter variabile sfuma dall’avorio all’argento. La sfumatura viene applicata alle parole intere nell’apertura e all’intero titolo nella collezione e nelle schede. Lo spazio attorno ai caratteri protegge gli accenti e le discendenti.

Il monitor mostra la collezione già in movimento. Il display, lo zoom e la carrellata condividono la stessa posizione frazionaria. Il ritmo passa gradualmente da uno strumento ogni 2,94 secondi nel monitor a uno ogni 4,67 secondi a tutto schermo. Ogni strumento oscilla di ±10° sui tre assi rispetto alla propria inclinazione di base. Trascinamento e selezione hanno la precedenza sul movimento automatico.

Nella carrellata il nome e il chevron sono allineati al centro sotto gli strumenti. La scala cresce gradualmente del 6,5% al centro, oltre alla variazione prospettica tra le posizioni. La sfocatura aumenta verso i bordi. Nelle schede la transizione fra strumento e testo segue l’altezza effettiva del testo e delle miniature. Finitura e capitolo attivi si distinguono dal testo ciano. Ogni gruppo ammette una sola selezione. Il focus da tastiera si distingue dalla selezione e scompare al successivo tocco, clic o movimento della rotellina.

## Percorso

- Due frasi introducono la collezione e il progetto di Memento Studio. Si formano le due metà di Giunto e poi, una alla volta, le tredici lettere originali. Nel frattempo il browser prepara la scena. La firma lascia spazio alla postazione anche mentre il browser sta ancora caricando gli strumenti. L’apertura prosegue automaticamente. Dalla postazione si può toccare il marchio per rivederla.
- La poltrona si solleva e il braccio accompagna il display. Lo scorrimento controlla il passaggio attraverso il vetro in entrambe le direzioni. **Explore instruments** completa il movimento in un unico gesto.
- Trascina la carrellata o usa i tasti ← e →. Seleziona direttamente uno strumento, anche laterale, per aprirlo. Per aprire quello in primo piano puoi anche scorrere in basso, premere ↓ o usare il chevron sotto il nome.
- Ogni scheda mostra prima l’estremità di lavoro, poi la presa e infine il profilo completo. Le etichette dipendono dallo strumento.
- In **Profile** fai clic o tocca il vassoio per mettere in pausa o riprendere la rotazione. Puoi usare la barra spaziatrice quando i pulsanti non hanno il fuoco. Trascina orizzontalmente per cambiare angolo. Il pulsante con le due frecce ruota di 90°. Con la preferenza di sistema per il movimento ridotto la rotazione è solo manuale.
- La carrellata in basso consente di cambiare strumento mantenendo la vista. Selezionare di nuovo la miniatura attiva lascia invariata la scheda. Usa **Instruments** o **Esc** per tornare alla collezione sullo stesso strumento.
- Oltre il profilo, lo scorrimento o **Next instrument** riapre la collezione sullo strumento successivo. Dopo l’undicesimo si riparte dal primo. Il marchio in alto riporta alla postazione.

Con la tastiera si usano le frecce orizzontali per la selezione, quelle verticali per attraversare le viste e Invio per attivare il controllo. Durante il confronto il gruppo di miniature risponde anche alle frecce quando ha il fuoco.

## Pubblicazione su Vercel

Estrai lo ZIP e usa la cartella che contiene `vercel.json` come radice del progetto. Il preset è **Other**. La build esegue `npm run build` e pubblica `site/`, come indicato nella configurazione inclusa. Per una pubblicazione statica senza ricompilare, usa direttamente il contenuto di `site/`.

## Avvio

La cartella `site/` contiene il sito statico. Per visualizzarlo, servila da un server HTTP. L’apertura del file HTML con un doppio clic può impedire il caricamento dei moduli e dei modelli.

Per ricostruire il sito usa Node.js 22 o 24 e npm dalla cartella del progetto.

```sh
npm ci
npm run build
npm test
```

Per una prova locale con Python 3 disponibile si può eseguire il comando seguente e aprire [localhost](http://localhost:8080/).

```sh
python -m http.server 8080 --directory site
```

## Manutenzione

Il file `site/assets/catalogo.json` contiene nomi, testi, viste, percorsi e coordinate delle inquadrature. Dopo ogni modifica esegui di nuovo la build. Conserva la cartella degli asset quando rigeneri il sito.

| File | Funzione |
| --- | --- |
| `src/studio.js` | Luce diffusa, ombre proiettate, superficie e grana del fondale |
| `src/studio-worker.js` | Calcolo del fondale su un thread separato |
| `src/pack.js` | Ordine di caricamento e decompressione dei modelli e della luce HDR |
| `src/arrival.js` | Orbita, distanza, obiettivo e proiezione dei quattro vertici del display |
| `src/intro.js` | Tempi dei testi, disegno dei glifi e ingresso in scena |
| `src/preload.js` | Preparazione della vista successiva e del cofanetto selezionato |
| `src/lighting.js` | Diffusori, riflessi, acciaio, specchio e illuminazione della postazione |
| `src/main.js` | Gesti, tastiera, accessibilità, indirizzi e confronto |
| `src/motion.js` | Fase del loop, velocità, inerzia e ritorno alla carrellata |
| `src/item-name.js` | Dimensione ottica e allineamento del nome al bordo dei selettori |
| `src/layout.js` | Inquadrature, rotazioni e spazio per i testi |
| `src/finishes.js` | Finiture, quote delle fasce dorate e varianti delle immagini |
| `src/inspection.js`, `src/relief-worker.js`, `src/relief.js` | Rotazione delle superfici nelle macro senza WebGL |
| `site/assets/relief/` | 22 mappe di profondità compresse per la versione senza WebGL |
| `src/precision.js` | Dimensioni, camera e durata del giro |
| `src/inserts.js` | Sagome ricavate dai modelli e normalizzate in decimillesimi di unità |
| `src/precision-gl.js` | Geometria 3D del vassoio, cerniere, custodie e relativi materiali |
| `src/precision-cpu.js` | Proiezione e rotazione della composizione senza WebGL |
| `site/assets/precision/` | 33 coperchi, sei teli e sei rivestimenti interni |
| `src/gl.js` | Three.js, animazione articolata, luce radente, materiali e display |
| `src/silk.js`, `src/post.js` | Sfondo, profondità di campo, antialiasing sui bordi, diffusione e dithering |
| `src/dom.js`, `src/intro-frames.json` | Apertura prerenderizzata e allineamento al monitor fotogramma per fotogramma |
| `src/showroom.css` | Marchio, tipografia, comandi e layout adattivo |

Il percorso `#instruments` apre la carrellata. Ogni ID del catalogo genera un collegamento diretto, ad esempio `#mouth-mirror`. Per provare la versione senza WebGL aggiungi `?nowebgl` prima del frammento.

## Resa e prestazioni

La palette comprende grafite `#101010`, bianco `#F5F5F7` e ciano `#00D1FF`. In tutte le viste il nome, il testo e le finiture formano una colonna centrata sopra il prodotto. L’altezza effettiva di questo gruppo e lo spazio delle miniature determinano la zona disponibile per il 3D. La misura si aggiorna al caricamento del carattere, al cambio di testo e al ridimensionamento. Il formato orizzontale basso ha controlli e spaziature dedicati.

Il testo e la firma occupano i primi 3,47 secondi. Il movimento della postazione completa un’apertura di circa 6 secondi in condizioni fluide. Se il primo fotogramma, la copertina e il 3D sono tutti in ritardo, la firma attende fino a 0,62 secondi aggiuntivi del suo orologio. I tempi effettivi dipendono da rete, browser e dispositivo. La sequenza si ferma nelle schede nascoste. I collegamenti diretti e la preferenza di sistema per il movimento ridotto portano subito alla vista richiesta.

Su hardware compatibile, il motore WebGL 2 scarica l’ambiente HDR e la poltrona mentre prepara gli strumenti, partendo da quello in primo piano e dai suoi vicini. La coda degli strumenti gestisce tre richieste su desktop e due in modalità compatta. L’animazione in tempo reale parte quando i modelli e gli shader sono pronti entro la fine della firma. Se il caricamento è ancora in corso, il filmato sincronizzato mostra il movimento della postazione e il monitor continua a mostrare la carrellata. La vista 3D può subentrare a scena stabile, mantenendo posizione e finiture. Senza WebGL, con rendering software o se il 3D fallisce, le immagini del catalogo mantengono attiva la navigazione. Se il browser impedisce la riproduzione, la postazione appare nella posa finale.

I 12 modelli e la luce HDR occupano 8,00 MB su desktop e 5,93 MB nella variante compatta. Questi pesi riguardano i file binari di ciascun percorso. Lo ZIP contiene entrambi i percorsi e l’intero catalogo di immagini. Il caricatore aggiunge `.bin` ai percorsi logici dei file GLB e RGBE. Sono dati compressi con gzip e decodificati dal browser. I file GLB usano anche Meshopt. Per ottenere un modello modificabile compatibile con Meshopt puoi estrarre il contenuto con `gzip -dc site/assets/models/station.glb.bin > station.glb`. Il server deve servire i file `.bin` come binari, senza impostare manualmente l’intestazione Content-Encoding. La configurazione Vercel inclusa è già predisposta.

Le superfici HDR usano fino a quattro campioni per pixel. La ricostruzione finale tiene conto di contrasto e trasparenza lungo i contorni. Il vetro integra quattro letture della stessa immagine per pixel. I tre canali colore rimangono allineati. La qualità dipende da processore grafico, risoluzione e memoria disponibili.

La variante compatta si attiva con puntatore touch, larghezza inferiore a 740 px o memoria dichiarata dal browser fino a 4 GB. Usa texture più piccole e meno passaggi per gli effetti di luce. Il rendering adatta la risoluzione e riduce la frequenza a scena ferma. Se il browser segnala il risparmio dati, l’esperienza usa le immagini della collezione, evitando il video e il caricamento del 3D.

Senza WebGL 2, le prime due viste si avviano con il render fotografico. Con un worker e OffscreenCanvas disponibili, il browser carica solo la mappa di profondità della vista scelta e ricostruisce la superficie visibile dello strumento. L'angolo è più contenuto per rispettare i limiti di questa superficie. Con risparmio dati, movimento ridotto o API mancanti resta visibile la foto statica. Le 22 mappe sommano circa 548 KiB e servono per tutte le finiture. Il sito le esclude dal caricamento iniziale della postazione.

Ogni `assets/relief/<id>-<vista>.bin` contiene una griglia ricavata dalla geometria nella posa della relativa foto. Le viste sono numerate da 0 a 1. Il file gzip racchiude dieci float32 per dimensioni della griglia, asse, punto sull'asse e dimensioni della proiezione, seguiti da 361 × 226 profondità int16 in ordine di riga. Il valore −32768 indica lo sfondo. Il divisore di profondità è 6500. Se cambiano inquadratura o modello di una foto va rigenerata anche la mappa corrispondente.

Sui browser compatibili un Web Worker prepara il fondale e libera il thread principale per la tipografia e i gesti. Lo sfondo della hero viene calcolato in virgola mobile e convertito una sola volta con una grana fissa. Nella carrellata il motore combina luce e vignettatura prima del dithering finale. Senza WebGL, una trama leggera attenua la quantizzazione nelle zone scure.

Le due versioni usano la medesima geometria per ogni strumento e un materiale configurabile. Il modello Tweezers ha due bracci raccordati con scanalature modellate, 32.656 vertici e 65.304 triangoli. La maschera delle incisioni è circoscritta all’area del marchio. Gli shader distinguono il riflesso satinato da quello sugli spigoli e ne attenuano il contrasto sui dettagli più piccoli di un pixel.

La copertina e le immagini degli strumenti sul monitor hanno precedenza. Le finiture alternative, le viste delle schede, le custodie e le rotazioni entrano in gioco quando servono. La modalità fotografica può anticipare la prima macro dello strumento in primo piano e la vista successiva nella scheda. Entrambi i percorsi possono preparare il cofanetto dalla seconda vista. Con il risparmio dati si disattiva questo anticipo.

Le due sequenze H.264 in `site/assets/img/` contengono 104 fotogrammi a 30 fps. Ogni fotogramma affianca colore e trasparenza, con 960 × 720 px per canale in `opening.mp4` e 672 × 504 px in `opening-small.mp4`. Il browser seleziona un solo filmato e lo ricompone sul fondale. Il monitor rimane interattivo. Le due copertine sono da 1344 × 1008 px. Se cambi il percorso di camera, la geometria o il movimento della postazione, rigenera anche i filmati, le copertine e le proiezioni in `src/intro-frames.json`. Per ogni fotogramma, `frames` contiene centro, larghezza, altezza e inclinazione dello schermo, `quad` i quattro angoli in senso orario a partire da quello superiore sinistro e `lights` la posizione e l’intensità della lampada. Aggiorna il parametro di versione dei file di apertura in `src/dom.js` e `src/showroom.css` insieme alle proiezioni. Le macro sono da 1440 × 900 px, i profili da 2048 × 512 px. In `viste/` ogni file `bed.webp` mostra il rispettivo strumento nella posizione di riposo. Il browser senza WebGL ruota la composizione direttamente. Se modifichi un modello, aggiorna anche la sagoma proiettata nel piano del cofanetto dopo la rotazione locale, le dimensioni in `kit()` e le viste prerenderizzate nelle tre finiture.

Il progetto conserva il marchio Memento Dental, le incisioni sui modelli e gli adattamenti delle animazioni React Bits. Le licenze di Three.js, Meshoptimizer e Inter sono in `site/assets/brand/`.


## Controlli

Il file `tests/item-column.test.mjs` controlla la larghezza dei nomi, la griglia delle finiture e delle viste, il centro comune alle due icone e lo spazio per il modello 3D su 15 formati.

In `tests/precision-motion.test.mjs` i test della V15 coprono la spaziatura delle miniature, il cambio di direzione, l'interruzione di una selezione, i parametri fissi della camera, l'oscillazione e la decodifica delle 22 superfici. Un test di integrazione controlla anche la struttura della scheda e il caricamento del worker.

I controlli su Precision verificano l’integrità delle geometrie, le 33 varianti, le undici sagome, il tempo di rotazione e la gestione della pausa. A intervalli di 4° campionano i vertici delle custodie e del vassoio su undici formati, con proiezione prospettica e ortografica, per verificare le distanze dai comandi.

Il file `tests/arrival.test.mjs` controlla la durata della ripresa, la posa di arrivo, il peso dei filmati e l’allineamento del monitor in 104 fotogrammi su dieci formati. Il comando `npm test` controlla anche i dati decodificati dei modelli, gli hash dei contenuti originali, i limiti di peso e la sequenza di caricamento. Se sostituisci un modello o l’ambiente HDR, aggiorna i riferimenti in `tests/asset-hashes.json` dopo avere validato i nuovi file. L’hash SHA-256 di ciascun GLB si calcola concatenando i dati decodificati delle buffer view in ordine, comprese le texture desktop. Il riferimento HDR è l’hash del file RGBE originale.
