# Slice 13 — Arrays, wiskundefuncties en seedbare `RND`

> *Correctie 2026-12-22 (slice 15, akkoord van de gebruiker):* uitspraken dat `THEN 100` of `DATA` zonder aanhalingstekens niet bestaan, beschrijven de toestand van slice 13; sinds slice 15 bestaan ze (BR-39, BR-40).

> **Status: gedaan en gepusht** (2026-12-21). Spec-review verwerkt (zie onderaan). Gebruikers-akkoord op dit document, de 17 aannames en ADR-0016 (2026-12-21).

## Doel

De taal krijgt wat een programma met veel getallen nodig heeft: rijen en tabellen (`DIM`, `A(I, J)`), `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`, en een generator die je kunt vastzetten (`RANDOMIZE`, `RND(-x)`). De aanleiding is slice 14, een kleine GPT in BASIC; de uitbreiding is ook los bruikbaar.

## Triage (CLAUDE.md)

- **Fase 0:** nee. `00-product.md` laat de lijst statements aan fase 1 over en zet arrays of wiskundefuncties niet buiten scope. De README noemde "arrays werken niet" wel als beperking.
- **Fase 1:** ja. US-020 t/m US-022, BR-36 t/m BR-38; BR-3a, BR-8, BR-10, BR-15, BR-16 en BR-18 aangevuld; Bijlage A (zeven woorden erbij, drie uit "later") en B (drie fouten); de open vraag over de `RND`-seed gesloten.
- **Fase 2:** ja. ADR-0016; runtime-state en modulelijst in `02-technical.md`.
- **Fase 3:** ja. Slice 13, en slice 14 als voorbeeld-listing erachter.

## Wat de spec zegt (geciteerd)

> **BR-36 Arrays.** `DIM naam(b1[, b2 …])[, naam(…) …]` [...] De indices lopen van 0 t/m grens. Grenzen en indices worden afgerond naar het dichtstbijzijnde gehele getal. [...] Index niet eindig, buiten `0…grens`, of een ander aantal indices dan bij `DIM` → `Subscript out of range`. `DIM` op een rij die al bestaat (ook een automatisch aangemaakte) → `Redimensioned array`. Eerste gebruik zonder `DIM` maakt de rij aan met grens 10 in elke dimensie. Bij een toekenning eerst de indices van het doel, dan de rechterkant.
>
> **BR-37.** `EXP(x)` = e^x; niet eindig → `Overflow`. `LOG(x)`, `x ≤ 0` → `Illegal function call`. Een argument dat niet eindig is → `Illegal function call`. Hoeken in radialen; 64-bits rekenen.
>
> **BR-38.** `RANDOMIZE n` en `RND(x)` met `x < 0` zetten de generator in een vaste stand. Dezelfde seed geeft dezelfde reeks; niet dezelfde als op een MSX. `NEW`, `RUN` en `CONT` raken hem niet.

De volledige criteria staan in [`01-functional.md`](../01-functional.md).

## Opbouw

Eén slice, drie delen, elk met eigen rode tests, handmatige check en commit:

| Deel | Inhoud | AC's |
|---|---|---|
| 13a | Arrays: `DIM`, elementen lezen en schrijven, `READ`, `LIST`/`SAVE`, wissen bij `NEW`/`RUN` | AC-020.1–.22 |
| 13b | `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` | AC-021.1–.8 |
| 13c | `RANDOMIZE`, `RND(-x)`, seedbare generator | AC-022.1–.9 |

## Acceptance criteria (uit fase 1, hier afvinken)

- [x] AC-020.1–.22 (13a) — `tests/interpreter/runtime.us-020.spec.ts`, `arrays.spec.ts`, `parser.program.spec.ts`, `serializer.spec.ts`
- [x] AC-021.1–.8 (13b) — `tests/interpreter/runtime.us-021.spec.ts`, `functions.spec.ts`
- [x] AC-022.1–.9 (13c) — `tests/interpreter/runtime.us-022.spec.ts`, `rng.spec.ts`

### Bewust níet in deze slice

