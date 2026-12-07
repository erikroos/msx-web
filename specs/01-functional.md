# Functionele spec — msx-web

> **Fase 1.** Gate = elk acceptance-criterium is als test te schrijven, met concrete invoer; edge cases en grenzen benoemd.
> **Status:** concept (2026-12-07). Na akkoord en spec-review → `geaccepteerd`.

**Notatie in deze spec:** getallen worden geschreven met een decimaalpunt (`3.14`), zonder duizendtalscheiding. Regelnummers staan tussen tekst als `10` of `100`. BASIC-commando's en codefragmenten zijn in `monospace`. "Enter" = de Enter/Return-toets.

## Domeinmodel

### Programma

- Verzameling **regels**, geïndexeerd op regelnummer.
- **Regelnummer:** integer in `[0, 65529]` (MSX-BASIC-limiet). Buiten range bij invoer → `Syntax error`.
- **Max aantal regels:** geen harde spec-grens; praktische grens valt in fase 2 (geheugen/localStorage).
- **Naam bij opslag op band:** 1–6 tekens, `[A-Z0-9_]`, case-insensitief, uniek in `localStorage`. Tekens erbuiten → `Illegal function call`. Afdwingers: **V** (validator in de SAVE-parser) én **Storage** (localStorage-key); zie BR-12.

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
- **Reserved words:** zie bijlage A; mogen niet als variabelenaam voorkomen.

### Runtime-state

- **DATA-pointer:** gedeelde cursor over alle `DATA`-items, in regelvolgorde.
- **GOSUB-stack:** max 16 niveaus. Dieper → `Out of memory`.
- **FOR-stack:** max 16 niveaus. Dieper → `Out of memory`.
- **Cursor:** kolom en rij op het scherm, 1-based.

### Scherm

- Tekst-grid: 40×24 cellen in `SCREEN 0`, 32×24 in `SCREEN 1`.
- Elke cel: character (0–255) + voorgrondkleur (0–15) + achtergrondkleur (0–15).
- **Border**-kleur geldt rond het grid (zichtbaar in `SCREEN 1`); range 0–15.
- Kleurnummers 0–15 refereren naar de MSX-TMS9918-palet; concrete RGB-waarden staan **in fase 2 / ADR**.
- **Scrollen:** schrijven voorbij de laatste rij schuift de inhoud 1 rij omhoog.

### Band (datarecorder)

- Verzameling bewaarde programma's in `localStorage` onder key-prefix `msx-web:tape:<NAAM>`; waarde = JSON met `source` (string), `savedAt` (ISO-datum), `size` (bytes).
- **Interface in BASIC:** `SAVE "CAS:NAAM"` / `LOAD "CAS:NAAM"`; aliassen `CSAVE "NAAM"` en `CLOAD "NAAM"` zijn syntactisch gelijkwaardig (prefix `CAS:` wordt stilzwijgend toegevoegd).
- **Interface in UI (bibliotheekpaneel):** lijst met alle bewaarde programma's (naam, datum, grootte); klik = `LOAD`; kruisje = verwijder.
- **Overschrijven:** `SAVE` op een bestaande naam overschrijft zonder waarschuwing (MSX-gedrag).
- **`LOAD` op niet-bestaande naam:** `Device I/O error`.
- **Import (upload `.BAS`):** `.BAS`-tekstbestand van 0–64 KB. Groter → UI-melding, bestand niet ingeladen.
- **Export (download `.BAS`):** actieve programma als tekstbestand; naam = `<programmanaam>.BAS`, of `UNTITLED.BAS` als nog niets opgeslagen is.

## Business rules

