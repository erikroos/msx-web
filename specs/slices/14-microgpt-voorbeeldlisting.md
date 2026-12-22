# Slice 14 — MSXGPT: een kleine GPT in BASIC (voorbeeld-listing)

> *Correctie 2026-12-22 (slice 15, akkoord van de gebruiker):* de lijst "wat slice 14 aan de taal mist" (`DATA` zonder aanhalingstekens, `THEN 100`) beschrijft de toestand van slice 14; sinds slice 15 bestaan die onderdelen (BR-39, BR-40). `MSXGPT` zelf is niet gewijzigd.

> **Status: gedaan en gepusht** (2026-12-21). Spec-review verwerkt (zie onderaan). Gebruikers-akkoord op dit document en de aannames, inclusief de bandnaam `MSXGPT` (2026-12-21).

## Doel

In de datarecorder staat een voorbeeld-listing `MSXGPT`: een taalmodel met 792 parameters, geschreven in MSX-BASIC, dat in de browser traint op 64 Nederlandse voornamen en daarna nieuwe, verzonnen namen bedenkt. De backpropagation staat uitgeschreven in de listing; er is geen bibliotheek. Een TypeScript-referentie in de tests en een controle met eindige differenties bewijzen dat de gradiënten in BASIC kloppen.

De aanleiding is een idee van collega's van de gebruiker (een "MicroGPT" in MSX-BASIC). Ik heb van hun werk alleen een beschrijving gezien en schrijf alles zelf. Slice 13 heeft de taal daarvoor klaargemaakt (arrays, `EXP`, `LOG`, `COS`, `RANDOMIZE`).

## Triage (CLAUDE.md)

- **Fase 0:** nee. `00-product.md` noemt onder *In scope*: "Kleine datarecorder met voorbeeld-listings, eigen werk of expliciet vrij…". Dit is eigen werk. Er komt geen taalfeature bij.
- **Fase 1:** geen nieuwe story of business rule, zoals bij slice 11. US-011 (AC-011.1, .2, .5) dekt de listing als entry. De criteria van deze slice (`AC-S14.x`) gelden alleen voor deze listing en horen in dit doc, niet in `01-functional.md`.
- **Fase 2:** geen nieuwe techniekkeuze, dus geen ADR. Wel krijgt het boomoverzicht in `02-technical.md` twee regels erbij (`src/storage/examples/msxgpt.bas`, `tests/reference/`; aanname 11). De scheduler blijft zoals hij is (ADR-0005, ADR-0016 *Gevolgen*). Blijkt dat na meting niet houdbaar, dan stop ik en leg ik het voor (aanname 8).
- **Fase 3:** `03-plan.md` rij 14 verwijst naar dit doc; de kop van het plan noemt slice 14 nu "concept".

## Wat de spec zegt (geciteerd)

> **`00-product.md`, In scope:** "Kleine datarecorder met voorbeeld-listings, eigen werk of expliciet vrij…"
>
> **AC-011.1** — Given een eerste bezoek (lege `localStorage`), when ik het datarecorderpaneel open, then zie ik minstens drie voorbeeld-listings met herkenbare namen […], elk met de aanduiding dat het een voorbeeld-listing is.
> **AC-011.2** — Given een voorbeeld-listing `HELLO`, when ik erop klik, then is het effect identiek aan `LOAD "CAS:HELLO"` (AC-008.2) en toont `LIST` de regels.
> **AC-011.5** — Elk voorbeeld-listing heeft in zijn metadata een `bron`- en `licentie`-veld […].
>
> **`01-functional.md`, grenzen:** "Programmanaam op band: 1–6 tekens `[A-Z0-9_]`." "Source-regel max 255 tekens." "`.BAS`-upload max 64 KB." "Variabelenamen: **alle tekens significant**."
>
> **BR-28 (INKEY$):** "`RUN` en `CONT` legen de buffer"; alleen letters, cijfers, spatie en Enter komen erin. **BR-34:** `Esc` geeft `Break`, `CONT` hervat. **BR-36–38 (slice 13):** arrays tot 1.000.000 elementen per rij; `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` in radialen, rekenen in 64-bits getallen; `RANDOMIZE n` en `RND(x<0)` zetten de generator vast, `NEW`, `RUN` en `CONT` raken hem niet.

De volledige tekst staat in [`01-functional.md`](../01-functional.md).

## Het model, eenduidig

Dit is de enige beschrijving waar listing én referentie naar gebouwd worden. Wijkt een van beide af, dan is dit doc de waarheid.

**Afmetingen.** Symbolen: 27 (0 = begin én einde, 1–26 = A–Z). Context 8 posities. Rekenbreedte `D = 8`. MLP-breedte `H = 16`. Eén laag, één kop.

**Parameters, in één rij `P(0…791)`** (matrices rij na rij, `W(i, j)` staat op `beginpunt + i·kolommen + j`):

| Naam | Vorm | Beginpunt | Betekenis |
|---|---|---|---|
| `wte` | 27 × 8 | 0 | rij = symbool; ook de uitvoermatrix (gedeeld) |
| `wpe` | 8 × 8 | 216 | rij = positie |
| `wq` | 8 × 8 | 280 | `y = Wq · x`: `y(i) = Σj wq(i, j)·x(j)` |
| `wk` | 8 × 8 | 344 | idem |
| `wv` | 8 × 8 | 408 | idem |
| `wo` | 8 × 8 | 472 | idem |
| `w1` | 16 × 8 | 536 | `h(i) = Σj w1(i, j)·x(j)`, `j` loopt tot 8 |
| `w2` | 8 × 16 | 664 | `m(i) = Σj w2(i, j)·h(j)`, `j` loopt tot 16; einde 792 |