- **`INPUT` met een array-element** (`INPUT A(1)`): geeft `Syntax error` (AC-020.14). Het antwoord van `INPUT` wordt nu per naam bewaard; element-doelen zouden dat omgooien en geen enkel voorbeeld heeft het nodig.
- **`Overflow` bij gewone rekenkunde** (`10 ^ 400`, `1E308 * 10`): blijft `Infinity`. Alleen `EXP` geeft `Overflow`. Dat is bestaand gedrag en een eigen wijziging in BR-5.
- **`DEF FN`, `ON … GOTO`, `ERASE`, `CLEAR`, `OPTION BASE`, `TIME`**: niet in deze slice. `RANDOMIZE TIME` geeft daardoor geen fout maar zaait met 0, want `TIME` is gewoon een variabele; de README zegt dat.
- **Een reeks gelijk aan die van een MSX**: zie ADR-0016, optie c.
- **De snelheid van de scheduler.** Gemeten op de live site (2026-12-21): ca. 180.000 statements per seconde, bepaald door de pauze elke 1000 statements (ADR-0005), niet door de arrays. Versnellen verandert ook het tempo van bestaande spellen; dat is een eigen besluit (zie ADR-0016, Gevolgen) en hoort bij slice 14 als de eerste trainstap echt gemeten is.
- **Wat slice 14 aan de taal mist, en dus zelf omzeilt:** `DATA` met tekst zonder aanhalingstekens (`DATA lila, mile` geeft `Syntax error`), `NEXT J, I`, `IF … THEN 100` (alleen `THEN GOTO 100`), `GOTO`/`GOSUB` in directe modus. Slice 14 schrijft de namen tussen aanhalingstekens, gebruikt losse `NEXT`'s en laat het programma zelf bepalen hoeveel stappen het traint (`Esc` is `Break`; daarna alleen `CONT`).

### Opgemerkt, buiten deze slice

- `PRINT` toont getallen met de kortste weergave die terug te lezen is (tot 17 cijfers, bijvoorbeeld `0.30000000000000004`); BR-11 en de open-vragenlijst noemen 15 significante cijfers. De code is daar bewust voor gekozen (commentaar in `numbers.ts`), maar de spec zegt het anders. Het raakt slice 14 (de uitvoer van een loss met veel cijfers) en moet bij gelegenheid in één van de twee gelijkgetrokken worden.
- `(-8)^(1/3)` geeft `NaN` zonder fout.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Indices en grenzen worden afgerond** (naar het dichtstbijzijnde gehele getal, x,5 naar boven), niet naar beneden zoals `INT`. De reden is ruis: `(1 - .9) * 10` is 0,9999999999999998 en moet index 1 zijn. Uit het geheugen van de reviewer en van mij: MS-BASIC rondt subscripts af; ca. 70% zeker, niet gecontroleerd.
2. **Negatieve index** geeft `Subscript out of range`. Dat is vermoedelijk anders dan op een MSX (daar `Illegal function call`); niet nagegaan. Een negatieve **grens** in `DIM` of een niet-eindige waarde geeft wel `Illegal function call`.
3. **Een ander aantal indices** dan bij `DIM` geeft `Subscript out of range`.
4. **Plafond van 1.000.000 elementen per rij en 4.000.000 samen** → `Out of memory`. Eigen keuze; er is geen MSX-geheugenlimiet meer om op te leunen. Getallenrijen zijn een `Float64Array` (8 bytes per element), dus maximaal ca. 32 MB.
5. **Geen grens op het aantal dimensies.**
6. **Automatisch aanmaken met grens 10** per dimensie (MSX-gedrag, zoals ik het ken) — ook in directe modus.
7. **`INPUT A(1)` en `FOR A(1) = …` geven `Syntax error`**; `READ A(1)` mag wel. `DIM A` en `DIM A()` geven `Syntax error`; de parser accepteert nu een kale `DIM A` nog.
8. **Volgorde van uitrekenen:** bij `A(I) = expr` eerst de index, dan de rechterkant (zoals MS-BASIC het, voor zover ik weet, doet); dat bepaalt ook in welke volgorde `RND` getrokken wordt. Bij `READ I, A(I)` geldt de nieuwe `I`. Bij `DIM A(3), B(-1)` blijft `A` bestaan.
9. **`EXP` geeft `Overflow`** vanaf het punt dat het resultaat niet meer eindig is; verder rekenen houdt `Infinity` (zie hierboven). Alle zes wiskundefuncties geven `Illegal function call` bij een niet-eindig argument; dat is eigen keuze.
10. **De wiskundefuncties zijn die van de browser.** Tests vergelijken met een marge; in de laatste cijfers kunnen Chrome, Firefox en Safari verschillen. Een training van slice 14 is dus alleen binnen één browser reproduceerbaar.
11. **`RND(0)` geeft het volgende getal**, niet het vorige zoals op een MSX. Het argument van `RND(x)` doet voor `x ≥ 0` verder niets.
12. **De generator is mulberry32** uit één 32-bits waarde; getallen zijn `(n + 0,5) / 2³²`, dus strikt tussen 0 en 1. Seed = de 64 bits van het getal, hoog en laag deel met XOR samengevouwen, `-0` is 0.
13. **`RANDOMIZE` zonder argument is `Syntax error`.** Op een MSX vraagt het om een seed op het scherm.
14. **De standaard-seed** komt bij het laden van de pagina uit `Math.random()`. `NEW`, `RUN` en `CONT` zetten de generator niet terug (AC-022.5–.7). Voor tests geeft `createRuntime({ rng })` een vaste generator mee.
15. **`LIST`-vorm:** indices en `DIM`-lijst gescheiden door `, ` (zoals functie-argumenten); `READ A,B` en `INPUT A,B` houden hun bestaande vorm met een komma zonder spatie.
16. **`LOAD` wist geen arrays**, net zomin als variabelen (bestaand gedrag; `doLoad` raakt alleen het programma).
17. **Bestaande opgeslagen programma's** met een kale `DIM`-regel (zo schreef de vorige versie `DIM A(10)` weg) laden niet meer: `LOAD` geeft `Device I/O error`, ook nu al. We repareren geen oude bestanden.

