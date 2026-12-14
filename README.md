# CrazyGames-spel

Webbspel för CrazyGames. De äldre är byggda med Phaser 3, de nyare i ren HTML och JavaScript.

## Mashup Alchemy (senaste spelet)
`games/mashup-alchemy/` är ett kombinera-och-upptäck-spel: dra eller tryck ihop två saker och få en ny. 1 563 saker och cirka 17 400 recept i 14 teman, och par utan recept ger en mashup ("Pizza Dragon"), så allt går att blanda med allt. Önskningar, daglig önskning, tips, rang och album. Ren HTML/CSS/JavaScript, ljud görs i kod, bilderna är enhetens emoji.

- Recepten skrivs i `data/*.txt` (formatet står överst i `tools/compile.js`). `node tools/compile.js` kontrollerar dem och skriver `src/data.js`. Flaggor: `--puns`, `--icons`, `--dead`, `--why Namn`.
- `src/mix.js` är blandningsmotorn (recept, ordlekar och mashup-reglerna med spärrlistan för namn), `src/game.js` är regler och sparfil utan DOM.
- Testa (körs från `games/mashup-alchemy/`): `node test/mix.test.js` (alla par), `node test/bot.test.js` (tempo), `node test/ui.test.js` (Playwright, dator och mobil), `node test/sdk.test.js` (mot en SDK-attrapp och i en ram), `node test/restless.test.js [varv] [startvärde]` (en spelare som trycker på måfå, ingenting får ligga dubbelt på bordet). `MA_DIR=../../dist/mashup-alchemy` kör webbläsartesterna mot den packade filen, och `MA_ONLY=hammering` kör bara de delar av `ui.test.js` som har det ordet i namnet.
- Bordet: samma sak ligger aldrig två gånger om spelaren inte själv bär dit en till från listan. Dubbeltryck kopierar inte, en blandning som ger något som redan ligger där smälter ihop de två, och en sak som kom från listan och gav "Nothing new" försvinner igen (`src/board.js`: `meld`, `stay`, `back`).
- `ui.test.js` och `restless.test.js` hämtar spelet från en egen liten webbserver (`test/serve.js`). Öppnad som fil från disk ger testwebbläsaren ibland en omladdad sida en tom localStorage (11 av 100 omladdningar mätt här, 0 av 100 över http).
- Paketera: `scripts/build-mashup.sh` ger `dist/mashup-alchemy.zip` (cirka 165 KB). `node scripts/mashup-preview.js <mapp>` gör en fristående testsida utan SDK.
- Omslag och video: `node scripts/mashup-media/covers.js <mapp>`, `node scripts/mashup-media/record.js <land|port> <mapp>` och sedan `scripts/axolotl-media/cut.py`.

## Lucky Vault (huvudspelet)
`games/lucky-vault/` är en casinoplattform med virtuella marker (inga riktiga pengar) och tio spel: Mines, Multiplier (crash), Dice, Hi-Lo, Tower, Peg Drop, Wheel, Limbo, Blackjack och Storm Roulette (europeiskt hjul med blixtnummer som ger 50x till 500x på rak siffra, 97,30 % RTP). Ren HTML/CSS/JavaScript utan Phaser, grafik och ljud görs i kod. Ersätter Neon Dare.

- Arkadspelen har 1 % husfördel (99 % RTP), Blackjack cirka 0,6 % och Roulette 2,7 %. Max insats per runda är 95 % av plånboken. Gratis marker: 100 när saldot är under 100, och 500 i daglig bonus. Formlerna står överst i varje fil under `src/games/` och i spelens Rules-ruta.
- `src/core.js` sköter plånboken: insatsen dras och sparas innan utfallet visas, och en runda kan bara avgöras en gång. Öppna rundor (Mines, Tower, Hi-Lo, Multiplier) sparas och kan återupptas efter omladdning.
- Lägen: Classic (fyll på 1 000 till 100 000 gratis marker när som helst, ingen maxinsats, nivåer och tre dagliga quests i `src/quests.js`) och Compete (veckoplånbok på 1000 marker, max 95 % av plånboken per runda, ingen påfyllning, en re-buy per dag, poängen är största plånboken under veckan, nollställs måndag 09:00 UTC). Topplistan finns i `src/board.js`: på CrazyGames skickas poängen till plattformens veckotopplista när `LV.CG_LEADERBOARD_KEY` är satt.
- Testa: `node games/lucky-vault/test/smoke.js` (Playwright) spelar alla spel i tre skärmstorlekar och kontrollerar att saldot stämmer.
- Paketera: `scripts/package.sh lucky-vault` ger `dist/lucky-vault.zip` (cirka 100 KB).

## Äldre fristående spel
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
