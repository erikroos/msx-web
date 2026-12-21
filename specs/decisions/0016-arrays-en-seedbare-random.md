# ADR-0016 — Arrays en een seedbare generator

- **Status:** voorgesteld (2026-12-21), wacht op gebruikers-akkoord op slice-doc 13
- **Datum:** 2026-12-21

## Context

US-020 vraagt arrays, US-022 reproduceerbare willekeurige getallen. Een model dat getallen in rijen en tabellen bijhoudt (zoals een kleine GPT in slice 14) leest en schrijft die elementen in lussen van honderdduizenden stappen. Toegang tot een element moet dus goedkoop zijn.

Twee dingen in de huidige code maken dat lastig. `Variables` zet bij elke lees- of schrijfbewerking de naam om naar hoofdletters en zoekt hem in een `Map`. `RND` gebruikt `Math.random()`, dat niet te seeden is.

## Overwogen opties

Voor de opslag van arrays:

1. **Geneste JavaScript-rijen** (`a[i][j]`). Eenvoudig voor 1 en 2 dimensies, maar het aantal dimensies is dan in de code vastgelegd en elke rij is een eigen object.
2. **Eén platte rij per array** met de afmetingen ernaast; de plaats van een element volgt uit de indices. Eén bewerking voor elk aantal dimensies, één toewijzing per `DIM`.
3. **Elk element als eigen sleutel** in `Variables` (`"A(1,2)"`). Elke toegang bouwt een tekenreeks. Te traag.

Voor de naam: bij elke toegang omzetten (zoals nu), of **één keer in de parser** een genormaliseerde sleutel in de AST zetten (`A`, `A$`; de suffixen `%`, `!`, `#` vallen weg zoals bij gewone variabelen).

Voor de generator:

a. **`Math.random()` houden.** Niet te seeden.
b. **Een eigen kleine generator** (mulberry32: 32 bit toestand, één vermenigvuldiging en wat bitbewerkingen per getal), gevuld uit de seed.
c. **Het algoritme van MSX-BASIC nabouwen** zodat reeksen gelijk zijn aan die van een echte MSX. We hebben geen betrouwbare referentie om dat te controleren.

## Beslissing

**Opties 2, genormaliseerde sleutel in de parser, en b.**

- `ArrayStore` (`src/interpreter/arrays.ts`) bewaart per sleutel `{ dims, data }`. De index in `data` is `((i1 · (b2+1)) + i2) · (b3+1) + i3 …`. Controle op grenzen en op het aantal indices gebeurt bij elke toegang, de fouten staan in Bijlage B.
- De parser zet in elk array-element en in `DIM` de genormaliseerde sleutel en de lijst indexexpressies. Gewone variabelen houden voorlopig hun huidige pad; ze omzetten valt buiten deze slice.
- `rng.ts` levert `createRng(seed?)` met `next()` in `[0, 1)`, `seed(x)` en een standaard-seed uit `Math.random()`. Een seed is een getal van 64 bit; de bits worden tot 32 bit samengevouwen. Reeksen zijn **niet** gelijk aan die van een echte MSX (BR-38).
- De generator hoort bij de runtime, niet bij het programma: `NEW`, `RUN` en `CONT` raken hem niet.

## Gevolgen

- Een element lezen of schrijven kost één mapzoekopdracht op een kant-en-klare sleutel en een indexberekening; de hoofdletteromzetting per toegang vervalt. Of dat snel genoeg is, meten we in slice 14 met een echte trainstap, niet met een los criterium.
- Een rij van maximaal 1.000.000 elementen is de bovengrens (`Out of memory`). Dat is een eigen keuze; echte MSX had alleen het beschikbare geheugen.
- `LIST` en `SAVE` moeten `DIM`-regels en elementen volledig schrijven. Daarmee verdwijnt een bestaande fout: een `DIM`-regel werd als kale `DIM` opgeslagen.
- De wiskundefuncties van de browser (`Math.exp`, `Math.log`, enz.) zijn niet overal bit-voor-bit gelijk. Tests vergelijken met een marge; een programma kan in de laatste cijfers per browser verschillen.
- Wie later een reeks gelijk aan die van de MSX wil, kan `rng.ts` vervangen zonder de rest aan te raken.