- **BR-1 Regelnummer-range.** Regelnummer is een integer in `[0, 65529]`. Buiten range bij invoer → `Syntax error`; de regel wordt niet toegevoegd.
- **BR-2 Regel-invoer.** `N tekst` → vervang/voeg toe. `N` + Enter zonder tekst → verwijder (geen fout als niet bestond). Geen regelnummer → direct mode: uitvoeren.
- **BR-3 Variabelenaamgeving.** Letter, gevolgd door 0–39 letters/cijfers, optioneel `%`, `!`, `#` of `$` als suffix. Case-insensitief. Reserved words (bijlage A) zijn geen geldige variabelenamen → `Syntax error`.
- **BR-4 Type-conversie.** Toekennen van number aan string of andersom → `Type mismatch`. Vergelijking tussen number en string → `Type mismatch`. Alleen `$` maakt een string-variabele; `%`, `!`, `#` wijzigen type noch gedrag.
- **BR-5 Expressie-evaluatie.** Operator-prioriteit (hoog → laag):
  1. `( … )`
  2. unaire `-`, `+`
  3. `^` (machtsverheffen)
  4. `*`, `/`
  5. `\` (integer-deling, resultaat = `INT(a/b)`), `MOD`
  6. `+`, `-` (numbers); `+` op strings = concatenatie
  7. `=`, `<>`, `<`, `>`, `<=`, `>=`
  8. `NOT`
  9. `AND`
  10. `OR`, `XOR`

  Logische operatoren werken bitwise (MSX-conventie): `FALSE = 0`, `TRUE = -1`.
- **BR-6 Delen door nul.** `/`, `\` en `MOD` met noemer 0 → `Division by 0`. In programmamodus: met `in <regelnummer>` erachter.
- **BR-7 Foutmelding-formaat.** Runtime-fout in programmamodus: exact `<Foutmelding> in <regelnummer>` op een nieuwe regel. In direct mode: exact `<Foutmelding>` zonder `in …`. De volledige foutenlijst staat in bijlage B.
- **BR-8 FOR-NEXT.** `FOR V = A TO B [STEP S]`: V wordt A; na elke `NEXT` wordt V met S verhoogd (default 1); lus eindigt als `V > B` (S > 0) of `V < B` (S < 0); het statement direct na de `NEXT` wordt uitgevoerd. `STEP 0` → oneindige lus (gebruiker moet breken). `NEXT` zonder matching `FOR` → `NEXT without FOR`.
- **BR-9 GOSUB.** `GOSUB regelnr` stapelt de huidige positie en springt. `RETURN` haalt van de stack. `RETURN` zonder voorgaande `GOSUB` → `RETURN without GOSUB`. `GOSUB` naar niet-bestaand regelnummer → `Undefined line number`.
- **BR-10 DATA/READ/RESTORE.** DATA-items staan in regelvolgorde in één gedeelde lijst. `READ V` neemt het volgende item; type-mismatch → `Type mismatch`. `RESTORE` zet pointer op begin; `RESTORE N` op eerste DATA ≥ regel N; `RESTORE N` waar geen DATA ≥ N bestaat → pointer na einde (volgende `READ` → `Out of DATA`). Meer `READ`s dan items → `Out of DATA`.
- **BR-11 PRINT-gedrag.** `PRINT expr` + newline; `PRINT expr;` laat cursor direct na expr; `PRINT expr,` springt naar volgende tab-kolom (elke 14 kolommen vanaf 1). Wrap bij de laatste kolom van de huidige scherm-mode. Scroll op laatste rij.
- **BR-12 Datarecorder-persistentie.** Opslag via `localStorage` met key `msx-web:tape:<NAAM>`. Naam volgt het patroon uit het domeinmodel (1–6 `[A-Z0-9_]`). Quota-overschrijding → `Device I/O error`.
- **BR-13 Break.** De `[STOP]`-knop in de UI of `Ctrl+C` tijdens `RUN` → `Break in <regelnummer>` en programma stopt; variabelen en DATA-pointer blijven bewaard. (`CONT` is een open vraag, zie onder.)

## User stories

### US-001 — Directe modus

**Als** gebruiker **wil ik** een BASIC-regel typen en direct uitgevoerd zien **zodat** ik MSX-BASIC kan verkennen en rekenwerk kan doen.

**Acceptance criteria**

- **AC-001.1** — Given een leeg scherm, when ik `PRINT 2+2` + Enter typ, then verschijnt `4` op een nieuwe regel.
- **AC-001.2** — Given een leeg scherm, when ik `A = 10` + Enter en daarna `PRINT A*3` + Enter typ, then verschijnt `30`.
- **AC-001.3** — Given een leeg scherm, when ik `PRINT "HELLO"` + Enter typ, then verschijnt `HELLO`.
- **AC-001.4** — Given een leeg scherm, when ik `PRINT "A" + "B"` + Enter typ, then verschijnt `AB`.
- **AC-001.5** — Given een leeg scherm, when ik `PRINT 10 \ 3` + Enter typ, then verschijnt `3`.
- **AC-001.6** — Given een leeg scherm, when ik `PRINT 10 MOD 3` + Enter typ, then verschijnt `1`.

**Edge cases**

- `PRINT 1/0` → `Division by 0`.
- `PRINT A$` zonder eerdere toewijzing → lege regel (string-default is `""`).
- `PRINT A + B$` → `Type mismatch`.
- Enter zonder tekst → cursor op nieuwe regel, geen fout.
- `PRINT` zonder expressie → één lege regel.

### US-002 — Programma invoeren, lijsten, draaien, wissen

**Als** gebruiker **wil ik** een genummerd programma invoeren en dit kunnen runnen, listen en wissen **zodat** ik meerregelige listings kan uitproberen.

**Acceptance criteria**

- **AC-002.1** — Given een leeg programma, when ik `10 PRINT "HI"` + Enter, `20 PRINT 2+2` + Enter, en `RUN` + Enter typ, then verschijnen `HI` en `4` op volgorde.
- **AC-002.2** — Given een programma `10 PRINT "A"`, when ik `10 PRINT "B"` + Enter typ, then `LIST` toont `10 PRINT "B"` (de regel is vervangen).
- **AC-002.3** — Given een programma `10 PRINT "A"`, when ik `10` + Enter typ (alleen regelnummer), then `LIST` toont niets (regel 10 is verwijderd).
- **AC-002.4** — Given een programma met regels 10, 20, 30, when ik `NEW` + Enter typ, then `LIST` toont niets.
- **AC-002.5** — Given regels 30, 10, 20 (in die invoervolgorde), when ik `LIST` typ, then verschijnen de regels op regelnummer gesorteerd: 10, 20, 30.

**Edge cases**

- Regelnummer 0 is geldig (laagste toegestaan).
- Regelnummer 65530 → `Syntax error`; regel wordt niet toegevoegd.
- `RUN` met leeg programma → cursor naar nieuwe regel, geen fout.
- Source-regel > 255 tekens bij typen → `String too long`.

### US-003 — Besturing

**Als** gebruiker **wil ik** `GOTO`, `IF…THEN(…ELSE)`, `FOR…NEXT` en `GOSUB/RETURN` kunnen gebruiken **zodat** ik volwaardige listings kan draaien.

**Acceptance criteria**

- **AC-003.1** — Given `10 GOTO 30` / `20 PRINT "SKIP"` / `30 PRINT "OK"`, when `RUN`, then verschijnt `OK` (niet `SKIP`).
- **AC-003.2** — Given `10 IF 5 > 3 THEN PRINT "YES" ELSE PRINT "NO"`, when `RUN`, then verschijnt `YES`.
- **AC-003.3** — Given `10 FOR I = 1 TO 3` / `20 PRINT I` / `30 NEXT I`, when `RUN`, then verschijnen achtereenvolgens `1`, `2`, `3`.
- **AC-003.4** — Given `10 FOR I = 10 TO 1 STEP -2` / `20 PRINT I` / `30 NEXT`, when `RUN`, then verschijnen `10`, `8`, `6`, `4`, `2`.
- **AC-003.5** — Given `10 GOSUB 100` / `20 END` / `100 PRINT "SUB"` / `110 RETURN`, when `RUN`, then verschijnt `SUB` en het programma stopt.
- **AC-003.6** — Given `10 NEXT I` (zonder voorafgaande `FOR`), when `RUN`, then verschijnt `NEXT without FOR in 10`.
- **AC-003.7** — Given `10 RETURN` (zonder voorafgaande `GOSUB`), when `RUN`, then verschijnt `RETURN without GOSUB in 10`.
- **AC-003.8** — Given `10 GOTO 999` zonder regel 999, when `RUN`, then verschijnt `Undefined line number in 10`.

**Edge cases**

- FOR-stack met > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- GOSUB-stack met > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- `STEP 0` → oneindige lus; gebruiker moet `[STOP]` indrukken (zie US-010).

### US-004 — INPUT

**Als** gebruiker **wil ik** tijdens `RUN` input kunnen vragen **zodat** een programma met de gebruiker kan communiceren.

**Acceptance criteria**

- **AC-004.1** — Given `10 INPUT A` / `20 PRINT A*2`, when `RUN` + gebruiker typt `7` + Enter, then verschijnt `14`.
- **AC-004.2** — Given `10 INPUT "NAAM? ", N$` / `20 PRINT "HI " + N$`, when `RUN` + gebruiker typt `ANN` + Enter, then verschijnt `NAAM? ANN` (prompt) en daarna `HI ANN`.
- **AC-004.3** — Given `10 INPUT A`, when `RUN` + gebruiker typt `abc` + Enter, then verschijnt `?Redo from start` en de prompt wacht opnieuw (MSX-gedrag).

**Edge cases**

- Enter zonder tekst bij `INPUT N$` → `N$` wordt `""`.
- Meerdere variabelen in één `INPUT A, B` → gebruiker scheidt met komma; ontbrekende waarden → `?Redo from start`.

### US-005 — DATA / READ / RESTORE

**Als** gebruiker **wil ik** inline data in een programma kunnen opnemen en lezen **zodat** ik lijsten/tabellen in listings kan verwerken.

**Acceptance criteria**

- **AC-005.1** — Given `10 DATA 1,2,3` / `20 READ A,B,C` / `30 PRINT A+B+C`, when `RUN`, then verschijnt `6`.
- **AC-005.2** — Given `10 DATA 1` / `20 READ A,B`, when `RUN`, then verschijnt `Out of DATA in 20`.
- **AC-005.3** — Given `10 DATA 1,2,3` / `20 READ A` / `30 RESTORE` / `40 READ B` / `50 PRINT A,B`, when `RUN`, then verschijnt `1` en daarna `1` (RESTORE zet pointer op begin).
- **AC-005.4** — Given `10 DATA 1,2` / `20 DATA 3,4` / `30 READ A` / `40 RESTORE 20` / `50 READ B` / `60 PRINT A,B`, when `RUN`, then verschijnt `1` en daarna `3`.
- **AC-005.5** — Given `10 DATA "HELLO"` / `20 READ A`, when `RUN`, then verschijnt `Type mismatch in 20`.

### US-006 — Scherm & kleur

**Als** gebruiker **wil ik** het scherm kunnen wissen, de cursor positioneren en kleuren zetten **zodat** mijn listings eruit zien zoals op een echte MSX.

**Acceptance criteria**

- **AC-006.1** — Given willekeurige inhoud op het scherm, when ik `CLS` + Enter typ, then is het scherm leeg en staat de cursor op (1, 1).
- **AC-006.2** — Given een leeg scherm (`SCREEN 0`), when ik `LOCATE 10, 5` + Enter en `PRINT "X"` + Enter typ, then verschijnt `X` op kolom 10, rij 5.
- **AC-006.3** — Given een leeg scherm, when ik `COLOR 15, 4` + Enter en `PRINT "A"` + Enter typ, then verschijnt `A` in kleur 15 op kleur 4 (visueel + DOM-attribuut).
- **AC-006.4** — Given `SCREEN 0`, when ik `SCREEN 1` + Enter typ, then wordt het grid 32×24 en wordt het scherm gewist.
- **AC-006.5** — Given `SCREEN 0` (40×24), when ik `LOCATE 100, 1` + Enter typ, then verschijnt `Illegal function call`.
- **AC-006.6** — Given een leeg scherm, when ik `COLOR 16` + Enter typ, then verschijnt `Illegal function call`.
- **AC-006.7** — Given een leeg scherm, when ik `SCREEN 2` + Enter typ, then verschijnt `Illegal function call` (fase 1 ondersteunt geen grafische modes).

**Edge cases**

- `LOCATE 0, 0` → `Illegal function call` (1-based).
- `COLOR` zonder argumenten → huidig fg/bg blijven ongewijzigd; geen fout.
- Scrollen op de onderste rij wist de bovenste rij, cursor blijft op laatste rij.

### US-007 — Datarecorder: SAVE/LOAD via BASIC

**Als** gebruiker **wil ik** mijn programma op de virtuele datarecorder kunnen bewaren en teruglezen **zodat** ik mijn werk niet kwijtraak en listings kan delen.

**Acceptance criteria**

- **AC-007.1** — Given een programma `10 PRINT "A"`, when ik `SAVE "CAS:DEMO"` + Enter typ, then verschijnt `OK` en staat `DEMO` in het bibliotheekpaneel met de datum/tijd van opslaan.
- **AC-007.2** — Given een bewaard programma `DEMO`, when ik `NEW` + Enter en `LOAD "CAS:DEMO"` + Enter typ, then toont `LIST` dezelfde regels als vóór `NEW`.
- **AC-007.3** — Given een programma, when ik `CSAVE "X"` + Enter typ, then is het effect identiek aan `SAVE "CAS:X"`.
- **AC-007.4** — Given een programma op band onder naam `X`, when ik `CLOAD "X"` + Enter typ, then is het effect identiek aan `LOAD "CAS:X"`.
- **AC-007.5** — Given een leeg programma, when ik `LOAD "CAS:ONBEKEND"` + Enter typ, then verschijnt `Device I/O error`.
- **AC-007.6** — Given een bewaard programma `DEMO` met inhoud A, en een huidig programma met inhoud B, when ik `SAVE "CAS:DEMO"` + Enter typ, then overschrijft het zonder waarschuwing; `LOAD "CAS:DEMO"` levert daarna inhoud B.

**Edge cases**

- Naam met ongeldig teken (bijv. `"CAS:my prog"`) → `Illegal function call`; niets wordt bewaard.
- Naam langer dan 6 tekens → `Illegal function call`.
- `localStorage` quota vol → `Device I/O error` (zie BR-12).

### US-008 — Bibliotheekpaneel (UI)

**Als** gebruiker **wil ik** een zichtbare lijst van bewaarde listings kunnen openen en daaruit laden of verwijderen **zodat** ik niet elke naam hoef te onthouden.

**Acceptance criteria**

- **AC-008.1** — Given minstens één bewaard programma, when ik het bibliotheekpaneel open, then zie ik een lijst met per item: naam, datum, grootte in bytes.
- **AC-008.2** — Given een lijstitem `DEMO`, when ik erop klik, then is het effect identiek aan `LOAD "CAS:DEMO"` (inclusief dezelfde foutmeldingen in randgevallen).
- **AC-008.3** — Given een lijstitem `DEMO`, when ik op het verwijder-icoon klik en bevestig, then verdwijnt `DEMO` uit het paneel én uit `localStorage` (`LOAD "CAS:DEMO"` → `Device I/O error`).
- **AC-008.4** — Given een leeg paneel, when ik het open, then zie ik een expliciete "geen listings opgeslagen"-melding, niet een leeg vlak.

### US-009 — Import/export `.BAS`

**Als** gebruiker **wil ik** listings als `.BAS`-tekstbestand kunnen downloaden en uploaden **zodat** ik ze buiten de browser kan bewaren en kan delen.

**Acceptance criteria**

- **AC-009.1** — Given een `.BAS`-tekstbestand met inhoud:

  ```
  10 PRINT "A"
  20 PRINT "B"
  ```

  when ik het upload, then wordt het zichtbaar als actief programma (`LIST` toont beide regels) en is `RUN` mogelijk.
- **AC-009.2** — Given een actief programma, when ik "download als .BAS" klik, then krijg ik een tekstbestand terug waarvan de inhoud exact de `LIST`-output is (regelnummer + spatie + source + LF per regel).
- **AC-009.3** — Given een `.BAS`-bestand > 64 KB, when ik upload, then toont de UI "bestand te groot" en wordt niets ingeladen; het actieve programma blijft ongewijzigd.
- **AC-009.4** — Given een `.BAS`-bestand met een regel langer dan 255 tekens, when ik upload, then toont de UI de foutregel en het regelnummer; geen enkele regel wordt ingeladen (alles-of-niets).

### US-010 — Foutmeldingen in MSX-stijl

**Als** gebruiker **wil ik** foutmeldingen in de vertrouwde MSX-vorm zien **zodat** het echt als een MSX voelt.

**Acceptance criteria**

- **AC-010.1** — Given een lopend programma dat een fout triggert, when de fout optreedt op regel 20, then verschijnt exact `<Foutmelding> in 20` op een nieuwe regel en stopt `RUN`.
- **AC-010.2** — Given direct mode, when een fout optreedt bij het typen (`PRINT A + B$`), then verschijnt exact `<Foutmelding>` zonder `in …`.
- **AC-010.3** — Given direct mode, when ik een nieuwe regel met syntax-fout invoer, then verschijnt `Syntax error` en wordt de regel niet aan het programma toegevoegd.
- **AC-010.4** — Given `RUN` in gang, when ik op `[STOP]` klik of `Ctrl+C` druk, then verschijnt `Break in <regelnummer>` en stopt het programma; `LIST` toont het programma nog steeds.

## Edge cases over stories heen

- **Oneindige lus:** altijd te stoppen met `[STOP]`/`Ctrl+C` (US-010 AC-010.4).
- **Niet-ASCII in source:** toegestaan in string-literals (`"café"`); buiten literals → `Syntax error`.
- **Lege regel in `LIST`:** wordt niet getoond.
- **Case bij namen:** `Hello`, `HELLO`, `hello` refereren naar dezelfde variabele; `LIST` normaliseert naar hoofdletters.
- **Lege strings in `DATA`:** `DATA ""` is een geldige lege string.
- **Numerieke precisie:** intern 64-bits float; afgedrukte representatie zoals `PRINT` dat in MSX-BASIC doet (getallen ≤ 9999999 zonder exponent; anders E-notatie). Exacte formattering van de PRINT-output: aanname, zie *Open vragen*.

## Bijlage A — Gereserveerde woorden

Syntactisch gereserveerd; mogen niet als variabelenaam voorkomen:

`PRINT`, `LET`, `INPUT`, `IF`, `THEN`, `ELSE`, `GOTO`, `GOSUB`, `RETURN`, `FOR`, `TO`, `STEP`, `NEXT`, `WHILE`, `WEND`, `END`, `STOP`, `CONT`, `REM`, `DIM`, `DATA`, `READ`, `RESTORE`, `AND`, `OR`, `NOT`, `XOR`, `MOD`, `CLS`, `LOCATE`, `COLOR`, `SCREEN`, `RUN`, `LIST`, `NEW`, `SAVE`, `LOAD`, `CSAVE`, `CLOAD`, `TAB`, `SPC`, `ABS`, `INT`, `RND`, `LEFT$`, `RIGHT$`, `MID$`, `LEN`, `STR$`, `VAL`, `CHR$`, `ASC`, `SGN`, `SQR`, `SIN`, `COS`, `TAN`.

## Bijlage B — Foutmeldingen

Volledige lijst van runtime- en syntax-foutmeldingen die deze spec gebruikt. Alles exact in deze spelling (hoofdletters en spaties):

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

## Gesloten vragen

Beantwoord in dialoog op 2026-12-07 (vragen uit `00-product.md`):

- **Variabele-types** — alleen number + string; numerieke suffixen `%`, `!`, `#` worden geaccepteerd maar geven geen apart gedrag; `$` maakt een string-variabele. Zie Domeinmodel → Variabele, BR-3, BR-4.
- **Datarecorder-UI** — zowel `LOAD "CAS:NAAM"` als een zichtbaar bibliotheekpaneel. Zie US-007 en US-008.
- **Foutmeldings-stijl** — MSX-stijl exact, met regelnummer in programmamodus, zonder in direct mode. Zie BR-7, bijlage B en US-010.
- **Kernsubset-breedte in fase 1** — minimale set + scherm/kleur-commando's (`CLS`, `LOCATE`, `COLOR`, `SCREEN 0/1`). Grafiek (`PSET`, `LINE`), `PRINT USING`, `TAB`, `SPC` schuiven door naar latere slices; de bijbehorende statements zijn wel in de reserved-words-lijst opgenomen om naamconflicten te voorkomen. Zie US-006 en bijlage A.

