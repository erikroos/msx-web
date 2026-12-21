# ADR-0016 — Arrays en een seedbare generator

- **Status:** geaccepteerd (2026-12-21, gebruikers-akkoord op slice-doc 13)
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

**Optie 2, een parser-sleutel naast de naam, en b.**

- `ArrayStore` (`src/interpreter/arrays.ts`) bewaart per sleutel `{ dims, data }`. Getallenrijen zijn een `Float64Array`, stringrijen een gewone rij. De index in `data` is `((i1 · (b2+1)) + i2) · (b3+1) + i3 …`. Controle op grenzen en op het aantal indices gebeurt bij elke toegang; de fouten staan in Bijlage B.
- De parser bewaart in elk array-element en in `DIM` **twee** dingen: de naam zoals getypt (hoofdletters, met suffix; nodig voor `LIST`, BR-36) en de sleutel (naam zonder `%`, `!`, `#`). Eén functie `variableKey(name)` geeft die sleutel voor gewone variabelen en arrays; de `toUpperCase` in `Variables.normalize` is overbodig omdat de lexer al hoofdletters maakt. Het voordeel is klein en geldt alleen voor arrays; het echte effect meten we in slice 14.
- **Runtime-context.** `evaluate` krijgt één contextobject `{ variables, arrays, inputs, rng }` in plaats van losse argumenten. `callFunction` blijft een zuivere functie; `RND` verhuist daarom naar een eigen uitdrukkingssoort `Rnd` (zoals `Joy` en `Inkey`) en verdwijnt uit de functietabel. `READ` krijgt als doel een naam met optionele indexuitdrukkingen; `INPUT` en `FOR` accepteren die niet.
- **Eén plek voor wissen.** `resetState()` in de runtime wist variabelen en arrays; `NEW` en de start van `RUN` roepen die aan. *Correctie 2026-12-21 (bij het bouwen):* de `FOR`- en `GOSUB`-stapel leven al per run in de scheduler en de `DATA`-pointer krijgt zijn eigen reset bij `RUN`; die horen niet in `resetState()`. Nu doen `scheduler.ts` en `runtime.ts` dit apart, en dat is precies de dubbele afdwinging die de projectregels afraden.
- `rng.ts` levert `createRng(seed?)` met `next()` strikt tussen 0 en 1 (`(n + 0,5) / 2³²`), `seed(x)`, en een standaard-seed uit `Math.random()`. Een seed is een getal van 64 bit: hoge en lage 32 bits worden met XOR samengevouwen, `-0` telt als 0. De runtime neemt een generator aan via `createRuntime({ rng })`; de race-test (`runtime.race.spec.ts`, nu een stub op `Math.random`) geeft zo een vaste generator mee.
- De generator hoort bij de runtime, niet bij het programma: `NEW`, `RUN` en `CONT` raken hem niet.

## Gevolgen

- Een getal is een veelvoud van 2⁻³² (mulberry32 gebruikt twee `Math.imul` per getal). Voor `LOG(RND(1))` is dat voldoende en nooit nul.
- Een rij van maximaal 1.000.000 elementen, samen 4.000.000 (`Out of memory`). Dat is een eigen keuze; echte MSX had alleen het beschikbare geheugen.
- `LIST` en `SAVE` schrijven `DIM`-regels en elementen volledig. Daarmee verdwijnt een bestaande fout: een `DIM`-regel werd als kale `DIM` opgeslagen, en zo'n tape geeft bij `LOAD` `Device I/O error`.
- De wiskundefuncties van de browser (`Math.exp`, `Math.log`, enz.) zijn niet overal bit-voor-bit gelijk. Tests vergelijken met een marge; een programma kan in de laatste cijfers per browser verschillen, en een "reproduceerbare training" geldt dus binnen één browser.
- **Snelheid.** De scheduler pauzeert elke 1000 statements met `setTimeout(0)` (ADR-0005). Gemeten op de live site in de ingebouwde browser (2026-12-21): een lus `FOR I = 1 TO 300000 : X = X + 1 : NEXT` (ca. 600.000 statements) duurde 3,3 s, ongeveer 180.000 statements per seconde. Dat is het plafond voor elk programma, ook met arrays. De toegang tot een element speelt daar nauwelijks een rol in. Sneller maken (de pauze per tijd in plaats van per aantal statements, of via `MessageChannel`) zou ook de tempo's van bestaande spellen veranderen, die op deze snelheid zijn afgesteld (zie de FOR-NEXT-waits in `RACE` en `CAVIA`); dat is een eigen besluit en valt buiten slice 13.
- Wie later een reeks gelijk aan die van de MSX wil, kan `rng.ts` vervangen zonder de rest aan te raken.