## Technische stappen

0. **Eerst de spec:** gedaan (zie Triage en Spec-review). Nog te doen na akkoord: ADR-0016 op `geaccepteerd`.
1. **13a — arrays.** Rode tests eerst:
   - `src/interpreter/arrays.ts`: `ArrayStore` (`dim`, `access`, `clear`) en `ArrayVar` (`offset`, `get`, `set`), platte opslag (`Float64Array` voor getallen), grenzen, plafonds.
   - `variableKey(name)` als gedeelde functie voor gewone variabelen en arrays (ADR-0016).
   - Lexer/parser: `ArrayRef` als uitdrukking (naam + sleutel + indices), element als toekenningsdoel (ook na `LET`), `Dim` als lijst `{name, key, isString, bounds}` zonder kale vorm, element als `READ`-doel. `INPUT`/`FOR` weigeren een element.
   - Runtime: `evaluate` krijgt een contextobject `{ variables, arrays, inputs, rng }` (nu losse argumenten); `readInto` neemt doelen met indices; `Dim` uitvoeren — in de scheduler loopt `Dim` al via `executeInline`, in `runtime.ts` is het nu een no-op.
   - **Eén `resetState()`** voor `NEW` en de start van `RUN` (nu twee plekken: `scheduler.ts:100`, `runtime.ts:365`), die variabelen, arrays, stapels en `DATA`-pointer wist; niet bij `CONT`.
   - Serializer: `DIM`-lijst, elementen en `READ`-doelen.
   - **Bestaande tests die bewust veranderen:** `parser.program.spec.ts` (`DIM A(10)` is geen no-op meer; `A(0)` is geen `Syntax error` meer) en `serializer.spec.ts` (`DIM` → volledige regel).
2. **13b — functies.** `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` in `functions.ts` (zuiver); `Overflow` in `errors.ts`; keywords in de lexer; niet-eindig argument → `Illegal function call`.
3. **13c — generator.** `src/interpreter/rng.ts`; `RANDOMIZE` als statement; `RND` wordt een eigen uitdrukkingssoort `Rnd` en verdwijnt uit de functietabel; `createRuntime({ rng })`.
   - **Bestaande tests die bewust veranderen:** `functions.spec.ts` (de `RND`-tests gaan naar `rng.spec.ts` en de runtime-tests) en `runtime.race.spec.ts` (stubt nu `Math.random` op 0,99; daarna met `createRuntime({ rng })` een generator die 0,99 geeft, anders wordt AC-014.3 traag of flakey).
4. **README bijwerken:** de beperking "Arrays werken niet" eruit, de nieuwe functies erin, en de opmerking over `RANDOMIZE TIME`.

## Tests

Tests komen eerst en draaien eerst rood. Een nieuwe test die meteen groen is, wordt nagelopen.

