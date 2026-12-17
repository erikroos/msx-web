# Slice 11 — Caviarace-licht (eigen-werk voorbeeld-listing)

> **Status: concept-r2** (2026-12-17). Spec-review verwerkt (3 blockers + 5 observaties, zie tabel onderaan). Wacht op akkoord van de gebruiker vóór bouw.

## Doel

Een nieuwe voorbeeld-listing `CAVIA` in de datarecorder: een kansspel waarin drie cavia's (sprites) naar een finishlijn racen, onderweg vertraagd door obstakels (eten op de baan), terwijl de speler voor de start voorspelt welke cavia wint en een inzet plaatst uit een saldo. Puur **eigen werk / public domain**, geïnspireerd op (maar géén transcriptie van) de beschermde 1986-Kluwer-"Cavia Race"-listing: speelidee ≠ auteursrechtelijk beschermd, concrete code wel. Opent fase 0's belofte "kleine spelletjes bouwen" in een voor de gebruiker herkenbare vorm.

## Stories die hierin landen

- **US-011** — Geen nieuwe AC's. `CAVIA` wordt een extra entry in `BuiltinExamplesSource.ENTRIES`, naast HELLO/COUNT/GUESS/RACE/BOUNCE. `AC-011.5` (bron + licentie per entry) blijft gelden en wordt opnieuw voldaan.

