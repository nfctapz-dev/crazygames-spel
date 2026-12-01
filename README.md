# CrazyGames-spel

15 webbspel för CrazyGames, byggda med Phaser 3 (ingen byggprocess, bara HTML och JavaScript).

## Struktur
- `template/` – startmall: Phaser, CrazyGames SDK-wrapper (`lib/cg.js`) och ett litet exempelspel.
- `games/<namn>/` – ett spel per mapp, kopierat från mallen.
- `scripts/new-game.sh <namn> "<Titel>"` – skapar ett nytt spel från mallen.
- `scripts/package.sh <namn>` – gör `dist/<namn>.zip` att ladda upp på CrazyGames.
- `KRAV.md` – sammanfattning av CrazyGames regler.

## Testa ett spel lokalt
    cd games/<namn> && python3 -m http.server 8000
Öppna http://localhost:8000. På localhost kör SDK:n i testläge (inga riktiga annonser).

## Regler som mallen redan sköter
- Spelaren hamnar direkt i spelet.
- `gameplayStart`/`gameplayStop`, `loadingStart`/`loadingStop` och `happytime` anropas.
- Annonser bara mellan rundor, och spelet fungerar utan annonser (Basic Launch).
- Rekord sparas via CrazyGames molnsparning, med localStorage som reserv.
- Rörelse räknas per tidsenhet, så 60/144/165 Hz beter sig lika.
- Piltangenter, mellanslag och mushjul scrollar inte sidan.
