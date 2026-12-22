# Functionele spec — msx-web

> **Fase 1.** Gate = elk acceptance-criterium is als test te schrijven, met concrete invoer; edge cases en grenzen benoemd.
> **Status:** geaccepteerd (2026-12-07). Bevindingen uit spec-review 2026-12-07 verwerkt (zie onderaan). Uitbreiding slice 12 (US-016–019, BR-32–35; BR-13, BR-21 en BR-28 gewijzigd; AC-002.8–9, AC-003.10–11, AC-012.9, AC-013.4–5): geaccepteerd (2026-12-20). Tijdens het bouwen toegevoegd: AC-004.8; na de code review AC-002.10, AC-003.12, AC-012.10–11 (2026-12-20). Uitbreiding slice 13 (US-020–022, BR-36–38; BR-3a, BR-8, BR-10, BR-15, BR-16 en BR-18 aangevuld; Bijlage A en B): geaccepteerd (2026-12-21). Uitbreiding slice 15 (US-023, BR-39–43; BR-3, BR-4, BR-10, BR-11, BR-17, de import in US-009, Edge cases en Bijlage A; keert slice 3 aanname 6 en slice 4 productkeuze 3 om): geaccepteerd (2026-12-22).

**Notatie in deze spec:**

- Getallen in de spec-tekst zelf: decimaalpunt (`3.14`), zonder duizendtalscheiding.
- Regelnummers tussen tekst: `10`, `100`.
- BASIC-commando's en codefragmenten: in `monospace`.
- "Enter" = de Enter/Return-toets.
- **Verwachte PRINT-output in AC's**: binnen `` `monospace` `` zijn spaties letterlijk zichtbaar. `` ` 4 ` `` betekent spatie-vier-spatie. Elke `PRINT`-regel eindigt met een newline die in de AC-tekst niet apart wordt genoteerd; waar meer dan één regel verschijnt, worden ze in volgorde opgesomd.

## Domeinmodel

### Programma

- Verzameling **regels**, geïndexeerd op regelnummer.
- **Regelnummer:** integer in `[0, 65529]` (MSX-BASIC-limiet). Buiten range bij invoer → `Syntax error`.
- **Max aantal regels:** geen harde spec-grens; praktische grens valt in fase 2 (geheugen/localStorage).
- **Naam bij opslag op band:** 1–6 tekens, `[A-Z0-9_]`, case-insensitief, uniek in `localStorage`. Tekens erbuiten → `Illegal function call`. Afdwinging: **V-only** (validator in de SAVE/LOAD-runtime; zie `02-technical.md` D1); `localStorage`-API legt dit zelf niet op. Herzien in slice 6a — "V én Storage" uit concept-r1 bleek dubbel-pad (recepten-app-les: dubbele afdwinging laat één pad ongetest).

### Regel

- **Regelnummer:** als boven.
- **Source-tekst:** 0–255 tekens (één invoerregel; MSX had 254 incl. CR, we houden 255 incl. zichtbare tekens). Langer bij typen → `String too long`.
- **Toevoegen/vervangen:** invoer `N tekst` met N regelnummer → als regel N bestond: vervangen; anders: toevoegen.
- **Verwijderen:** invoer alleen `N` + Enter (geen rest-tekst) → regel N verdwijnt. Niet-bestaande regel verwijderen: geen fout, geen zichtbaar effect.

### Variabele

- **Naam:** begint met een letter, gevolgd door 0–39 letters of cijfers, optioneel gevolgd door een type-suffix. Case-insensitief vergeleken; `LIST` toont als hoofdletters. **Alle tekens zijn significant** (MSX1 beperkte dit tot 2 tekens; wij wijken hier van af — zie aanname onder *Gesloten vragen*).
- **Type:**
  - `naam` → number (intern 64-bits float).
  - `naam$` → string (0–255 tekens).
  - `naam%`, `naam!`, `naam#` → gedrag identiek aan `naam` (suffix wordt geaccepteerd voor compatibiliteit, maar geeft geen apart type).
- **Initialisatie:** 0 (number) of `""` (string) bij eerste gebruik. Variabelen worden stilzwijgend aangemaakt (MSX-stijl).
- **Arrays (slice 13):** `naam(i)` of `naam(i, j, …)` is een element van een rij met die naam; het is een andere variabele dan `naam` zonder haakjes. Zie BR-36.
- **Validatie:** éénmaal in de parse-fase; de runtime vertrouwt daarop en valideert niet opnieuw.
- **Reserved words:** zie bijlage A; mogen niet als variabelenaam voorkomen.

### Runtime-state

- **DATA-pointer:** gedeelde cursor over alle `DATA`-items, in regelvolgorde.
- **GOSUB-stack:** max 16 niveaus. Dieper → `Out of memory`.
- **FOR-stack:** max 16 niveaus. Dieper → `Out of memory`.
- **Cursor:** kolom en rij op het scherm, 1-based.

### Scherm

- Tekst-grid: 40×24 cellen in `SCREEN 0`, 32×24 in `SCREEN 1`.
- Elke cel: character (één teken; bij welke tekens de MSX-codes 0–255 horen: BR-35) + voorgrondkleur (0–15) + achtergrondkleur (0–15). Weergave in het DOM: elke cel is een element met attributen `data-fg="<n>"` en `data-bg="<n>"` voor de kleurnummers 0–15; concrete RGB-waarden worden pas in fase 2 (`02-technical.md` of ADR) vastgelegd.
- **Border**-kleur geldt rond het grid in beide tekst-modi; range 0–15. Visueel valt de border samen met de achtergrond wanneer border-kleur = bg-kleur (bij de ADR-0002-defaults `COLOR 15, 4, 4` is dat zo — dan oogt er geen extra rand). Een `COLOR , , n` met `n ≠ bg` maakt de border zichtbaar als aparte rand.
- Kleurnummers 0–15 refereren naar de MSX-TMS9918-palet.
- **Scrollen:** schrijven voorbij de laatste rij schuift de inhoud 1 rij omhoog.
- **Cursor (slice 5b):** 1-based (col, row). Zichtbaar als knipperend blok (500 ms); onzichtbaar tijdens `RUN`. Er is **geen** aparte `<input>`-balk — toetsen worden direct in het grid gezet door BR-26.
- **Boot-regel (slice 5b):** bij page-load eenmalig: `MSX-web BASIC` + CRLF + CRLF + `Ok` + CRLF + `> ` + cursor. Cursor-positie na boot = (3, 4) (direct na `> `).

### Band (datarecorder)

- Verzameling bewaarde programma's in `localStorage` onder key-prefix `msx-web:tape:<NAAM>`; waarde = JSON met `source` (string), `savedAt` (ISO-datum, UTC), `size` (bytes).
- **Interface in BASIC:** `SAVE "CAS:NAAM"` / `LOAD "CAS:NAAM"`; aliassen `CSAVE "NAAM"` en `CLOAD "NAAM"` zijn syntactisch gelijkwaardig (prefix `CAS:` wordt stilzwijgend toegevoegd). Een bestandsnaam zonder prefix (`SAVE "NAAM"` / `LOAD "NAAM"`) wordt gelijkgesteld aan `CAS:NAAM` (coherent met de alias-afspraak; geen diskdrive in scope).
- **Interface in UI (datarecorderpaneel):** lijst met alle bewaarde programma's (naam, datum, grootte); klik = `LOAD`; kruisje = verwijder.
- **Overschrijven:** `SAVE` op een bestaande naam overschrijft zonder waarschuwing (MSX-gedrag).
- **`LOAD` op niet-bestaande naam:** `Device I/O error`.
- **Import (upload `.BAS`):** `.BAS`-tekstbestand van 0–64 KB. Groter → UI-melding, bestand niet ingeladen. Exacte UI-strings worden vastgelegd in het slice-doc van de import/export-slice.
- **Export (download `.BAS`):** actieve programma als tekstbestand; naam = `<programmanaam>.BAS`, of `UNTITLED.BAS` als nog niets opgeslagen is. Regelscheiding: één `\n` per regel, **inclusief** achter de laatste regel. Importer accepteert zowel `\n` als `\r\n`.

## Business rules

- **BR-1 Regelnummer-range.** Regelnummer is een integer in `[0, 65529]`. Buiten range bij invoer → `Syntax error`; de regel wordt niet toegevoegd.
- **BR-2 Regel-invoer.** `N tekst` → vervang/voeg toe. `N` + Enter zonder tekst → verwijder (geen fout als niet bestond). Geen regelnummer → direct mode: uitvoeren.
- **BR-3 Variabelenaamgeving.** Letter, gevolgd door 0–39 letters/cijfers, optioneel `%`, `!`, `#` of `$` als suffix. Case-insensitief. Reserved words (bijlage A) zijn geen geldige variabelenamen → `Syntax error`. **Statische** validatie één keer in de parser; runtime valideert niet opnieuw. **Dynamische** validatie (waarden die pas na expressie-evaluatie bekend zijn) is een expliciete uitzondering: zie BR-12 (`localStorage`-quota) en BR-29 (SPRITE$-stringlengte). Deze runtime-checks staan los van BR-3.
- **BR-4 Type-conversie.** Toekennen van number aan string of andersom → `Type mismatch`. Vergelijking tussen number en string → `Type mismatch`. Alleen `$` maakt een string-variabele; `%`, `!`, `#` wijzigen type noch gedrag; hetzelfde geldt voor `DEFINT`, `DEFSNG` en `DEFDBL` (BR-41).
- **BR-3a Assignment-statement.** `[LET] var = expr`. `LET` is optioneel; parser accepteert `A = 10` en `LET A = 10` identiek. Links van `=` moet een variabele of een array-element (BR-36) staan; rechts een expressie van het matchende type (BR-4). Een `=` elders in een expressie is altijd de vergelijkings-operator uit BR-5, nooit een toekenning.
- **BR-5 Expressie-evaluatie.** Operator-prioriteit (hoog → laag), met associativiteit per niveau:
  1. `( … )` — groepering.
  2. `^` (machtsverheffen) — **rechts-associatief** (MSX-conventie: `2^3^2 = 2^(3^2) = 512`, niet 64).
  3. unaire `-`, `+` — **unair bindt losser dan `^`** (MSX-eigenaardigheid: `-3^2 = -(3^2) = -9`, niet `9`).
  4. `*`, `/` — links-associatief.
  5. `\` (integer-deling, resultaat = `INT(a/b)` — zie BR-18 voor `INT`), `MOD` — links-associatief.
  6. `+`, `-` (numbers); `+` op strings = concatenatie — links-associatief.
  7. `=`, `<>`, `<`, `>`, `<=`, `>=` — niet-chainable, worden in volgorde bitwise geëvalueerd (`A < B < C` ≡ `(A < B) < C`).
  8. `NOT` — unair.
  9. `AND` — links-associatief.
  10. `OR`, `XOR` — links-associatief.

  Logische operatoren werken bitwise (MSX-conventie): `FALSE = 0`, `TRUE = -1`. Operanden voor bitwise worden eerst naar signed 16-bit integer afgerond (`-32768..32767`); een float wordt dus eerst gerond, een getal buiten range truncated. Vergelijkingen leveren `0` of `-1`.
- **BR-6 Delen door nul.** `/`, `\` en `MOD` met noemer 0 → `Division by 0`. In programmamodus: met `in <regelnummer>` erachter.
- **BR-7 Foutmelding-formaat.** Runtime-fout in programmamodus: exact `<Foutmelding> in <regelnummer>` op een nieuwe regel. In direct mode: exact `<Foutmelding>` zonder `in …`. **Uitzondering:** `?Redo from start` (INPUT-herinvoer) krijgt géén `in <regelnummer>`-suffix en wordt in beide modes exact zo getoond; zie bijlage B.
- **BR-8 FOR-NEXT.** `FOR V = A TO B [STEP S]`: V wordt A; na elke `NEXT` wordt V met S verhoogd (default 1); lus eindigt als `V > B` (S > 0) of `V < B` (S < 0); het statement direct na de `NEXT` wordt uitgevoerd. `V` is een gewone variabele, geen array-element (BR-36). `STEP 0` → oneindige lus (gebruiker moet breken via Esc of `[STOP]`). `NEXT` zonder matching `FOR` → `NEXT without FOR`.
- **BR-9 GOSUB.** `GOSUB regelnr` stapelt de huidige positie en springt. `RETURN` haalt van de stack. `RETURN` zonder voorgaande `GOSUB` → `RETURN without GOSUB`. `GOSUB` naar niet-bestaand regelnummer → `Undefined line number`.
- **BR-10 DATA/READ/RESTORE.** DATA-items staan in regelvolgorde in één gedeelde lijst. `READ V` neemt het volgende item (`V` mag een array-element zijn, BR-36); type-mismatch → `Type mismatch`. Tekst in `DATA` zonder aanhalingstekens: zie BR-40. `RESTORE` zet pointer op begin; `RESTORE N` op eerste DATA ≥ regel N; `RESTORE N` waar geen DATA ≥ N bestaat → pointer na einde (volgende `READ` → `Out of DATA`). Meer `READ`s dan items → `Out of DATA`.
- **BR-11 PRINT-gedrag.**
  - `PRINT` zonder expressielijst → cursor naar nieuwe regel (één lege regel).
  - `PRINT expr` → print het resultaat gevolgd door een newline.
  - `PRINT expr;` → cursor blijft direct achter expr (geen newline).
  - `PRINT expr,` → cursor springt naar de volgende tab-kolom; geen newline. Tab-kolommen zijn **14 breed in `SCREEN 0`** (40-kolom-modus) en **8 breed in `SCREEN 1`** (32-kolom-modus). Vóór slice 5 is er alleen SCREEN 0 (vaste breedte 14). De tab-kolommen zijn die van het scherm: ook na een `PRINT` die de regel openhield telt de kolom van de cursor (slice 12).
  - Wrap bij de laatste kolom van de huidige scherm-mode; scroll op de laatste rij.
  - `TAB(n)` is een `PRINT`-item (slice 15, BR-42).
  - **Formattering van getallen (MSX-conform):**
    - Positief of nul → leidende spatie, trailing spatie: `PRINT 4` → `` ` 4 ` `` (plus newline).
    - Negatief → geen leidende spatie (`-` neemt die plaats in), trailing spatie: `PRINT -3` → `` `-3 ` ``.
    - Floats zonder trailing nullen: `PRINT 3.14` → `` ` 3.14 ` ``; `PRINT 0.5` → `` ` 0.5 ` ``.
    - E-notatie wanneer |x| ≥ 10⁸ of (x ≠ 0 en |x| < 10⁻⁴): `PRINT 1E10` → `` ` 1E+10 ` `` *(aanname; definitieve drempels en afdruk-vorm van E-notatie worden met testvoorbeelden vastgezet in het slice-doc van slice 1)*.
  - **Strings:** geen extra spaties: `PRINT "A"` → `` `A` ``.
- **BR-12 Datarecorder-persistentie.** Opslag via `localStorage.setItem` met key `msx-web:tape:<NAAM>`. Als `setItem` een exception raised (quota overschreden; browsers geven ~5–10 MB) → `Device I/O error`. Er is géén aparte max op het aantal entries.
- **BR-13 Break.** `[STOP]`-knop in de UI, de **Esc**-toets tijdens `RUN` of het statement `STOP` (BR-34) → `Break in <regelnummer>`; programma stopt; variabelen, DATA-pointer en (sinds slice 12) positie, FOR-stack en GOSUB-stack blijven bewaard voor `CONT`. Staat het scherm in `SCREEN 2`, dan schakelt een break of runtime-fout eerst terug naar `SCREEN 0` (zoals het statement `SCREEN 0`, BR-21), zodat de melding zichtbaar is (slice 12). `Ctrl+C` is géén break-combinatie (zou de browser-copy-shortcut overschrijven); toetsenbord-break gaat via Esc.
- **BR-14 END.** `END` beëindigt `RUN` zonder foutmelding, zonder extra tekens op het scherm; variabelen en scherm-mode blijven. `END` in direct mode heeft geen effect (cursor gaat naar nieuwe regel).
- **BR-15 NEW.** `NEW` wist het programma én de volledige runtime-state: alle variabelen en arrays, FOR-stack, GOSUB-stack, DATA-pointer. Scherm-mode en scherm-inhoud blijven ongewijzigd; cursor blijft waar hij stond.
- **BR-16 RUN.** `RUN` resette aan het begin van elke draai de volledige runtime-state (variabelen en arrays, FOR-stack, GOSUB-stack, DATA-pointer) en start uitvoering bij het laagste regelnummer. Scherm-mode en scherm-inhoud blijven ongewijzigd (gebruiker roept zelf `CLS` aan waar nodig).
- **BR-17 Case-insensitiviteit.** Statements, functies, reserved words en variabelenamen zijn case-insensitief. `LIST` normaliseert alle keywords en variabelenamen naar hoofdletters; stringliterals en REM-commentaar blijven letterlijk zoals getypt. Ook `DATA`-tekst (slice 15, BR-40) blijft zoals getypt (getrimd), met of zonder aanhalingstekens; `THEN 100` blijft `THEN 100` en `THEN GOTO 100` blijft `THEN GOTO 100` (BR-39).
- **BR-18 Numerieke functies (gedrag).**
  - `INT(x)` = grootste gehele getal ≤ x (**floor**, MSX-conform). `INT(3.7)` = 3, `INT(-3.5)` = −4. Dit is wat BR-5's `\` gebruikt.
  - `ABS(x)` = |x|.
  - `SGN(x)` = −1 (x<0), 0 (x=0), 1 (x>0).
  - `SQR(x)` = √x; `x < 0` → `Illegal function call`.
  - `RND(x)` = pseudo-random in [0, 1). Voor `x ≥ 0` het volgende getal van de reeks; voor `x < 0` zie BR-38.
  - `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`: zie BR-37.
- **BR-20 REPL-echo (slice 1 t/m 5a; vervallen vanaf slice 5b).** _Historische regel._ Elke REPL-invoer werd geëchood als één regel `<prompt-prefix><ingetypte tekst>` naar de output. **Vervallen vanaf slice 5b**: in het cursor-input-model (BR-26) zijn de ingetypte tekens al in het grid zichtbaar terwijl ze getypt worden — de Enter-echo-regel heeft geen betekenis meer. Zie BR-26.
- **BR-26 Cursor-input-model (slice 5b).** Er is geen `<input>`-balk meer. Een grid-cursor op (col, row) ontvangt toetsaanslagen via een `keydown`-listener op `window` en manipuleert ScreenState direct. Gedragsregels:
  - **Printbare toets** → `writeChar(code)` (BR-22: schrijven + advance + wrap + scroll). Opmaak gaat via huidige `COLOR`-waarden.
  - **Enter** → commit: lees de regel van `inputStart` tot cursor-positie (over row-grenzen heen volgens leesvolgorde), stuur naar `runtime.runWithTrace`. Na output: emitOk (impliciete CR als cursor niet op kolom 1 staat, dan `Ok` + CRLF), `inputStart` = cursor-positie direct onder Ok. Geen prompt-prefix (BR-26 Ok-protocol, slice 5c).
  - **Backspace** → cursor één positie terug (over row-grenzen heen volgens leesvolgorde, `col→col-1`, bij `col=1` → `col=maxCol, row-=1` mits de nieuwe positie ≥ `inputStart`). Op `inputStart` → geen effect. De cel die vrijkomt wordt een spatie met huidige `COLOR`.
  - **Pijltje links (`←`)** → cursor één terug (zelfde wrap-regel als Backspace) mits nieuwe positie ≥ `inputStart`. Verandert geen cellen.
  - **Pijltje rechts (`→`)** → cursor één verder (wrap naar volgende rij bij `col > maxCol`) mits nieuwe positie ≤ regel-einde (laatste getypte cel, niet verder).
  - **Home** → cursor terug naar `inputStart`.
  - **End** → cursor voorbij de laatste getypte cel (op kolom direct na die cel).
  - **Pijl-omhoog / omlaag / PageUp / PageDown** → `preventDefault`, verder negeren.
  - **Esc** tijdens `RUN` → Break-protocol (slice 3-4).
  - **Toetsen met modifier Ctrl/Alt/Cmd/Meta** (behalve Cmd+V paste-fallback, zie BR-26-noot) → `preventDefault`-niet, laat de browser/OS afhandelen (copy-plak enz.).
  - **Plakken in een formulierveld** (zoekveld) blijft in dat veld; het komt niet op het BASIC-scherm (slice 12).
  - **inputStart**: wordt gezet door emitOk (REPL, slice 5c) of door de INPUT-prompt-emitter (INPUT-mode: `? ` of `NAME? ` wordt als tekens vóór de cursor geschreven, `inputStart` = cursor na prompt).
  - **Cursor-blink**: knipperend blok (500 ms aan/uit, CSS-animation). Tijdens `RUN` (asynchrone programma) is de cursor onzichtbaar (`display:none` via `data-run="1"` op `#screen`), zodat alleen programma-output beweegt.
  - **Boot-regel** (eenmalig, bij page-load): `MSX-web BASIC` + CRLF + `Ok` + CRLF. Cursor-positie na boot = (1, 3). Geen prompt-prefix (slice 5c Ok-protocol).
  - **INPUT-mode** (slice 4): gebruikt hetzelfde cursor-model; de prompt (`? ` of `NAME? `) wordt als tekens in het grid getypt vóór de cursor; REPL-mode staat op pauze tot `RUN` klaar of Esc.
