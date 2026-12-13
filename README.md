# PORCEMONS

Gioco d’asta per due o quattro account, più allenamento individuale contro CPU. Richiede Node 24. Avvio con `npm ci` e `npm start`, poi aprire http://localhost:3000. I file in legacy conservano la versione manuale e non vengono serviti.

## Prova locale

Senza configurazione cloud, gli account di test e le partite risiedono in PostgreSQL embedded (PGlite) in .data. Non usare dati reali. Con due o quattro browser separati, crea un account per giocatore, scegli un nickname, poi in Amici invia una richiesta. Il destinatario la accetta in Amici. Il proprietario crea una stanza, invita gli amici e ciascuno entra da Amici. In 2vs2 i posti in ordine di ingresso sono Menta, Viola, Menta, Viola. Quando tutti sono pronti, si parte. Apri una stanza dalla home per rientrare dopo una disconnessione.

## Supabase

1. Nel progetto Supabase abilita Auth via email/password, imposta Site URL sul dominio del gioco e configura le URL di conferma. Esegui schema.sql nel SQL Editor. Le tabelle hanno RLS attiva senza accesso client diretto.
2. Sul server Node imposta SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e DATABASE_URL (URI PostgreSQL del pooler Supabase con SSL e utente autorizzato alle tabelle, per esempio postgres). Usa segreti del provider o un file .env escluso da Git. Non inserire mai la password del DB o una chiave segreta nel client. Le prime due variabili sono pubbliche.
3. Imposta NODE_ENV=production e avvia con npm start dietro HTTPS. L'avvio si interrompe con configurazione incompleta. Il browser usa Supabase Auth, il server verifica il token e aggiorna PostgreSQL verificando la revisione della stanza. Nessuna migrazione automatica degli account locali.

Il client aggiorna la partita ogni 1,8 secondi. Il server considera scaduta un’offerta dopo 30 secondi e applica il passaggio alla prima richiesta successiva. Le partite restano sospese dopo quel passaggio se tutti sono offline. L’allenamento è in memoria per un’ora e richiede un singolo processo o affinità di sessione. Prima di un lancio pubblico vanno verificati carico, limiti di richiesta, email e conservazione dei dati.

## Dati e test

`npm test` usa un database volatile separato. Copre amicizie, turni, offerte, punteggi, rivincite e catalogo senza duplicati. I dati provengono dai [CSV PokéAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) per le specie 1–1025 nelle forme predefinite. Per rigenerarli usa `python3 build.py percorso/data/v2/csv`. La modalità classica considera finali anche le specie senza evoluzioni. La modalità completa estrae uniformemente da tutto il catalogo.

Con server locale attivo, Chromium e Playwright per Python, `python3 duel.py` verifica il flusso su due browser e crea due account usa e getta. Non eseguirlo in produzione.

## Anteprima con Supabase Auth

In sviluppo, con SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY (formato sb_publishable_) nel file .env e senza DATABASE_URL, gli account sono gestiti da Supabase. Il server conserva profili, amicizie e stanze in .data-auth separatamente per progetto. Inserire l’origine HTTPS dell’anteprima con slash finale in Authentication → URL Configuration → Redirect URLs. La conferma email richiede un indirizzo valido. Le partite locali non sono migrate automaticamente. In produzione DATABASE_URL rimane obbligatoria.

## Vercel

Importa MichTru/pokemon come Express con root predefinita e variabili di sistema Vercel abilitate. Per il progetto Supabase pokemon già configurato, salva SUPABASE_DB_PASSWORD come variabile sensibile in Production con la password originale del database. Host e utente del session pooler sono configurati in server.mjs. L'URL e la chiave pubblicabile sono pubblici. Per un progetto diverso sovrascrivi SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e DATABASE_URL. Dopo il deploy aggiorna Site URL e Redirect URLs di Supabase Auth con il dominio di produzione.

## Catalogo condiviso

La tabella porcemons.species contiene i dati pubblici e le foto opzionali. Per importare immagini fornite dal titolare, convertile in WebP (massimo 512 KiB per file) e usa il numero nazionale o il nome come nome del file. Con DATABASE_URL impostata in un ambiente amministrativo sicuro, esegui `node import-art.mjs cartella`. I giocatori vedono le modifiche al successivo caricamento. Le immagini locali della versione precedente non vengono raccolte.