**RMSNorm** (zonder parameters): `rms(x) = x / √(gem(x²) + ε)` met `ε = 1E-5` **binnen** de wortel en `gem` over de 8 getallen.

**Een naam** met letters `c1 … cn` (1 ≤ n ≤ 7) wordt de tokenrij `[0, c1, …, cn, 0]`. Het aantal posities is `T = min(8, n + 1)`; invoer op positie `t` is `tok[t]`, doel is `tok[t+1]`, voor `t = 0 … T−1`. Een naam van 7 letters heeft 9 tokens en dus 8 posities. Bij het trainen wordt positie 7 alleen voor het eindteken getraind.

**Voorwaarts, voor positie `t`:**

1. `x0 = wte[tok[t]] + wpe[t]`
2. `a = rms(x0)`
3. `an = rms(a)`
4. `q = Wq·an`, `k[t] = Wk·an`, `v[t] = Wv·an` (de sleutels en waarden van alle posities `≤ t` blijven bewaard)
5. `s(j) = (q · k[j]) / √8` voor `j = 0 … t` (causaal masker: alleen `j ≤ t`); `p = softmax(s)`; `ctx = Σj p(j)·v[j]`
6. `b = a + Wo·ctx` (het residu komt uit `a`, de uitvoer van stap 2)
7. `bn = rms(b)`; `h = max(0, W1·bn)`; `c = b + W2·h`
8. `logit(u) = Σi wte(u, i)·c(i)` voor `u = 0 … 26`; `prob = softmax(logit)`

Softmax trekt eerst het maximum af. **Loss van een naam:** `(1/T) · Σt −ln(max(prob_t[doel_t], 1E-30))`. De gradiënt heeft dus de factor `1/T`.

**Adam**, stap `s = 1 … S`, met gradiënt `g` (al de gradiënt van de loss van één naam): `m ← β1·m + (1−β1)·g`; `v ← β2·v + (1−β2)·g²`; `m̂ = m / (1−β1^s)`; `v̂ = v / (1−β2^s)`; `P ← P − lr_s · m̂ / (√v̂ + ε)`; met `β1 = 0,85`, `β2 = 0,99`, `ε = 1E-8` en `lr_s = LR · (1 − (s−1)/S)`, dus `LR` in stap 1 en `LR/S` in de laatste. `LR = 0,02`.

**Genereren.** Begin met `[0]`. Bij elke positie: de voorwaartse stap, `logit / TE` met `TE = 0,5`, softmax, `r = RND(1) · som`, kies het kleinste symbool waarvan de oplopende som `≥ r` is. Symbool 0 beëindigt de naam; kiest de eerste trekking 0 (lege naam), dan wordt opnieuw getrokken. Na 8 letters stopt de naam. Elke naam heeft dus 1 tot 8 letters.

## Voorstudie (feiten uit een wegwerp-prototype, niet in de repo)

Voordat ik aannames deed, heb ik hetzelfde model eenmalig in TypeScript gebouwd (scratchpad, 2026-12-21), met precies bovenstaande architectuur:

- **Aantal parameters:** 27·8 + 8·8 + 4·8·8 + 16·8 + 8·16 = 216 + 64 + 256 + 256 = **792**.
- **Gradiënt:** handgeschreven backprop tegen centrale differenties (stap 1E-5), drie namen (`EMMA`, `MAARTEN`, `ZOE`): grootste absolute afwijking 3,5E-10 tot 5,1E-10, bij gradiënten tot 0,8.
- **Leren, 8 seeds, lr 0,02 lineair aflopend:** startloss ≈ 3,2 (ln 27 = 3,30). Gemiddelde loss over de eerste 10 stappen 3,14–3,30, over de eerste 20 stappen 2,96–3,13. Over de laatste 50 stappen: 2,17–2,28 bij 300 stappen, **1,82–1,96 bij 1000 stappen**. (Een ander prototype, door de reviewer onafhankelijk gebouwd, gaf 1,67–1,79 bij 1000 stappen en 2,11–2,20 bij 300.) Voorbeelden van de uitvoer: `ROBIN`, `MARIN`, `JULII`, `HANNA`, `ELLE`, `TESS`. Het zijn dus geen echte namen, maar het lijkt duidelijk op het Nederlands.
- **Rekenwerk per stap, geschat:** ca. 14.000 vermenigvuldig-optellingen vooruit en achteruit plus 792 Adam-updates; ca. **45.000 à 60.000 statements per trainstap** (de scheduler telt `FOR`, `NEXT` en de `IF`-voorwaarde elk als een statement; sprongen tellen niet). Bij de gemeten 180.000 à 200.000 statements per seconde in de browser (slice 13) is dat ongeveer **0,3 seconde per stap**, dus 1000 stappen in ruim 5 minuten. In de browser bepaalt de pauze elke 1000 statements het tempo, niet het gewicht van de statements, dus de schatting is robuust. In Node gaat dit naar verwachting ca. 4 miljoen statements per seconde. Dit blijft een schatting; de bouw meet het (aanname 8).

## Acceptance criteria (uit dit doc, hier afvinken)

Bij afvinken: noem de test(s) en "handmatig" waar het ook in de browser is nagelopen.