- **Unit:** `tests/interpreter/arrays.spec.ts` (grenzen, plafonds, indexberekening bij 1, 2 en 3 dimensies), `rng.spec.ts` (zelfde seed, andere seed, bereik strikt binnen `(0, 1)`, `-0`), `functions.spec.ts` (de zes functies, fouten).
- **Parser/serializer:** `parser.program.spec.ts`, `serializer.spec.ts`, plus array-gevallen.
- **Runtime:** `runtime.us-020.spec.ts`, `runtime.us-021.spec.ts`, `runtime.us-022.spec.ts` — elk AC één test. AC-020.17 gaat door `SAVE`, `NEW`, `LOAD` met een `InMemoryTapeStore`.
- **Mutatiecheck** bij het wissen: laat `RUN` de arrays niet wissen en de test van AC-020.11 moet falen; laat `NEW` de generator terugzetten en AC-022.6 moet falen.
- **Meting, geen criterium:** een korte benchmark van 1.000.000 elementschrijfacties in een BASIC-lus in de browser, met het aantal statements per seconde erbij, vastgelegd onder *Handmatige check*.
- **Handmatig** (vóór groen melden, in de ingebouwde browser, met eigen testdata die ik zelf opruim):
  - 13a: een programma met `DIM`, twee dimensies, een stringrij en `READ`; `LIST` toont de `DIM`-regel volledig; `SAVE`, `NEW`, `LOAD`, `RUN`.
  - 13b: `PRINT EXP(710)` toont `Overflow`; een kleine sinusgolf in `SCREEN 2` met `PSET`.
  - 13c: `RANDOMIZE 7` en twee keer `RUN` geven dezelfde getallen.

### Wat deze slice níét valideert

- Snelheid van een echte trainstap: slice 14.
- Verschillen in de wiskundefuncties tussen browsers: de gebruiker draait de slice zelf in Firefox.
- Gelijkheid met een echte MSX (indexafronding, negatieve index, reeksen van `RND`): niet te controleren zonder een MSX of emulator.

## Done wanneer

- [x] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [x] Gebruikers-akkoord op dit document, de aannames en ADR-0016.
- [x] Alle tests groen en Biome schoon.
- [x] Alle acceptance criteria hierboven afgevinkt.
- [x] Handmatige check gedaan, vóór de slice groen gemeld wordt.
- [x] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [x] README bijgewerkt.
- [x] Commits met slice-nummer en story-ID's.

## Werkwijze

Per deel: tests eerst en rood, dan code, dan volledige tests, typecheck en Biome, dan de browser, dan een commit.

- **13a:** 27 van de nieuwe tests waren rood. AC-020.14 en de test van AC-020.11 (mutatie) waren al groen: de eerste omdat een element in `FOR`/`INPUT` toen al een `Syntax error` gaf (nu een bewaking), de tweede omdat `DIM` nog niets deed. De mutatiecheck is daarom achteraf gedaan: `RUN` zonder `arrays.clear()` laat AC-020.10 en AC-020.11 falen; de rechterkant vóór de index uitrekenen laat AC-020.20 falen.
- **13b:** 9 van de 13 nieuwe tests waren rood; AC-021.7 en een deel van de fouttests slaagden al, omdat een onbekende `EXP(…)` nu als rij-element werd gelezen. Daarom een extra test dat de zes namen als functie worden geparsed (`Call`), niet als `ArrayRef`.
- **13c:** 10 van de 11 nieuwe runtime-tests waren rood (de 11e, `RND` met tekst, slaagde al). Mutatiecheck: laat `resetState()` de generator terugzetten en AC-022.5, .6 en .7 falen. `runtime.race.spec.ts` stubde `Math.random`; dat is nu `createRuntime({ rng })`, en de `RND`-tests in `functions.spec.ts` zijn naar `rng.spec.ts` en `runtime.us-022.spec.ts` verhuisd, zoals het slice-doc zei.
- Verschil met het slice-doc: `ArrayStore` leidt `isString` af uit de sleutel (`A$`) in plaats van het mee te geven, om dubbele state te vermijden. Verwachte uitvoer van AC-020.13 gecorrigeerd: een tekst krijgt geen spatie erachter.

## Handmatige check