- **BR-21 Screen-mode default en wissel (slice 5a, uitgebreid slice 8, nogmaals uitgebreid slice 9).** Bij pagina-load: `SCREEN 0`, cursor op (1, 1), kleuren `COLOR 15, 4, 4` (ADR-0002-defaults). `SCREEN n` met `n ∈ {0, 1}` wist het tekst-grid, reset cursor naar (1, 1) en reset effectieve `COLOR` naar de ADR-0002-defaults voor die modus; de bitmap-laag (indien aanwezig) wordt verborgen. `SCREEN 2` (sinds US-012) wist het bitmap-canvas (gevuld met achtergrondkleur bg), reset effectieve `COLOR` naar ADR-0002-defaults voor SCREEN 2, verbergt het tekst-grid en toont het bitmap-canvas. **Elke `SCREEN n`-call wist bovendien alle 16 sprite-slots én alle 16 sprite-pattern-slots** (slice 9 / US-015), ongeacht de oude en nieuwe mode (dus óók bij SCREEN 2 → SCREEN 2). `SCREEN n` met `n ∉ {0, 1, 2}` → `Illegal function call`; actieve mode en kleuren blijven ongewijzigd (AC-006.9). `SCREEN` zonder argument → `Syntax error` (parser-fout). Wacht de REPL op invoer terwijl het scherm in `SCREEN 2` staat, dan schakelt de eerste invoer (een teken, Enter, plakken, of laden vanuit het datarecorderpaneel, ook een upload) eerst terug naar `SCREEN 0`, toont `Ok` en wordt daarna verwerkt (slice 12). Een toets die nog ingedrukt is en herhaalt, is geen nieuwe invoer.
- **BR-22 Cursor-advance (slice 5a).** Printbare character naar screen → cel op (col, row) krijgt char + effectieve kleuren, daarna `col += 1`. `col > maxCol` (40 in SCREEN 0, 32 in SCREEN 1): `col = 1`, `row += 1`. `row > 24`: scroll 1 rij omhoog (rij 1 valt weg; alle rijen schuiven op; rij 24 wordt lege cellen met effectieve bg), `row = 24`. `CHR$(13)` (CR) = `col = 1`, `row` blijft. `CHR$(10)` (LF) = `row += 1` (met scroll bij `row > 24`), `col` blijft. `CHR$(12)` (FF) = alias voor `CLS`. Een `PRINT`-regel zonder trailing `;`/`,` eindigt met CR + LF naar het scherm (consistente teletype-conventie; bevestigd door gebruiker 2026-12-12).
- **BR-23 LOCATE (slice 5a).** `LOCATE col, row [, cursor_on]` zet de cursor op (col, row), 1-based. Buiten bereik `(col < 1 || col > maxCol || row < 1 || row > 24)` → `Illegal function call` (AC-006.5, AC-006.6, AC-006.7). Het optionele 3e argument `cursor_on` (0 of 1) wordt in fase 1 **geparsed maar genegeerd**; cursor-aan/uit komt eventueel later.
- **BR-24 COLOR (slice 5a, uitgebreid slice 8).** `COLOR [fg][, bg][, border]`. Elke waarde-positie is optioneel; weggelaten argumenten behouden hun huidige waarde (zie Edge US-006b/c). Elk aanwezig argument moet een integer in `[0, 15]` zijn; buiten bereik → `Illegal function call` (AC-006.8). Kleur 0 ("Transparent" uit ADR-0002) is **geldig** als zowel fg, bg als border (Edge US-006i). `COLOR` zonder enig argument is een no-op (geen fout). **In SCREEN 2**: fg wordt de default-tekenkleur voor nieuwe primitieven (PSET/LINE/CIRCLE/PAINT zonder expliciete kleur); bg wordt de kleur die `PRESET` zet; border werkt identiek aan SCREEN 0/1 (zichtbare rand om `#screen`-container). Reeds-getekende pixels worden niet opnieuw getekend bij een COLOR-wissel.
- **BR-25 Border (slice 5a).** De effectieve border-kleur wordt visueel als rand rond het grid getoond; CSS-breedte 16 px in fase 1. Kleur 0–15 uit het palet. Border is onderdeel van het scherm, niet van de UI-schil daarbuiten (consistente positie met §Scherm).
- **BR-27 Grafiekmode SCREEN 2 — coords, kleuren, clipping (slice 8).** Bitmap-canvas is 256 breed × 192 hoog, pixelgrens inclusief: geldige x ∈ [0, 255], geldige y ∈ [0, 191]. Oorsprong (0,0) linksboven. Kleuren 0–15 uit TMS9918-palet (ADR-0002); kleur 0 = transparent, rendert als huidige bg. Default fg/bg/border bij `SCREEN 2` = 15/4/4 (ADR-0002 is daartoe uitgebreid). `PSET (x,y) [,c]` zet pixel; kleur weggelaten → huidige fg. `PRESET (x,y)` = `PSET (x,y), <bg>`. `LINE (x1,y1)-(x2,y2) [,c] [,B[F]]` Bresenham-lijn; `B` = rechthoek-omtrek, `BF` = gevulde rechthoek. `CIRCLE (x,y), r [,c]` midpoint-cirkel; r ≥ 0; r = 0 → één pixel. `PAINT (x,y) [,c]` flood-fill vanaf (x,y) met kleur c (default fg), stopt bij elke pixel die NIET gelijk is aan de startkleur op (x,y). **Clipping**: coordinaten buiten [0,255]×[0,191] worden genegeerd zonder fout (geen runtime-exception), voor **alle** primitieven PSET/PRESET/LINE/CIRCLE/PAINT; delen van lijnen/cirkels die buiten het canvas vallen worden stil weggeknipt; PAINT met startpunt buiten canvas is no-op. Kleur buiten [0,15] → `Illegal function call`.
- **BR-28 INKEY$-polling (slice 8).** `INKEY$` is een non-blocking string-functie die de laatst-ingedrukte toets als 1-char string teruggeeft (ASCII-codeable), of `""` als er geen toets in de buffer staat. De buffer is **1 teken diep** (MSX1-conform): nieuwe toets overschrijft oude. `INKEY$`-aanroep leegt de buffer. Esc wordt door US-010-breakpath opgevangen en komt NIET in de INKEY$-buffer. Non-printable keys (pure Shift, Ctrl, Alt zonder char) komen ook niet in de buffer; functietoetsen en pijl-keys leveren hun gebruikelijke MSX-code (bv. pijl-omhoog = CHR$(30); voor fase 1 aanname: alleen alfanumeriek + spatie + Enter (CHR$(13))). `RUN` en `CONT` legen de buffer; toetsen die aan `INPUT` zijn besteed of in een formulierveld worden getypt, komen er niet in (slice 12).
- **BR-29 Sprite-pattern-definitie (slice 9).** `SPRITE$(n) = expr$` definieert pattern `n` met de bytes uit de string. Bereik `n ∈ [0, 15]`; buiten bereik → `Illegal function call` (**runtime**, uitzondering op BR-3). Stringlengte moet **0, 8 of 32 bytes** zijn; andere lengte → `Illegal function call` (ook runtime; de rechterhand is pas na expressie-evaluatie bekend). 0 bytes = pattern gewist (sprites die ernaar verwijzen zijn onzichtbaar). 8 bytes = 8×8 pattern (rij 0..7, één byte per rij, MSB = linkse pixel). 32 bytes = 16×16 pattern in MSX L-vormige volgorde: bytes 0..7 = kwadrant TL (kolommen 0..7, rij 0..7); 8..15 = BL (kolommen 0..7, rij 8..15); 16..23 = TR (kolommen 8..15, rij 0..7); 24..31 = BR (kolommen 8..15, rij 8..15). `SPRITE$(n)` buiten SCREEN 2 → `Illegal function call`.
- **BR-30 Sprite-plaatsing (slice 9).** `PUT SPRITE n, (x, y), c, p` plaatst sprite `n` met kleur `c` en pattern `p` op positie `(x, y)` (pixelcoördinaten in bitmap-canvas). Alle vier argumenten zijn verplicht; weglaten → `Syntax error`. Bereik: `n ∈ [0, 15]`, `c ∈ [0, 15]` (0 = transparent → sprite onzichtbaar), `p ∈ [0, 15]`. Buiten bereik → `Illegal function call`. `x`/`y` zijn integers; floats worden met `INT()` afgerond. Pixels buiten `[0, 255] × [0, 191]` worden stil weggeknipt (per-pixel-clipping; één mechanisme). `PUT SPRITE` buiten SCREEN 2 → `Illegal function call`. Een tweede `PUT SPRITE n, …` met dezelfde `n` verplaatst dezelfde sprite (geen nieuwe slot).
- **BR-31 Sprite-rendering (slice 9).** Sprites worden bovenop het bitmap-canvas gerenderd in dezelfde RAF-batch als bitmap-mutaties. Volgorde: achter-naar-voor over slot-index 15 → 0, zodat **lagere index = voorgrond** (MSX1-conform). Transparante pattern-pixels (bit=0) laten onderliggende pixels zichtbaar. Pattern-lookup is **lazy**: de renderer leest `patterns[slot.p]` elke frame opnieuw; wijzigen van `SPRITE$(p)` of leegmaken (`""`) wijzigt onmiddellijk de verschijning van alle sprites die naar dat pattern verwijzen. Een sprite rendert alleen als `c ≠ 0` **én** `patterns[slot.p].length > 0` **én** minstens één pixel binnen canvas valt — allemaal in één code-pad in de renderer; geen apart `visible`-veld in SpriteState.
- **BR-19 Statement-separator `:`.** Meerdere statements op één BASIC-regel worden gescheiden door `:` (dubbele punt). Uitvoering: links naar rechts. `:` binnen een string-literal of een `REM`-commentaar wordt niet als separator behandeld. Bij `IF cond THEN stmt1 : stmt2 : …` horen alle statements aan de THEN-tak (MSX-BASIC-gedrag). Een `ELSE`-tak mag NIET direct worden voorafgegaan door een `:`: `IF c THEN S1 : ELSE S2` is `Syntax error`; schrijf `IF c THEN S1 ELSE S2` (zonder `:` vóór ELSE). Na `ELSE` mogen wel `:`-separated statements volgen: `IF c THEN S1 ELSE T1 : T2` is legaal, met T1 en T2 beide in de ELSE-tak. Een lus die nul keer draait, slaat door tot voorbij zijn `NEXT`; een `NEXT` in een andere `IF`-tak telt daarbij niet mee.
- **BR-32 Joystick via toetsen (slice 12).** `STICK(n)` met n ∈ [0, 2] en `STRIG(n)` met n ∈ [0, 4]; n wordt naar beneden afgerond (zoals bij `CHR$`); buiten bereik → `Illegal function call` (runtime). `STICK(0)` geeft de richting van de op dat moment ingedrukte pijltjes: 0 = geen, 1 = omhoog, met de klok mee tot 8 = linksboven; tegengestelde pijlen heffen elkaar per as op. `STRIG(0)` = −1 zolang spatie ingedrukt is, anders 0. `STICK(1..2)` en `STRIG(1..4)` geven 0 (geen joysticks). Toetsen in een formulierveld of met Ctrl, Alt of Meta tellen niet; focusverlies en het loslaten van Meta wissen alles. Tijdens `RUN` houdt de app de standaardactie van pijlen en spatie tegen. Dit staat los van de `INKEY$`-buffer (BR-28): spatie komt ook daarin, pijlen niet.
- **BR-33 BEEP (slice 12).** `BEEP` zonder argumenten laat één toon horen van 1316 Hz, 100 ms (ADR-0013). Het programma wacht tot de toon klaar is; in directe modus verschijnt `Ok` meteen. Meerdere pieptonen klinken na elkaar. Een break tijdens de toon stopt het wachten; `CONT` gaat verder ná de `BEEP`. Geen uitvoer op het scherm. Zonder werkende audio: geen fout, wel dezelfde wachttijd.
- **BR-34 STOP en CONT (slice 12).** `STOP` in een programma breekt af als BR-13; in directe modus doet het niets. `CONT` (directe modus) hervat bij het eerstvolgende statement, ook midden op een regel of in een `IF`-tak, zonder variabelen, DATA-pointer of scherm te resetten; een break tijdens `INPUT` hervat bij dat `INPUT`. Statements vóór `CONT` op de directe regel worden eerst uitgevoerd; wat erna staat vervalt. `CONT` geeft `Can't continue` als niets onderbroken is, als het programma normaal of met `END` eindigde of door een runtime-fout stopte, als het is gewijzigd sinds de start van de onderbroken `RUN` (regel toegevoegd, vervangen of verwijderd, `NEW`, geslaagde `LOAD`, laden uit het paneel, ook tijdens die run), of als `CONT` in een programmaregel of in een `IF` staat. Variabelen wijzigen, `LIST`, `CLS`, een fout in directe modus en een mislukte `LOAD` veranderen daar niets aan.
- **BR-35 MSX-tekens (slice 12).** Codes 32–126 zijn ASCII; 128–255 volgen de tekenset MSX International (ADR-0014); 0–31 en 127 blijven zoals ze waren. `CHR$`, `ASC` en de bytes van `SPRITE$` gaan via deze tabel. Een teken buiten de tabel geeft bij `ASC` 63. Tekstvergelijking volgt Unicode-volgorde.
- **BR-36 Arrays (slice 13).**
  - **Naam.** Zoals BR-3, met dezelfde suffixen. `A(…)` en `A` zijn verschillende variabelen; `A$(…)` is een stringrij, `A(…)`, `A%(…)`, `A!(…)` en `A#(…)` zijn dezelfde getallenrij. Het type van een element volgt de naam (BR-4).
  - **Afronden.** Grenzen en indices worden afgerond naar het dichtstbijzijnde gehele getal, x,5 naar boven (zoals `Math.round`). Dat is anders dan `INT`: `(1 - .9) * 10` (0,9999999999999998) is index 1.
  - **`DIM`.** `DIM naam(b1[, b2 …])[, naam(…) …]`; de haakjes met minstens één grens zijn verplicht (`DIM A` en `DIM A()` → `Syntax error`). Elke grens is een getalexpressie die uitgevoerd wordt als `DIM` draait; de indices lopen van 0 t/m grens. Grens < 0 of niet eindig → `Illegal function call`; een grens die tot 0 afrondt (−0,5 en hoger) telt als 0. Meer dan 1.000.000 elementen in één rij, of samen meer dan 4.000.000 in alle rijen → `Out of memory`. Beginwaarde 0 of `""`. Het aantal dimensies heeft zelf geen grens. De rijen van één `DIM` ontstaan van links naar rechts; mislukt een latere, dan blijven de eerdere bestaan.
  - **Gebruik.** `naam(i[, j …])` mag overal waar een variabele mag, behalve als `FOR`-teller en in `INPUT`: in uitdrukkingen, links van `=` (ook na `LET`) en als doel van `READ`. Indices zijn getalexpressies (tekst → `Type mismatch`).
  - **Volgorde.** Bij een toekenning eerst de indices van het doel (van links naar rechts), dan de rechterkant; een fout in de index komt dus vóór een fout rechts. Bij `READ` per doel: eerst de indices, dan het volgende `DATA`-item; in `READ I, A(I)` geldt de nieuwe `I`.
  - **Fouten.** Index niet eindig, buiten `0…grens`, of een ander aantal indices dan bij `DIM` → `Subscript out of range`. `DIM` op een rij die al bestaat (ook een automatisch aangemaakte) → `Redimensioned array`.
  - **Automatisch aanmaken.** Eerste gebruik zonder `DIM` maakt de rij aan met grens 10 in elke dimensie, voor het aantal indices dat gebruikt wordt.
  - **Levensduur.** Arrays leven zolang variabelen leven (BR-15, BR-16): ze blijven na het einde van een programma en na `STOP`/`CONT`, en worden gewist door `NEW` en door de start van `RUN`. `LOAD` raakt arrays niet aan, net zo min als variabelen (bestaand gedrag).
  - **`LIST`/`SAVE`.** Geven `DIM`-regels en element-verwijzingen volledig terug, met de naam en het suffix zoals getypt (in hoofdletters), indices en `DIM`-lijst gescheiden door `, ` (BR-17).
