# Slice 14 — MGPT: een kleine GPT in BASIC (voorbeeld-listing)

> **Status: concept** (2026-12-21). Code start pas na de spec-review door een tweede agent en na akkoord van de gebruiker op dit document, inclusief de aannames.

## Doel

In de datarecorder staat een voorbeeld-listing `MGPT`: een taalmodel met 792 parameters, geschreven in MSX-BASIC, dat in de browser traint op 64 Nederlandse voornamen en daarna nieuwe, verzonnen namen bedenkt. De backpropagation staat uitgeschreven in de listing; er is geen bibliotheek. Een TypeScript-referentie in de tests en een controle met eindige differenties bewijzen dat de gradiënten in BASIC kloppen.

De aanleiding is een idee van collega's van de gebruiker (een "MicroGPT" in MSX-BASIC). Ik heb van hun werk alleen een beschrijving gezien en schrijf alles zelf. Slice 13 heeft de taal daarvoor klaargemaakt (arrays, `EXP`, `LOG`, `COS`, `RANDOMIZE`).

## Triage (CLAUDE.md)

- **Fase 0:** nee. `00-product.md` noemt onder *In scope*: "Kleine datarecorder met voorbeeld-listings, eigen werk of expliciet vrij…". Dit is eigen werk. Er komt geen taalfeature bij.
- **Fase 1:** geen nieuwe story of business rule, zoals bij slice 11. US-011 (AC-011.1, .2, .5) dekt de listing als entry. De criteria van deze slice hieronder (`AC-S14.x`) gelden alleen voor deze listing en horen in dit doc, niet in `01-functional.md`.
- **Fase 2:** nee. Eén kleine toevoeging aan de modulelijst (`src/storage/examples/mgpt.bas`, zie aanname 11). Geen ADR: er is geen nieuwe techniekkeuze, en de scheduler blijft zoals hij is (ADR-0005, ADR-0016 *Gevolgen*). Blijkt dat laatste na meting niet houdbaar, dan stop ik en leg ik het voor (aanname 8).
- **Fase 3:** `03-plan.md` rij 14 krijgt dit doc en de criteria.

## Wat de spec zegt (geciteerd)

> **`00-product.md`, In scope:** "Kleine datarecorder met voorbeeld-listings, eigen werk of expliciet vrij…"
>
> **AC-011.1** — Given een eerste bezoek (lege `localStorage`), when ik het datarecorderpaneel open, then zie ik minstens drie voorbeeld-listings met herkenbare namen […], elk met de aanduiding dat het een voorbeeld-listing is.
> **AC-011.2** — Given een voorbeeld-listing `HELLO`, when ik erop klik, then is het effect identiek aan `LOAD "CAS:HELLO"` (AC-008.2) en toont `LIST` de regels.
> **AC-011.5** — Elk voorbeeld-listing heeft in zijn metadata een `bron`- en `licentie`-veld […].
>
> **`01-functional.md`, grenzen:** "Programmanaam op band: 1–6 tekens `[A-Z0-9_]`." "Source-regel max 255 tekens." "`.BAS`-upload max 64 KB." "Variabelenamen: **alle tekens significant**."
>
> **BR-36–38 (slice 13):** arrays tot 1.000.000 elementen per rij; `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` in radialen, rekenen in 64-bits getallen; `RANDOMIZE n` en `RND(x<0)` zetten de generator vast, `NEW`, `RUN` en `CONT` raken hem niet.

De volledige tekst staat in [`01-functional.md`](../01-functional.md).

## Voorstudie (feiten uit een wegwerp-prototype, niet in de repo)

Voordat ik aannames deed, heb ik hetzelfde model eenmalig in TypeScript gebouwd (scratchpad, 2026-12-21), met de architectuur van aanname 2:

- **Aantal parameters:** 27·8 + 8·8 + 4·8·8 + 16·8 + 8·16 = 216 + 64 + 256 + 256 = **792**.
- **Gradiënt:** handgeschreven backprop tegen centrale differenties (stap 1E-5), drie namen (`EMMA`, `MAARTEN`, `ZOE`): grootste absolute afwijking 3,5E-10 tot 5,1E-10, bij gradiënten tot 0,8. De afleiding klopt dus.
- **Leren:** startloss 3,2 (ln 27 = 3,30). Met Adam, leersnelheid 0,02 lineair aflopend, 1500 stappen, drie seeds: gemiddelde loss over de laatste 200 stappen 1,73–1,79. Met 1000 stappen en 0,03: 1,82–1,93. Voorbeelden van de uitvoer: `ROBIN`, `MARIN`, `JULII`, `HANNA`, `ELLE`, `TESS`. Het zijn dus geen echte namen, maar het lijkt duidelijk op het Nederlands.
- **Rekenwerk per stap, geschat:** ca. 14.000 vermenigvuldig-optellingen vooruit en achteruit plus 792 Adam-updates. Bij 2 à 3 statements per optelling en ca. 10 per Adam-update is dat **ca. 60.000 statements per trainstap**. Bij de gemeten 180.000 à 200.000 statements per seconde (slice 13) is dat ongeveer **0,3 seconde per stap**, dus 1000 stappen in ruim 5 minuten. Dit is een schatting; de eerste bouwstap meet het (aanname 8).

## Acceptance criteria (uit dit doc, hier afvinken)

Bij afvinken: noem de test(s) en "handmatig" waar het ook in de browser is nagelopen.

- [ ] **AC-S14.1** — `MGPT` staat in het datarecorderpaneel onder "Voorbeelden" met `eigen werk · public domain`. `LOAD "CAS:MGPT"` en `LIST` tonen alle regels; het bronbestand en `LIST` geven na het parsen dezelfde regels terug (rondreis). Elke regel is ≤ 255 tekens en het bestand ≤ 64 KB. *(Uitbreiding van `examples-source.spec.ts`.)*
- [ ] **AC-S14.2** — De `DATA`-regels bevatten precies 64 verschillende namen, alleen hoofdletters A–Z, 2 tot 7 letters (zo past elke naam met begin- en eindteken in de context van 8). De namen staan tussen aanhalingstekens. *(Test leest de `DATA`-regels uit de listing.)*
- [ ] **AC-S14.3** — Na de initialisatie hebben `P(0) … P(791)` gemiddelde 0 ± 0,01 en standaardafwijking 0,08 ± 0,01, de arrays voor Adam (`M`, `V`) zijn 0, en de listing meldt `792 PARAMETERS`.
- [ ] **AC-S14.4** — *Referentie klopt met eindige differenties.* De TypeScript-referentie (`tests/reference/microgpt.ts`) geeft voor `EMMA`, `MAARTEN` en `ZOE` een gradiënt die per parameter binnen `1E-7` ligt van de centrale differentie (stap `1E-5`). Dit rechtvaardigt de referentie als maatstaf.
- [ ] **AC-S14.5** — *Voorwaarts.* Bij dezelfde parameters geeft de BASIC-listing voor `EMMA`, `MAARTEN` en `ZOE` een loss die relatief niet meer dan `1E-9` afwijkt van de referentie.
- [ ] **AC-S14.6** — *Achterwaarts.* Bij dezelfde parameters wijkt elke van de 792 gradiënten van de BASIC-listing voor dezelfde drie namen niet meer dan `1E-9` af van de referentie (absoluut, bij gradiënten ≤ 1).
- [ ] **AC-S14.7** — *Adam.* Na één stap (stap 1) en na een tweede (stap 2) met dezelfde gradiënt zijn alle 792 parameters, `M` en `V` binnen `1E-9` gelijk aan de referentie, met `β1 = 0,85`, `β2 = 0,99`, `ε = 1E-8` en de leersnelheid uit aanname 4.
- [ ] **AC-S14.8** — *Het leert.* Een training van 300 stappen met vaste seed geeft een gemiddelde loss over de eerste 20 stappen boven 3,0 en over de laatste 50 stappen onder 2,6. *(De drempels zijn een eerste inschatting uit de voorstudie; ik leg ze na de eerste meting vast, met ruime marge, en meld dat in "Werkwijze".)*
- [ ] **AC-S14.9** — *Genereren.* Na training drukt de listing 20 namen af. Elke naam bestaat uit 1 tot 8 letters A–Z (nooit leeg, nooit langer dan de context). Dezelfde seed geeft dezelfde 20 namen. Het genereren gebruikt dezelfde voorwaartse subroutine als het trainen (één mechanisme; aanname 7).
- [ ] **AC-S14.10** — *Stoppen.* Staat er tijdens de training een toets in de toetsenbuffer, dan stopt de training na de lopende stap, wordt de laatste loss getoond en volgt het genereren. `Esc` geeft `Break` en `CONT` gaat verder (BR-34).
- [ ] **AC-S14.11** — *Handmatig:* in de browser draait `MGPT` van `RUN` tot de 20 namen, de loss daalt zichtbaar, en de gemeten tijd per stap en voor 1000 stappen staat in dit doc (zie aanname 8).
- [ ] **AC-S14.12** — Alle bestaande tests blijven groen; de README noemt `MGPT`.