- [x] **AC-S14.1** ✔ (tests/storage/examples-source.spec.ts (tekstgelijkheid bron = LIST; regel ≤ 255, bestand ≤ 64 KB); handmatig: Laad MSXGPT in het paneel) — `MSXGPT` staat in het datarecorderpaneel onder "Voorbeelden" met `eigen werk · public domain`. `LOAD "CAS:MSXGPT"` en `LIST` tonen alle regels. De bron is geschreven in de vorm die `LIST` teruggeeft (`.02` en niet `0.02`, `1E-08`, spaties rond operatoren) en de test toetst op **tekstgelijkheid** tussen bron en `LIST`. Elke regel is ≤ 255 tekens en het bestand ≤ 64 KB, gemeten in die vorm. *(Uitbreiding van `examples-source.spec.ts`.)*
- [x] **AC-S14.2** ✔ (tests/storage/examples-source.spec.ts (64 unieke namen) en tests/examples/msxgpt.spec.ts (`NM$(0)` = ANNA, `NM$(63)` = MAX, geen lege namen)) — De `DATA`-regels bevatten precies 64 verschillende namen, alleen hoofdletters A–Z, 2 tot 7 letters, tussen aanhalingstekens. De listing leest ze in `NM$(0…63)`; na het inlezen is `NM$(63)` de laatste naam uit `DATA` en geen enkele is leeg. *(Test leest de `DATA`-regels uit de listing en laat het inlezen draaien.)*
- [x] **AC-S14.3** ✔ (tests/examples/msxgpt.spec.ts, initialisatie) — Na de initialisatie (`GOSUB 1000`) hebben `P(0) … P(791)` gemiddelde 0 ± 0,01 en standaardafwijking 0,08 ± 0,01, en zijn `MM` en `VV` overal 0. De listing meldt `792 PARAMETERS`.
- [x] **AC-S14.4** ✔ (tests/reference/microgpt.spec.ts (eindige differenties; twee mutaties in de referentie maakten de test rood)) — *Referentie klopt met eindige differenties.* De TypeScript-referentie (`tests/reference/microgpt.ts`) geeft voor `EMMA`, `MAARTEN` en `ZOE` een gradiënt die per parameter binnen `1E-7` ligt van de centrale differentie (stap `1E-5`).
- [x] **AC-S14.5** ✔ (tests/examples/msxgpt.spec.ts, voorwaarts) — *Voorwaarts.* Bij dezelfde parameters geeft `GOSUB 2000` voor `EMMA`, `MAARTEN` en `ZOE` een loss die relatief niet meer dan `1E-9` afwijkt van de referentie.
- [x] **AC-S14.6** ✔ (tests/examples/msxgpt.spec.ts, achterwaarts; 12 mutaties op de listing, zie Werkwijze) — *Achterwaarts.* Bij dezelfde parameters wijkt elk van de 792 getallen in `G` voor dezelfde drie namen niet meer dan `1E-9` (absoluut) af van de referentie.
- [x] **AC-S14.7** ✔ (tests/examples/msxgpt.spec.ts, Adam; mutatie "zonder bias-correctie" rood) — *Adam.* De driver zet `G(i) = ((i MOD 7) − 3) · 0,01` (vast, niet berekend) en `P` op de gedeelde beginwaarden, en roept `GOSUB 3000` aan met `ST = 1` en daarna `ST = 2`, met `S = 10` en `LR = 0,02` (dus `lr` is 0,02 en 0,018). Daarna zijn alle 792 getallen in `P`, `MM` en `VV` binnen `1E-9` gelijk aan de referentie.
- [x] **AC-S14.8** ✔ (tests/examples/msxgpt.spec.ts (300 stappen); handmatig bij 1000 stappen: laatste 50 stappen 1,80 (< 2,1)) — *Het leert (de ongewijzigde listing).* `RUN` met antwoord `300` op de vraag naar het aantal stappen, `RANDOMIZE 42` uit de listing zelf: de loss-regels tonen dat het gemiddelde over de eerste 10 stappen boven 3,0 ligt en over de laatste 50 stappen onder 2,6. *(De voorstudie gaf 3,14–3,30 en 2,17–2,28; de drempels hebben ruime marge. Na de eerste meting leg ik de werkelijke waarden vast in "Werkwijze".)* Daarnaast, in de handmatige check, bij 1000 stappen de loss over de laatste 50 stappen onder 2,1.
- [x] **AC-S14.9** ✔ (tests/examples/msxgpt.spec.ts (vergelijking met `sample`, 20 namen); mutaties temperatuur en herloting rood) — *Genereren.* Bij vaste parameters (door de driver gezet) en `RANDOMIZE 7` geeft `GOSUB 4000` 20 keer achter elkaar dezelfde namen als de referentie met `createRng(7)` (zelfde trekkingen, zelfde regel voor lege namen). Elke naam bestaat uit 1 tot 8 letters A–Z. Bij de ongewijzigde listing (AC-S14.8) drukt `RUN` na de training exact 20 namen af.
- [x] **AC-S14.10** ✔ (tests/examples/msxgpt.spec.ts (toets bij `TRAINING`, toets midden in de run, Esc plus CONT); handmatig in de browser: GESTOPT NA STAP 22, Break in 5270, CONT) — *Stoppen.* Komt er tijdens de training een toets (letter, cijfer, spatie of Enter, BR-28) in de buffer, dan stopt de training na de lopende stap; de listing toont `GESTOPT NA STAP n  LOSS x.xx` (twee decimalen, zonder eindnul: `1.8` voor 1,80; zie aanname 6) met `n ≥ 1` en gaat genereren. *(De test stuurt de toets op het moment dat de listing de regel `TRAINING` afdrukt, dus ná de `INPUT`; `RUN` en `INPUT` legen de buffer.)* `Esc` tijdens de training geeft `Break in <regel>`; `CONT` gaat verder en de training eindigt normaal. *(De test breekt af met het `AbortSignal` zodra de eerste loss-regel verschijnt, en hervat met `resume`.)*
- [x] **AC-S14.11** ✔ (handmatig, zie Handmatige check (0,18 s per stap, 184 s voor 1000 stappen)) — *Handmatig:* in de browser draait `MSXGPT` van `RUN` tot de 20 namen, de loss daalt zichtbaar, en de gemeten tijd per stap en voor 1000 stappen staat in dit doc (aanname 8).
- [x] **AC-S14.12** ✔ (volledige suite groen; README noemt MSXGPT en het tabblad) — Alle bestaande tests blijven groen; de README noemt `MSXGPT` en het advies om het tabblad op de voorgrond te houden.

