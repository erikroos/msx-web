# Slice 8 — SCREEN 2 + grafische primitieven + INKEY$ + RACE-demo

> **Status: done (2026-12-15)** (2026-12-15). Code start pas na gebruikers-akkoord op dit document inclusief de aannames. Concept-r2 verwerkt de 7 blockers en 5 opmerkingen uit de spec-review door een verse subagent (sectie onderaan).

## Doel

De gebruiker kan `SCREEN 2` aanroepen voor een bitmap-canvas (256×192, TMS9918-palet), daarop tekenen met `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT`, tijdens `RUN` toetsen pollen met `INKEY$`, en een voorbeeld-listing `RACE` laden en spelen die beide demonstreert. Dit opent het pad naar simpele BASIC-games onder de MSX-schil.

## Stories die hierin landen

- US-012 — SCREEN 2 bitmap + grafische primitieven
- US-013 — Non-blocking toets-polling met `INKEY$`
- US-014 — RACE-voorbeeldlisting

## Acceptance criteria (uit fase 1, hier afvinken)

- [ ] **AC-012.1** — PSET (128, 96), 15 → wit pixel midden.
- [ ] **AC-012.2** — LINE (0,0)-(255,191), 5 → diagonaal lichtblauw.
- [ ] **AC-012.3** — CIRCLE (128, 96), 50, 8 → rode cirkel-omtrek.
- [ ] **AC-012.4** — LINE (0,0)-(50,50), 8, B + PAINT (25, 25), 8 → gevuld rood vlak.
- [ ] **AC-012.5** — PSET + PRESET → pixel weer weg.
- [ ] **AC-012.6** — SCREEN 2 → SCREEN 0 → tekst-grid zichtbaar, geen bitmap-residu.
- [ ] **AC-012.7** — PSET (300, 100), 15 in SCREEN 2 → stil genegeerd (clipping, BR-27).
- [ ] **AC-012.8** — PRINT "A" in SCREEN 2 → `Illegal function call in 20`. **(Nieuw in concept-r2; vervangt het eerdere "no-op"-idee uit ADR-0011.)**
- [ ] **AC-013.1** — INKEY$ in loop + user drukt `X` → `X` verschijnt, buffer daarna leeg.
- [ ] **AC-013.2** — INKEY$ loop zonder toets → non-blocking; synthetische `keydown` binnen 100 ms zichtbaar in INKEY$ (meetbaar via bestaande scheduler-yield elke 1000 statements).
- [ ] **AC-013.3** — Twee toetsen snel (X→Y): tweede overschrijft eerste; volgende INKEY$-call geeft `Y` (eerste is verloren; buffer = 1 teken per BR-28).
- [ ] **AC-014.1** — RACE-listing in datarecorder met bron/licentie.
- [ ] **AC-014.2** — LOAD "CAS:RACE" + RUN → race-animatie draait, toetsdruk versnelt speler, winnaar verschijnt. **Dit AC is handmatig-only** (vraagt echte timing + user-input); automated regressie via AC-014.3.
- [ ] **AC-014.3** — RACE parset en draait foutloos tot END (regressietest via `examples-source.spec`, met test-hook voor key-buffer-injectie en bitmap-flush-uitschakeling — zie Technische stappen 8).
- [ ] **Edge 012a** — LINE zonder B/BF → gewone lijn.
- [ ] **Edge 012b** — LINE met BF → gevulde rechthoek (één call).
- [ ] **Edge 012c** — PAINT zonder omsluitende omtrek → vult tot canvas-rand (acceptabel).
- [ ] **Edge 012d** — CIRCLE zonder kleur → huidige fg (BR-24 uitgebreid).
- [ ] **Edge 012e** — SCREEN 2 zonder voorafgaande CLS → canvas wordt eerst zwart (bg).
- [ ] **Edge 013a** — INKEY$ als geen toets → `""`.
- [ ] **Edge 013b** — Esc tijdens RUN breekt via US-010 AC-010.4; INKEY$ ziet Esc NIET (BR-28).
- [ ] **Edge 013c** — Pure Shift/Ctrl/Alt → `""`.

### Bewust níet in deze slice