**Geen nieuwe fase-1-eisen.** Alle BASIC-features die de listing gebruikt zijn gedekt door eerdere slices:
- Slice 3: `GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `:`-separator
- Slice 4: `INPUT`
- Slice 5: `SCREEN 0`, `COLOR`
- Slice 6: `LOAD "CAS:CAVIA"`
- Slice 7: entry-infrastructuur + `RND`
- Slice 8: `SCREEN 2`, `LINE`, `PSET`, `INKEY$`
- Slice 9: `SPRITE$`, `PUT SPRITE`, `CLS` via `SCREEN`-reset

## Acceptance criteria

Ik voeg geen nieuwe AC's toe aan fase 1. De slice is `done` als:

- [x] **AC-A** — `CAVIA` verschijnt in het datarecorderpaneel onder "Voorbeelden", met `bron · licentie` = `eigen werk · public domain`. (handmatige check Chromium 2026-12-17)
- [x] **AC-B** — `LOAD "CAS:CAVIA"` + `LIST` toont alle regels zonder parsefout. (`tests/storage/examples-source.spec.ts` parseert-roundtrip + handmatige check)
- [x] **AC-C (herzien, V1)** — `RUN` start zonder runtime-error, toont achtereenvolgens exact: `WELKE CAVIA (1-3)? `, daarna `INZET? `, daarna start de race (SCREEN 2), eindigt met `SCREEN 0` + `WINNAAR: n` (n = 1/2/3) + `SALDO: m` (m = integer) + `NOG EEN RACE (J/N)? `. (handmatige check)
- [x] **AC-D** — Spelen tot einde: één hele race → "NOG EEN RACE (J/N)? " → `N` → het programma eindigt netjes in `Ok`, zonder vastlopers. (handmatige check — run-attribuut → 0)
- [x] **AC-E (herzien, V4)** — Alle `tests/`-tests blijven groen; bestaande [`tests/storage/examples-source.spec.ts`](tests/storage/examples-source.spec.ts) + [`tests/ui/library-panel.search.spec.ts`](tests/ui/library-panel.search.spec.ts) worden uitgebreid met `'CAVIA'` in de verwachtingen; nieuwe assert: `src.get('CAVIA')?.bron === 'eigen werk' && .licentie === 'public domain'`. (760 tests groen)

## Aannames (ter bevestiging — niet in de spec gevonden)

De spec zegt niets over hoe de Caviarace-licht er precies uit moet zien. De keuzes hieronder maken we één keer; het slice-doc heet pas `concept-r2` als deze lijst is beoordeeld.

1. **3 cavia's, elk een eigen 8×8-sprite.** Vergeleken met 4+ cavia's is 3 ruim genoeg voor gok-spanning (33% basiskans), past in sprite-index 0/1/2 (laat 3+ vrij voor obstakels) en houdt de listing onder ~60 regels.
2. **Baan-geometrie in SCREEN 2.** Horizontale baan op `Y = 60/90/120`, finish-lijn op `X = 240`. Startpositie `X = 8`. Dit past binnen de 256×192-bitmap en geeft ~230 pixels race-afstand.
3. **Kleuren (TMS9918-palet, ADR-0002).** Cavia 1 = wit (15), cavia 2 = rood (8), cavia 3 = licht-geel (11); eten = licht-groen (3). Finish-lijn in cyaan (7) als verticale LINE voor de race.
4. **Race-tick, herzien (FF-feedback gebruiker 2026-12-17).** `FOR J = 1 TO 2000 : NEXT J` als timing-lus (factor 10 trager dan eerste poging met 200; zelfde correctie als bij slice 8 RACE, zie slice 8-doc Werkwijze). Elke iteratie: per cavia een random stap `0..3` pixels naar rechts (`INT(RND(1)*4)`); bij overlap met **zijn eigen eten-blok** (zie herziene aanname 5) de stap deze beurt op **exact 1** forceren (niet 0). Concreet voor cavia 1: `IF ABS(X1 - F1) < 6 THEN S1 = 1`; voor cavia 2: `IF ABS(X2 - F2) < 6 THEN S2 = 1`; voor cavia 3 idem met `F3`. **Waarom 1 en niet 0:** als stap 0 wordt, zet de cavia zich niet weg van het eten → `ABS(X - F)` blijft onder 6 → patstelling waarbij de race nooit eindigt. Eerste Chromium-check bevestigde dit. Met stap = 1 kruipt de cavia met één pixel per tick over het eten heen (~6-8 ticks vertraging; na doorsteek pakt de random-stap weer op). Y-term niet nodig want banen zijn baan-vast.
5. **Obstakels (eten), herzien (B2).** Precies **3 blokken** van 8×8, kleur groen, op vaste banen `FY1 = 60`, `FY2 = 90`, `FY3 = 120` (één per baan, één per cavia), met random `FX`-waarde `F1`, `F2`, `F3` tussen 80 en 180 bij race-start. Blijven staan tijdens de race (opeten/weghalen voegt staat toe die de listing complex maakt — bewust niet). Elke beurt dat een cavia op zijn eigen `Fn` zit: deze beurt geen voortgang. **Rendering (V3-fix):** via `LINE (FX, FY)-(FX+7, FY+7), 3, BF` op het bitmap, vóór de race begint. **Geen sprite-slots** gebruikt voor eten — scheelt sprite-overlap-tests en houdt slots 3-15 vrij.
6. **Inzet- en saldo-regels.** Start-saldo `S = 100`. Voor de race `INPUT "WELKE CAVIA (1-3)"; K` + `INPUT "INZET"; I`. Validatie beperkt tot `I >= 1 AND I <= S AND K >= 1 AND K <= 3`; faalt dit → `PRINT "ONGELDIG"` + dezelfde `INPUT` opnieuw via `GOTO`. Winnende gok: `S = S + I * 2` (verdubbelt de inzet, cavia gaat 3× uitbetalen t.o.v. inzet, netto +2×). Verlies: `S = S - I`. Bij `S = 0` na een ronde → "GAME OVER" + `END`.
7. **Herhaal-vraag, herzien (B1).** Na elke race: terug naar `SCREEN 0`, `PRINT "WINNAAR: ";W` + `PRINT "SALDO: ";S`, `INPUT "NOG EEN RACE (J/N)"; A$`; alleen `"J"` of `"j"` start een nieuwe race (via `IF A$ = "J" OR A$ = "j" THEN GOTO <start>`), al het andere valt door naar `END`. **UPPER$ bestaat niet in dit project** (geverifieerd in `src/interpreter/functions.ts`), dus géén case-normalisatie-functie — de OR-constructie dekt beide varianten.
8. **Winnaar-bepaling, herzien (V5).** De eerste cavia die `X >= 240` wint. Als in dezelfde tick twee of drie cavia's tegelijk finishen: **random tiebreak** via `INT(RND(1)*n)+1` over de set finishers (houdt gok-fairness in stand; deterministische laag-index-bias was bij een geld-spel niet verdedigbaar).
9. **Geen geluid.** Slice 10 (STICK/geluid) is niet uitgevoerd; de listing noemt `BEEP`/`PLAY`/`SOUND` niet. Bij game-over: `PRINT "GAME OVER"` volstaat.
10. **Geen score-opslag.** Geen poging om saldo tussen sessies te bewaren; past niet bij US-011 (read-only voorbeeld).
11. **Listing-stijl.** Regelnummers in stappen van 10, `:`-separator spaarzaam (voor leesbaarheid liever aparte regels), variabelenamen 1-2 tekens (MSX-conventie: `S` = saldo, `I` = inzet, `K` = gokte cavia, `W` = winnaar, `X1/X2/X3` = cavia-x-posities, `S1/S2/S3` = stappen per tick, `F1/F2/F3` = eten-x-posities, `J` = loop-counter). Omvang doel: 45-70 regels.
12. **Geen INKEY$ tijdens de race.** De race is non-interactief zodra ze gestart is; de speler kijkt alleen. Dit houdt de scheduler-last laag (geen INKEY$-polling per tick) en zit dicht bij het Kluwer-origineel (dat ook niet-interactief was).

## Niet in scope

- Cavia-animatie (frames wisselen om loop-beweging te suggereren). Statische sprite is voldoende — slice 9 toonde overlap-ordering al; dit is een applicatie, geen renderer-test.
- Verschillende cavia-snelheden of "handicap"-mechaniek. Uniforme `RND(1)*4`-stap, zuiver kansspel.
- Score-of saldo-opslag tussen sessies (geen localStorage-gebruik).
- `BEEP`/`PLAY`/`SOUND` — wachten op slice 10.
- Gebruiker-besturing van een cavia (joystick/toets). Bewust pure kans.
- Visuele winnaar-markering naast tekst (b.v. flashing sprite). Houdt listing kort.
- Een tweede voorbeeld-variant (`CAVIA2`). Eén listing, één concept.

## Technische aanpak (hoofdlijnen)

- **Enige code-wijziging in `src/`:** een nieuwe `const CAVIA: ExampleProgram = { name: 'CAVIA', source: [...].join('\n'), bron: 'eigen werk', licentie: 'public domain' }` in [`src/storage/examples-source.ts`](src/storage/examples-source.ts), en toegevoegd aan de `ENTRIES = Object.freeze([...])`-array.
- **Testaanpassingen:** één regel in [`tests/storage/examples-source.spec.ts`](tests/storage/examples-source.spec.ts) (expect `'CAVIA'` in names), twee regels in [`tests/ui/library-panel.search.spec.ts`](tests/ui/library-panel.search.spec.ts) (sortalfabetische verwachting `['BOUNCE', 'CAVIA', 'COUNT', 'GUESS', 'HELLO', 'RACE']`).
- **Geen nieuwe files**, geen ADR (triviale additie, geen ADR-trigger), geen wijziging aan `src/interpreter/` of `src/screen/`.
- **Geen spec-wijziging in fase 1 of 2.** Fase 3 (`specs/03-plan.md`) slice 11-rij: status `pending` → `done (2026-12-17)` na oplevering.

## Test-plan

Tests moeten eerst rood. Om CLAUDE.md's "test eerst rood" stap zinvol te laten zijn: ik voeg de `toContain('CAVIA')` + de sortarray-expect toe in de testbestanden vóór de listing wordt geschreven; vitest moet dan falen op 2 tests. Daarna listing toevoegen → groen.

**Unit (bestaand, uitgebreid):**
- [`tests/storage/examples-source.spec.ts`](tests/storage/examples-source.spec.ts): `expect(names).toContain('CAVIA'); // slice 11`.
- [`tests/ui/library-panel.search.spec.ts`](tests/ui/library-panel.search.spec.ts): twee occurrences van de sortverwachting krijgen `'CAVIA'` tussen `'BOUNCE'` en `'COUNT'`.