- **BR-37 Wiskundefuncties (slice 13).** Hoeken in radialen; rekenen in 64-bits getallen (BR-5, afwijking van MSX-enkelvoudige precisie, zoals BR-11).
  - `EXP(x)` = e^x. Als de uitkomst niet eindig is (x groter dan ca. 709,78) → `Overflow`. Onderloop (x zeer negatief) geeft 0.
  - `LOG(x)` = natuurlijke logaritme; `x ≤ 0` → `Illegal function call`.
  - `SIN(x)`, `COS(x)`, `TAN(x)`, `ATN(x)` (arctangens, uitkomst in −π/2…π/2). `TAN` geeft nabij π/2 een groot getal, geen fout.
  - Een argument dat niet eindig is (`NaN`, ±`Infinity`, bijvoorbeeld uit `1E999`) → `Illegal function call`, voor alle zes.
  - Een tekenreeks als argument → `Type mismatch`; een ander aantal argumenten → `Illegal function call` (zoals de andere functies).
  - De wiskundefuncties van de browser zijn niet overal bit-voor-bit gelijk; de laatste cijfers kunnen tussen browsers verschillen.
- **BR-38 Willekeurige getallen met seed (slice 13).**
  - `RANDOMIZE n` (getalexpressie verplicht) zet de generator in een vaste beginstand die uit `n` volgt. `RND(x)` met `x < 0` doet hetzelfde met `x` en geeft dan het eerste getal van die reeks. `n` of `x` die niet eindig is → `Illegal function call`, ook `NaN` (bijvoorbeeld uit `(-8)^(1/3)`); `-0` telt als 0.
  - Dezelfde seed geeft in dezelfde versie van de app dezelfde reeks; andere seeds geven andere reeksen. De reeks is **niet** dezelfde als op een echte MSX.
  - De getallen liggen strikt tussen 0 en 1 (nooit precies 0), zodat `LOG(RND(1))` geen fout geeft.
  - Zonder `RANDOMIZE` of negatieve `RND` begint de generator bij het laden van de pagina met een willekeurige stand (gedrag van vóór slice 13).
  - `NEW`, `RUN` en `CONT` laten de generator ongemoeid. `RND(0)` geeft, anders dan op een MSX, gewoon het volgende getal.
- **BR-39 THEN/ELSE met regelnummer (slice 15).** `IF cond THEN <regelnr>` en `ELSE <regelnr>` springen naar dat regelnummer, als `GOTO`; het regelnummer volgt de regels van `GOTO` (BR-1; een regel die niet bestaat geeft bij uitvoeren `Undefined line number`). Elke tak mag een regelnummer of statements zijn (`IF c THEN 100 ELSE PRINT "N"`). Na `THEN <regelnr>` mag alleen het einde van de regel of `ELSE` volgen, en na `ELSE <regelnr>` alleen het einde van de regel; al het andere (`THEN 100 : PRINT 1`, `ELSE 200 ELSE 300`, `THEN 100 ELSE` zonder tak) is `Syntax error`. In directe modus doet een genomen `THEN <regelnr>` wat `GOTO` daar doet: `Syntax error`. `LIST` toont de vorm zoals getypt: `THEN 100` blijft `THEN 100` en `THEN GOTO 100` blijft `THEN GOTO 100`.
- **BR-40 DATA zonder aanhalingstekens (slice 15).** Een `DATA`-item is een getal, een tekst tussen aanhalingstekens, of tekst zonder aanhalingstekens. Tekst zonder aanhalingstekens loopt tot de volgende `,` of `:` of het einde van de regel; spaties en tabs vooraan en achteraan vallen weg, spaties binnenin blijven, hoofd- en kleine letters blijven zoals getypt, en sleutelwoorden zijn gewone tekst (`DATA rem,print`). Een item is een getal als het (na wegtrimmen) voldoet aan `/^[+-]?\s*(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/` (de regel van `VAL`, slice 4, aanname 3, met toegestane spaties na het teken zoals tot nu toe); al het andere is tekst, ook `1.2.3`, `-`, `.`, `1E`, `&H10` en `1 2`. Een tekst die in een getalvariabele wordt gelezen geeft `Type mismatch`. Niet-ASCII-tekens zijn toegestaan in `DATA`-tekst (`DATA café`); stuurtekens (code < 32, behalve tab) zijn `Syntax error` in tekst zonder aanhalingstekens (tussen aanhalingstekens zijn ze toegestaan, zoals in een stringliteral). Een `\r` aan het eind van de regel wordt genegeerd, zoals elders in de lexer. Een getal dat niet eindig is (`1E999`) is `Syntax error`. Een leeg item (`DATA 1,,2`), een afsluitende komma, een aanhalingsteken midden in een item zonder aanhalingstekens (`ab"c`) en rommel na een gesloten tekst (`"a"b`) zijn `Syntax error`; een `:` binnen aanhalingstekens hoort bij de tekst. `LIST` en `SAVE` geven een item terug zoals het getypt is, getrimd: een tekst zonder aanhalingstekens blijft zonder, een tekst met aanhalingstekens blijft met (zodat een tekstitem een regel nooit langer maakt en opnieuw intypen altijd kan; een getal wordt zoals altijd in de gewone schrijfwijze teruggegeven, `1E5` wordt `100000`). Een `DATA` in een `IF`-tak wordt, zoals nu, niet verzameld; een `ELSE` achter zo'n `DATA` hoort bij de `DATA`-tekst (zoals op een MSX), dus `IF c THEN DATA 5 ELSE PRINT 1` is geen `IF` met twee takken. *(Aangevuld 2026-12-22 na de code review van slice 15.)*
- **BR-41 DEFINT/DEFSNG/DEFDBL (slice 15).** `DEFINT lijst` (ook `DEFSNG`, `DEFDBL`), waarbij de lijst bestaat uit enkele letters en letterbereiken (`I-N`, `A-H,O-Z`, `X`, `I-I`), wordt geaccepteerd als statement en doet niets, net als de suffixen `%`, `!`, `#` (BR-4). Hoofd- en kleine letters zijn gelijk; `LIST` toont hoofdletters en `, ` tussen de delen (`DEFSNG A-H, O-Z`). Fout (`Syntax error`): geen letters, een bereik dat niet oploopt (`N-I`), een afsluitende komma, een letter met suffix (`A$`), een naam van meer dan één letter (`AB`) en cijfers. `DEFSTR` is gereserveerd, maar niet ondersteund (`Syntax error`), omdat het het type zou veranderen. **Let op:** op een echte MSX kapt `DEFINT` af op gehele getallen (`DEFINT A-Z : X=7/2 : PRINT X` geeft 3); msx-web geeft 3.5. De README en deze regel zeggen dat.
- **BR-42 TAB(n) in PRINT (slice 15).** `TAB(n)` is een `PRINT`-item (naast uitdrukkingen, gescheiden door `;` of `,`) en zet de cursor op kolom `n` (0 is de linkerrand; `PRINT TAB(5);"B"` zet de `B` in kolom 6) door spaties af te drukken. `n` wordt afgerond op een geheel getal (`TAB(2.7)` is `TAB(3)`). Staat de cursor al op of voorbij kolom `n`, dan gebeurt er niets. `n` ligt tussen 0 en de regelbreedte min 1 (39 in `SCREEN 0`, 31 in `SCREEN 1`); daarbuiten `Illegal function call`. Een tekst als argument is `Type mismatch`. `TAB` buiten `PRINT` of als onderdeel van een uitdrukking (`A=TAB(3)`, `PRINT 1+TAB(3)`, `PRINT "A" TAB(3)`) is `Syntax error`. In `SCREEN 2` geeft elke `PRINT` al `Illegal function call` (AC-012.8). De kolom wordt bepaald uit de cursor aan het begin van de `PRINT` plus wat in dezelfde `PRINT` al is afgedrukt; regels die langer zijn dan het scherm breed is (wrap, BR-11) vallen buiten deze regel.
- **BR-43 Import van .BAS-bestanden uit MSX-DOS en Windows (slice 15).** De import (upload, US-009) behandelt `\r\n` en een los `\r` als regeleinde en negeert één afsluitend `\x1A` (het MSX-DOS-eindteken) met eventueel regeleinden erna. Een `\r` komt daardoor nooit in `REM`-tekst, `DATA`-tekst of een stringliteral terecht. Een `\x1A` midden in het bestand, of meer dan één `\x1A` aan het eind, blijft een fout: de melding van een regel zonder regelnummer (`Regel N: ontbreekt regelnummer`). *(Aangevuld 2026-12-22 na de code review van slice 15.)*

## User stories

### US-001 — Directe modus

**Als** gebruiker **wil ik** een BASIC-regel typen en direct uitgevoerd zien **zodat** ik MSX-BASIC kan verkennen en rekenwerk kan doen.

**Acceptance criteria**

- **AC-001.1** — Given een leeg scherm, when ik `PRINT 2+2` + Enter typ, then verschijnt `` ` 4 ` `` op een nieuwe regel.
- **AC-001.2** — Given een leeg scherm, when ik `A = 10` + Enter en daarna `PRINT A*3` + Enter typ, then verschijnt `` ` 30 ` `` op een nieuwe regel.
- **AC-001.3** — Given een leeg scherm, when ik `PRINT "HELLO"` + Enter typ, then verschijnt `` `HELLO` `` (geen leidende/trailing spatie).
- **AC-001.4** — Given een leeg scherm, when ik `PRINT "A" + "B"` + Enter typ, then verschijnt `` `AB` ``.
- **AC-001.5** — Given een leeg scherm, when ik `PRINT 10 \ 3` + Enter typ, then verschijnt `` ` 3 ` ``.
- **AC-001.6** — Given een leeg scherm, when ik `PRINT 10 MOD 3` + Enter typ, then verschijnt `` ` 1 ` ``.
- **AC-001.7** — Given een leeg scherm, when ik `PRINT -3` + Enter typ, then verschijnt `` `-3 ` `` (geen leidende spatie, wél trailing spatie).
- **AC-001.8** — Given een leeg scherm, when ik `PRINT 3.14` + Enter typ, then verschijnt `` ` 3.14 ` ``.
- **AC-001.9** — Given een leeg scherm, when ik `print 2+2` + Enter typ (kleine letters), then verschijnt `` ` 4 ` `` (case-insensitief, BR-17).
- **AC-001.10** — Given een leeg scherm, when ik `PRINT INT(-3.5)` + Enter typ, then verschijnt `` `-4 ` `` (BR-18 floor).
- **AC-001.11** — Given een leeg scherm, when ik `PRRINT 2+2` + Enter typ (onbekende statement in directe modus), then verschijnt `` `Syntax error` `` zonder `in <regelnummer>`-suffix (BR-7); er wordt niets uitgevoerd.

**Edge cases**

- `PRINT 1/0` → `Division by 0` (direct mode, geen `in …`).
- `PRINT A$` zonder eerdere toewijzing → lege regel (string-default is `""`, strings krijgen geen spatie-padding).
- `PRINT A + B$` → `Type mismatch`.
- Enter zonder tekst → cursor op nieuwe regel, geen fout.
- `PRINT` zonder expressie → één lege regel.

### US-002 — Programma invoeren, lijsten, draaien, wissen

**Als** gebruiker **wil ik** een genummerd programma invoeren en dit kunnen runnen, listen en wissen **zodat** ik meerregelige listings kan uitproberen.

**Acceptance criteria**