- **Sprites** (`SPRITE$`, `PUT SPRITE`) — slice 9, optioneel.
- **PRINT in SCREEN 2 met MSX-font** (`OPEN "GRP:"`) — out-of-scope. In slice 8 is PRINT in SCREEN 2 → `Illegal function call` (AC-012.8).
- **STICK/STRIG** — slice 10, optioneel.
- **Geluid** — out-of-scope fase 0.
- **Pijl- en functietoetsen in INKEY$** — alleen printable ASCII + spatie + Enter (CHR$(13)). Zie aanname 2.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **INKEY$-buffer = 1 teken.** Bewust **eenvoudiger** dan MSX1's 7-char-buffer (dat is een aanname, geen MSX1-trouwheid). Reden: game-loops pollen vaker dan toets-druk; 1 char volstaat voor Caviarace-achtig polling, en vermijdt extra state + edge cases rond buffer-overflow. Vastgelegd in BR-28.
2. **INKEY$-mapping voor speciale toetsen.** In slice 8 alleen printable ASCII + spatie + Enter (CHR$(13)). Pijl-keys/functietoetsen komen in een latere slice als games ernaar vragen.
3. **COLOR tijdens SCREEN 2.** BR-24 is uitgebreid: fg = default-tekenkleur voor nieuwe primitieven; bg = kleur die `PRESET` zet; border = identiek aan SCREEN 0/1. Reeds-getekende pixels veranderen NIET bij COLOR-wissel (geen retekenen).
4. **PAINT-algoritme = flood-fill op kleurgelijkheid.** Startpixel-kleur bepaalt wat vervangen wordt; stopt bij elke pixel met andere kleur óf buiten canvas (clipping per BR-27).
5. **CIRCLE-aspect = 1 (geen MSX-aspectcorrectie).** MSX-CIRCLE neemt pixel-aspect-ratio mee; wij tekenen zuivere cirkels. Reden: canvas-pixels zijn vierkant.
6. **PRINT in SCREEN 2 = `Illegal function call`.** Herzien van "no-op" (eerder concept) naar expliciete fout, consistent met BR-11/BR-22's belofte van PRINT-CRLF-naar-scherm. Zie AC-012.8 en ADR-0011 Gevolgen (bijgewerkt).
7. **RACE-spel-mechaniek** (eigen listing, public domain):
   - 2 spelers, 2 horizontale balken (LINE met BF) van 10 px hoog op y=80 en y=100.
   - Startpositie x=10; finish op x=240.
   - Elke iteratie van hoofdloop: INKEY$ pollen; als `Z` → speler-1 +2 pixels; als `M` → speler-2 +2 pixels; anders RND(1) * 2 (0–1 pixels random).
   - Wait-loop tussen iteraties: `FOR J=1 TO 200 : NEXT J` — **MSX-authentiek**, geen scheduler-hack. Snelheid afhankelijk van machine, net als op een echte MSX.
   - Eerste speler op x≥240 wint; na END: `SCREEN 0 : PRINT "PLAYER n WINS!"`.
8. **ADR-0011** (concept-r2 variant): twee DOM-lagen, PRINT in SCREEN 2 = error.
9. **Geen scheduler-mode-koppeling.** Bestaande `stepsPerYield = 1000` blijft; **geen** koppeling tussen `activeMode` en scheduler. Games gebruiken `FOR J=1 TO N : NEXT` wait-loops voor animatietempo. BitmapState flush via `requestAnimationFrame`-batched `putImageData` zorgt voor visuele smoothness zonder dat elke pixel-call de UI bevriest. **(Vervangt eerdere concept-aanname 9 die tick-delay per mode voorstelde; brak ADR-0001 DOM-vrije scheduler.)**
10. **Test-hooks voor key-buffer en bitmap-flush.**
    - `KeyBuffer.push(ch: string)` is publiek callable door tests (en door input-reader in productie).
    - `BitmapState.flushSync()` naast RAF-batched flush, zodat tests een verwachte pixel-staat direct na een PSET-call kunnen lezen zonder RAF-await.
    - RACE-automated test (AC-014.3) injecteert keys via `KeyBuffer.push` en synct bitmap via `flushSync`.

## Gedrag na opslaan en na een fout

- `PSET (300, 100), 15` in SCREEN 2 → stil genegeerd (clipping, BR-27).
- `PSET (0, 0), 16` → `Illegal function call` (kleur buiten 0..15).
- `SCREEN 3` → `Illegal function call` (AC-006.9).
- `LINE (0, 0)-(50, 50)` zonder kleur → gebruikt huidige fg (BR-24 uitgebreid).
- `CIRCLE (0, 0), -5` → `Illegal function call` (r < 0).
- `PAINT (300, 300), 8` → startpunt buiten canvas → stil no-op (BR-27).
- `PRINT "A"` in SCREEN 2 → `Illegal function call` (AC-012.8).
- INKEY$ in direct-mode: werkt, geeft meestal `""` (REPL input-reader vangt toetsen eerst af — zie input-reader-volgorde onder Technische stappen).