### Bewust níet in deze slice

- **Een snellere scheduler.** Zie aanname 8. Dat verandert het tempo van `RACE`, `CAVIA` en `BOUNCE` en vraagt een eigen besluit.
- **Parameters bewaren of laden** (geen `SAVE` van arrays; alleen programma's staan op de band). Elke `RUN` begint opnieuw.
- **Meer lagen, meer koppen, batches, dropout of een ander leersnelheidsschema.**
- **Afstemmen op mooie namen.** Het model is klein; dat de namen soms vreemd zijn hoort bij het voorbeeld.
- **Dezelfde uitkomst in elke browser.** `EXP`, `LOG` en `COS` kunnen in de laatste cijfers verschillen (ADR-0016); de tests lopen in Node.
- **Taalgaten omzeilen in plaats van dichten.** De listing houdt zich aan wat er is:
  - `DATA` zonder aanhalingstekens geeft `Syntax error`: de namen staan tussen aanhalingstekens.
  - `NEXT J, I` en `ON … GOTO` bestaan niet: losse `NEXT`'s.
  - `IF … THEN 100` bestaat niet, alleen `THEN GOTO 100`; `DEF FN` en `PRINT USING` bestaan niet.
  - `GOTO` uit een `FOR` laat het frame staan en geeft later `NEXT without FOR`: de listing verlaat een lus nooit met `GOTO`, maar zet de teller op de eindwaarde (`I = 7`) en laat de lus afmaken.
  - `GOTO`/`GOSUB` in directe modus bestaat niet; de tests gebruiken een driver in programmaregels.
  - `FOR` en `GOSUB` mogen 16 diep (`Out of memory`); de listing komt niet boven 4.
  - Variabelennamen mogen geen gereserveerd woord zijn: `IF`, `OR` en `TO` zijn dat; `OK`, `TE`, `LR`, `ST`, `LS`, `P`, `G`, `M`, `V`, `ID`, `AT` en `ON` zijn als naam toegestaan (door de reviewer geprobeerd).
  - Delen door 0 en `LOG(≤ 0)` geven een fout. `RND(1)` ligt strikt tussen 0 en 1, dus Box–Muller is veilig.

### Opgemerkt, buiten deze slice

- **Een tabblad op de achtergrond** (aanname 15, ongemeten): de scheduler wacht na elke 1000 statements met `setTimeout(0)`. Dat bekende browsergedrag vertraagt timers in een tabblad dat niet in beeld is. Dat zou elk lang programma raken, dus het hoort bij een eigen slice met een ander wake-up-mechanisme in de scheduler, met ADR.
- **`PRINT` van getallen** toont in het gewone bereik (1E-4 tot 1E15) tot 17 cijfers; `01-functional.md` regel 700 zegt "tot 15 significante cijfers". Onder 1E-4 en bij E-notatie geeft het 15 cijfers. Dat verschil bestond al (slice 13 meldde het); de listing rondt de loss zelf af.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Naam `MSXGPT`** (gekozen door de gebruiker, 2026-12-21). Bandnamen mogen maximaal 6 tekens zijn (`[A-Z0-9_]{1,6}`, `tape-ops.ts`); `MSXGPT` is precies 6 en dus geldig, `MICROGPT` niet.
2. **Architectuur: zoals in *Het model, eenduidig*.** Het is de gangbare "GPT-2 in het klein" met een gedeelde in- en uitvoermatrix, RMSNorm zonder parameters (twee keer achter elkaar na het optellen van token en positie: een keer als "begin-norm", een keer vóór de aandacht), restverbindingen, ReLU, geen biases, geen laatste norm. De code is helemaal van mij.
3. **Trainingsdata.** 64 gangbare Nederlandse voornamen (jongens en meisjes) uit eigen hoofd, 2 tot 7 letters. Een naam is geen auteursrechtelijk beschermd werk. Elke stap trekt één naam met `RND` (met teruglegging), geen epochs, geen batch.
4. **Aantal stappen.** `INPUT S$` en `S = VAL(S$)`; `S` wordt afgerond naar beneden (`INT`, zodat `15.5` 15 stappen geeft en de slotregel verschijnt, code review 2026-12-21); `S < 1` (ook bij leeg of niet-numeriek antwoord, want `INPUT S` zou bij leeg antwoord `?Redo from start` geven) wordt 1000. Een `INPUT` met `Esc` volgt ADR-0015 (bij `CONT` opnieuw gevraagd).
5. **Initialisatie en seed.** Normaalverdeeld met standaardafwijking 0,08: `0,08 · √(−2·LOG(RND(1))) · COS(2·π·RND(1))` met `π = 4·ATN(1)`. De listing begint met `RANDOMIZE 42` in het hoofdblok, zodat twee runs hetzelfde geven en je de uitkomst kunt vergelijken. Haal die regel weg voor een andere training; een `REM` zegt dat. De tests seeden zelf in hun driver.
6. **Uitvoer.** Scherm 0. Bovenaan titel en `792 PARAMETERS`, dan de regel `TRAINING (TOETS = STOPPEN)`, dan elke 10 stappen één regel `STAP 120/1000  LOSS 2.43` (twee spaties): het gemiddelde van de laatste 10 stappen, afgerond op twee decimalen met `INT`; `STR$` toont geen eindnul, dus `1.8` en niet `1.80` (de meting in de browser liet dit zien; eerst in de spec, daarna de tests lezen `[\d.]+`). De regel verschijnt ook na de laatste stap als `S` niet deelbaar is door 10. Bij een toets (ook na minder dan 10 stappen) staat er `GESTOPT NA STAP n   LOSS x.xx` met het gemiddelde van de stappen sinds de vorige loss-regel (dus van minder dan 10 stappen, en bij één stap de loss van één naam; code review 2026-12-21 maakte dit eenduidig). Daarna `20 NIEUWE NAMEN:` en de namen, een per regel. De instelbare getallen (`LR`, `TE`) staan met een `REM` in de eerste regels.
7. **Eén voorwaartse subroutine** (blok 5000) voor trainen en genereren, met de sleutel-/waardecache per positie; geen tweede kopie voor het genereren.
8. **Tempo en de scheduler.** De scheduler blijft ongewijzigd. De eerste bouwstap meet het aantal statements en de tijd van één trainstap (in Node met een hoge `stepsPerYield`, en in de browser). Regel: kost een stap in de browser **meer dan 1 seconde** (1000 stappen dus meer dan een kwartier), dan bouw ik niet door maar leg ik het voor met opties (kleiner model, minder stappen of een scheduler-besluit met ADR). Bij 1 seconde of minder staat de gemeten tijd in "Handmatige check".
9. **Numeriek.** Softmax trekt eerst het maximum af (geen `Overflow` in `EXP`). Een kans kleiner dan 1E-30 telt als 1E-30 in de loss, in BASIC en in de referentie; de tests raken die grens niet.
10. **Referentie en vergelijking.** De referentie staat alleen in de tests (`tests/reference/microgpt.ts`, gewone `number`-rekenkunde). De namen komen uit de listing (enige bron). De parameters komen ook uit de listing: de test laat `P` uitprinten (792 `PRINT`-regels) en leest ze terug. Dat teruglezen is niet exact: `PRINT` rondt onder 1E-4 af op 15 cijfers (relatieve fout hoogstens 5E-15; reviewer bevestigde dit op 200.000 getallen). De test leest dus met `Number(…)` (accepteert `.5`, `-.5`, `1E-05`) en **geeft dezelfde teruggelezen getallen aan de referentie**, zodat beide met dezelfde `P` rekenen; de tolerances van 1E-9 zijn ruim genoeg voor dat teruglezen.
11. **Waar de listing staat.** `src/storage/examples/msxgpt.bas`, geladen met `import … from './examples/msxgpt.bas?raw'` (Vite; `vite/client` staat al in `tsconfig`; werkt onder Vitest en `tsc`, door de reviewer geprobeerd). Reden: een bestand van ca. 250 regels leest en reviewt beter als `.bas`. De andere voorbeelden blijven in `examples-source.ts`. Het bestand staat in `LIST`-vorm (AC-S14.1).
12. **Bron en licentie.** `bron: eigen werk`, `licentie: public domain` (AC-011.5). Verwant aan bekende "micro-GPT"-demonstraties (RMSNorm, Adam, namen als data); ik heb geen code van die bronnen gezien of overgenomen. De code review merkte op dat veel getallen (std 0,08, β1 0,85, β2 0,99, temperatuur 0,5, lineair aflopende leersnelheid, 1000 stappen, 20 namen) samenvallen met wat in zulke demonstraties gangbaar is. Getallen en algoritmen (Box–Muller, RMSNorm, Adam) zijn algemeen en niet beschermd; de README noemt het idee daarom als inspiratie.
13. **Opbouw van de listing met vaste regelbereiken en namen**, omdat de tests er subroutines uit aanroepen (tabel in *Technische stappen*). Die regelnummers en variabelen zijn een afspraak tussen listing en tests.
14. **Lengte.** Doel was 200 tot 300 regels; het werden 143 regels (langste regel 189 tekens). Dat is geen probleem: de regels zijn dichter bij elkaar gepakt dan geschat.
15. **Achtergrondtabblad.** Dat browsers timers in een verborgen tabblad vertragen, is bekend gedrag dat ik hier niet gemeten heb. Ik meld het in de README en in een `REM`, zonder het te beloven of te verhelpen.

## Technische stappen

0. **Eerst de spec:** `03-plan.md` (kop en rij 14), het boomoverzicht in `02-technical.md`. Eigen commit.
1. **De referentie en haar test** (AC-S14.4): `tests/reference/microgpt.ts` met `forward`, `backward`, `adamStep` en `sample`, plus een test met eindige differenties. De referentie volgt *Het model, eenduidig*. Pas als die klopt, is zij een maatstaf.
2. **Een skeleton-listing met alleen de blokkenstructuur**: de regelbereiken, `DATA` met de 64 namen, subroutines die alleen `RETURN`. Dan **alle tests schrijven en rood draaien** (AC-S14.1–.3, .5–.10), pas daarna de subroutines vullen. Een test die op het skeleton al groen is (bijvoorbeeld AC-S14.2), onderzoek ik op de verkeerde reden.

   | Regels | Inhoud | Afspraak met de tests |
   |---|---|---|
   | 10–199 | titel, `RANDOMIZE 42`, instelbare getallen (`LR`, `TE`), `INPUT S$`, init, trainlus met `INKEY$`, loss-regels, genereerlus | **De ongewijzigde listing is wat AC-S14.8 t/m .10 draaien**; alleen AC-S14.3, .5–.7 en .9 vervangen dit blok door een driver (die zelf seedt en `LR` en `TE` zelf zet) |
| 200–299 | vaste getallen (`EP`, `SC`, `B1`, `B2`, `EA`, `NP`) en alle `DIM`'s | `GOSUB 200`, één keer, vóór al het andere; staat bewust buiten het hoofdblok |
   | 1000–1999 | parameters initialiseren (`P`, `MM`, `VV`) en de namen inlezen (`NM$`) | `GOSUB 1000`; vereist `RANDOMIZE` vooraf |
   | 2000–2999 | één naam in `N$`: voorwaarts en achterwaarts | `GOSUB 2000` geeft `LS` (loss) en `G(0…791)` |
   | 3000–3099 | Adam-stap | `GOSUB 3000` met `ST`, `S`, `LR`; werkt `P`, `MM`, `VV` bij |
   | 4000–4999 | één naam genereren | `GOSUB 4000` geeft `R$` |
   | 5000–5999 | gedeelde voorwaartse stap voor positie `T` (trainen en genereren) | indirect getest |
   | 9000– | `DATA` met de 64 namen | de test leest ze |

   Alle parameters staan in één rij `P(791)` met de beginpunten uit *Het model*; `G`, `MM` en `VV` hebben dezelfde vorm, zodat Adam één lus is.
3. **Meting van de trainstap** (aanname 8) zodra voorwaarts en achterwaarts draaien, vóór Adam en de rest. Staat het resultaat boven de 1 s in de browser: stoppen en voorleggen.
4. **De listing op de entry-lijst zetten** (`?raw`), tests AC-S14.1 en .2 groen.
5. **Mutatiecontroles** (door mij): zie *Tests*.
6. **Handmatig in de browser:** `RUN`, kijken, tijd meten, toets, `Esc` en `CONT`.
7. **README** (voorbeeld noemen, het achtergrondtabblad melden).

## Tests

Tests komen eerst en draaien eerst rood. Zij gebruiken de bestaande runtime (`createRuntime`, `runProgram` met een hoge `stepsPerYield`) en de bestaande testhulp `makeTestInputController` om de `INPUT` te beantwoorden.

- **`tests/reference/microgpt.spec.ts`** — AC-S14.4.
- **`tests/storage/examples-source.spec.ts`** (uitgebreid) — AC-S14.1 en AC-S14.2 (de namen uit de bron).
- **`tests/examples/msxgpt.spec.ts`** (nieuw):
  - *Met driver* (het hoofdblok 10–99 vervangen, de driver zet de seed): AC-S14.3 (statistiek, `792 PARAMETERS`, inlezen van de namen), AC-S14.5 en .6 (`P` uitprinten en terugleggen, `GOSUB 2000` per naam), AC-S14.7 (vaste `G`, twee Adam-stappen), AC-S14.9 (parameters vast, `RANDOMIZE 7`, `GOSUB 4000` twintig keer, tegen `sample` met `createRng(7)`).
  - *Ongewijzigde listing:* AC-S14.8 (antwoord `300` op de `INPUT`, de loss-regels parsen; duurt naar schatting 4 à 6 seconden, dus ruime time-out), AC-S14.9 (precies 20 namen), AC-S14.10 (toets op het moment van de regel `TRAINING`; abort na de eerste loss-regel en `CONT`).
- **Mutatiecontroles (door mij, niet als test):** een teken omdraaien in één backprop-term (de afgeleide van de ReLU, of het residu), de `ε` in RMSNorm weglaten, de factor `1/√8` in de aandacht weglaten, het causale masker weghalen, de factor `1/T` in de gradiënt weglaten, en bij Adam de bias-correctie weglaten. Elke mutatie moet minstens AC-S14.6 of .7 rood maken. Zo weet ik dat de vergelijking met de referentie iets bewijst.

## Done wanneer

- [x] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [x] Gebruikers-akkoord op dit document en de aannames ("Akkoord, bouwen", 2026-12-21).
- [x] Alle tests groen en Biome schoon.
- [x] Alle acceptance criteria hierboven afgevinkt.
- [x] Handmatige check gedaan, vóór de slice groen gemeld wordt (met tijd per stap).
- [x] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [x] README bijgewerkt.
- [x] Commits met slice-nummer en criteria.

## Spec-review (2026-12-21)

Fresh subagent, met de spec en de code in de hand, op het concept (`707a7fb`). Zijn rapport is een claim; ik heb de blokkerende punten en de getallen zelf nagelopen (proef in Vitest, `numbers.ts`, 8 seeds in mijn prototype). De reviewer bevestigde bovendien: naamgrens, `?raw` onder Vitest en `tsc`, regel met alleen een nummer verwijdert die regel, `runProgram` neemt `stepsPerYield`, `READ`/`RESTORE`/`DATA` met aanhalingstekens, welke variabelennamen mogen, 792 parameters.

| # | Bevinding | Ernst | Afhandeling |
|---|-----------|-------|-------------|
| 1 | AC-S14.10: een toets vóór `RUN` verdwijnt, want `RUN` leegt de buffer (BR-28) | blokkerend | Bevestigd (`runtime.ts:142`; proef gaf `[]`). De test stuurt de toets op het moment van de regel `TRAINING`; de listing drukt die regel af tussen `INPUT` en de eerste `INKEY$` (aanname 6). Toetsen beperkt tot BR-28 |
| 2 | Een driver die het hoofdblok vervangt laat trainlus, stop, loss-regels en genereerlus buiten de tests | blokkerend | AC-S14.8–.10 draaien de ongewijzigde listing; alleen .3, .5–.7 en .9 gebruiken een driver. `Esc` plus `CONT` is nu ook een test |
| 3 | `INPUT S` geeft bij leeg antwoord `?Redo from start`, geen 0 | belangrijk | `INPUT S$` plus `VAL` (aanname 4). Niet apart geprobeerd; deze vorm werkt ongeacht wat `INPUT S` doet |
| 4 | "`PRINT` is exact terug te lezen" klopt alleen in [1E-4, 1E15) | belangrijk | Bevestigd in `numbers.ts` (`toPrecision(15)` onder 1E-4). Aanname 10 herschreven; beide kanten krijgen dezelfde teruggelezen `P`. Spec-regel 700 (15 cijfers) genoteerd onder "Opgemerkt" |
| 5 | AC-S14.8: "eerste 20 stappen > 3,0" is niet veilig | belangrijk | Bevestigd: eerste 20 stappen 2,96–3,13 over 8 seeds. Nu eerste **10** stappen (3,14–3,30), laatste 50 onder 2,6 (2,17–2,28), seed genoemd |
| 6 | Bron en `LIST` zijn niet gelijk (`.02`, `1E-08`, `3`) | belangrijk | Bevestigd met een proef. Bron in `LIST`-vorm, tekstgelijkheid getoetst (AC-S14.1, aanname 11) |
| 7 | Het model is niet eenduidig genoeg voor twee onafhankelijke implementaties | belangrijk | Nieuwe sectie *Het model, eenduidig*: indeling van `P`, ε, residu, `1/√8`, masker, `1/T`, Adam met bias-correctie en `lr`-formule |
| 8 | AC-S14.7: welke `lr`, en gevoeligheid bij gradiënt ≈ 0 | belangrijk | Vaste `G` door de driver, `S = 10`, `lr` 0,02 en 0,018 genoemd |
| 9 | AC-S14.9 vergelijkt `sample` nergens met BASIC | belangrijk | Vergelijking met `createRng(7)` en `RANDOMIZE 7`; trekregel en lege naam vastgelegd |
| 10 | Technische stappen: listing vóór tests, strijdig met "tests eerst rood" | belangrijk | Herordend: referentie, skeleton-listing, alle tests rood, dan vullen |
| 11 | Ontbrekende taalbeperkingen (`GOTO` uit `FOR`, `ON … GOTO`, diepte 16) | belangrijk | Toegevoegd onder "Bewust níet" |
| 12 | Formulering 8 letters / 9 tokens / 8 posities slordig | klein | Herschreven in *Het model* (positie 7 alleen voor het eindteken) |
| 13 | Achtergrondtabblad-claim ongemeten | klein | Aanname 15, in de README zonder belofte |
| 14 | Triage: "Fase 2: nee" tegenover een `02-technical.md`-wijziging; plankop zegt "geaccepteerd" voor slice 14 | klein | Triage en plankop gecorrigeerd. Geen ADR blijft staan |
| 15 | Gaten: loss-regel bij `S` niet deelbaar door 10 of `S < 10`, toets na < 10 stappen, namen inlezen, `RANDOMIZE 42` in tests, `Esc` in `INPUT` | klein | Aanname 4–6 en AC-S14.2 aangevuld |

## Werkwijze

Volgorde zoals in de technische stappen: spec, referentie met eindige-differentietest, skeleton-listing met alle tests rood (9 inhoudelijke tests rood om de goede redenen: lengte 12 in plaats van 1585, geen `792 PARAMETERS`, geen `GESTOPT`-regel), daarna de listing gevuld.

- **Gemeten per trainstap (aanname 8):** ca. 33.000 à 34.000 statements (mijn telling via scheduler-yields: 34, reviewer 33,2; de voorstudie schatte 45–60k). Node: 1000 stappen in ca. 8 s. **Browser: 0,18 s per stap**, ruim onder de grens van 1 s; de scheduler is niet aangeraakt.
- **Afwijking van de schatting:** de listing is 143 regels, niet 200–300 (aanname 14 bijgewerkt).
- **Naam van een variabele:** `S` is het aantal stappen in het hoofdblok; in de subroutines heet de losse som `SU`. Dat kwam uit een echte fout (de loss-regel toonde de noemer 7,43 in plaats van 10), gevonden bij de eerste meting.
- **Testharnas:** de driver sluit af met `199 END` (anders loopt hij door in regel 200) en de runtime krijgt een `ScreenState`, want de listing begint met `SCREEN 0`.
- **Bibliotheekpaneel-tests** (`library-panel.search.spec.ts`) kregen `MSXGPT` in hun verwachte lijst, zoals eerder bij slice 11.
- **Lossformaat:** `STR$` toont geen eindnul, dus `LOSS 1.8` in plaats van `1.80` (aanname 6 bijgewerkt; de tests lezen `[\d.]+`).
- **Mutatiecontroles op de listing (door mij):** elk van deze maakte de tests rood: ReLU-afgeleide omgedraaid, ε uit RMSNorm weg, `1/√8` uit voorwaarts of achterwaarts weg, causaal masker weg, `1/T` weg, Adam zonder bias-correctie, RMSNorm-term in de terugweg weg, residu weg, `Wv`-bijdrage weg, gradiënt van `wpe` vergeten, temperatuur vergeten, softmax zonder maximum. Een mutatie die niet rood werd (het masker alleen in de eerste voorwaartse lus) bleek equivalent; de variant met het masker in alle voorwaartse lussen werd wel rood.

## Handmatige check

Gedaan in de ingebouwde browser (Vite-dev-server op localhost, eigen server gestopt en tijdelijke `launch.json` verwijderd). Geen gebruikersdata aangeraakt: er is niets opgeslagen en DEMO en FRESH zijn niet geopend.

| Wat | Resultaat |
|---|---|
| `MSXGPT` laden uit "Voorbeelden", `RUN`, antwoord 60 | de training loopt, 20 namen aan het eind |
| 200 stappen | 36 s in totaal, dus 0,18 s per stap; loss 3,19 (stap 10) naar ca. 2,35 |
| **1000 stappen** | **184,5 s**; loss 3,19 naar **1,80** (gemiddelde van de laatste 5 regels, dus de laatste 50 stappen; AC-S14.8 eist < 2,1) |
| Toets tijdens de training | `GESTOPT NA STAP 22  LOSS 2.84`, daarna `20 NIEUWE NAMEN:` |
| `Esc` | `Break in 5270` |
| `CONT` | de training gaat verder (stap 30 gezien) en eindigt normaal; een toets daarna stopte bij stap 39 |
| Voorbeeld van de namen na 1000 stappen | SOPHE, THIA, RULLLL (de rest scrolde van het scherm; de test telt alle 20) |

Niet gemeten: een achtergrondtabblad (aanname 15), andere browsers (`EXP`/`LOG`/`COS` hangen van de JS-engine af, dus dezelfde seed geeft niet gegarandeerd dezelfde namen in elke browser).

## Code review

Verse subagent (geen fork), met de spec, de tests en de README in de hand. Het rapport is een claim; ik heb de mutatiepunten zelf opnieuw gedraaid (zie hieronder). Geen blokkerende bevindingen; het model zelf kwam overeen met "Het model, eenduidig".

| # | Bevinding | Ernst | Afhandeling |
|---|-----------|-------|-------------|
| 1 | De stop-test bewees niet dat de training stopt: met regel 80 vervangen door `REM` bleef alles groen | belangrijk | Bevestigd in de opzet (de test eiste alleen dat er ergens een `GESTOPT`-regel stond). Test eist nu precies één `GESTOPT`-regel, plus een nieuwe test met een toets midden in de run (stap 11, één loss-regel). Mutatie nu rood |
| 2 | README liep vooruit op de gates en noemde "ruim drie minuten", niet gemeten; achtergrondtabblad als feit | belangrijk | Status in de README pas aangepast na de gates; tijd gemeten (184 s, "ongeveer drie minuten"); achtergrondtabblad nu "kunnen vertragen, niet gemeten" |
| 3 | `S < 1`/leeg/tekst en de slotregel bij `S` niet deelbaar door 10 hadden geen test | belangrijk | Nieuwe test (S=15 geeft `10/15` en `15/15`; leeg, `abc`, `0` geven 1000). Mutaties `OR ST = S` en `IF S < 1` nu rood. De `1E-30`-clamp blijft bewust ongetest (aanname 9) |
| 4 | `15.5` geeft `STAP 10/15.5` en geen slotregel | klein | Eerst de spec (aanname 4), test rood, dan `S = INT(VAL(S$))` |
| 5 | GESTOPT-getal is het gemiddelde sinds de vorige loss-regel, de spec zei "tot dan toe" | klein | Spec gepreciseerd (aanname 6); code ongewijzigd |
| 6 | Dode state: `HP(127)` dubbel met `HH`; `TK(9)` een te groot; `MM`/`VV`-nullen na `DIM` overbodig | klein | `HP` weg (masker uit `HH`), `TK(8)`. De nullen in blok 1000 laten staan: ze maken de initialisatie opnieuw aanroepbaar zonder `DIM` |
| 7 | Spec noemt drie spaties en 200–300 regels, de listing heeft twee spaties en 143 regels | klein | Spec bijgewerkt (aanname 6 en 14) |
| 8 | Veel getallen vallen samen met bekende micro-GPT-demonstraties | klein | Algemene getallen en algoritmen; de README noemt het idee als inspiratie, aanname 12 uitgebreid. `bron` blijft `eigen werk` |
| 9 | `EXP`/`LOG`/`COS` verschillen per engine | klein | Al in "Niet gemeten" vermeld |
| 10 | README: "lijken er wel op" te mooi | klein | "soms herkenbaar, vaak onzin" |

Wat de reviewer zelf bevestigde: dubbele RMSNorm met ε in de wortel, residu uit `a`, causaal masker, `1/√8`, `1/T`, Adam met bias-correctie, generatieregel en herloting, geen overschreven variabelen, `RUN`/`INPUT` leegt de toetsbuffer, 7-letternamen binnen `TK`, de DATA-test en de tekstgelijkheid-test zijn echt.