- **13a** (2026-12-21, ingebouwde browser, dev-server, eigen testlisting `ZZARR` die ik daarna uit de opslag heb gehaald; DEMO en FRESH ongemoeid): een programma met `DIM M(2,3), N$(2)`, geneste lussen en een stringrij. `LIST` toont de `DIM`-regel volledig; `SAVE`, `NEW`, `LOAD` en `LIST` geven hetzelfde programma terug; `RUN` drukt ` 23  12 HI.` af en eindigt met `Subscript out of range in 50`.
- **13b** (2026-12-21, ingebouwde browser): `PRINT EXP(710)` → `Overflow`; `EXP(1)`, `LOG(10)`, `SIN(1)`, `COS(1)`, `TAN(1)`, `ATN(1)` geven de bekende waarden (`2.718281828459045`, `2.302585092994046`, …); `LOG(0)` en `SIN(1E999)` → `Illegal function call`; een sinusgolf van 256 punten met `PSET` in `SCREEN 2` staat op het scherm.
- **13c** (2026-12-21, ingebouwde browser): zonder seed geven twee `RUN`'s van `PRINT INT(RND(1) * 1000)` andere getallen (511, 150, 961 en 189, 572, 115); na `RANDOMIZE 7` geeft elke `RUN` 969, 458, 378; `RANDOMIZE 8` geeft 733, 895, 657. RACE (gebruikt `RND`) draait in `SCREEN 2` en Esc geeft `Break in 140`.
- **Meting 13a** (geen criterium): 1.000.000 elementschrijfacties (`B(I) = I` in twee geneste lussen, 2.000.000 statements) duurden 10,1 s, ongeveer 198.000 statements per seconde. Dat is gelijk aan de 183.000 per seconde die een lus zonder array haalt: de arrays zijn niet de beperking, de pauze elke 1000 statements is dat wel.

## Spec-review (2026-12-21)

Verse general-purpose subagent, zonder de redeneringen van de schrijver. Het rapport is een claim: de punten die ik zelf heb nagelopen in de code zijn gemarkeerd met ✓. De snelheid (punt 12) heb ik daarnaast in de browser gemeten.

| # | Bevinding | Ernst | Verwerkt |
|---|-----------|-------|----------|
| 1 | `evaluate` en `callFunction` komen niet bij arrays en generator; `readInto` kent geen doel met indices ✓ | blokkerend | ADR-0016 (contextobject, `Rnd`-uitdrukking), stap 13a/13c |
| 2 | `runtime.race.spec.ts` stubt `Math.random`; `functions.spec.ts` roept `RND` aan; geen bron voor de standaard-seed ✓ | blokkerend | `createRuntime({ rng })`; beide tests in stap 13c |
| 3 | AC-022.5 bewees niet dat `RUN` de generator ongemoeid laat; `NEW` en `CONT` niet getest | blokkerend | AC-022.5–.7 herschreven |
| 4 | Wissen op twee plekken (`scheduler.ts:100`, `runtime.ts:365`); wat doet `LOAD` ✓ | belangrijk | één `resetState()` (ADR-0016); aanname 16 |
| 5 | AST met alleen sleutel verliest het suffix in `LIST`; `READ`-vorm, kale `DIM`, `DIM A()`, `LET A(1)` niet vastgelegd | belangrijk | naam én sleutel; AC-020.15, AC-020.17 |
| 6 | Volgorde van uitrekenen (index vóór rechterkant, `READ I, A(I)`, `DIM`-lijst met fout) niet vastgelegd | belangrijk | BR-36, AC-020.20, AC-020.21, aanname 8 |
| 7 | NaN en Infinity: `SIN(1E999)`, NaN-index, `DIM A(NaN)` | belangrijk | BR-36, BR-37, BR-38; AC-020.6, .10, AC-021.8, AC-022.8 |
| 8 | Floor bij indices gevaarlijk door ruis (`(1-.9)*10`); MS-BASIC rondt vermoedelijk af | belangrijk | afronden i.p.v. floor; AC-020.8, AC-020.9, aanname 1 (nog niet geverifieerd) |
| 9 | AC's niet testbaar of onvolledig: AC-022.7 (`RND(0)`), AC-022.3, AC-021.2, modus ontbreekt, ontbrekende sluitende backtick, geen array in lus of `IF` | belangrijk | AC's herschreven; AC-020.19 nieuw |
| 10 | Seed-definitie ontbreekt; `RANDOMIZE -0`; ADR zegt één vermenigvuldiging (zijn er twee); `LOG(RND(1))` kan 0 geven | belangrijk | BR-38, ADR-0016 (strikt tussen 0 en 1; XOR-vouw) |
| 11 | Onjuiste uitspraken: `Dim` in `scheduler.ts` is geen no-op ✓; "BR-3 aangevuld" klopt niet (BR-3a, BR-8, BR-10); `toUpperCase` is overbodig (lexer) ✓; aanname 15: fout is `Device I/O error` ✓ | belangrijk | slice-doc, ADR en BR's gecorrigeerd |
| 12 | Snelheid: plafond ca. 250k statements/s door `setTimeout`; geen totaalgrens op geheugen; micro-benchmark; `Float64Array` | belangrijk | gemeten 180k/s; `Float64Array`, totaalgrens 4M; meting in 13a; scheduler laten staan (zie *Bewust níet*) |
| 13 | Wat een kleine GPT mist: `NEXT J,I`, `THEN 100`, `DATA` zonder aanhalingstekens ✓, `GOTO` in directe modus, gewichten niet bewaard, 17 cijfers bij `PRINT`, `DEF FN` | klein | *Bewust níet* en *Opgemerkt*; slice 14 omzeilt het |
| 14 | `RANDOMIZE TIME` zaait met 0 | klein | README (stap 4); *Bewust níet* |
| 15 | Browserverschillen in `EXP`/`LOG` maken een training niet reproduceerbaar over browsers | klein | aanname 10, ADR-0016 |