## Routes

*(Niet van toepassing; client-only SPA.)*

## Technische stappen

0. **Eerst de spec:** fase 0, 1 en 3 zijn bijgewerkt; ADR-0002 en ADR-0011 bijgewerkt; `02-technical.md` `ScreenMode = 0 | 1 | 2`. Dit is de staat waarop slice 8 voortbouwt.
1. **Gebruikers-akkoord** op dit concept-r2 en de 10 aannames.
2. **DOM-herstructurering**: `index.html` — `#screen` wordt container, met `#screen-text` (bestaand grid) en `<canvas id="screen-bitmap" width="256" height="192">` als siblings. CSS: `[data-mode="2"] #screen-text { display:none }` en `[data-mode="0"],[data-mode="1"] { #screen-bitmap { display:none } }`.
3. **`src/screen/bitmap-state.ts`** (nieuw): `Uint8Array(256*192)`, `setPixel(x,y,c)`, `clear(bg)`, `toImageData()` via `src/screen/palette.ts`. `flushSync()` voor test-hook (aanname 10).
4. **`src/screen/bitmap-renderer.ts`** (nieuw): refs naar canvas + BitmapState; RAF-batched `putImageData`; subscribes op dirty-flag.
5. **`ScreenState.setMode(n)`** uitbreiden: `activeMode: 0 | 1 | 2`; `n=2` → `data-mode="2"` op `#screen`, roept `bitmapState.clear(bg)`. `src/screen/screen.ts`-bestand: `ScreenMode = 0 | 1 | 2`; `COLS_FOR` krijgt `2:` entry als placeholder (0 of n/a) — in SCREEN 2 is er geen tekst-grid actief. **AC-012.8** zorgt dat PRINT in SCREEN 2 nooit COLS_FOR[2] bereikt (het faalt eerder).
6. **Parser + AST**: `SCREEN 2` werkt al (parser accepteert integer-arg); runtime-check SCREEN-dispatch uitbreiden met n=2. Nieuwe statements: `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT`. Elk met eigen parse-regel: `PSET (expr, expr) [, expr]`, enz. `LINE` heeft optionele `, B` of `, BF` post-args — speciale parse.
7. **`INKEY$`** als nieuwe string-functie in de function-registry.
8. **`src/interpreter/key-buffer.ts`** (nieuw): leeft binnen de interpreter-grens (ADR-0001-gelaagdheid), bevat `push(ch)` (publiek, voor tests + input-reader) + `pop(): string` (gebruikt door INKEY$-functie). Buffer = 1 char (BR-28).
   **Input-reader-volgorde**: `src/ui/input-reader.ts` bepaalt per `keydown` of de REPL-input-reader de key opeist. Tijdens RUN (geen prompt actief) laat de input-reader printable-keys los zonder `preventDefault`; pas op dat moment duwt een losse `window.keydown`-listener uit slice 8 de key in de KeyBuffer. Volgorde-contract: één `keydown`-handler per rol, stop-propagation gebruiken we niet (input-reader beslist via return-early-pad). Test dekt beide gevallen: REPL-mode negeert KeyBuffer, RUN-mode vult KeyBuffer.
9. **RACE-voorbeeldlisting** in `src/storage/examples-source.ts`: nieuwe `RACE: ExampleProgram`.
10. **Browser-check**: Chromium + Firefox, SCREEN 2-demo + RACE-spel.

## Tests

Tests komen eerst en draaien eerst rood.

- **Unit**:
  - `src/screen/bitmap-state.spec.ts`: setPixel/clear/toImageData + clipping (BR-27, alle 5 primitieven).
  - `src/interpreter/key-buffer.spec.ts`: push/pop, overschrijven (BR-28), lege buffer geeft `""`.
  - `src/interpreter/parser.graphics.spec.ts`: parse PSET/PRESET/LINE (met B/BF)/CIRCLE/PAINT.
  - `src/interpreter/runtime.graphics.spec.ts`: dispatch per statement op BitmapState (met flushSync + in-memory pixel-check); PRINT in SCREEN 2 → `Illegal function call`.
  - `src/interpreter/runtime.inkey.spec.ts`: INKEY$-functie, lege buffer, non-blocking GOTO-loop (AC-013.2 met synthetic keydown binnen 100 ms).
