# CrazyGames: krav och lanseringsregler (kontrollerat 2026-12-01)

Källa: docs.crazygames.com (requirements/intro, technical, gameplay, ads, game-covers, quality; resources/basic-launch-metrics; faq; sdk/html5-v3).

## Två steg
- **Basic Launch:** SDK frivillig, inga annonser, ingen intäkt. Varar minst 7 dagar och tills spelet har 500 spelningar (annars slut efter 21 dagar).
- **Full Launch:** spel med starka siffror väljs ut. Då krävs SDK (gameplay start/stop, sparning och användare där det passar) och en ny QA-granskning.

## Mätvärden som avgör Full Launch (riktvärden, ingen publicerad gräns)
- Genomsnittlig speltid per spelning: bra spel ofta 10+ minuter.
- Dag 1-retention: ofta 10–15 %.
- Konvertering (besök som blir minst 1 min spel): toppspel 80 %+, laddar under 10 s, under 20 MB.
- CTR på omslagsbilden: topp 20 % i sin kategori (nytt sedan 23 nov 2026).

## Tekniskt
- Max 250 MB totalt, 1500 filer, 50 MB initial nedladdning (20 MB för mobilens startsida).
- Bara relativa sökvägar. Ska fungera i Chrome och Edge, helst Safari och mobil.
- Fysik ska fungera lika vid 60/144/165 Hz. Läsbart i 800x450. Ingen egen fullskärmsknapp.
- Förhindra scroll på piltangenter, mellanslag och mushjul. user-select: none på body.

## Innehåll
- Engelska krävs. PEGI 12. Originalitet (inga kloner). Inga länkar till andra portaler eller appbutiker.
- Full Launch: spelaren ska hamna i spelet direkt (max ett klick).

## Annonser (bara Full Launch, bara via SDK)
- Midgame-video: inte mitt i spel, pausa och stäng av ljud under annonsen.
- Rewarded: alltid frivilligt, inte vid varje död, ingen belöning vid fel.
- Spelet måste fungera med annonser avstängda.

## Att lämna in per spel
- Tre omslagsbilder: 1920x1080, 800x1200, 800x800 (bara titeln som text).
- Förhandsvideo 15–20 s, utan ljud, 1080p liggande och stående.
- Beskrivning och kontroller.