**Nieuwe unit-test (parse-roundtrip):**
- `tests/storage/examples-source.spec.ts` → extra `it('CAVIA parseert zonder lexer- of parserfout')`: haal de source op, voer door `parseProgramLines` of equivalent, verwacht geen `ok: false`. Dekt AC-B zonder een volledige RUN te vragen.

**Handmatige browser-check (dekt AC-C + AC-D):**
- Chromium: `LOAD "CAS:CAVIA"` → `LIST` → `RUN`. Speel één ronde: cavia + inzet invoeren, race afkijken, winnaar + nieuw saldo tonen, "NOG EEN RACE?" met `N` beantwoorden → `Ok`-prompt.
- Chromium: ongeldige invoer (0, 99999, cavia 4): foutmelding "ONGELDIG", nieuwe prompt.
- Chromium: spelen tot `S = 0` (alles inzetten op cavia 1 tot verlies): "GAME OVER" + `END`.
- Firefox: identieke rooktest, één ronde. Door gebruiker uitgevoerd.

### Wat deze slice níét valideert

- **Balans van winnaarsverdeling.** Random tiebreak (zie aanname 8) dekt de gelijkspel-edge; de `INT(RND*4)`-stapverdeling zelf wordt niet statistisch getest. Marginaal in dit kansspel.
- **Timing op trage machines (V2-noot).** `FOR J = 1 TO 200` is gekalibreerd op RACE-tempo (slice 8 gaf factor 10 bij). Handmatige check geldt als "geslaagd" als de race **minimaal 3 seconden** duurt én **maximaal 30 seconden** (ondergrens voorkomt onzichtbare race; bovengrens voorkomt dat 'ie onspeelbaar traag is). Correctie van de timing-constante is één getal, geen spec-impact.
- **Gok-spelmechaniek in de klassieke zin.** `INKEY$`-based real-time gokken ("stop nu!") is bewust niet in scope — slice 10's joystick-API zou dat beter dekken.
- **Juridische zijde-aan-zijde-mapping (V6-noot).** Geen rij-voor-rij-vergelijking met de Kluwer-listing. De concrete keuzes hieronder zijn **onafhankelijk bedacht**: 3 banen (niet 4 of 6), inzet×2 uitbetaling (willekeurig), eten als obstakel-mechaniek (algemeen idee, geen overgenomen implementatie), random tiebreak, SCREEN 2 met LINE+SPRITE combinatie. Overeenkomst met het origineel beperkt zich tot het **speelidee** (racende cavia's + gokken), niet beschermbaar onder auteursrecht (idea/expression-dichotomie).

## Done wanneer

- [ ] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [ ] Alle tests groen (`npm test`).
- [ ] AC-A t/m AC-E hierboven afgevinkt.
- [ ] Handmatige check gedaan in Chromium (lokaal + Pages-deploy) en Firefox (door gebruiker).
- [ ] Spec geüpdatet als er iets afweek.
- [ ] Commit met slice-nummer en US-011.

## Werkwijze

- Tests eerst rood: 4 (CAVIA in names-toContain, 2× sort-array in library-panel.search, bron/licentie-assert).
- Listing in [`src/storage/examples-source.ts`](src/storage/examples-source.ts) toegevoegd; alle 4 tests + 756 bestaande tests groen (760 totaal).
- Eerste Chromium-run legde een design-bug bloot: collision S=0 zorgde voor patstelling (cavia blijft op eten → `ABS(X-F) < 6` blijft waar → race nooit klaar). **Aanname 4 herzien naar S=1** (één pixel vooruit, kruipt in ~6-8 ticks over het eten heen). Spec vóór code: slice-doc aangepast, daarna de BASIC-regels 470/480/490.
- Lint-formatting: Biome dwong de `Object.freeze([...])` + lange `expect(...).toEqual([...])` over meerdere regels; `npx biome check --write` auto-fix.

## Handmatige check (2026-12-17)

- **Chromium:** `LOAD "CAS:CAVIA"` → `LIST` toont volledige listing zonder parsefout. `RUN` → `CAVIA RACE` + `SALDO:  100` + `WELKE CAVIA (1-3)? `. Invoer `2`, `50`: SCREEN 2 toont 3 cavia's (wit/rood/geel) op banen y=60/90/120, 3 groene eten-blokken op random posities, cyaan finish-lijn x=240. Race eindigt binnen ~15 s, `SCREEN 0` + `WINNAAR:  2` + `SALDO:  200` (inzet × 2 winst klopt). `NOG EEN RACE (J/N)? N` → `Ok`-prompt (`run=0`).
- **Chromium — ONGELDIG-pad:** `RUN` + `4` → `ONGELDIG` + herhaalde `WELKE CAVIA (1-3)? ` prompt. Werkt.
- **Datarecorderpaneel:** `CAVIA` zichtbaar onder "Voorbeelden", subregel `eigen werk · public domain`. AC-A gedekt.
- **Firefox:** door gebruiker uit te voeren.

## Spec-review (2026-12-17)

Gereviewd door een verse general-purpose subagent (geen fork), op basis van `CLAUDE.md`, `01-functional.md`, slice-docs 08/09, en de runtime-code. Punten B1-B3 zelf gecontroleerd in `src/interpreter/functions.ts` (UPPER$ ontbreekt inderdaad).

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| **B1** | UPPER$ bestaat niet (gecheckt in functions.ts regel 22-153: alleen ABS/INT/SGN/SQR/RND/LEN/LEFT$/RIGHT$/MID$/STR$/VAL/CHR$/ASC/STRING$). | Aanname 7 herzien: UPPER$-optie geschrapt; alleen `IF A$ = "J" OR A$ = "j"`. |
| **B2** | Tegenstrijdigheid 2 vs 3 obstakels (ook aanname 11 noemt F1/F2/F3). | Aanname 5 herzien: expliciet **3** obstakels, één per baan. |
| **B3** | Collision-regel `Y1 = FY` is ambigu (per-cavia of globaal?). | Aanname 4 herzien: per cavia tegen zijn eigen Fn getest; Y-term geschrapt omdat banen baan-vast zijn. |
| V1 | AC-C "draait een race af" is vaag. | AC-C herzien met exacte prompt-strings. |
| V2 | Race kan op moderne hardware onder een seconde klaar zijn. | "Wat deze slice níét valideert" herzien met ondergrens 3 s / bovengrens 30 s voor handmatige check. |
| V3 | Rendering van eten niet gekozen (sprite of bitmap). | Aanname 5 herzien: bitmap via `LINE (FX,FY)-(FX+7,FY+7),3,BF`. Geen extra sprite-slots. |
| V4 | AC-E zwijgt over bron/licentie-assert. | AC-E herzien met expliciete bron/licentie-check. |
| V5 | Deterministische tiebreak bevoordeelt cavia 1. | Aanname 8 herzien: random tiebreak uit de set finishers. |
| V6 | Juridische scheiding is self-claim zonder mapping. | "Wat deze slice níét valideert" noemt nu welke keuzes onafhankelijk bedacht zijn. |
| V7 | Dubbel-bezetten FX-spawn. | Niet van toepassing na B2-fix (één eten per baan). |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