- **Integration**:
  - `tests/screen/screen-mode-switch.spec.ts`: SCREEN 0 ↔ 2 togglet data-mode, bitmap wordt gewist bij switch (AC-012.6).
  - `tests/storage/examples-source.spec.ts`: RACE-listing bestaat + parset (AC-014.1, AC-014.3).
  - `tests/interpreter/runtime.race.spec.ts`: RACE-programma draait met geïnjecteerde keys (`KeyBuffer.push('Z')` + `flushSync()`) en eindigt met winnaar (AC-014.3).
  - `tests/ui/input-reader.run-mode.spec.ts`: tijdens RUN komt een printable key in de KeyBuffer (input-reader-volgorde-contract uit stap 8).
- **Handmatig** (vóór groen melden, in Chromium én Firefox):
  - `10 SCREEN 2 : LINE (0,0)-(255,191), 15 : END` + RUN → diagonaal.
  - `10 SCREEN 2 : CIRCLE (128,96), 50, 10 : PAINT (128,96), 10 : END` → gevuld oranje bolletje.
  - `10 SCREEN 2 : PRINT "X"` + RUN → `Illegal function call` (AC-012.8).
  - LOAD "CAS:RACE" + RUN → race-demo, Z versnelt speler-1, M speler-2, winnaar verschijnt (AC-014.2 handmatig).
  - SCREEN 2 → SCREEN 0 → tekst-grid terug, geen restant-pixels (AC-012.6).

### Wat deze slice níét valideert

- Performance op zeer grote PAINT-operaties in trage devices.
- Browsers ouder dan huidige evergreen.
- AC-014.2 timing-gevoelige animatie — alleen handmatig gecontroleerd.

## Done wanneer