- **AC-002.1** — Given een leeg programma, when ik `10 PRINT "HI"` + Enter, `20 PRINT 2+2` + Enter, en `RUN` + Enter typ, then verschijnen achtereenvolgens `` `HI` `` en `` ` 4 ` ``.
- **AC-002.2** — Given een programma `10 PRINT "A"`, when ik `10 PRINT "B"` + Enter typ, then `LIST` toont `` `10 PRINT "B"` `` (de regel is vervangen).
- **AC-002.3** — Given een programma `10 PRINT "A"`, when ik `10` + Enter typ (alleen regelnummer), then `LIST` toont niets (regel 10 is verwijderd).
- **AC-002.4** — Given een programma met regels 10, 20, 30, when ik `NEW` + Enter typ, then `LIST` toont niets.
- **AC-002.5** — Given regels 30, 10, 20 (in die invoervolgorde), when ik `LIST` typ, then verschijnen de regels op regelnummer gesorteerd: 10, 20, 30.
- **AC-002.6** — Given een programma `10 A = 5` dat gedraaid is, when ik `NEW` + Enter typ en daarna `PRINT A` + Enter typ, then verschijnt `` ` 0 ` `` (NEW heeft ook variabelen gewist, BR-15).
- **AC-002.7** — Given `10 A = 1 : 20 A = A + 1`, when ik `RUN` + Enter en nogmaals `RUN` + Enter typ en daarna `PRINT A` + Enter typ, then verschijnt `` ` 2 ` `` (RUN resette A naar 0 bij elke draai; na de laatste RUN is A=2, BR-16).
- **AC-002.8** — Given `10 PRINT A` / `20 A = 5`, when twee keer `RUN`, then verschijnt beide keren `` ` 0 ` `` (BR-16). *(Slice 12: AC-002.7 zag niet dat `RUN` de variabelen niet wiste.)*
- **AC-002.9** — Given `10 PRINT "A";` / `20 PRINT "B"`, when `RUN`, then verschijnt `AB` op één regel; `PRINT "A"; : PRINT "B"` in directe modus geeft hetzelfde (BR-11). Een foutmelding of `Break` daarna begint op een nieuwe regel (BR-7). *(Slice 12: herstel.)*
- **AC-002.10** — Given `10 PRINT "ABCDEF";` / `20 PRINT "X","Y"`, when `RUN`, then staat `ABCDEFX` op de regel en `Y` op de tweede tab-kolom (kolom 15 in `SCREEN 0`). *(Slice 12: herstel.)*

**Edge cases**

- Regelnummer 0 is geldig (laagste toegestaan).
- Regelnummer 65530 → `Syntax error`; regel wordt niet toegevoegd.
- `RUN` met leeg programma → cursor naar nieuwe regel, geen fout.
- Source-regel > 255 tekens bij typen → `String too long`.

### US-003 — Besturing

**Als** gebruiker **wil ik** `GOTO`, `IF…THEN(…ELSE)`, `FOR…NEXT`, `GOSUB/RETURN` en `END` kunnen gebruiken **zodat** ik volwaardige listings kan draaien.

**Acceptance criteria**

- **AC-003.1** — Given `10 GOTO 30` / `20 PRINT "SKIP"` / `30 PRINT "OK"`, when `RUN`, then verschijnt `` `OK` `` (niet `SKIP`).
- **AC-003.2** — Given `10 IF 5 > 3 THEN PRINT "YES" ELSE PRINT "NO"`, when `RUN`, then verschijnt `` `YES` ``.
- **AC-003.3** — Given `10 FOR I = 1 TO 3` / `20 PRINT I` / `30 NEXT I`, when `RUN`, then verschijnen achtereenvolgens `` ` 1 ` ``, `` ` 2 ` ``, `` ` 3 ` ``.
- **AC-003.4** — Given `10 FOR I = 10 TO 1 STEP -2` / `20 PRINT I` / `30 NEXT`, when `RUN`, then verschijnen `` ` 10 ` ``, `` ` 8 ` ``, `` ` 6 ` ``, `` ` 4 ` ``, `` ` 2 ` ``.
- **AC-003.5** — Given `10 GOSUB 100` / `20 END` / `100 PRINT "SUB"` / `110 RETURN`, when `RUN`, then verschijnt `` `SUB` `` en het programma stopt daarna zonder extra tekens op het scherm (BR-14).
- **AC-003.6** — Given `10 NEXT I` (zonder voorafgaande `FOR`), when `RUN`, then verschijnt `` `NEXT without FOR in 10` ``.
- **AC-003.7** — Given `10 RETURN` (zonder voorafgaande `GOSUB`), when `RUN`, then verschijnt `` `RETURN without GOSUB in 10` ``.
- **AC-003.8** — Given `10 GOTO 999` zonder regel 999, when `RUN`, then verschijnt `` `Undefined line number in 10` ``.
- **AC-003.9** — Given `10 PRINT "A" : END` / `20 PRINT "B"`, when `RUN`, then verschijnt alleen `` `A` ``; regel 20 wordt niet uitgevoerd. (Hier is `:` een statement-separator binnen regel 10 — zie BR-19; `/` is de AC-notatie voor regel-overgang, zie *Notatie*.)
- **AC-003.10** — Given `10 IF 1 = 1 THEN GOSUB 100 : PRINT "NA"` / `20 END` / `100 RETURN`, when `RUN`, then verschijnt `NA` (BR-19). *(Slice 12: herstel.)*
- **AC-003.11** — Given `10 IF 1 = 1 THEN FOR I = 1 TO 3 : PRINT I : NEXT`, when `RUN`, then verschijnen ` 1 `, ` 2 ` en ` 3 `. *(Slice 12: herstel.)*
- **AC-003.12** — Given `10 FOR I = 1 TO 0` / `20 IF I = 99 THEN NEXT I : PRINT "IN IF"` / `30 PRINT "BODY"` / `40 NEXT I` / `50 PRINT "NA"`, when `RUN`, then verschijnt alleen `NA`. *(Slice 12.)*

**Edge cases**

- FOR-stack met > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- GOSUB-stack met > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- `STEP 0` → oneindige lus; de test stelt vast dat binnen 100 ms minstens 100 iteraties zijn afgerond, en breekt daarna met Esc/`[STOP]`.

### US-004 — INPUT

**Als** gebruiker **wil ik** tijdens `RUN` input kunnen vragen **zodat** een programma met de gebruiker kan communiceren.

**Acceptance criteria**

- **AC-004.1** — Given `10 INPUT A` / `20 PRINT A*2`, when `RUN` + gebruiker typt `7` + Enter, then verschijnt `` ` 14 ` ``.
- **AC-004.2** — Given `10 INPUT "NAAM? ", N$` / `20 PRINT "HI " + N$`, when `RUN` + gebruiker typt `ANN` + Enter, then is de prompt die runtime aan de InputController geeft **exact** `` `NAAM? ` `` (één `?`, géén auto-toevoeging) en verschijnt daarna op een nieuwe regel `` `HI ANN` ``. *(Herzien in slice 6d-r2: de oude formulering liet dubbel-`?` bij `,`-variant open; de runtime voegde altijd `? ` toe, wat MSX1-ontrouw is.)*
- **AC-004.3** — Given `10 INPUT A`, when `RUN` + gebruiker typt `abc` + Enter, then verschijnt `` `?Redo from start` `` (zonder `in <regelnr>`-suffix; zie BR-7 en bijlage B) en de prompt wacht opnieuw.
- **AC-004.6** — Given `10 INPUT "NAAM";N$` / `20 PRINT "HI " + N$`, when `RUN` + gebruiker typt `ANN` + Enter, then is de prompt die runtime geeft **exact** `` `NAAM? ` `` (de runtime voegt `? ` toe omdat `;` als scheidingsteken werd gebruikt) en verschijnt daarna `` `HI ANN` ``. Een programmeur die zelf al `? ` typte (`INPUT "Naam? ";N$`) krijgt letterlijk `` `Naam? ? ` `` — MSX-authentiek (geen normalisatie). *(Toegevoegd in slice 6d-r2.)*
- **AC-004.7** — Given `10 INPUT A` (zonder prompt-string), when `RUN`, then is de prompt **exact** `` `? ` ``. *(Toegevoegd in slice 6d-r2 als regressie-anker; was impliciet, maakt het nu testbaar.)*
- **AC-004.8** — Given `10 INPUT A` / `20 GOTO 20`, when `RUN`, het antwoord is gegeven en daarna `NEW` + Enter wordt getypt, then verschijnt er niets op het scherm en blijft het programma bestaan en draaien: na `INPUT` is de invoer weer die van een lopend programma. *(Slice 12: herstel.)*

**Edge cases**

- Enter zonder tekst bij `INPUT N$` → `N$` wordt `""`.
- Meerdere variabelen in één `INPUT A, B` → gebruiker scheidt met komma; ontbrekende waarden → `?Redo from start`.

### US-005 — DATA / READ / RESTORE

**Als** gebruiker **wil ik** inline data in een programma kunnen opnemen en lezen **zodat** ik lijsten/tabellen in listings kan verwerken.

**Acceptance criteria**

- **AC-005.1** — Given `10 DATA 1,2,3` / `20 READ A,B,C` / `30 PRINT A+B+C`, when `RUN`, then verschijnt `` ` 6 ` ``.
- **AC-005.2** — Given `10 DATA 1` / `20 READ A,B`, when `RUN`, then verschijnt `` `Out of DATA in 20` ``.
- **AC-005.3** — Given `10 DATA 1,2,3` / `20 READ A` / `30 RESTORE` / `40 READ B` / `50 PRINT A;B`, when `RUN`, then verschijnt `` ` 1  1 ` `` (A=1 en B=1 na RESTORE; `;` zet ze direct achter elkaar, elk met leidende én trailing spatie per BR-11).
- **AC-005.4** — Given `10 DATA 1,2` / `20 DATA 3,4` / `30 READ A` / `40 RESTORE 20` / `50 READ B` / `60 PRINT A;B`, when `RUN`, then verschijnt `` ` 1  3 ` ``.
- **AC-005.5** — Given `10 DATA "HELLO"` / `20 READ A`, when `RUN`, then verschijnt `` `Type mismatch in 20` ``.

### US-006 — Scherm & kleur

**Als** gebruiker **wil ik** het scherm kunnen wissen, de cursor positioneren en kleuren zetten **zodat** mijn listings eruit zien zoals op een echte MSX.

**Acceptance criteria**

- **AC-006.1** — Given willekeurige inhoud op het scherm, when ik `CLS` + Enter typ, then is het scherm leeg en staat de cursor op (1, 1).
- **AC-006.2** — Given een leeg scherm (`SCREEN 0`), when ik `LOCATE 10, 5` + Enter en `PRINT "X"` + Enter typ, then verschijnt `X` op kolom 10, rij 5.
- **AC-006.3** — Given een leeg scherm, when ik `COLOR 15, 4` + Enter en `PRINT "A"` + Enter typ, then heeft de cel die `A` bevat de DOM-attributen `data-fg="15"` en `data-bg="4"`.
- **AC-006.4** — Given `SCREEN 0`, when ik `SCREEN 1` + Enter typ, then wordt het grid 32×24 en wordt het scherm gewist.
- **AC-006.5** — Given `SCREEN 0` (40×24), when ik `LOCATE 41, 1` + Enter typ (net buiten de breedte), then verschijnt `` `Illegal function call` ``.
- **AC-006.6** — Given `SCREEN 1` (32×24), when ik `LOCATE 33, 1` + Enter typ (net buiten de breedte), then verschijnt `` `Illegal function call` ``.
- **AC-006.7** — Given een leeg scherm, when ik `LOCATE 0, 0` + Enter typ, then verschijnt `` `Illegal function call` `` (1-based).
- **AC-006.8** — Given een leeg scherm, when ik `COLOR 16` + Enter typ, then verschijnt `` `Illegal function call` ``.
- **AC-006.9** — Given een leeg scherm, when ik `SCREEN 3` + Enter typ, then verschijnt `` `Illegal function call` `` (fase 1 ondersteunt alleen SCREEN 0, 1, 2). *(Oorspronkelijk gold dit voor `SCREEN 2`; sinds US-012 is SCREEN 2 geldig.)*

**Edge cases**

- `COLOR` zonder argumenten → huidig fg/bg blijven ongewijzigd; geen fout.
- Scrollen op de onderste rij wist de bovenste rij, cursor blijft op laatste rij.

### US-007 — Datarecorder: SAVE/LOAD via BASIC

**Als** gebruiker **wil ik** mijn programma op de virtuele datarecorder kunnen bewaren en teruglezen **zodat** ik mijn werk niet kwijtraak en listings kan delen.

**Acceptance criteria**

- **AC-007.1** — Given een programma `10 PRINT "A"`, when ik `SAVE "CAS:DEMO"` + Enter typ, then verschijnt `` `Ok` `` en staat `DEMO` in het datarecorderpaneel met de datum/tijd van opslaan. *(Aanname: `Ok` is de bevestigings-prompt; zie open vragen.)*
- **AC-007.2** — Given een bewaard programma `DEMO`, when ik `NEW` + Enter en `LOAD "CAS:DEMO"` + Enter typ, then toont `LIST` dezelfde regels als vóór `NEW`.
- **AC-007.3** — Given een programma, when ik `CSAVE "X"` + Enter typ, then is het effect identiek aan `SAVE "CAS:X"`.
- **AC-007.4** — Given een programma op band onder naam `X`, when ik `CLOAD "X"` + Enter typ, then is het effect identiek aan `LOAD "CAS:X"`.
- **AC-007.5** — Given een leeg programma, when ik `LOAD "CAS:NOPE"` + Enter typ (`NOPE` is 1–6 tekens maar niet bewaard op band), then verschijnt `` `Device I/O error` ``. *Correctie: concept-r1 gebruikte `"CAS:ONBEKEND"` (8 tekens); dat botste met BR-12 (`{1,6}`). Gefikst in slice 6a.*
- **AC-007.6** — Given een bewaard programma `DEMO` met inhoud A, en een huidig programma met inhoud B, when ik `SAVE "CAS:DEMO"` + Enter typ, then overschrijft het zonder waarschuwing; `LOAD "CAS:DEMO"` levert daarna inhoud B.
- **AC-007.7** — Given een programma, when ik `SAVE "DEMO"` + Enter typ (zonder `CAS:`-prefix), then is het effect identiek aan `SAVE "CAS:DEMO"`.

**Edge cases**

- Naam met ongeldig teken (bijv. `"CAS:my prog"`) → `Illegal function call`; niets wordt bewaard.
- Naam langer dan 6 tekens → `Illegal function call`.
- `localStorage` quota vol → `Device I/O error` (zie BR-12).

### US-008 — Datarecorderpaneel (UI)

**Als** gebruiker **wil ik** een zichtbare lijst van bewaarde listings kunnen openen en daaruit laden of verwijderen **zodat** ik niet elke naam hoef te onthouden.

**Acceptance criteria**

- **AC-008.1** — Given minstens één bewaard programma, when ik het datarecorderpaneel open, then zie ik een lijst met per item: naam, datum, grootte in bytes.
- **AC-008.2** — Given een lijstitem `DEMO`, when ik erop klik, then is het effect identiek aan `LOAD "CAS:DEMO"` (inclusief dezelfde foutmeldingen in randgevallen).
- **AC-008.3** — Given een lijstitem `DEMO`, when ik op het verwijder-icoon klik en bevestig, then verdwijnt `DEMO` uit het paneel én uit `localStorage` (`LOAD "CAS:DEMO"` → `Device I/O error`).
- **AC-008.4** — Given een leeg paneel, when ik het open, then zie ik een expliciete "geen listings opgeslagen"-melding, niet een leeg vlak. *(De exacte tekst wordt in het slice-doc van de datarecorder-slice vastgelegd.)*

### US-009 — Import/export `.BAS`

**Als** gebruiker **wil ik** listings als `.BAS`-tekstbestand kunnen downloaden en uploaden **zodat** ik ze buiten de browser kan bewaren en kan delen.

**Acceptance criteria**

- **AC-009.1** — Given een `.BAS`-tekstbestand met inhoud:

  ```
  10 PRINT "A"
  20 PRINT "B"
  ```

  when ik het upload, then wordt het zichtbaar als actief programma (`LIST` toont beide regels) en is `RUN` mogelijk.
- **AC-009.2** — Given een actief programma, when ik "download als .BAS" klik, then krijg ik een tekstbestand terug waarvan de inhoud gelijk is aan `programToSource(program) + '\n'` (regelnummer + spatie + source, `\n`-separated, mét afsluitende `\n`). Filename = `<lastProgramName || 'UNTITLED'>.BAS`. *(Geherformuleerd in slice 6c-r2: "exact `LIST`-output" was dubbelzinnig; `programToSource` is normatief in `src/interpreter/tape-ops.ts`.)*
- **AC-009.3** — Given een `.BAS`-bestand > 64 KB (65_536 bytes UTF-8), when ik upload, then toont de UI exact `"Bestand te groot (maximaal 64 KB)."` en wordt niets ingeladen; het actieve programma blijft ongewijzigd.
- **AC-009.4** — Given een `.BAS`-bestand met een regel langer dan 255 tekens (code-points), when ik upload, then toont de UI exact `"Regel <N>: te lang (maximaal 255 tekens). Niets geladen."` waarbij `<N>` het 1-based bestandsregelnummer is (lege regels meegeteld), en wordt niets ingeladen (alles-of-niets).
- **AC-009.5** — Given een `.BAS`-bestand dat leeg is of uitsluitend whitespace/lege regels bevat, when ik upload, then toont de UI exact `"Bestand bevat geen BASIC-regels."` en blijft het actieve programma **onaangeroerd**. *(Toegevoegd in slice 6c-r2 na spec-review B3: voorkomt stilzwijgende `program.clear()` op een mis-geselecteerd bestand.)*
- *Slice 15:* regeleinden `\r\n` en `\r` en een afsluitende `\x1A` volgen BR-43 (AC-023.25 en AC-023.26).