### Bewust níet in deze slice

- **Een snellere scheduler.** Zie aanname 8. Dat verandert het tempo van `RACE`, `CAVIA` en `BOUNCE` en vraagt een eigen besluit.
- **Parameters bewaren of laden** (geen `SAVE` van arrays; alleen programma's staan op de band). Elke `RUN` begint opnieuw.
- **Meer lagen, meer koppen, batches, een dropout of een leersnelheidsschema anders dan lineair aflopend.**
- **Afstemmen op mooie namen.** Het model is klein; dat de namen soms vreemd zijn hoort bij het voorbeeld.
- **Dezelfde uitkomst in elke browser.** `EXP`, `LOG` en `COS` kunnen in de laatste cijfers verschillen (zie ADR-0016); de tests lopen in Node.
- **Taalgaten omzeilen in plaats van dichten:** `DATA` zonder aanhalingstekens (`Syntax error`), `NEXT J, I`, `IF … THEN 100` (alleen `THEN GOTO 100`), `GOTO`/`GOSUB` in directe modus, `DEF FN`, `PRINT USING`. De listing schrijft de namen tussen aanhalingstekens, gebruikt losse `NEXT`'s, rondt af met `INT` en heeft geen `DEF FN` nodig.

### Opgemerkt, buiten deze slice

- **Een tabblad op de achtergrond.** De scheduler wacht na elke 1000 statements met `setTimeout(0)` (scheduler.ts). Browsers vertragen die timers in een tabblad dat niet in beeld is tot ongeveer één per seconde, in Chrome na enkele minuten zelfs tot één per minuut. Een training in een tabblad op de achtergrond kruipt dan vooruit. Het hoort niet bij deze slice (het raakt elk lang programma); de listing en de README melden dat het tabblad op de voorgrond moet blijven. Een mogelijke latere oplossing is een ander wake-up-mechanisme in de scheduler, met een eigen slice en ADR.
- **`PRINT` van getallen** toont tot 17 cijfers (slice 13 meldde dit al). De listing rondt de loss daarom zelf af.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Naam `MGPT`.** Bandnamen mogen maximaal 6 tekens zijn (`[A-Z0-9_]{1,6}`, `tape-ops.ts`), dus `MICROGPT` kan niet via `LOAD "CAS:MICROGPT"`. Alternatieven: `MICGPT` of `MINIGP`.
2. **Architectuur.** Eén laag, één kop, rekenen met 8 getallen per token, MLP van 8 naar 16 naar 8 met ReLU, context 8, 27 symbolen (0 is begin én einde, 1–26 is A–Z), geleerde positie-embedding, gedeelde embedding voor in- en uitvoer (geen aparte uitvoermatrix), RMSNorm zonder parameters en met `ε = 1E-5` (vóór de aandacht, vóór de MLP en na het optellen van token en positie), restverbindingen, geen biases, geen laatste norm. Dat is 792 parameters (zie voorstudie). Het is de gangbare "GPT-2 in het klein"; de code is helemaal van mij.
3. **Trainingsdata.** 64 gangbare Nederlandse voornamen (jongens en meisjes) uit eigen hoofd, 2 tot 7 letters, in `DATA`-regels. Een naam is geen auteursrechtelijk beschermd werk. Elke stap trekt één naam met `RND` (met teruglegging), geen epochs en geen batch. De loss van een stap is het gemiddelde over de posities van die naam.
4. **Adam.** `β1 = 0,85`, `β2 = 0,99`, `ε = 1E-8`, leersnelheid 0,02 die lineair naar 0 daalt over het aantal stappen `S`; geen gradiënt-clipping. `S` vraagt de listing met `INPUT`; leeg of kleiner dan 1 wordt 1000.
5. **Initialisatie en seed.** Normaalverdeeld met standaardafwijking 0,08 (Box–Muller met `RND`, `LOG`, `COS`). De listing begint met `RANDOMIZE 42`, zodat twee runs hetzelfde geven en je de uitkomst kunt vergelijken. Haal die regel weg (of pas hem aan) voor een andere training; een opmerking in de listing zegt dat.
6. **Uitvoer.** Scherm 0. Bovenaan titel en `792 PARAMETERS`. Daarna elke 10 stappen één regel `STAP 120/1000   LOSS 2.43`, met het gemiddelde van de laatste 10 stappen op twee decimalen (via `INT`). Na afloop of na een toets `20 NIEUWE NAMEN:` en de namen, een per regel. De instelbare getallen (`S`-standaard, leersnelheid, temperatuur) staan in de eerste regels met een `REM`.
7. **Genereren.** Begint met het beginteken; per positie de voorwaartse subroutine (dezelfde als bij het trainen, met de sleutel-/waardecache per positie), logits gedeeld door temperatuur 0,5, softmax, een trekking met `RND`; stopt bij het eindteken of na 8 tekens. Elke naam heeft dus 1 tot 8 letters; een trekking van het eindteken op positie 0 (lege naam) wordt opnieuw getrokken.
8. **Tempo en de scheduler.** De scheduler blijft ongewijzigd. De eerste bouwstap meet het aantal statements en de tijd van één trainstap (in Node met `stepsPerYield` zonder pauze, en in de browser). Regel: kost een stap in de browser **meer dan 1 seconde** (1000 stappen dus meer dan een kwartier), dan bouw ik niet door maar leg ik het voor met opties (kleiner model, minder stappen of een scheduler-besluit met ADR). Bij 1 seconde of minder staat de gemeten tijd in "Handmatige check".
9. **Numeriek.** Softmax trekt eerst het maximum af (geen `Overflow` in `EXP`). Een kans die in de loss kleiner is dan 1E-30 wordt op 1E-30 gezet, zowel in BASIC als in de referentie (zo kan `LOG(0)` niet voorkomen; de tests raken die grens niet).
10. **De referentie** staat alleen in de tests (`tests/reference/microgpt.ts`, gewone `number`-rekenkunde, zelfde volgorde van sommeren niet vereist). De namen komen uit de listing (enige bron); de parameters komen uit de listing zelf (de test laat die uitprinten en leest ze terug; `PRINT` geeft getallen die exact terug te lezen zijn). De referentie leest de parameters dus, in plaats van ze zelf te bedenken.
11. **Waar de listing staat.** `src/storage/examples/mgpt.bas`, geladen met `import … from './examples/mgpt.bas?raw'` (Vite, `vite/client` staat al in `tsconfig`). Reden: een bestand van ca. 250 regels leest en reviewt beter als `.bas` dan als TypeScript-tekenreeksen. De andere voorbeelden blijven in `examples-source.ts`.
12. **Brontoeschrijving.** `bron: eigen werk`, `licentie: public domain` (AC-011.5). Verwant aan bekende "micro-GPT"-demonstraties (RMSNorm, Adam, namen als data); ik heb geen code van die bronnen gezien of overgenomen.
13. **Opbouw van de listing met vaste regelbereiken**, omdat de tests er subroutines uit aanroepen (zie *Technische stappen*). De regelnummers en variabelenamen van die subroutines zijn dus een afspraak tussen listing en tests.
14. **Lengte.** Doel 200 tot 300 regels, elke regel hoogstens 255 tekens (de langste regels zijn de `DATA`-regels).

## Technische stappen

0. **Eerst de spec:** `03-plan.md` rij 14 bijwerken (dit doc, criteria, status concept); `02-technical.md` de nieuwe map noemen. Commit apart.
1. **De referentie en haar test** (AC-S14.4): `tests/reference/microgpt.ts` met `forward`, `backward`, `adamStep` en `sample`, plus `tests/reference/microgpt.spec.ts` met de eindige differenties. Dit eerst: pas als de referentie klopt, is zij een maatstaf.
2. **De listing in blokken**, zodat de tests onderdelen kunnen aanroepen:

   | Regels | Inhoud | Afspraak met de tests |
   |---|---|---|
   | 10–99 | titel, instelbare getallen (`LR`, `TE`, standaard-`S`), hoofdprogramma: init, trainlus, genereren | de test vervangt dit blok door een eigen driver |
   | 1000–1999 | parameters initialiseren (`P`, `M`, `V`) | `GOSUB 1000`; vereist `RANDOMIZE` vooraf |
   | 2000–2999 | één naam in `N$`: voorwaarts en achterwaarts | `GOSUB 2000` geeft `LS` (loss) en `G(0…791)` |
   | 3000–3099 | Adam-stap | `GOSUB 3000` met `ST` (stapnummer) en `LR` |
   | 4000–4999 | één naam genereren | `GOSUB 4000` geeft `R$` |
   | 5000–5999 | gedeelde voorwaartse stap voor positie `T` (trainen en genereren) | alleen indirect getest |
   | 9000– | `DATA` met de 64 namen | de test leest ze |

   Alle parameters staan in één rij `P(791)` met vaste beginpunten per matrix; `G`, `M` en `V` hebben dezelfde vorm, zodat Adam één lus is.
3. **Meting van de trainstap** (aanname 8) zodra voorwaarts en achterwaarts draaien, vóór Adam en de rest van de listing. Staat het resultaat boven de 1 s: stoppen en voorleggen.
4. **De listing op de entry-lijst zetten** (`?raw`), de tests van AC-S14.1 en .2.
5. **Tests voor AC-S14.3, .5–.10** (zie hieronder), eerst rood.
6. **Handmatig in de browser:** `RUN`, kijken, tijd meten, toets, `Esc` en `CONT`.
7. **README** (voorbeeld noemen, het achtergrondtabblad melden).

## Tests

Tests komen eerst en draaien eerst rood. Zij gebruiken de bestaande runtime (`createRuntime`, `runProgram`) met een hoge `stepsPerYield`, zodat een test niet op de scheduler-pauzes wacht.

- **`tests/reference/microgpt.spec.ts`** — AC-S14.4 (eindige differenties, drie namen).
- **`tests/storage/examples-source.spec.ts`** (uitgebreid) — AC-S14.1 (entry, bron en licentie, rondreis, regel- en bestandslengte) en AC-S14.2 (de `DATA`-namen).
- **`tests/examples/mgpt.spec.ts`** (nieuw) — de listing wordt geladen, het hoofdblok vervangen door een driver:
  - AC-S14.3: na `GOSUB 1000` de statistiek van `P`, `M` en `V` en de melding `792 PARAMETERS`.
  - AC-S14.5 en .6: `P` uitprinten, in de referentie zetten, `GOSUB 2000` per naam, `LS` en `G` vergelijken.
  - AC-S14.7: twee keer `GOSUB 3000` met vaste `G`, vergelijken met `adamStep`.
  - AC-S14.8: 300 stappen met `RANDOMIZE 42`, gemiddelden van begin en einde. Duurt naar schatting enkele seconden (zo'n 18 miljoen statements); met ruime time-out.
  - AC-S14.9: 20 namen, tekenset en lengte, en herhaalbaarheid met dezelfde seed.
  - AC-S14.10: een toets in de `KeyBuffer` vóór `RUN` → de training stopt na stap 1 en de namen verschijnen.
- **Mutatiecontroles (door mij, niet als test):** een teken omdraaien in één backprop-term (bijvoorbeeld de afgeleide van de ReLU, of het residu), een ε in RMSNorm weglaten of de factor `1/√8` in de aandacht, en bij Adam de bias-correctie weglaten. Elke mutatie moet minstens AC-S14.6 of .7 rood maken. Zo weet ik dat de vergelijking met de referentie iets bewijst.

## Done wanneer

- [ ] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [ ] Gebruikers-akkoord op dit document en de aannames.
- [ ] Alle tests groen en Biome schoon.
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan, vóór de slice groen gemeld wordt (met tijd per stap).
- [ ] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [ ] README bijgewerkt.
- [ ] Commits met slice-nummer en criteria.

## Spec-review

<!-- in te vullen na de review -->

## Werkwijze

<!-- in te vullen bij het bouwen -->

## Handmatige check

<!-- in te vullen -->

## Code review

<!-- in te vullen na de review -->
