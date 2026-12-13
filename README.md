# Asta Club

Gioco d’asta locale in italiano per Guada e Ricky. Apri index.html oppure esegui `python3 -m http.server 8000` e visita http://localhost:8000. Con il server attivo, `python3 test.py` verifica il gioco con Playwright e Chromium su Linux.

Inserite il prezzo concordato e selezionate il vincitore del turno. Il browser conserva una partita in localStorage. La schermata finale mostra i punteggi. I dati restano leggibili nel codice locale.

Il catalogo usa i [CSV PokéAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) per le specie 1–1025, con le forme predefinite. Per rigenerarlo usa `python3 build.py percorso/data/v2/csv`. La modalità classica considera finali anche le specie senza evoluzioni e usa probabilità per turno. La modalità completa estrae uniformemente da tutto il catalogo.