### US-010 — Foutmeldingen in MSX-stijl, functies, break

**Als** gebruiker **wil ik** foutmeldingen in de vertrouwde MSX-vorm zien, de minimale BASIC-functies kunnen gebruiken, en een lopend programma kunnen breken **zodat** het echt als een MSX voelt.

**Acceptance criteria**

- **AC-010.1** — Given een lopend programma dat een fout triggert, when de fout optreedt op regel 20, then verschijnt exact `` `<Foutmelding> in 20` `` op een nieuwe regel en stopt `RUN`.
- **AC-010.2** — Given direct mode, when een fout optreedt bij het typen (`PRINT A + B$`), then verschijnt exact `` `<Foutmelding>` `` zonder `in …`.
- **AC-010.3** — Given direct mode, when ik een nieuwe regel met syntax-fout invoer, then verschijnt `` `Syntax error` `` en wordt de regel niet aan het programma toegevoegd.
- **AC-010.4** — Given `RUN` in gang, when ik op `[STOP]` klik of `Esc` druk, then verschijnt `` `Break in <regelnummer>` `` en stopt het programma; `LIST` toont het programma nog steeds.
- **AC-010.5** — Given een leeg scherm, when ik `PRINT 1 <> 2` + Enter typ, then verschijnt `` `-1 ` `` (TRUE, BR-5).
- **AC-010.6** — Given een leeg scherm, when ik `PRINT 1 = 2` + Enter typ, then verschijnt `` ` 0 ` `` (FALSE).
- **AC-010.7** — Given een leeg scherm, when ik `PRINT LEN("MSX")` + Enter typ, then verschijnt `` ` 3 ` ``.
- **AC-010.8** — Given een leeg scherm, when ik `PRINT LEFT$("HELLO", 2)` + Enter typ, then verschijnt `` `HE` ``.
- **AC-010.9** — Given een leeg scherm, when ik `PRINT RIGHT$("HELLO", 2)` + Enter typ, then verschijnt `` `LO` ``.
- **AC-010.10** — Given een leeg scherm, when ik `PRINT MID$("HELLO", 2, 3)` + Enter typ, then verschijnt `` `ELL` ``.
- **AC-010.11** — Given een leeg scherm, when ik `PRINT CHR$(65)` + Enter typ, then verschijnt `` `A` ``.
- **AC-010.12** — Given een leeg scherm, when ik `PRINT ASC("A")` + Enter typ, then verschijnt `` ` 65 ` ``.
- **AC-010.13** — Given een leeg scherm, when ik `PRINT STR$(42)` + Enter typ, then verschijnt `` ` 42` `` (STR$ geeft de PRINT-vorm terug incl. leidende spatie, maar zonder trailing spatie; het is een string, en strings krijgen van PRINT geen extra padding).
- **AC-010.14** — Given een leeg scherm, when ik `PRINT VAL("3.14")` + Enter typ, then verschijnt `` ` 3.14 ` ``.
- **AC-010.15** — Given een leeg scherm, when ik `PRINT ABS(-7)` + Enter typ, then verschijnt `` ` 7 ` ``.
- **AC-010.16** — Given een leeg scherm, when ik `PRINT SGN(-2)` + Enter typ, then verschijnt `` `-1 ` ``.
- **AC-010.17** — Given een leeg scherm, when ik `PRINT SQR(9)` + Enter typ, then verschijnt `` ` 3 ` ``.
- **AC-010.18** — Given een leeg scherm, when ik `PRINT SQR(-1)` + Enter typ, then verschijnt `` `Illegal function call` ``.
- **AC-010.19** — Given een leeg scherm, when ik drie keer `PRINT RND(1)` + Enter typ, then verschijnen drie getallen in `[0, 1)`, waarvan minstens twee verschillen *(voorkomt theoretische flakiness als twee samples toevallig gelijk zijn; de spec legt niet vast welke getallen exact — alleen range + distinctness).*

### US-011 — Voorbeeld-listings op de datarecorder

**Als** gebruiker **wil ik** bij het openen van de app een aantal voorgeladen voorbeeld-listings zien én kunnen doorzoeken **zodat** ik meteen iets kan proberen zonder eerst zelf code te typen. Direct gevolg van `[00-product.md In scope]`: "kleine datarecorder met voorbeeld-listings, doorzoekbaar via het datarecorder-paneel".

**Acceptance criteria**

- **AC-011.1** — Given een eerste bezoek (lege `localStorage`), when ik het datarecorderpaneel open, then zie ik minstens drie voorbeeld-listings met herkenbare namen (bijv. `HELLO`, `GUESS`, `COUNT`), elk met de aanduiding dat het een voorbeeld-listing is.
- **AC-011.2** — Given een voorbeeld-listing `HELLO`, when ik erop klik, then is het effect identiek aan `LOAD "CAS:HELLO"` (AC-008.2) en toont `LIST` de regels.
- **AC-011.3** — Given het datarecorderpaneel met voorbeeld- en bewaarde listings, when ik in het zoekveld `he` typ, then worden alleen listings getoond waarvan de naam `he` bevat (case-insensitief, BR-17).
- **AC-011.4** — Given een voorbeeld-listing, when ik op het verwijder-icoon klik, then weigert het paneel verwijderen met een expliciete UI-melding (voorbeeld-listings zijn read-only). *(Exacte UI-tekst in het slice-doc van de voorbeeld-listings-slice.)*
- **AC-011.5** — Elk voorbeeld-listing heeft in zijn metadata een `bron`- en `licentie`-veld (bijv. `"eigen werk / public domain"`); het paneel toont deze via een info-icoon of hover.

**Edge cases**

- Voorbeeld-listing en bewaarde listing met dezelfde naam → paneel toont beide, met visuele scheiding ("voorbeelden" vs. "mijn listings") of een suffix (`HELLO (voorbeeld)`).
- Leeg zoekveld → toont alle listings.
- Toekomstige configuratie zonder voorbeeld-listings → paneel toont alleen bewaarde listings zonder aparte "voorbeelden"-sectie.

### US-012 — SCREEN 2 bitmap + grafische primitieven

**Als** gebruiker **wil ik** kunnen schakelen naar grafiekmode (SCREEN 2) en lijnen, punten, cirkels en gevulde vlakken kunnen tekenen **zodat** ik MSX-achtige graphics kan maken. Direct gevolg van `[00-product.md In scope]` (uitbreiding 2026-12-15).

**Acceptance criteria**

- **AC-012.1** — Given `10 SCREEN 2` / `20 PSET (128, 96), 15`, when `RUN`, then verschijnt een wit pixel midden op het 256×192-bitmap-canvas.
- **AC-012.2** — Given `10 SCREEN 2` / `20 LINE (0, 0)-(255, 191), 5`, when `RUN`, then verschijnt een lichtblauwe diagonaal van linksboven naar rechtsonder.
- **AC-012.3** — Given `10 SCREEN 2` / `20 CIRCLE (128, 96), 50, 8`, when `RUN`, then verschijnt een rode cirkel-omtrek met straal 50 om (128,96).
- **AC-012.4** — Given `10 SCREEN 2` / `20 LINE (0,0)-(50,50), 8, B` / `30 PAINT (25, 25), 8`, when `RUN`, then is het rechthoekige vlak gevuld met rood.
- **AC-012.5** — Given `10 SCREEN 2` / `20 PSET (100, 100), 15` / `30 PRESET (100, 100)`, when `RUN`, then is er geen zichtbaar pixel op (100,100) (teruggezet naar achtergrondkleur).
- **AC-012.6** — Given een actief `SCREEN 2`-programma, when `SCREEN 0` wordt uitgevoerd, then is het tekst-grid weer zichtbaar en de bitmap verborgen (geen residu).
- **AC-012.7** — Given `PSET (300, 100), 15` (x buiten grenzen), when `RUN` in SCREEN 2, then wordt het pixel genegeerd (geen fout). *(Exact gedrag per BR-27.)*
- **AC-012.8** — Given `10 SCREEN 2` / `20 PRINT "A"`, when `RUN`, then verschijnt `` `Illegal function call in 20` `` (PRINT in SCREEN 2 is niet ondersteund in deze fase; zie slice-doc 08 aanname 6).
- **AC-012.9** — Given `10 SCREEN 2` / `20 PSET (10, 10), 15`, when `RUN`, then blijft het grafische beeld staan; when daarna `R` wordt getypt, then staat het scherm in `SCREEN 0` met `Ok` en de `R` op de regel eronder (BR-21). *(Slice 12: herstel; de REPL was onbruikbaar.)*
- **AC-012.10** — Given een `SCREEN 2`-tekening na afloop van een programma, when een voorbeeld-listing uit het datarecorderpaneel wordt geladen, then staat het scherm in `SCREEN 0` met `Ok`. *(Slice 12.)*
- **AC-012.11** — Given dezelfde tekening, when een ingedrukt gehouden toets herhaalt, then blijft het beeld staan. *(Slice 12.)*

**Edge cases**

- `LINE (x1,y1)-(x2,y2), kleur` zonder `B` of `BF` → gewone lijn.
- `LINE ...-..., kleur, B` → rechthoek-omtrek; `, BF` → gevuld rechthoek.
- `PAINT (x,y), kleur` zonder begrensde omtrek → vult tot aan rand van canvas (acceptabel voor slice 8).
- `CIRCLE` zonder kleur → gebruikt default-kleur (uit SCREEN 2 COLOR-state).
- `SCREEN 2` zonder eerst `CLS` → canvas wordt eerst gewist (zwart).

### US-013 — Non-blocking toets-polling met INKEY$

**Als** gebruiker **wil ik** tijdens `RUN` kunnen zien welke toets de speler indrukt zonder dat het programma stopt, **zodat** ik games kan maken.

**Acceptance criteria**