### Aannames die een spec-review expliciet moet toetsen

- Variabelenamen: **alle tekens significant** (niet alleen eerste 2 zoals MSX1); gekozen omdat het eenvoudiger is en in de praktijk geen listings breekt.
- Programmanaam op band: 1–6 tekens `[A-Z0-9_]` (MSX-BASIC `SAVE` schreef typisch 6-char cassettenamen).
- Source-regel max 255 tekens.
- Max 64 KB bij `.BAS`-upload (UI-grens).
- FOR/GOSUB-stack: 16 niveaus (MSX-limiet).
- `.BAS`-exportformaat: exact `LIST`-output met LF (niet CRLF); importer accepteert zowel CRLF als LF.

## Open vragen (voor fase 2 of later)

- **Palet (RGB-waarden kleurnummer 0–15):** TMS9918-waarden overnemen, exacte tabel vastleggen in `02-technical.md` of in een ADR.
- **`CONT` na `Break`:** MSX kent `CONT` voor hervatten na break; is dat voor de doel-listings nodig? Besluit valt in een slice-doc (uiterlijk slice 2).
- **`LIST`-bereik (`LIST 20-50`):** MSX ondersteunde ranges; wij nemen dit voorlopig over als aanname, maar zonder hard AC in fase 1. Scherp maken in slice 2 of ADR.
- **PRINT-formattering van getallen:** exacte representatie (wanneer `E`-notatie, afronding, negatieve nul) wordt in slice 1 of 2 vastgezet op basis van een referentie-lijst voorbeelden.
- **Niet-ASCII / MSX-karakterset:** fase 1 beperkt tot ASCII in literals; MSX-specifieke tekens via `CHR$` (bijv. 128+) komen in een latere slice of worden bewust uit scope gehouden. Besluit in fase 2.
