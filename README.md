# CrazyGames-spel

15 webbspel för CrazyGames, byggda med Phaser 3 (ingen byggprocess, bara HTML och JavaScript).

## Spelen
| Mapp | Spel | Genre |
|---|---|---|
| `orbit-dodge` | Orbit Dodge | Arkad, ett-knapps |
| `stack-tower` | Stack Tower | Timing, ett-knapps |
| `merge-garden` | Merge Garden | Idle / merge |
| `tiny-tank-arena` | Tiny Tank Arena | Skjutspel, vågor |
| `rope-swing` | Rope Swing | Fysik, ett-knapps |
| `color-flow` | Color Flow | Pussel, oändliga nivåer |
| `slime-jumper` | Slime Jumper | Plattform, uppåt |
| `drift-kings` | Drift Kings | Racing |
| `word-grid` | Word Grid | Ordspel |
| `castle-defense` | Castle Defense | Tower defense |
| `fish-grow` | Fish Grow | io-stil mot bottar |
| `bubble-match` | Bubble Match | Bubbelskjutare |
| `mini-golf-planets` | Mini Golf Planets | Minigolf med gravitation |
| `idle-miner` | Idle Miner | Idle / klick |
| `snake-survivor` | Snake Survivor | Survivor-lik |

Alla är första versioner: spelbara och enligt CrazyGames tekniska regler, men med enkel grafik (former, ingen bild- eller ljudfil). Inför Full Launch behöver de mer polish.

## Struktur
- `template/` – startmall: Phaser, CrazyGames SDK-wrapper (`lib/cg.js`), gemensamma hjälpfunktioner (`lib/kit.js`: knappar, ljud, game over-skärm) och ett litet exempelspel.
- `games/<namn>/` – ett spel per mapp, kopierat från mallen.
- `scripts/new-game.sh <namn> "<Titel>"` – skapar ett nytt spel från mallen.
- `scripts/package.sh <namn>` – gör `dist/<namn>.zip` att ladda upp på CrazyGames.
- `scripts/sync-lib.sh` – kopierar ändringar i `template/lib` till alla spel.
- `scripts/smoke-test.js` – startar alla spel i en webbläsare, spelar slumpmässigt och rapporterar fel (kräver Playwright).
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