- **AC-013.1** — Given `10 A$ = INKEY$` / `20 PRINT A$` / `30 GOTO 10`, when `RUN` en gebruiker drukt `X`, then verschijnt `X` op het scherm (en blijft INKEY$ vervolgens `""` tot volgende toets).
- **AC-013.2** — Given `10 A$ = INKEY$` / `20 IF A$ = "" THEN GOTO 10` / `30 PRINT "GOT: " + A$`, when `RUN` zonder toets, then blijft het programma in de loop zonder hang; een synthetische `keydown`-event wordt binnen 100 ms zichtbaar in `INKEY$` (meetbaar via bestaande scheduler-yield elke 1000 statements, zie BR-28); zodra toets gedrukt, breekt de loop uit naar regel 30.
- **AC-013.3** — Given twee toetsen snel na elkaar (X en Y) en de game leest INKEY$ één keer tussendoor, then overschrijft Y de buffer en geeft de volgende INKEY$-call `Y`; de eerste (X) is **verloren** want de buffer is 1 teken diep (zie BR-28; dit is bewust simpeler dan MSX1's 7-char-buffer, zie slice-doc 08 aanname 1).
- **AC-013.4** — Given `10 A$ = INKEY$` / `20 IF A$ = "" THEN GOTO 10` / `30 PRINT ASC(A$)`, when `RUN` en daarna Enter, then verschijnt `` ` 13 ` `` (BR-28). De Enter waarmee `RUN` is gestart en een ongelezen toets van een vorige `RUN` komen niet in de buffer. *(Slice 12: was in BR-28 beloofd, werkte niet.)*
- **AC-013.5** — Given `10 INPUT A$` / `20 PRINT "[" + INKEY$ + "]"`, when `RUN` + `ab` + Enter via de toetslistener van de app, then verschijnt `` `[]` `` (toetsen die aan `INPUT` zijn besteed komen niet in de buffer). *(Slice 12.)*

**Edge cases**

- Geen toets ingedrukt → `INKEY$` = `""`.
- Esc tijdens RUN → nog steeds breek (US-010 AC-010.4); INKEY$ ziet Esc niet.
- Toetsen die geen printable char leveren (Shift, Ctrl alleen) → `INKEY$` = `""`.

### US-014 — RACE-voorbeeldlisting

**Als** gebruiker **wil ik** een werkend voorbeeld-spelletje in de datarecorder zien **zodat** ik meteen kan zien wat de nieuwe graphics + input doen. Direct gevolg van US-012 + US-013.

**Acceptance criteria**

- **AC-014.1** — De voorbeeld-listing `RACE` staat in de datarecorder (bron: "eigen werk", licentie: "public domain").
- **AC-014.2** — `LOAD "CAS:RACE"` + `RUN` start een simpele race: twee balken bewegen van links naar rechts op SCREEN 2; drukken op een toets (bv. `Z` voor speler-1) versnelt die speler met één stap; wie eerst rechterrand bereikt wint en zijn naam/kleur wordt getoond.
- **AC-014.3** — `RACE` parset en draait zonder fout (regressietest, hergebruikt infrastructuur van [regressietest in examples-source.spec](../tests/storage/examples-source.spec.ts)).

**Niet in scope van US-014**

- Fancy graphics (geen sprites, geen scrolling achtergrond).
- Geluid.
- Hoogscores of persistente state.

### US-015 — Sprites (SPRITE$ + PUT SPRITE)

**Als** gebruiker **wil ik** op SCREEN 2 kleine bewegende figuren kunnen definiëren en plaatsen **zodat** ik games met herkenbare karakters kan maken.

**Acceptance criteria**

- **AC-015.1** — Given `10 SCREEN 2` / `20 SPRITE$(0) = CHR$(255)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(255)` / `30 PUT SPRITE 0, (120, 90), 15, 0`, when `RUN`, then verschijnt een 8×8 wit vierkant-omtrek op (120,90).
- **AC-015.2** — Given `10 SCREEN 2` / `20 SPRITE$(0) = "ABCDEFG"` (7 bytes), when `RUN`, then verschijnt `` `Illegal function call in 20` `` (BR-29: lengte moet 0, 8 of 32 zijn; runtime-check).
- **AC-015.3** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(32, CHR$(255))` / `30 PUT SPRITE 0, (100, 100), 10, 0`, when `RUN`, then verschijnt een gele 16×16 gevulde blok.
- **AC-015.4** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (50, 50), 15, 0` / `40 PUT SPRITE 0, (150, 50), 15, 0`, when `RUN`, then staat sprite 0 na afloop op (150,50) en niet op (50,50) — PUT SPRITE verplaatst dezelfde sprite.
- **AC-015.5** — Given een getekende sprite, when `PUT SPRITE 0, (100, 200), 15, 0`, then is sprite 0 niet zichtbaar (alle pixels geclipt).
- **AC-015.6** — Given een getekende sprite, when `PUT SPRITE 0, (100, 100), 0, 0`, then is sprite 0 onzichtbaar (kleur 0 = transparent).
- **AC-015.7** — Given `10 SCREEN 2` / `20 PUT SPRITE 16, (100, 100), 15, 0`, when `RUN`, then verschijnt `` `Illegal function call in 20` ``.
- **AC-015.8** — Given `10 PUT SPRITE 0, (100, 100), 15, 0` (program-mode, startmode SCREEN 0), when `RUN`, then verschijnt `` `Illegal function call in 10` ``.
- **AC-015.9** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (-5, 100), 15, 0`, when `RUN`, then wordt alleen de zichtbare rechterkant getekend (per-pixel-clipping).
- **AC-015.10** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (50, 50), 15, 0` / `40 PUT SPRITE 1, (54, 50), 11, 0`, when `RUN`, then overlapt sprite 1 (lichtblauw) met sprite 0 (wit) rechts; in de overlap-zone is sprite 0 bovenaan (lagere index = voorgrond).
- **AC-015.11** — Given een actief `SCREEN 2` met geplaatste sprites + patterns, when `SCREEN 0` wordt uitgevoerd, then zijn alle sprite-slots gereset en alle pattern-slots naar `""`.
- **AC-015.11b** — Given een actief `SCREEN 2` met geplaatste sprites + patterns, when `SCREEN 2` opnieuw wordt uitgevoerd, then idem (BR-21-clausule).
- **AC-015.12** — Given een programma dat sprite 0 toont en daarna met `PUT SPRITE 0, (x,y), 0, 0` leegt, when `RUN`, then was sprite 0 kort zichtbaar en daarna niet meer.
- **AC-015.13** — Given `10 SCREEN 2` / `20 SPRITE$(16) = STRING$(8, CHR$(255))`, when `RUN`, then verschijnt `` `Illegal function call in 20` `` (pattern-index buiten [0,15]; runtime-check).
- **AC-015.14** — Given een leeg scherm (direct-mode, SCREEN 0), when ik `PUT SPRITE 0, (100, 100), 15, 0` + Enter typ, then verschijnt `` `Illegal function call` `` zonder `in <regelnummer>`-suffix (BR-7).
- **AC-015.15** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (100, 100), 15, 0` / `40 SPRITE$(0) = ""`, when `RUN`, then is sprite 0 onzichtbaar na regel 40 (lazy pattern-lookup, BR-31).

**Edge cases**

- Pattern-nummer p in PUT SPRITE verwijst naar een pattern dat (nog) niet gedefinieerd is → sprite is gewoon onzichtbaar (geen fout).
- Sprite-slot n in PUT SPRITE wordt niet eerst "gereserveerd"; alleen PUT SPRITE kan een slot vullen.
- Twee sprites op exact dezelfde positie en pattern: beide gerenderd; lagere index bovenop.
- Float x of y: `INT()`-afgerond.

**Niet in scope van US-015**

- `ON SPRITE GOSUB` / `SPRITE ON/OFF` (collision-interrupts).
- MAGnify (SPRITE 2, SPRITE 3; 32×32).
- Sprite-color-per-row (MSX2 VDP-trucje).
- 4-sprites-per-scanline-limiet (MSX1 VDP-constraint).

### US-016 — Cursortoetsen en spatie als joystick

**Als** speler **wil ik** dat een programma ziet welke pijltjes en spatie ik ingedrukt houd **zodat** besturing werkt zoals op een MSX. *(Slice 12, BR-32.)*

**Acceptance criteria**

- **AC-016.1** — Given geen toets ingedrukt en `10 print stick(0); strig(0)`, when `RUN`, then verschijnt `` ` 0  0 ` ``.
- **AC-016.2** — Given één pijl ingedrukt gehouden, when `STICK(0)` wordt gelezen, then omhoog = 1, rechts = 3, omlaag = 5, links = 7.
- **AC-016.3** — Given twee pijlen ingedrukt, then omhoog+rechts = 2, rechts+omlaag = 4, omlaag+links = 6, links+omhoog = 8.
- **AC-016.4** — Given links en rechts samen, then `STICK(0)` = 0; links, rechts en omhoog samen → 1.
- **AC-016.5** — Given een pijl of spatie ingedrukt, when de toets wordt losgelaten, het venster de focus verliest of Cmd/Meta wordt losgelaten, then geven `STICK(0)` en `STRIG(0)` daarna 0.
- **AC-016.6** — Given spatie ingedrukt gehouden, when `PRINT STRIG(0)`, then `` `-1 ` ``; na loslaten `` ` 0 ` ``.
- **AC-016.7** — Given `10 PRINT STICK(1); STICK(2); STRIG(1); STRIG(4)`, when `RUN`, then `` ` 0  0  0  0 ` ``. `STICK(3)`, `STICK(-1)` en `STRIG(5)` → `Illegal function call`; `STICK("A")` → `Type mismatch`.
- **AC-016.8** — Given een lopend programma `10 IF STICK(0) <> 7 THEN GOTO 10`, when pijl-links wordt ingedrukt, then stopt het programma en is de standaardactie van de toets tegengehouden (`preventDefault`, ook voor spatie, op `keydown` en `keyup`). In het zoekveld of met Ctrl, Alt of Meta gebeurt dat niet en verandert de toets `STICK(0)` en `STRIG(0)` niet; een `keyup` wordt altijd verwerkt.

**Niet in scope van US-016**

- Echte joysticks, `ON STRIG GOSUB`, `STRIG ON/OFF`.

### US-017 — BEEP

**Als** programmeur **wil ik** een piep kunnen laten horen **zodat** een programma de speler kan waarschuwen. *(Slice 12, BR-33.)*

**Acceptance criteria**

- **AC-017.1** — Given directe modus, when `BEEP`, then klinkt precies één toon en verschijnt `Ok` zonder andere uitvoer.
- **AC-017.2** — Given `10 BEEP : PRINT "A"`, when `RUN`, then verschijnt `A` pas nadat de toon klaar is.
- **AC-017.3** — Given `10 FOR I = 1 TO 3` / `20 BEEP` / `30 NEXT`, when `RUN`, then klinken drie tonen, elke volgende pas na het einde van de vorige.
- **AC-017.4** — Given `10 BEEP : PRINT "A"` en het programma wacht op de toon, when Esc, then `Break in 10`; when daarna `CONT`, then verschijnt `A` zonder tweede toon.
- **AC-017.5** — Given directe modus, when `BEEP 1`, then `Syntax error`.
- **AC-017.6** — Given een browser zonder werkende audio, when `10 BEEP : PRINT "A"` en `RUN`, then geen foutmelding en `A` verschijnt na 100 ms.
- **AC-017.7** — Given `10 if 1 then beep`, when `LIST`, then `` `10 IF 1 THEN BEEP` `` en `RUN` geeft één toon.
- **AC-017.8** — Given een nep-`AudioContext`, when twee keer direct na elkaar gepiept wordt, then worden twee blokgolven van 1316 Hz en 100 ms ingepland, de tweede na de eerste.

### US-018 — STOP en CONT

**Als** programmeur **wil ik** een programma onderbreken, waarden bekijken en doorgaan **zodat** ik fouten kan zoeken. *(Slice 12, BR-13, BR-34.)*

**Acceptance criteria**

- **AC-018.1** — Given `10 PRINT "A"` / `20 STOP` / `30 PRINT "B"`, when `RUN`, then verschijnen `A`, `Break in 20` en `Ok`; `B` niet.
- **AC-018.2** — Given de toestand na AC-018.1, when `CONT`, then verschijnen `B` en `Ok`.
- **AC-018.3** — Given `10 DATA 1,2` / `20 READ A : STOP` / `30 READ B : PRINT A; B`, when `RUN`, dan in directe modus `A = 5`, dan `CONT`, then `` ` 5  2 ` `` (variabelen en DATA-pointer blijven; variabelen zijn aanpasbaar).
- **AC-018.4** — Given `10 FOR I = 1 TO 3` / `20 GOSUB 100` / `30 NEXT` / `40 END` / `100 PRINT I : STOP : RETURN`, when `RUN` en drie keer `CONT`, then verschijnen achtereenvolgens ` 1 `, ` 2 ` en ` 3 `, elk gevolgd door `Break in 100`; de derde `CONT` geeft alleen `Ok`.
- **AC-018.5** — Given `10 FOR I = 1 TO 50` / `20 GOSUB 100` / `30 NEXT` / `40 GOTO 60` / `50 N = 0` / `60 FOR J = 1 TO 0` / `70 N = 0` / `80 NEXT` / `90 IF I > 0 THEN GOTO 95` / `92 N = 0` / `95 PRINT I; N` / `99 END` / `100 N = N + 1 : RETURN`, when het na een willekeurig statement wordt gebroken (test: `stepsPerYield: 1`, elk breekpunt) en met `CONT` hervat, then is de eindregel steeds `` ` 51  50 ` `` (geen sprong overgeslagen of herhaald).
- **AC-018.6** — Given `10 INPUT A` / `20 PRINT A`, when `RUN` + Esc bij de prompt, then staat `Break in 10` op een nieuwe regel (BR-7), niet achter de prompt; when daarna `CONT`, then verschijnt `? ` opnieuw; `7` + Enter → `` ` 7 ` ``.
- **AC-018.7** — Given een vers geladen pagina, when `CONT`, then `Can't continue`.
- **AC-018.8** — Given een programma met `10 STOP`, gevolgd door (a) `20 A = 1`, (b) `20 END` of (c) `20 A = 1/0`, when `RUN`, `CONT` en nogmaals `CONT`, then geeft de laatste `CONT` `Can't continue`.
- **AC-018.9** — Given een onderbroken programma, when een regel wordt toegevoegd, vervangen of verwijderd, of `NEW`, een geslaagde `LOAD` of laden uit het paneel, then geeft `CONT` `Can't continue`. Na `LIST`, `PRINT`, een toekenning, een fout in directe modus of een mislukte `LOAD` werkt `CONT` nog wel.
- **AC-018.10** — Given `10 CONT`, when `RUN`, then `Can't continue in 10`. Given een onderbroken programma, when `IF 1 THEN CONT` in directe modus, then `Can't continue`.
- **AC-018.11** — Given een onderbroken programma, when `STOP` in directe modus, then alleen `Ok`, en `CONT` werkt daarna nog.
- **AC-018.12** — Given `10 PRINT A` / `20 A = 5 : STOP`, when `RUN` en nogmaals `RUN`, then verschijnt beide keren `` ` 0 ` `` (RUN begint opnieuw, BR-16).
- **AC-018.13** — Given `10 SCREEN 2` / `20 STOP`, when `RUN`, then staat het scherm in `SCREEN 0` en is `Break in 20` zichtbaar. Hetzelfde bij `20 A = 1/0` (`Division by 0 in 20`) en bij Esc.
- **AC-018.14** — Given `10 IF 1 = 1 THEN STOP : PRINT "X"` / `20 PRINT "Y"`, when `RUN` en `CONT`, then verschijnen `X` en daarna `Y`.
- **AC-018.15** — Given `10 INPUT A` dat op invoer wacht, when een voorbeeld uit het paneel wordt geladen, daarna Esc en `CONT`, then `Can't continue`.
- **AC-018.16** — Given `10 STOP` / `20 PRINT A`, when `RUN` en dan `A = 5 : CONT`, then `` ` 5 ` ``.
- **AC-018.17** — Given `10 IF 1 = 1 THEN INPUT A : PRINT A`, when `RUN`, Esc, `CONT` en `7` + Enter, then verschijnt eerst opnieuw `? ` en daarna `` ` 7 ` ``.

### US-019 — MSX-tekens 128–255

**Als** programmeur **wil ik** met `CHR$` de MSX-tekens kunnen gebruiken **zodat** oude listings hun blokken en accenten tonen. *(Slice 12, BR-35.)*

**Acceptance criteria**

- **AC-019.1** — Given directe modus, when `PRINT CHR$(219)`, then verschijnt `█` (U+2588).
- **AC-019.2** — Given directe modus, when `PRINT CHR$(130); CHR$(144)`, then `éÉ`.
- **AC-019.3** — Given alle n van 0 tot en met 255, then is `ASC(CHR$(n)) = n` en `LEN(CHR$(n)) = 1`. *(Regressiebewaking: slaagt nu al.)*
- **AC-019.4** — Given directe modus, then `PRINT ASC("é")` → `` ` 130 ` `` en `PRINT ASC("€")` → `` ` 63 ` ``.
- **AC-019.5** — Given `10 PRINT "café"`, when `SAVE`, `NEW`, `LOAD` en `RUN`, then verschijnt `café`. *(Regressiebewaking.)*
- **AC-019.6** — Given `SCREEN 2` en `SPRITE$(0)` opgebouwd uit acht `CHR$`-waarden waaronder 129, 195, 219 en 255, then zijn de patroonbytes precies die waarden. *(Regressiebewaking: de tabel mag de sprites niet veranderen.)*
- **AC-019.7** — Given `PRINT CHR$(195)` (geen gangbaar lettertype), then bevat de schermcel het interne teken van code 195, ook bij teruglezen van de regel, en toont het DOM een teken uit U+2500–U+25FF.

### US-020 — Arrays

**Als** programmeur **wil ik** rijen en tabellen van getallen en tekst kunnen gebruiken **zodat** ik programma's kan schrijven die meer dan een handvol variabelen bijhouden. *(Slice 13, BR-36.)* Tenzij anders staat, draait een voorbeeld als programma (`RUN`); fouten dragen dan het `in <regel>`-suffix (BR-7).

**Acceptance criteria**

- **AC-020.1** — Given `10 DIM A(3)` / `20 A(3) = 7` / `30 PRINT A(3); A(0)`, when `RUN`, then `` ` 7  0 ` ``.
- **AC-020.2** — Given `10 DIM M(2,3)` / `20 M(2,3) = 5 : M(1,1) = 9` / `30 PRINT M(2,3); M(1,1); M(0,0); M(1,2)`, when `RUN`, then `` ` 5  9  0  0 ` ``.
- **AC-020.3** — Given `10 DIM N$(2)` / `20 N$(1) = "HI"` / `30 PRINT N$(1); N$(0); "."`, when `RUN`, then `HI.`.
- **AC-020.4** — Given `10 A = 5 : DIM A(2)` / `20 PRINT A; A(0)`, when `RUN`, then `` ` 5  0 ` `` (de rij en de gewone variabele zijn verschillend).
- **AC-020.5** — Given `10 A(10) = 1 : PRINT A(10)`, when `RUN`, then `` ` 1 ` `` (automatisch aangemaakt met grens 10). Given `10 A(11) = 1`, then `Subscript out of range in 10`. Given `10 B(10,10) = 2 : PRINT B(10,10)`, then `` ` 2 ` ``.
- **AC-020.6** — Given `10 DIM A(3)` / `20 A(4) = 1`, then `Subscript out of range in 20`; idem voor `PRINT A(-1)`, `PRINT A(1,1)` (ander aantal indices) en `PRINT A(1E999)` (niet eindig).
- **AC-020.7** — Given `10 DIM A(3)` / `20 DIM A(5)`, then `Redimensioned array in 20`; idem als `A` eerst automatisch is aangemaakt (`10 A(1) = 1 : DIM A(5)`).
- **AC-020.8** — Given `10 N = 4 : DIM A(N * 2)` / `20 A(8) = 1` / `30 A(9) = 1`, then `Subscript out of range in 30`. Given `DIM A(3.4)`, then is `A(3) = 1` goed en `A(4) = 1` een fout; given `DIM A(3.5)`, dan is `A(4) = 1` goed en `A(5) = 1` een fout (afronden, BR-36).
- **AC-020.9** — Directe modus, given `DIM A(3)`: `PRINT A("X")` → `Type mismatch`; `A(1) = "X"` → `Type mismatch`. Given `A(2) = 5 : A(1) = 7`: `PRINT A(1.5)` → `` ` 5 ` ``, `PRINT A(1.4)` → `` ` 7 ` `` en `PRINT A((1 - .9) * 10)` → `` ` 7 ` ``.
- **AC-020.10** — Directe modus: `DIM A(-1)` en `DIM A(1E999)` → `Illegal function call`. `DIM A(999999)` → geen fout; `DIM B(1000000)` → `Out of memory`. Given na `NEW` `DIM A(999999), B(999999), C(999999), D(999999)` (samen 4.000.000, geen fout), dan geeft `DIM E(0)` → `Out of memory`.
- **AC-020.11** — Given `10 DIM A(3)` / `20 A(1) = 5`, when `RUN` en daarna direct `PRINT A(1)`, then `` ` 5 ` ``. Given daarna nogmaals `RUN`, then geen `Redimensioned array in 10`, en direct daarna `PRINT A(1)` → `` ` 5 ` `` (RUN wist en het programma zet hem opnieuw). Given `NEW` en `PRINT A(1)`, then `` ` 0 ` ``.
- **AC-020.12** — Given `10 DIM A(3) : A(1) = 4` / `20 STOP` / `30 PRINT A(1)`, when `RUN`, daarna direct `PRINT A(1)` en `CONT`, then `` ` 4 ` `` en `` ` 4 ` `` (STOP/CONT wissen niets).
- **AC-020.13** — Given `10 DIM A(2), N$(1)` / `20 READ A(0), A(2), N$(1)` / `30 DATA 4, 5, "X"` / `40 PRINT A(0); A(2); N$(1)`, when `RUN`, then `` ` 4  5 X` `` (een tekst krijgt geen spatie erachter). Given `READ A(1)` met een tekst in `DATA` → `Type mismatch`.
- **AC-020.14** — Given `FOR A(1) = 1 TO 2` of `INPUT A(1)`, then `Syntax error`.
- **AC-020.15** — Given `DIM A` en `DIM A()` → `Syntax error`. Given `LET A(1) = 2 : PRINT A(1)` → `` ` 2 ` ``.
- **AC-020.16** — Given `10 A(1) = 2 : A(2) = 9 : PRINT A(A(1))`, when `RUN`, then `` ` 9 ` `` (index die zelf een element is).
- **AC-020.17** — Given de regels `10 dim a(3,n),b$(2),c%(1)`, `20 a%(i+1,2)=b(1)` en `30 read a(0),b(1,2)`, when `LIST`, then `10 DIM A(3, N), B$(2), C%(1)`, `20 A%(I + 1, 2) = B(1)` en `30 READ A(0),B(1, 2)`. Given dat programma `SAVE`, `NEW`, `LOAD`, then geeft `LIST` dezelfde regels. *(Herstelt ook de oude fout dat `LIST` en `SAVE` een `DIM`-regel als kale `DIM` schreven.)*
- **AC-020.18** — Given direct `DIM A(3)` en daarna `A(2) = 4` en `PRINT A(2)`, then `` ` 4 ` `` (arrays werken ook in directe modus).
- **AC-020.19** — Given `10 DIM A(3)` / `20 FOR I = 0 TO 3 : A(I) = I * I : NEXT` / `30 FOR J = 0 TO A(2) : S = S + 1 : NEXT` / `40 IF A(3) > 8 THEN A(0) = 7 ELSE A(0) = 8` / `50 PRINT A(3); A(2); S; A(0)`, when `RUN`, then `` ` 9  4  5  7 ` ``.
- **AC-020.20** — Given `10 DIM A(3)` / `20 A(9) = 1 / 0`, then `Subscript out of range in 20` (de index vóór de rechterkant). Given `10 DIM A(3)` / `20 READ I, A(I)` / `30 PRINT A(2)` / `40 DATA 2, 5`, then `` ` 5 ` ``.
- **AC-020.21** — Given `10 DIM A(3), B(A(1))`, then geen fout (de rijen ontstaan van links naar rechts; `A` bestaat al als `B` zijn grens uitrekent). Given `10 DIM A(3), B(-1)`, then `Illegal function call in 10`; direct daarna `A(1) = 4 : PRINT A(1)` → `` ` 4 ` `` en `DIM A(5)` → `Redimensioned array` (de eerste rij bleef bestaan). Given `DIM C(-.5)`, then geen fout (de grens rondt af tot 0).
- **AC-020.22** — Given `10 DIM A(3)` / `20 READ A(9)` / `30 DATA "X"`, then `Subscript out of range in 20`; given dezelfde regels zonder `DATA`-regel, dan ook `Subscript out of range in 20` en niet `Out of DATA` (bij `READ` eerst de indices, dan het item).

### US-021 — Wiskundefuncties

**Als** programmeur **wil ik** `EXP`, `LOG`, `SIN`, `COS`, `TAN` en `ATN` kunnen gebruiken **zodat** rekenprogramma's en simulaties mogelijk zijn. *(Slice 13, BR-37.)*

**Acceptance criteria**

- **AC-021.1** — `PRINT EXP(0)` → `` ` 1 ` ``; `PRINT LOG(1)` → `` ` 0 ` ``; `PRINT ABS(EXP(1) - 2.718281828459045) < 1E-12` → `` `-1 ` ``; `PRINT ABS(LOG(EXP(2)) - 2) < 1E-12` → `` `-1 ` ``.
- **AC-021.2** — `PRINT EXP(710)` → `Overflow`; `PRINT EXP(-1000)` → `` ` 0 ` ``; `PRINT EXP(709) > 1E300` → `` `-1 ` ``.
- **AC-021.3** — `PRINT LOG(0)` en `PRINT LOG(-1)` → `Illegal function call`.
- **AC-021.4** — `PRINT SIN(0)` → `` ` 0 ` ``; `PRINT COS(0)` → `` ` 1 ` ``; `PRINT ABS(SIN(1.5707963267948966) - 1) < 1E-12` → `` `-1 ` ``; `PRINT ABS(ATN(1) * 4 - 3.141592653589793) < 1E-12` → `` `-1 ` ``; `PRINT ABS(TAN(0.7853981633974483) - 1) < 1E-12` → `` `-1 ` ``.
- **AC-021.5** — `PRINT EXP("A")` → `Type mismatch`; `PRINT EXP(1, 2)` → `Illegal function call`.
- **AC-021.6** — `EXP = 3` en `LOG = 3` → `Syntax error` (gereserveerde woorden, BR-3).
- **AC-021.7** — Given `10 print exp(log(2)) + sin(1) * cos(1) - tan(1) / atn(1)`, when `LIST`, then `10 PRINT EXP(LOG(2)) + SIN(1) * COS(1) - TAN(1) / ATN(1)`.
- **AC-021.8** — `PRINT SIN(1E999)`, `PRINT COS(1E999)`, `PRINT TAN(1E999)`, `PRINT ATN(1E999)`, `PRINT LOG(1E999)` en `PRINT EXP(1E999)` → elk `Illegal function call`.

### US-022 — Willekeurige getallen met seed

**Als** programmeur **wil ik** de generator van `RND` kunnen vastzetten **zodat** een programma bij elke run dezelfde getallen gebruikt, bijvoorbeeld om resultaten te vergelijken. *(Slice 13, BR-38.)*

**Acceptance criteria**

- **AC-022.1** — Given `RANDOMIZE 7 : A = RND(1) : RANDOMIZE 7 : B = RND(1) : PRINT A = B`, then `` `-1 ` ``.
- **AC-022.2** — Given `RANDOMIZE 1 : A = RND(1) : RANDOMIZE 2 : B = RND(1) : PRINT A <> B`, then `` `-1 ` ``.
- **AC-022.3** — Given `10 FOR I = 1 TO 5 : PRINT RND(1) : NEXT`, when twee keer `RANDOMIZE 7` en `RUN` achter elkaar, then is de uitvoer van beide keren identiek, ligt elk getal strikt tussen 0 en 1 en zijn de vijf getallen niet allemaal gelijk.
- **AC-022.4** — Given `A = RND(-3) : B = RND(-3) : PRINT A = B`, then `` `-1 ` ``. Given `X = RND(-3) : Y = RND(1) : X2 = RND(-3) : Y2 = RND(1) : PRINT Y = Y2`, then `` `-1 ` ``. Given `PRINT RND(-3) <> RND(-4)`, then `` `-1 ` ``.
- **AC-022.5** — Given `RANDOMIZE 7 : PRINT RND(1) : PRINT RND(1)` (twee verschillende getallen; noem ze A en B) en daarna `10 PRINT RND(1)`, when `RANDOMIZE 7`, `RUN` en nogmaals `RUN`, then drukt de eerste `RUN` A af en de tweede B (`RUN` zet de generator niet terug).
- **AC-022.6** — Met A en B als bij AC-022.5; given `10 PRINT RND(1)`, when `RANDOMIZE 7`, `RUN`, `NEW`, `10 PRINT RND(1)` en `RUN`, then drukt de tweede `RUN` B af (`NEW` zet de generator niet terug).
- **AC-022.7** — Met A en B als bij AC-022.5; given `10 PRINT RND(1)` / `20 STOP` / `30 PRINT RND(1)`, when `RANDOMIZE 7`, `RUN` en `CONT`, then staan A en B op het scherm, in die volgorde (`CONT` zet de generator niet terug).
- **AC-022.8** — `RANDOMIZE` zonder argument → `Syntax error`; `RANDOMIZE "A"` → `Type mismatch`; `RANDOMIZE 1E999` → `Illegal function call`; `RANDOMIZE 1.5` en `RANDOMIZE -2` zijn geldig. `PRINT RND((-8)^(1/3))` → `Illegal function call`. Given `RANDOMIZE 0 : A = RND(1) : RANDOMIZE -0 : B = RND(1) : PRINT A = B`, then `` `-1 ` ``.
- **AC-022.9** — Given `RANDOMIZE 7 : A = RND(1) : RANDOMIZE 7 : B = RND(0) : PRINT A = B`, then `` `-1 ` `` (`RND(0)` is het volgende getal, geen fout). Given drie keer `PRINT RND(1)` zonder `RANDOMIZE`, then blijft AC-010.19 gelden.

### US-023 — Klassieke listings laden

**Als** gebruiker **wil ik** een listing uit een MSX-boek of van een collega kunnen laden en draaien **zodat** ik hem niet hoef te herschrijven voor msx-web. *(Slice 15, BR-39 t/m BR-43; slice-doc `slices/15-klassieke-listings.md`.)* Alle voorbeelden draaien als programma (`RUN`), tenzij anders staat.

**Acceptance criteria**

**`THEN`/`ELSE` met regelnummer (BR-39)**

- **AC-023.1** — Given `10 IF 1 THEN 100` / `20 PRINT "A"` / `30 END` / `100 PRINT "B"`, then verschijnt `B` (en niet `A`).
- **AC-023.2** — Given `10 A=0` / `20 IF A THEN 100` / `30 PRINT "X"` / `40 END` / `100 PRINT "Y"`, then verschijnt `X` en niet `Y`.
- **AC-023.3** — Given `10 A=1` / `20 IF A THEN 100 ELSE 200` / `30 END` / `100 PRINT "J" : END` / `200 PRINT "N"`, then verschijnt `J`; met `A=0` verschijnt `N`. Ook gemengd: `IF A THEN 100 ELSE PRINT "N"` en `IF A THEN PRINT "J" ELSE 200`. Een geneste `IF 1 THEN IF 0 THEN 100 ELSE 200 ELSE 300` kiest de dichtstbijzijnde `ELSE` (zoals nu bij statements).
- **AC-023.4** — Given `10 IF 1 THEN 999`, then verschijnt `Undefined line number in 10`. Given `10 IF 0 THEN 999` / `20 PRINT "OK"`, then verschijnt `OK`.
- **AC-023.5** — Given een regel `10 IF 1 THEN 100 : PRINT 1`, of `10 IF 1 THEN 1.5`, of `10 IF 1 THEN 70000`, of `10 IF 1 THEN -5`, of `10 IF 1 THEN 100 ELSE`, of `10 IF 1 THEN 100 ELSE 200 : PRINT 1`, of `10 IF 1 THEN 100 ELSE 200 ELSE 300`, when ik de regel invoer, then verschijnt `Syntax error` en de regel wordt niet bewaard.
- **AC-023.6** — Given de regels `20 IF A THEN 100 ELSE 200` en `30 IF A THEN GOTO 100`, when `LIST`, then staan ze er precies zo (de vorm blijft zoals getypt); `SAVE` en `LOAD` geven hetzelfde terug. Het gedrag van `THEN GOTO 100` is ongewijzigd.
- **AC-023.7** — Given `10 A=A+1 : IF A<20000 THEN 10` / `20 PRINT A`, when ik midden in de lus afbreek (`Break in 10`) en `CONT` geef, then eindigt het programma met `20000` (BR-13, BR-34).
- **AC-023.8** — In directe modus geeft `IF 1 THEN 20` `Syntax error` (zoals `GOTO 20` en `IF 1 THEN GOTO 20`); `IF 0 THEN 20` doet niets.

**`DATA` zonder aanhalingstekens (BR-40, ADR-0017)**

- **AC-023.9** — Given `10 DATA emma,julia` / `20 READ A$,B$` / `30 PRINT A$;B$`, then verschijnt `emmajulia` (kleine letters blijven klein).
- **AC-023.10** — Given `10 DATA   mooi weer  ,  a b ` (ook met een tab als scheiding) / `20 READ A$,B$` / `30 PRINT "[";A$;"][";B$;"]"`, then verschijnt `[mooi weer][a b]`.
- **AC-023.11** — Given `10 DATA 1,twee,"3,4",-5,.5` / `20 READ A,B$,C$,D,E` / `30 PRINT A;B$;C$;D;E`, then verschijnt ` 1 twee3,4-5  .5 ` (getallen krijgen hun gewone `PRINT`-spaties; de aanhalingstekens beschermen de komma).
- **AC-023.12** — Given `10 DATA a,b : PRINT "X"` / `20 READ A$,B$` / `30 PRINT A$;B$`, then verschijnt `X` en daarna `ab` (de `:` beëindigt de `DATA`). Given `10 DATA "a:b",c` / `20 READ A$,B$`, then is `A$` gelijk aan `a:b`. Een `DATA` midden in een regel (`10 PRINT "X" : DATA a`) werkt als nu.
- **AC-023.13** — Given `10 DATA abc` / `20 READ A`, then verschijnt `Type mismatch in 20`. Idem voor `DATA &H10`, `DATA 1.2.3` en `DATA 1 2`. Given `10 DATA 1E5,+5,5.,- 5` / `20 FOR I=1 TO 4 : READ A : PRINT A; : NEXT`, then verschijnt ` 100000  5  5 -5 ` (het getalpatroon van BR-40; `- 5` blijft −5).
- **AC-023.14** — Given `10 DATA a,` of `10 DATA 1,,2` of `10 DATA ab"c` of `10 DATA "a"b` of `10 DATA "abc`, when ik de regel invoer, then verschijnt `Syntax error`. Given `10 DATA a` + een stuurteken (code 7) in de tekst, then idem.
- **AC-023.15** — Given `10 DATA café,Zoë`, when `RUN`, then geeft `READ` die woorden terug; tekst met niet-ASCII-tekens buiten `DATA` en buiten literals blijft `Syntax error` (`10 PRINT é`).
- **AC-023.16** — Given `10 DATA rem,print,data` / `20 READ A$,B$,C$ : PRINT A$;B$;C$`, then verschijnt `remprintdata` (sleutelwoorden zijn tekst).
- **AC-023.17** — Given de regels van AC-023.9, when `LIST`, then staat er `10 DATA emma,julia`; `10 DATA "a b",c` blijft zoals getypt, en `10 DATA   x  ,y` komt terug als `10 DATA x,y`. `LIST` van de teruggelezen regel is gelijk; dit geldt ook via `SAVE`/`LOAD` en download/upload van `.BAS`. Een regel van 250 tekens met losse `DATA`-tekst is na `LIST` nooit langer.
- **AC-023.18** — Bestaand gedrag blijft: `DATA 1,2,3`, `DATA "HELLO"`, `DATA ""`, `RESTORE N` (ook naar een regel met losse `DATA`-tekst), `READ` van een tekst in een getalvariabele en de foutgevallen uit US-005; een `DATA` in een `IF`-tak wordt niet verzameld (`10 IF 1 THEN DATA 5` / `20 READ A` → `Out of DATA in 20`); `10 DATA 5 : REM hi` werkt.

**`DEFINT`/`DEFSNG`/`DEFDBL` (BR-41)**

- **AC-023.19** — Given `10 DEFINT I-N : K=2.7 : PRINT K` (ook `DEFSNG A-H,O-Z`, `DEFDBL X`, `DEFINT I-I`, kleine letters `defint a-c`), then verschijnt ` 2.7 ` zonder fout; in directe modus ook. `LIST` toont `10 DEFINT I-N : K = 2.7 : PRINT K` en `DEFSNG A-H, O-Z`.
- **AC-023.20** — Given een regel `10 DEFINT N-I` of `10 DEFINT` of `10 DEFINT 5` of `10 DEFINT A,` of `10 DEFINT A$` of `10 DEFINT AB` of `10 DEFSTR A`, when ik de regel invoer, then verschijnt `Syntax error`.

**`TAB` (BR-42)**

- **AC-023.21** — Given `SCREEN 0` en `10 PRINT "A";TAB(5);"B"`, then staat `A` in kolom 1 en `B` in kolom 6 (vier spaties ertussen). Given `10 PRINT 7;TAB(6);"X";TAB(15);"Y"`, then staan `X` en `Y` in kolom 7 en 16. Given `PRINT "ABCDEFGH";TAB(3);"Z"`, then staat `Z` direct achter `ABCDEFGH`. `TAB(0)` doet niets; `TAB(2.7)` is `TAB(3)`. `PRINT TAB(5)` zet de cursor en geeft een nieuwe regel. `LIST` van de regel is `10 PRINT "A";TAB(5);"B"` (de vorm die `PRINT` nu al krijgt: `;` en `,` zonder spaties eromheen). *(Gecorrigeerd 2026-12-22 tijdens het bouwen: het eerste concept noemde een spatie na `;`, maar de serializer schrijft die niet.)*
- **AC-023.22** — Given `SCREEN 0` en `10 PRINT TAB(40)`, then verschijnt `Illegal function call in 10`. Given `SCREEN 1` en `10 PRINT TAB(32)`, idem. `TAB(-1)` en `TAB(256)` idem. Given `10 PRINT TAB("a")`, then `Type mismatch in 10`.
- **AC-023.23** — Given een regel `10 A=TAB(3)` of `10 PRINT 1+TAB(3)` of `10 PRINT "A" TAB(3)` of `10 PRINT TAB(3)+1`, when ik de regel invoer, then verschijnt `Syntax error`. Given `10 TAB=5`, then `Syntax error` (gereserveerd woord, BR-3).
- **AC-023.24** — Given `SCREEN 2` en `10 PRINT TAB(5)`, then verschijnt `Illegal function call in 10` (AC-012.8 gaat voor).

**Import (BR-43)**

- **AC-023.25** — Given een `.BAS`-bestand met regeleinden `\r\n`, een laatste regel `\x1A`, en `REM`- en `DATA`-regels, when ik het upload, then worden alle regels geladen zonder foutmelding; `REM`-tekst en `DATA`-tekst bevatten geen `\r` (bijvoorbeeld `LIST` van `10 REM abc` geeft `10 REM abc`, en `READ A$` uit `DATA noor` + CRLF geeft `noor` van 4 tekens). Idem met een los `\r` als regeleinde en met `\x1A` gevolgd door regeleinden.
- **AC-023.26** — Given een bestand met `\x1A` in het midden (voor andere regels), then geeft de import `Regel N: ontbreekt regelnummer` (N = het regelnummer in het bestand, 1-based) en laadt niets (zoals andere foute bestanden, AC-009.x); hetzelfde bij meer dan één `\x1A` aan het eind; een bestand zonder `\x1A` en zonder CR laadt zoals nu.

**Het eigenlijke doel en afronding**

- **AC-023.27** — *Handmatig:* de `MICROGPT.BAS` van de collega (een bestand buiten de repo) laadt in msx-web via upload in het datarecorderpaneel, zonder foutmelding; ook regel voor regel invoeren geeft geen `Syntax error`. `RUN` met 100 stappen toont 100 stapregels en daarna 20 gegenereerde namen. Er is geen vaste seed (`RND(-TIME)` seedt niet, zie "Bewust níet"), dus het criterium is een steekproef: het gemiddelde van de loss over de laatste 10 stappen ligt onder dat van de eerste 10. De gemeten tijd per stap staat in dit doc.
- **AC-023.29** — Given `10 IF 0 THEN DATA 5 ELSE PRINT "x"`, then verschijnt `Syntax error` (de `ELSE` hoort bij de `DATA`-tekst, BR-40); given `10 IF 0 THEN DATA 5 ELSE PRINT 1` / `20 READ A$ : PRINT A$`, then is het eerste item `5 ELSE PRINT 1`.
- **AC-023.30** — Given `10 DATA 1,2` of `10 DATA "a"` met een `\r` aan het eind (via de runtime-API), then wordt de regel geaccepteerd en bevat geen item een `\r`; `10 DATA "a\x07b"` (stuurteken tussen aanhalingstekens) wordt geaccepteerd, `10 DATA a\x07b` niet. Given `10 DATA 1E999`, then `Syntax error`.
- **AC-023.31** — `TAB` rekent vanaf de cursor aan het begin van de `PRINT` (BR-42): na `PRINT "abc";` geeft `PRINT TAB(6);"x"` de `x` in kolom 6 (drie spaties ertussen), `PRINT "abcdefgh";` gevolgd door `PRINT TAB(6);"x"` voegt niets toe; `PRINT "A";TAB(5),"B"` loopt na de `TAB` door naar de volgende tabzone; `IF 1 THEN PRINT TAB(3);"x"` werkt; `PRINT TAB(3);` met `;` laat de cursor staan.
- **AC-023.28** — Alle bestaande tests blijven groen, behalve de twee die de omgekeerde besluiten vastlegden (`parser.program.spec.ts` rond `THEN <nummer>`/`ELSE <nummer>` en `parser.input-data.spec.ts` "DATA HELLO (unquoted) → Syntax error"), die in dezelfde commit worden vervangen door AC-023.1, AC-023.5 en AC-023.9; Biome en typecheck schoon; README en Bijlage A bijgewerkt (inclusief de waarschuwing bij `DEFINT`).

## Edge cases over stories heen

- **Oneindige lus:** altijd te stoppen met `[STOP]`/Esc (US-010 AC-010.4).
- **Niet-ASCII in source:** toegestaan in string-literals (`"café"`) en (slice 15, BR-40) in `DATA`-tekst; elders → `Syntax error`. Het teken wordt getoond zoals getypt; `ASC` volgt BR-35.
- **Lege regel in `LIST`:** wordt niet getoond.
- **Case bij namen:** `Hello`, `HELLO`, `hello` refereren naar dezelfde variabele; `LIST` normaliseert naar hoofdletters (BR-17).
- **Lege strings in `DATA`:** `DATA ""` is een geldige lege string.
- **Numerieke precisie:** intern 64-bits float; afgedrukte representatie volgt BR-11.
- **Rekenoverloop:** buiten `EXP` (BR-37) geeft een te groot resultaat nog geen fout maar `Infinity`; dat is bestaand gedrag en valt buiten slice 13.

## Bijlage A — Gereserveerde woorden

Syntactisch gereserveerd; mogen niet als variabelenaam voorkomen.

**In scope fase 1** (BR of AC bestaat):

`PRINT`, `LET`, `INPUT`, `IF`, `THEN`, `ELSE`, `GOTO`, `GOSUB`, `RETURN`, `FOR`, `TO`, `STEP`, `NEXT`, `END`, `REM`, `DIM`, `DATA`, `READ`, `RESTORE`, `AND`, `OR`, `NOT`, `XOR`, `MOD`, `CLS`, `LOCATE`, `COLOR`, `SCREEN`, `RUN`, `LIST`, `NEW`, `SAVE`, `LOAD`, `CSAVE`, `CLOAD`, `ABS`, `INT`, `RND`, `LEFT$`, `RIGHT$`, `MID$`, `LEN`, `STR$`, `VAL`, `CHR$`, `ASC`, `SGN`, `SQR`, `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT`, `INKEY$`, `SPRITE$`, `PUT`, `SPRITE`, `STICK`, `STRIG`, `BEEP`, `STOP`, `CONT`, `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`, `RANDOMIZE`.

**Gereserveerd voor latere slices** (geen gedrag in fase 1; opname voorkomt naamconflicten met variabelen wanneer listings uit latere slices worden teruggeladen):

`WHILE`, `WEND`, `SPC`, `USING`.

**In scope sinds slice 15:** `TAB` (BR-42), `DEFINT`, `DEFSNG`, `DEFDBL` (BR-41) en `DEFSTR` (gereserveerd, `Syntax error`, BR-41). Ze zijn geen variabelenamen (BR-3).

## Bijlage B — Foutmeldingen

Runtime- en syntax-foutmeldingen die deze spec gebruikt. Exact zoals geschreven (hoofdletters en spaties). In programmamodus wordt `` in <regelnummer>`` eraan toegevoegd (BR-7), **behalve** bij `?Redo from start`.

- `Syntax error`
- `Type mismatch`
- `Division by 0`
- `Illegal function call`
- `Out of DATA`
- `NEXT without FOR`
- `RETURN without GOSUB`
- `Undefined line number`
- `String too long`
- `Device I/O error`
- `Out of memory`
- `Break`
- `Can't continue`
- `Subscript out of range`
- `Redimensioned array`
- `Overflow`
- `?Redo from start` — INPUT-herinvoer; krijgt géén `in <regelnummer>`-suffix, ook in programmamodus niet.

## Gesloten vragen

Beantwoord in dialoog op 2026-12-07 (vragen uit `00-product.md`):

- **Variabele-types** — alleen number + string; numerieke suffixen `%`, `!`, `#` worden geaccepteerd maar geven geen apart gedrag; `$` maakt een string-variabele. Zie Domeinmodel → Variabele, BR-3, BR-4.
- **Datarecorder-UI** — zowel `LOAD "CAS:NAAM"` als een zichtbaar datarecorderpaneel. Zie US-007, US-008.
- **Foutmeldings-stijl** — MSX-stijl exact, met regelnummer in programmamodus, zonder in direct mode; `?Redo from start` is een uitzondering (BR-7, bijlage B). Zie ook US-010.
- **Kernsubset-breedte in fase 1** — minimale set + scherm/kleur-commando's (`CLS`, `LOCATE`, `COLOR`, `SCREEN 0/1`). Grafiek (`PSET`, `LINE`), `PRINT USING`, `TAB`, `SPC` schuiven door naar latere slices (`TAB` kwam in slice 15, BR-42); hun statements zijn wel in bijlage A opgenomen om naamconflicten te voorkomen. Zie US-006 en bijlage A.
- **PRINT-formattering van getallen** — MSX-conform: leidende spatie bij non-negatief, trailing spatie altijd (behalve bij `STR$`-output als string). Zie BR-11.
- **Break-toets** — `Esc` + UI-knop `[STOP]`; geen `Ctrl+C` (botst met browser-copy). Zie BR-13, AC-010.4.
- **BASIC-functies in fase 1** — minimale rekenset + strings: `ABS`, `INT`, `RND`, `SGN`, `SQR`, `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`. Gedrag van `INT` (floor), `SQR` (negatief → `Illegal function call`) en `RND` (argument geaccepteerd, geen seed-controle in fase 1): zie BR-18 en US-010.
- **SAVE/LOAD zonder `CAS:`-prefix** — gelijk aan `SAVE "CAS:NAAM"` / `LOAD "CAS:NAAM"` (zie Domeinmodel → Band en AC-007.7).

### Aannames die een spec-review expliciet getoetst heeft

- Variabelenamen: **alle tekens significant** (niet alleen eerste 2 zoals MSX1).
- Programmanaam op band: 1–6 tekens `[A-Z0-9_]` (MSX-BASIC `SAVE` schreef typisch 6-char cassettenamen).
- Source-regel max 255 tekens.
- `.BAS`-upload max 64 KB.
- FOR/GOSUB-stack: 16 niveaus.
- `.BAS`-exportformaat: `\n` per regel, inclusief trailing `\n`; importer accepteert ook `\r\n`.
- `.BAS`-import: alles-of-niets — bij de eerste onacceptabele regel wordt niets geladen.

## Open vragen (voor slice-doc of later)

*Fase-2-gesloten:* palet (RGB-waarden kleurnummer 0–15 + SCREEN 0/1 defaults) → beantwoord in **ADR-0002**.

- **Voorbeeld-listings — concrete set:** welke voorgeladen listings worden meegeleverd? Namen, inhoud, bron en licentie worden in het slice-doc van de voorbeeld-listings-slice vastgezet. Minimaal 3 (AC-011.1). Eigen werk of expliciet vrij gelicentieerd.
- **`CONT` na `Break` (gesloten):** slice 3 liet `CONT` weg; slice 12 voegt het toe (US-018, BR-34). *Correctie 2026-12-20:* de eerdere tekst hier zei dat FOR- en GOSUB-stack na een break al bewaard bleven. Dat deed de code niet.
- **`LIST`-bereik (gesloten):** *Slice-3-doc `03-programmamodus` (2026-12-09)* legt vast: volledige MSX-set wordt ondersteund — `LIST`, `LIST N`, `LIST N-`, `LIST -M`, `LIST N-M`. Een range buiten [0, 65529] of waarin `N > M` → `Syntax error`.
- **PRINT-formattering van E-notatie (gesloten):** *Slice-2-doc `02-directe-modus-compleet` (2026-12-09)* zet vast: drempels `|x| ≥ 1E+15` of (x ≠ 0 en `|x| < 1E-04`); vorm `1E+08` (explicit sign, minimaal 2-cijferig exponent); leading dot (`.5` ipv `0.5`); IEEE 754 doubles met tot 15 significante cijfers (modern, geen MSX-single-precision afronding — afwijking van MSX1 bewust). Aanvankelijke BR-11-placeholder-regel voor `PRINT 1E10` is daarmee vervangen door de werkelijke drempel.
- **Bevestigings-prompt na `SAVE`:** AC-007.1 noemt `` `Ok` `` als MSX-prompt; of we deze prompt na elke directe-modus-regel tonen, en wat de exacte spelling is (`Ok`/`OK`/`Ready`). *Beslissing slice-1-doc (2026-12-08):* slice 1 toont géén `Ok` na directe-modus-regels; de algehele beslissing + exacte spelling schuift door naar het slice-doc van slice 3 (programmamodus + besturing) of slice 6 (SAVE/CSAVE).
- **`RND`-seed (gesloten):** slice 13 voegt `RANDOMIZE` en `RND` met negatief argument toe (US-022, BR-38).
- **Niet-ASCII / MSX-karakterset (gesloten):** slice 12 voegt de tekens 128–255 toe (BR-35, ADR-0014).
- **UI-strings bij `.BAS`-fouten (AC-009.3, AC-009.4) en leeg-paneel-melding (AC-008.4):** exacte tekst valt in het slice-doc van de betreffende slice.

---

## Spec-review (2026-12-07)

Gereviewd door een verse general-purpose subagent, op basis van `CLAUDE.md`, `00-product.md` en dit document (concept-versie vóór deze verwerking). Rapport advies: `fix-eerst`. Blockers vooral rond slice 1.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | `?Redo from start` ontbreekt in bijlage B | Toegevoegd aan bijlage B (met uitzondering op BR-7 suffix); BR-7 aangepast; AC-004.3 expliciet verwijst naar bijlage B. |
| B2 | PRINT-formattering "open" terwijl AC's exacte output claimen | BR-11 volledig herschreven met MSX-conforme regels (leidende/trailing spaties, negatieven, floats, E-notatie als open punt); notatie-conventie voor zichtbare spaties in AC's toegevoegd; alle numerieke AC's (US-001, US-002, US-003, US-005, US-010) herschreven. |
| B3 | Reserved-list mist `PSET`, `LINE`, `USING` | Bijlage A gesplitst in "in scope fase 1" en "gereserveerd voor latere slices"; `PSET`, `LINE`, `USING`, `CIRCLE`, `PAINT` toegevoegd aan de "later"-lijst. |
| B4 | `END` gebruikt in AC-003.5 zonder BR | BR-14 toegevoegd; AC-003.5 verwijst ernaar; AC-003.9 toegevoegd om END-stop na een `:`-statement te testen. |
| B5 | `NEW` resette méér dan "regels wissen", niet gespecificeerd | BR-15 (`NEW`) en BR-16 (`RUN`) toegevoegd; AC-002.6 en AC-002.7 testen expliciet variabele-reset. |
| B6 | `SAVE "NAAM"` zonder `CAS:`-prefix: gedrag onduidelijk | Domeinmodel → Band legt vast: zonder prefix = met `CAS:`-prefix. AC-007.7 testbaar. |
| B7 | AC-006.3 "DOM-attribuut" niet gespecificeerd | AC-006.3 noemt `data-fg="15"` en `data-bg="4"`; Domeinmodel → Scherm bevestigt de attribuut-conventie. Palet blijft fase-2-materie. |
| B8 | `Ctrl+C` als break-combi botst met browser-copy | BR-13 kiest Esc + `[STOP]`-knop; AC-010.4 aangepast. `Ctrl+C` blijft gewoon browser-copy. |
| B9 | Case-sensitivity reserved words niet gespecificeerd | BR-17 toegevoegd; AC-001.9 (`print 2+2`) testbaar. |
| B10 | `LOCATE`-grens hangt af van SCREEN-mode | AC-006.5 (SCREEN 0, kolom 41), AC-006.6 (SCREEN 1, kolom 33) en AC-006.7 (kolom/rij 0) herschreven; Domeinmodel → Scherm en impliciet via BR-geen expliciet, maar AC's dekken de grenzen volledig. |
| K1 | `WHILE`/`WEND`/`DIM`/`REM` gereserveerd zonder gedrag | Bijlage A gesplitst; `WHILE`/`WEND` naar "later"; `DIM`/`REM` blijven in de in-scope-lijst omdat ze syntactisch nu al voorkomen (geen functioneel gedrag in fase 1 maar wel parse-vereist). *Besluit valt scherper in slice-doc 2 als iets anders blijkt.* |
| K2 | Functies gereserveerd zonder BR/AC | BR-18 toegevoegd voor `INT`/`ABS`/`SGN`/`SQR`/`RND`; US-010 uitgebreid met AC's per functie. `SIN`/`COS`/`TAN` naar "later" in bijlage A. |
| K3 | Operator `<>` niet in AC | AC-010.5 (`<>`) en AC-010.6 (`=`) toegevoegd. |
| K4 | `localStorage`-quota niet expliciet begrensd | BR-12 noemt nu `setItem`-exception en de ~5–10 MB browser-grens. |
| K5 | UI-strings bij `.BAS` niet-testbaar in fase 1 | AC-009.3, AC-009.4 en AC-008.4 markeren dat exacte tekst in het slice-doc van de betreffende slice wordt vastgelegd; open punt is overgenomen. |
| K6 | `STEP 0` edge case niet testbaar | Edge case bij US-003 maakt expliciet hoe een test het observeert (100 iteraties / 100 ms), en dat Esc/`[STOP]` de break oplevert. |
| K7 | Status-inconsistentie 00 vs 01 | Deze spec blijft "concept" tot akkoord; de status-wisseling van `00-product.md` wordt — als uit de review iets volgt dat 00 raakt — in een aparte commit gezet. (Deze review raakt 00 alleen in "Open vragen"; zie K8.) |
| K8 | Open vragen 00 vs 01 inconsistent | `00-product.md` is in een losse Edit bijgewerkt: de open-vragen-sectie verwijst voor fase-1-niveau-vragen expliciet naar `01-functional.md`. |
| K9 | Dubbele afdwinging variabelenaam-validatie | BR-3 markeert "éénmaal in parse-fase; runtime valideert niet opnieuw." |
| K10 | `.BAS`-trailing-newline onduidelijk | Domeinmodel → Band legt expliciet vast: `\n` inclusief achter de laatste regel. AC-009.2 bevestigt. |