## Code review

Fresh subagent, met de spec in de hand, over `fd267a1..HEAD` (inclusief README). Geen blokkerende fouten. Het rapport is een claim: ik heb de punten zelf nagelopen (code gelezen en mutaties gedraaid) en daarna spec-eerst verwerkt.

| # | Bevinding | Ernst | Afhandeling |
|---|-----------|-------|-------------|
| 1 | De volgorde van `READ A(9)` (eerst index, dan item) werd door geen test bewaakt | belangrijk | Bevestigd met mutatie (item vóór index: alles groen). AC-020.22 in BR-36/spec, test erbij; mutatie is nu rood |
| 2 | Suffixregel stond twee keer (`variableKey` en `Variables.normalize`) | klein | `normalize` leunt nu op `variableKey` |
| 3 | Aantal indices op twee plekken gecontroleerd (`ArrayStore.access` en `ArrayVar.offset`) | klein | *Bewust níet*: `ArrayVar` is een eigen eenheid met eigen unit-test; de tweede controle kost niets en beschermt tegen een rechtstreekse aanroep |
| 4 | `isString` op `ArrayRef`, `AssignElem`, `DimDecl` werd door niemand gelezen | klein | Bevestigd met grep; weggehaald (ook uit de parser-tests). `Assign.isString` was al zo en blijft |
| 5a | `(n + 0.5)` in de generator werd niet afgedwongen | klein | Bevestigd met mutatie. Test met een seed die ruwe uitvoer 0 geeft (gevouwen toestand 2463401483) |
| 5b | `DIM`-lijst van links naar rechts ongetest | klein | Bevestigd met mutatie. Test toegevoegd onder AC-020.21 (`DIM A(3), B(A(1))`) |
| 6 | `RND(NaN)` gaf een getal, `RANDOMIZE NaN` een fout | klein | BR-38 aangevuld (ook `NaN` is een foute seed); `RND` gebruikt `!(x >= 0)`; test onder AC-022.8 |
| 7 | `DIM C(-.5)` is geldig (rondt af tot 0) maar BR-36 zei alleen "< 0" | klein | BR-36 aangevuld, test toegevoegd |
| 8 | README: afronden stond onder "anders dan MSX" zonder dat het gecontroleerd is; `RUN` zet de seed niet terug; `RND(0)`, negatieve index en `INPUT A(1)` ontbraken; `Infinity` te ruim | klein | README aangepast |
| 9 | `ArrayVar`-vorm in `02-technical.md` en `ArrayStore.has` in dit doc klopten niet met de code | klein | Beide bijgewerkt; ADR-0016 noemt alleen `dims`/`data` als schets (niet gewijzigd) |
| 10 | `?debug=1`-paneel toont geen arrays | klein | *Bewust níet*: het toont alleen `variables.snapshot()`, een debughulp buiten de criteria. Genoteerd als beperking |
| 11 | Kaal `{ … }`-blok in de race-test | klein | Opgeruimd |
| 12 | Variabelen met een naam als `EXP` of `RANDOMIZE` geven nu `Syntax error`; oude tapes met zo'n variabele laden niet | klein | Zelfde soort gevolg als bij `RND` vroeger; in README genoteerd, geen aparte maatregel |

Bevestigd goed door de reviewer: randgevallen van indices en grenzen, wissen bij `NEW`/`RUN` en niet bij `CONT`/`LOAD`, `LIST`/`SAVE`/`LOAD`-rondreis, regressies rond `RND`, prestaties (een lus met `A(500)=I` is even snel als zonder array: de pauze elke 1000 statements is de beperking), geheugen bij 4 miljoen elementen (geen probleem).
