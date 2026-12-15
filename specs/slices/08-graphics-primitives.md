# Slice 8 — SCREEN 2 + grafische primitieven + INKEY$ + RACE-demo

> **Status: concept-r1** (2026-12-15). Code start pas na de spec-review door een verse subagent en na akkoord van de gebruiker op dit document, inclusief de aannames.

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
- [ ] **AC-012.7** — PSET buiten (0..255, 0..191) → stil genegeerd.
- [ ] **AC-013.1** — INKEY$ in loop + user drukt `X` → `X` verschijnt, buffer daarna leeg.
- [ ] **AC-013.2** — INKEY$ loop zonder toets → non-blocking, scheduler responsive.
- [ ] **AC-013.3** — Twee toetsen snel → 2e beschikbaar bij volgende call, 1e niet verloren (binnen buffer-ruimte; buffer is 1 teken, zie BR-28).
- [ ] **AC-014.1** — RACE-listing in datarecorder met bron/licentie.
- [ ] **AC-014.2** — LOAD "CAS:RACE" + RUN → race-animatie draait, toetsdruk versnelt speler, winnaar wordt getoond.
- [ ] **AC-014.3** — RACE parset en draait foutloos (regressietest via examples-source.spec).
- [ ] **Edge 012a** — LINE zonder B/BF → gewone lijn.
- [ ] **Edge 012b** — LINE met BF → gevulde rechthoek (één call).
- [ ] **Edge 012c** — PAINT zonder omsluitende omtrek → vult tot canvas-rand (acceptabel).
- [ ] **Edge 012d** — CIRCLE zonder kleur → huidige fg.
- [ ] **Edge 012e** — SCREEN 2 zonder voorafgaande CLS → canvas wordt eerst zwart.
- [ ] **Edge 013a** — INKEY$ als geen toets → `""`.
- [ ] **Edge 013b** — Esc tijdens RUN breekt via US-010 AC-010.4; INKEY$ ziet Esc NIET.
- [ ] **Edge 013c** — Pure Shift/Ctrl/Alt → `""`.

### Bewust níet in deze slice

- **Sprites** (`SPRITE$`, `PUT SPRITE`) — slice 9, optioneel.
- **PRINT in SCREEN 2 met MSX-font** — slice 9 of later. In slice 8: `PRINT` in SCREEN 2 is no-op naar canvas (geen fout).
- **STICK/STRIG** — slice 10, optioneel.
- **Geluid** — out-of-scope fase 0.
- **COLOR-wissel binnen SCREEN 2** — `COLOR fg, bg` werkt wel (sets huidige fg/bg voor primitieven), maar effect op reeds-getekende pixels of op canvas-achtergrond is bewust niet herteken-triggerend; nieuwe pixels gebruiken nieuwe fg/bg, oude blijven. Dit is een aanname (zie Aannames).

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **INKEY$-buffer = 1 teken.** MSX1 gebruikt een 7-char-buffer, maar voor fase 1 is 1 char simpeler én sluit aan bij het gros van game-loops (polling vaker dan toets-druk). BR-28 legt dit vast.
2. **INKEY$-mapping voor speciale toetsen.** In slice 8 alleen printable ASCII + spatie + Enter (CHR$(13)). Pijl-keys/functie-toetsen komen in een latere slice als games ernaar vragen.
3. **COLOR tijdens SCREEN 2.** Nieuwe pixels gebruiken nieuwe fg/bg. Reeds-getekende pixels veranderen niet (geen retekenen). PAINT zonder `c` gebruikt huidige fg.
4. **PAINT-algoritme = flood-fill op kleurgelijkheid.** Startpixel-kleur bepaalt wat vervangen wordt; stopt bij elke pixel met andere kleur. Buiten canvas-grens is ook een "stop" (clipping per BR-27).
5. **CIRCLE-aspect = 1 (geen MSX-aspectcorrectie).** MSX-CIRCLE neemt pixel-aspect-ratio mee; wij tekenen zuivere cirkels. Reden: canvas-pixels zijn vierkant.
6. **PRINT in SCREEN 2 = no-op naar canvas.** Cursor-state in verborgen tekst-grid wordt wel bijgewerkt; op SCREEN 0 retour staat de tekst in het grid.
7. **RACE-spel-mechaniek.**
   - 2 spelers, 2 horizontale balken van 10 px hoog op y=80 en y=100.
   - Startpositie x=10; finish op x=240.
   - Elke tick (60 Hz) advanceert `RND(1) * 2` pixels (0–1 random); ingedrukte speler-toets geeft +2 bonus bij volgende tick. Toets-mapping: speler-1 = `Z`, speler-2 = `M`. INKEY$ wordt elke tick gepolled.
   - Eerste speler op x=240 wint; "PLAYER 1 WINS!" of "PLAYER 2 WINS!" bovenaan in SCREEN 0 getoond (SCREEN 0 wordt na END gereset).
   - Compleet eigen listing (public domain, geen Caviarace-source overgenomen).
