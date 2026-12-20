# ADR-0014 — MSX-tekenset: Unicode binnenin, MSX-code aan de rand van BASIC

- **Status:** geaccepteerd (2026-12-20, gebruikers-akkoord op slice-doc 12)
- **Datum:** 2026-12-20

## Context

US-019 vraagt de MSX-tekens 128–255. Nu geeft `CHR$(n)` het Unicode-teken met codepunt `n`, en gebruiken `SPRITE$`-patronen `CHR$` om bytes te maken. Invoer, `localStorage` en `.BAS`-bestanden zijn gewone Unicode-tekst.

## Overwogen opties

1. **Alleen de weergave vertalen** (strings blijven code = codepunt). Dan is een getypte `é` (233) niet te onderscheiden van `CHR$(233)`, en toont hij als `Θ`.
2. **Strings bevatten overal MSX-bytes**; vertalen bij toetsenbord, plakken, laden, bewaren, downloaden en tonen. Zes randen, en bestaande opslag moet mee.
3. **Strings blijven Unicode**; alleen `CHR$`, `ASC` en de `SPRITE$`-bytes vertalen via een tabel die in beide richtingen eenduidig is.

## Beslissing

**Optie 3.** Elke code 0–255 hoort bij precies één UTF-16-teken, zodat `ASC(CHR$(n)) = n` en `LEN` blijft kloppen. Tekens buiten het basisvlak van Unicode en code FF krijgen een plek in het privégebied (U+E000 + code); de renderer toont daarvoor een benaderend teken.

## Gevolgen

- Invoer, opslag en `.BAS` veranderen niet.
- Een schermcel bevat een teken (UTF-16-code-eenheid), niet meer "0–255".
- Een programma met een privégebied-teken dat als tekst wordt geëxporteerd, is elders niet leesbaar. Dat komt alleen voor als het programma zo'n teken letterlijk in een regel heeft.
- Tekstvergelijking volgt Unicode-volgorde.