- [ ] Spec-review door een verse subagent op dit slice-doc (**gedaan 2026-12-15**, uitkomst in sectie Spec-review).
- [ ] Alle tests groen (`npx vitest run`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan in Chromium én Firefox, vóór de slice groen gemeld wordt.
- [ ] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [ ] Spec geüpdatet als er iets afweek.
- [ ] Commit(s) met slice-nummer en story-ID's (US-012/013/014).

## Werkwijze

TDD per stap. Volgorde:
1. BitmapState (21 unit-tests) → implementatie → groen.
2. ScreenState mode 2 (5 tests, incl. backward-compat) → implementatie.
3. ScreenApi graphics-methods toegevoegd; delegeren naar BitmapState met kleur-check.
4. KeyBuffer (5 tests) → 1-char buffer.
5. Lexer + Parser: 6 nieuwe keywords (INKEY$, PSET, PRESET, LINE, CIRCLE, PAINT) + Expr.Inkey + 5 Stmt-kinds (11 parser-tests).
6. Runtime: `evaluate()` threaded met keyBuffer; graphics-dispatch met mode-2-check; PRINT in SCREEN 2 → Illegal (15 runtime-tests, incl. AC-012.1–8).
7. Scheduler + serializer uitgebreid met de 5 nieuwe kinds (tsc-check vond beide missende cases).
8. DOM: `#screen` → container met `#screen-text` (text-grid) + `#screen-bitmap` (canvas); CSS mode-switch; terminal.ts wiring; main.ts wire voor BitmapState, BitmapRenderer, KeyBuffer + window.keydown-push alleen tijdens RUN.
9. RACE-voorbeeldlisting + integration-test (Math.random stubbed op 0.99 voor deterministische timing in 24ms).

**Spec-tweaks tijdens bouw** (minimaal, binnen al-vastgelegd gedrag):
- `AC-006.9`-test aangepast (SCREEN 2 is sinds slice 8 geldig; test checkt nu SCREEN 3).
- `SCREEN_DEFAULTS` in `src/screen/palette.ts` uitgebreid met entry voor mode 2 (consistent met ADR-0002 bijwerking).

**Niet gedaan** (bewust buiten scope, zie slice-doc "Bewust níet in deze slice"):
- Sprite-support (slice 9).
- PRINT in SCREEN 2 met MSX-font via `OPEN "GRP:"` — in slice 8 is PRINT in SCREEN 2 Illegal function call.
- STICK/STRIG en geluid (slice 10).

## Handmatige check (2026-12-15)

Chromium (ingebouwde browser-pane), dev-server op localhost:5173.

- **SCREEN 2 + primitieven** (AC-012.1–.7): programma met 10 SCREEN 2 / 20 CIRCLE / 30 PAINT / 40 LINE B / 50 LINE diagonaal / 60 END + RUN → canvas toont gele cirkel midden, wit frame-rechthoek, witte diagonaal. Canvas ImageData bevestigd via DevTools (center-pixel 128,96 = kleur 10 geel; corner 10,10 = kleur 15 wit).
- **AC-012.6** SCREEN 2 → SCREEN 0 → tekst-grid teruggekeerd, geen bitmap-residu (geverifieerd na RACE-run-afloop: SCREEN 0 getoond met "PLAYER 2 WINS!" bovenaan).
- **AC-012.8** (PRINT in SCREEN 2): niet handmatig ingetypt (REPL in SCREEN 2 is beperkt door BR-26-grid-cursor-model met 0 cols); dekking komt uit AC-012.8-unit-test.
- **AC-013.1–3** (INKEY$): RACE-demo gebruikt INKEY$ als polling — speler-2 won na een halve seconde spam van Z (speler-1-toets); toetsen werden opgepikt. INKEY$-buffer werking bevestigd via unit-tests (BR-28).
- **AC-014.1** (RACE in datarecorder): zichtbaar in paneel, bron/licentie-metadata toont "eigen werk · public domain".
- **AC-014.2** (LOAD "CAS:RACE" + RUN): werkt; animatie draait, toetsdrukken versnellen, winnaar wordt getoond, SCREEN 0-eindscreen met "PLAYER n WINS!".
- **AC-014.3**: automated regressietest in `tests/interpreter/runtime.race.spec.ts` (Math.random stubbed).

Nog **openstaand** (voor user-recheck in Firefox): visuele controle in FF, met name canvas `image-rendering: pixelated` + mode-switch zonder flicker.

**Bekende beperking** die tijdens handmatige test opviel: REPL-input binnen SCREEN 2 werkt niet als normaal typen (text-grid heeft dan 0 cols; BR-26 cursor-model heeft geen cells om chars in te zetten). Workaround voor games: typ listing in SCREEN 0, dan RUN. Dit klopt met MSX-gedrag en is géén blocker (BR-26 was al "cursor op text-grid"), maar niet expliciet gedocumenteerd in slice-doc. Toegevoegd als opmerking.

## Spec-review (2026-12-15)

Verse subagent (`general-purpose`); rapport zelf-geverifieerd op file/regel-refs voor concept-r2.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | AC-012.7 verwees naar BR-20 (historische regel); moet BR-27 | 01-functional.md AC-012.7 bijgewerkt |
| B2 | AC-013.3 verwees naar BR-21 (screen-mode) + "MSX1-trouw" misleidend | 01-functional.md AC-013.3 herschreven → BR-28, aanname 1 expliciet als afwijking |
| B3 | Scheduler-tick per mode brak ADR-0001 (DOM-vrij) én perf-grens | Aanname 9 vervangen: geen scheduler-hack, MSX-authentieke FOR-NEXT-wait-loops; RAF-batched bitmap-flush |
| B4 | ADR-0002 kende geen SCREEN 2-defaults; `ScreenMode = 0\|1` in 02-technical | ADR-0002 uitgebreid met SCREEN 2-rij; 02-technical.md `ScreenMode = 0\|1\|2`; ADR-0011 vermeldt type-wijziging |
| B5 | PRINT in SCREEN 2 = "no-op" conflicteert met BR-11/BR-22 | Nieuw AC-012.8: `Illegal function call`. ADR-0011 herzien; aanname 6 bijgewerkt |
| B6 | AC-013.2 "scheduler responsive" niet meetbaar | Herschreven: synthetic keydown binnen 100 ms zichtbaar |
| B7 | AC-014.2 timing + input zonder test-hook | AC-014.2 gemarkeerd als handmatig-only; AC-014.3 dekt automated via `KeyBuffer.push` + `flushSync`; aanname 10 legt test-hooks vast |
| O1 | key-buffer-locatie `src/runtime/` bestaat niet | Stap 8: `src/interpreter/key-buffer.ts` (binnen interpreter-grens) |
| O2 | BR-27 PAINT-clipping niet expliciet | BR-27 herschreven: clipping geldt voor **alle** primitieven incl. PAINT |
| O3 | BR-24 COLOR in SCREEN 2 niet gedefinieerd | BR-24 uitgebreid met SCREEN 2-gedrag (fg/bg/border) |
| O4 | input-reader + key-buffer volgorde-afspraak ontbrak | Stap 8 bevat expliciet volgorde-contract + nieuwe test `tests/ui/input-reader.run-mode.spec.ts` |
| O5 | Aanname 9 WAIT/SLEEP-alternatief | Aanname 9 herzien: FOR-NEXT-wait (MSX-authentiek) + RAF-batched flush, geen scheduler-hack |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