8. **ADR-0011 is de rendering-aanpak.** Twee DOM-lagen (`#screen-text` + `#screen-bitmap`), data-mode-attribuut switcht.
9. **Scheduler-tick = 16 ms (60 Hz) default voor RUN-loop.** Bestaande scheduler gebruikt `queueMicrotask`/`setTimeout(0)`; voor game-loop pass `setTimeout(_, 16)` tussen iteraties om de UI responsive te houden én animatie te zien. Dit raakt mogelijk bestaande non-game programs (langzamer), dus aanname: **alleen** in SCREEN-2-mode wordt de tick vertraagd; SCREEN-0/1 behoudt huidige snelheid.
10. **Canvas-flush = per-frame batched** (requestAnimationFrame). PSET/LINE/CIRCLE/PAINT schrijven naar een in-memory pixel-array; één `putImageData` per RAF tekent alles. Reden: PAINT op volle canvas = 49152 pixels; één putImageData is ~1 ms, 49152 fillRects is seconden.

## Gedrag na opslaan en na een fout

- `PSET (300, 100), 15` in SCREEN 2 → stil genegeerd (clipping, BR-27). Geen runtime-exception.
- `PSET (0, 0), 16` → `Illegal function call` (kleur buiten 0..15).
- `SCREEN 3` → `Illegal function call` (AC-006.9, bijgewerkt).
- `LINE (0, 0)-(50, 50)` zonder kleur → gebruikt huidige fg.
- `CIRCLE (0, 0), -5` → `Illegal function call` (r < 0).
- `PAINT (300, 300), 8` → startpunt buiten canvas → stil no-op.
- INKEY$ in direct-mode: werkt ook, geeft meestal `""` omdat REPL al toetsen afvangt; acceptabel edge-case.

## Routes

*(Niet van toepassing; dit is een client-only SPA.)*

## Technische stappen

0. **Eerst de spec:** fase 0 en 1 zijn bijgewerkt (US-012/013/014, BR-27/28, AC-006.9 gecorrigeerd, ADR-0011). Dit is de staat waarop slice 8 voortbouwt.
1. **ADR-0011 akkoord** (onderdeel van user-akkoord op dit slice-doc).
2. **DOM-herstructurering**: `index.html` — `#screen` wordt container, met `#screen-text` (bestaand grid naam-ge-aliasd) en `#screen-bitmap` (nieuwe `<canvas width=256 height=192>`) als siblings. CSS: `[data-mode="2"] #screen-text { display:none }` en andersom.
3. **`src/screen/bitmap-state.ts`** (nieuw): pixel-array Uint8Array(256*192), setPixel(x,y,c), clear(bg), toImageData() → gebruikt TMS9918-palet via bestaande `src/screen/palette.ts`.
4. **`src/screen/bitmap-renderer.ts`** (nieuw): houdt refs naar canvas + BitmapState; `flush()` roept `ctx.putImageData(state.toImageData())`; subscribes op state-dirty-flag, RAF-batched.
5. **`ScreenState.setMode(n)`** uitbreiden: n=2 → zet `data-mode="2"` op `#screen`-container, roept `bitmapState.clear(bg)`.
6. **Parser + AST**: `SCREEN 2` werkt al (parser accepteert integer-arg); runtime-check SCREEN-dispatch uitbreiden met n=2. Nieuwe statements: `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT`. Elk met eigen parse-regel: `PSET (expr, expr) [, expr]`, enz. `LINE` heeft optionele `, B` of `, BF` post-args — speciale parse.
7. **`INKEY$`** als nieuwe string-functie in de function-registry. State-buffer (1 char) in `src/ui/input-reader.ts` of nieuwe `src/runtime/key-buffer.ts` module: window-keydown-listener pushed naar buffer; `INKEY$`-functie pops.
8. **Scheduler-aanpassing**: SCREEN-2-mode gebruikt `setTimeout(_, 16)` tussen iteraties. Mode wordt uit ScreenState gelezen.
9. **RACE-voorbeeldlisting** in `src/storage/examples-source.ts`: nieuwe `RACE: ExampleProgram` naast HELLO/COUNT/GUESS.
10. **Browser-check**: Chromium + Firefox, SCREEN 2-demo + RACE-spel.

## Tests

Tests komen eerst en draaien eerst rood.

- **Unit**:
  - `src/screen/bitmap-state.spec.ts`: setPixel/clear/toImageData + clipping (BR-27).
  - `src/runtime/key-buffer.spec.ts`: push/pop, overschrijven (BR-28), Esc negeren.
  - `src/interpreter/parser.graphics.spec.ts`: parse PSET/PRESET/LINE (met B/BF)/CIRCLE/PAINT.
  - `src/interpreter/runtime.graphics.spec.ts`: dispatch per statement op BitmapState (met in-memory mock, geen echte canvas).
  - `src/interpreter/runtime.inkey.spec.ts`: INKEY$-functie, lege buffer, non-blocking loop.
- **Integration**:
  - `tests/screen/screen-mode-switch.spec.ts`: SCREEN 0 ↔ 2 togglet data-mode, bitmap wordt gewist bij switch.
  - `tests/storage/examples-source.spec.ts`: RACE-listing bestaat + parset.
  - `tests/interpreter/runtime.race.spec.ts`: RACE-programma draait en eindigt.
- **Handmatig** (vóór groen melden, in Chromium én Firefox):
  - Typ `10 SCREEN 2 : LINE (0,0)-(255,191), 15 : END` + RUN → zie diagonaal.
  - Typ `10 SCREEN 2 : CIRCLE (128,96), 50, 10 : PAINT (128,96), 10 : END` → gevuld oranje bolletje.
  - LOAD "CAS:RACE" + RUN → race-demo, drukken op Z versnelt speler-1, M speler-2, winnaar verschijnt.
  - SCREEN 2 → SCREEN 0 → tekst-grid terug, geen restant-pixels.

### Wat deze slice níét valideert

- Performance op zeer grote PAINT-operaties in traag device.
- Browsers ouder dan huidige evergreen.

## Done wanneer

- [ ] Spec-review door een verse subagent op dit slice-doc, uitkomst in sectie Spec-review.
- [ ] Alle tests groen (`npx vitest run`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan in Chromium én Firefox, vóór de slice groen gemeld wordt.
- [ ] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [ ] Spec geüpdatet als er iets afweek.
- [ ] Commit(s) met slice-nummer en story-ID's (US-012/013/014).

## Werkwijze

<!-- in te vullen tijdens bouw -->

## Handmatige check (<datum>)

<!-- in te vullen -->

## Spec-review (<datum>)

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
|   |           |                     |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
