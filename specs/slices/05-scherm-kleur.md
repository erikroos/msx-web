# Slice 5 — Scherm & kleur (SCREEN/COLOR/CLS/LOCATE + grid + cursor-input)

> **Status: concept** (2026-12-12). Spec-review-1 en gebruikers-akkoord nog niet rond. Bouw start pas daarna.
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`), ADR-0002 (TMS9918-palet) of eerdere slice-docs.

## Doel

Na deze slice is het scherm **MSX-authentiek**: een vaste tekst-grid (40×24 in SCREEN 0, 32×24 in SCREEN 1), elke cel heeft een eigen voor- en achtergrondkleur uit het TMS9918-palet (ADR-0002), er is een zichtbare border, en de cursor knippert op zijn positie in het grid. `PRINT` schrijft cel-voor-cel met wrap en scroll (BR-11 volledig); `CLS` wist het grid; `LOCATE` verzet de cursor; `COLOR` zet de effectieve fg/bg/border-kleur; `SCREEN 0`/`SCREEN 1` wisselt modus, wist het scherm en reset kleuren naar defaults (ADR-0002: `COLOR 15, 4, 4`).

Tegelijk verhuist de REPL- en INPUT-invoer **in het grid**: de gebruiker typt direct op de cursor-positie i.p.v. in een los `<input>`-element onder het scherm. BR-20 (REPL-echo) vervalt daarmee — de getypte tekst staat per definitie in het grid.

## Stories die hierin landen

- US-006 (SCREEN/COLOR/CLS/LOCATE): AC-006.1 t/m AC-006.9
- US-001 restant: BR-11 wrap + scroll + tab-breedte volgt SCREEN-mode (14 in SCREEN 0, 8 in SCREEN 1) — uitgesteld uit slice 4
- Infra: cursor-based input-model (vervangt BR-20 REPL-echo) — nieuwe BR-26

## Acceptance criteria (uit fase 1)

### Uit US-006

- [ ] **AC-006.1** — `CLS` → scherm leeg, cursor op (1, 1).
- [ ] **AC-006.2** — `SCREEN 0`, `LOCATE 10, 5`, `PRINT "X"` → `X` op kolom 10, rij 5.
- [ ] **AC-006.3** — `COLOR 15, 4`, `PRINT "A"` → cel met `A` heeft `data-fg="15"` en `data-bg="4"`.
- [ ] **AC-006.4** — `SCREEN 1` → grid wordt 32×24 en wordt gewist.
- [ ] **AC-006.5** — `SCREEN 0`, `LOCATE 41, 1` → `Illegal function call`.
- [ ] **AC-006.6** — `SCREEN 1`, `LOCATE 33, 1` → `Illegal function call`.
- [ ] **AC-006.7** — `LOCATE 0, 0` → `Illegal function call` (1-based).
- [ ] **AC-006.8** — `COLOR 16` → `Illegal function call`.
- [ ] **AC-006.9** — `SCREEN 2` → `Illegal function call`.

### Edges & BR-11-wrap/scroll (nieuw in deze slice)

- [ ] **Edge US-006a** — Bij pagina-load: SCREEN 0, cursor op (1, 1), kleuren = ADR-0002 defaults (`COLOR 15, 4, 4`).
- [ ] **Edge US-006b** — `COLOR` zonder argumenten → effectieve fg/bg/border blijven ongewijzigd, geen fout.
- [ ] **Edge US-006c** — `COLOR , , 6` (alleen border) → fg/bg blijven, border wordt 6.
- [ ] **Edge US-006d** — Negatief argument `COLOR -1` → `Illegal function call`.
- [ ] **Edge US-006e** — Char voorbij kolom 40 (SCREEN 0): auto-wrap naar volgende rij, kolom 1. `PRINT` met 41 chars → rij `n` vol tot kolom 40 + rij `n+1` kolom 1 = 41e char.
- [ ] **Edge US-006f** — Char op rij 24, kolom 40 + newline (van trailing PRINT): grid scrollt 1 rij omhoog; cursor blijft op (1, 24); rij 1 is weg.
- [ ] **Edge US-006g** — Multi-regel-scroll: 30× `PRINT i` toont alleen de laatste 24 regels; de eerste zes zijn weg-gescrollt.
- [ ] **Edge US-006h** — `PRINT 1,2` in SCREEN 0: tab-kolom = 14 (als tot nu toe). `PRINT 1,2` in SCREEN 1: tab-kolom = 8 (nieuw).
- [ ] **Edge US-006i** — `SCREEN 0`, `CLS`, `COLOR 15, 0` (bg = transparent-kleur 0) → cellen krijgen `data-bg="0"`, visueel overgenomen van de effectieve bg (ADR-0002 §Kleur 0). Kleur 0 is dus géén foutwaarde bij `COLOR`.
- [ ] **Edge US-006j** — `PRINT CHR$(12)` → wist scherm + cursor (1, 1), identiek aan `CLS` (MSX-conventie: `CHR$(12)` = form feed).
- [ ] **Edge US-006k** — `PRINT CHR$(13)` → cursor naar kolom 1 van zelfde rij; `CHR$(10)` → cursor naar volgende rij, zelfde kolom. (Aanname 10 — ter bevestiging.)

### Cursor-input-model (nieuwe BR-26)

- [ ] **Edge BR-26a** — Bij start staat de cursor op (1, 1) en knippert. Printbare toets (letter, cijfer, symbool) → write in cel + cursor rechts.
- [ ] **Edge BR-26b** — Backspace → cursor terug 1 kolom (minimaal tot de begin-kolom van de huidige REPL-regel), cel wordt gewist. Nooit voorbij de regel-start-positie.
- [ ] **Edge BR-26c** — Enter → regel wordt gelezen van begin-positie tot cursor, doorgegeven aan `runWithTrace`; cursor naar begin van volgende rij; eventuele output volgt dáár.
- [ ] **Edge BR-26d** — Esc tijdens `RUN` → bestaande Break-protocol blijft; cursor wordt niet verplaatst (fout + cursor naar nieuwe rij).
- [ ] **Edge BR-26e** — Pijltjes/Home/End negeren voor slice 5 (alleen Backspace en Enter werken als line-edit).

### Bewust níet in deze slice

- Grafiek-modes `SCREEN 2+` (buiten fase 1; slice 8).
- MSX bitmap-font / character ROM: blijft `ui-monospace` in slice 5; eventueel losse fixup of slice 6+.
- Pijltjestoetsen voor history/line-navigation: slice 6 of later.
- `KEY ON/OFF` en function-key-rij onderaan het scherm: niet in fase 1-scope.
- `VPEEK`/`VPOKE` + VRAM-directe toegang: niet in fase 1-scope.
- `WIDTH n` (kolombreedte veranderen binnen SCREEN 0): niet in fase 1-scope.
- Inverse video / cursor-flash-snelheid-configuratie: niet in slice 5.
- Datarecorder-interactie met schermstate: slice 6.

## Productkeuzes (bevestigd 2026-12-12)

1. **Rendering-architectuur** = MSX-cel-grid (geen log-stijl).
2. **Input-model** = cursor in het grid (geen aparte `<input>`-balk).
3. **Border** = zichtbaar maar bescheiden (CSS-rand, kleur = effectieve border).
4. **Font** = ui-monospace in slice 5; bitmap-font eventueel later.

## Aannames (ter bevestiging)

1. **Grid-DOM**: `#screen` wordt 24 rijen `<div class="row">`, elk met 40 (SCREEN 0) of 32 (SCREEN 1) `<span class="cell" data-fg data-bg>`. Elke cel-span heeft altijd exact 1 character (default `' '`). Cursor = één aparte `<span class="cursor">` die absoluut gepositioneerd staat boven de cel op (col, row).
2. **Border**: `#screen` krijgt een CSS-border van 16 px, kleur via CSS-variable `--border-color` die wordt gezet op basis van `screen.borderColor`. Border is onderdeel van `#screen` (niet een losse wrapper), zodat layout eenvoudig blijft.
3. **Palet**: elke kleur 1–15 uit ADR-0002 wordt gerendered als expliciete CSS-variable `--msx-1` … `--msx-15`. Kleur 0 ("Transparent") gebruikt in `data-bg` de effectieve bg-kleur van het scherm, in `data-fg` de effectieve bg (zoals ADR-0002 toelicht); dit lost via de CSS-rule `[data-bg="0"] { background: var(--msx-bg-effective); }` op.
4. **PRINT-char-write**: elke character die `PRINT` genereert wordt één-voor-één door de runtime naar de screen geschreven via `screen.writeChar(code: number)`. Numerieke formattering en separator-logica blijven in `runtime.formatPrint`, maar `emit()` wordt daarna karakter-per-karakter aan `screen.writeChar` doorgegeven. Hierdoor werkt wrap automatisch op character-niveau (BR-11).
5. **PRINT-tab-breedte** schakelt tussen SCREEN 0 en SCREEN 1: 14 kolommen in SCREEN 0, 8 in SCREEN 1. De formatter leest de huidige mode via een nieuwe `screen.tabWidth`-accessor (geen globals).
6. **PRINT trailing newline**: na elke PRINT-regel (zonder trailing `;`/`,`) stuurt de runtime een CRLF-equivalent naar screen: `screen.writeChar(13)` + `screen.writeChar(10)` — identiek aan Edge US-006k. Trailing `;` of `,` onderdrukt dit zoals in slice 4.
7. **Cursor-advance regels** (BR-22 in de spec-update hieronder):
   - Na elke printbare write: `col += 1`. Als `col > maxCol`: `col = 1`, `row += 1`.
   - Als `row > 24`: scroll (rij 1 valt weg, alles schuift 1 op, rij 24 wordt leeg met default bg), `row = 24`.
   - `CHR$(13)` = CR: `col = 1`, `row` blijft.
   - `CHR$(10)` = LF: `row += 1` (met scroll als nodig), `col` blijft.
   - `CHR$(12)` = CLS: alias voor `CLS` statement.
8. **LOCATE-parsing**: `LOCATE col, row [, cursor_on]`. De `cursor_on` 3e-argument (0 of 1) wordt in slice 5 geparsed maar genegeerd (geen fout); echte cursor-aan/uit komt eventueel later. `col` en `row` zijn 1-based integers; 0 of negatief → `Illegal function call`.
9. **COLOR-argumenten optioneel**: `COLOR` accepteert `COLOR`, `COLOR fg`, `COLOR fg, bg`, `COLOR fg, bg, border`. Weggelaten argumenten (bv. `COLOR , , 6`) blijven ongewijzigd. Elk waarde-argument moet een integer 0–15 zijn; buiten bereik → `Illegal function call`. Kleur 0 is **wel** een geldige waarde (geen fout), zie Edge US-006i.
10. **CHR$(13)/CHR$(10)-gedrag** in grid: CR = kolom 1 zelfde rij, LF = volgende rij zelfde kolom (zoals MSX en teletype-conventie). **Ter bevestiging** — een MSX-kenner zou kunnen zeggen dat sommige MSX-firmwares CR + LF als "goto kolom 1 volgende rij" implementeren. Als jij liever MSX-strict ziet, hoor ik graag.
11. **Cursor-blinkering**: CSS-animatie `cursor-blink` die `opacity` tussen 1 en 0 wisselt op interval 500 ms. Tijdens `RUN` (async executie) gaat de cursor uit; na afloop weer aan.
12. **REPL-regel-begin-positie**: elke REPL-prompt start op (1, `row`) met `row` = huidige cursor-rij. Begin van de "actieve input" wordt onthouden als `inputStart = {col, row}` zodat Backspace daar stopt (BR-26b). Zo kan de user geen output van een vorige regel wissen.
13. **Prompt-teken**: de prompt-char (`>` voor REPL, `? ` voor INPUT) wordt **als gewone characters** in de grid geschreven, net zoals op MSX. De oude `#prompt::before`-CSS vervalt; geen `data-prompt`-attribute meer.
14. **MSX-boot-regel**: bij pagina-load schrijft de UI één begroetings-regel naar het grid, zoals een echte MSX: bijvoorbeeld `MSX-WEB BASIC v0.5` + lege regel + `Ok` + newline + `> ` + cursor. Exacte tekst **ter bevestiging** — ik stel voor `MSX-web BASIC` zonder versienummer (versie leeft al in README/Pages) en de klassieke `Ok` als klaar-voor-input-indicator.
15. **Scherm-state resette bij `NEW`?** Nee: BR-15 zegt al "scherm-mode en scherm-inhoud blijven ongewijzigd". Bij `CLS` wel. Bij `RUN` ook niet (BR-16). Bevestigt consistente state.
16. **INPUT-prompt in grid** (vervangt slice 4-aanname 2): tijdens `INPUT` schrijft de runtime het prompt-string + `? ` als characters in het grid op de cursor-positie, de user typt erna direct in het grid, Enter commit. Backspace-grens is de kolom direct na de prompt (dezelfde bescherming als BR-26b). Geen `data-prompt`-attribuut meer.
17. **INPUT-echo-regel na commit**: bestaat niet meer apart — de user heeft al in het grid getypt, cursor staat na de getypte tekst, Enter → newline (CRLF naar grid) → programma vervolgt.
18. **`?Redo from start`**: wordt als tekst-regel naar het grid geschreven (character-stream), gevolgd door CRLF en een nieuwe `? `-prompt op de volgende rij. `data-kind="err"` blijft in de DOM niet bestaan (characters liggen in cellen); error-markering kan worden gedaan via tijdelijke `COLOR` of een `data-err`-attribute op de rij-span — **ter bevestiging** of we error-kleur willen.
19. **Debug-panel** blijft ongewijzigd buiten `#screen`.
20. **Stop-knop** blijft buiten `#screen`, onderaan.

## Spec-wijzigingen vóór bouwen (eerst de spec)

Nieuwe BR's in `01-functional.md`:

- **BR-21 Screen-mode default & wissel.** Bij pagina-load: `SCREEN 0`, cursor (1, 1), `COLOR 15, 4, 4` (ADR-0002). `SCREEN n` met `n ∈ {0, 1}` wist het grid, reset cursor naar (1, 1) en reset effectieve COLOR naar de ADR-0002 defaults voor die modus. `SCREEN n` met `n ∉ {0, 1}` → `Illegal function call`, grid blijft.
- **BR-22 Cursor-advance.** Printbare char naar screen → cel op (col, row) krijgt char + effectieve kleuren, `col += 1`. `col > maxCol`: `col = 1`, `row += 1`. `row > 24`: scroll 1 rij omhoog (rij 1 valt weg; rij 24 wordt lege cellen met default bg), `row = 24`. CR = kolom 1 zelfde rij; LF = volgende rij zelfde kolom (met scroll); CHR$(12) = `CLS` equivalent.
- **BR-23 LOCATE.** `LOCATE col, row` zet cursor (1-based). Buiten bereik `(col < 1 || col > maxCol || row < 1 || row > 24)` → `Illegal function call`. Optioneel 3e argument `cursor_on` (0/1) wordt in fase 1 geparsed maar genegeerd.
- **BR-24 COLOR.** `COLOR [fg][, bg][, border]`. Elke waarde 0–15 of weggelaten; buiten bereik → `Illegal function call`. Weggelaten → behoud huidige. Alle weggelaten (`COLOR` zonder args) → no-op.
- **BR-25 Border.** Effectieve border-kleur wordt visueel als rand rond het grid getoond; CSS-breedte 16 px in fase 1. Kleur 0–15 uit het palet.
- **BR-26 Cursor-input-model (vervangt BR-20).** Keyboard-input gaat direct naar de cursor-positie in het grid: printbare toets → write + cursor advance; Backspace → cursor terug + cel wissen (stopt op `inputStart`); Enter → regel-uitlezen tot cursor + runWithTrace + newline. BR-20 (echo-regel in `#output`) vervalt — de echo is inherent aan het grid-model.

Fase 2 (`02-technical.md`) nieuwe sectie:

- **§Scherm-rendering**: `src/screen/` met `palette.ts` (kleur-constanten + defaults per modus uit ADR-0002), `screen.ts` (`ScreenState`: `mode`, `grid: Cell[][]`, `cursor: {col, row}`, `fg`, `bg`, `border`, `inputStart`), `renderer.ts` (DOM-mount, cell-reconciliatie, cursor-sprite), `input-reader.ts` (`window`-keydown → `ScreenState.writeChar` of control-key).
- **§Projectstructuur** uitbreiden met de nieuwe modules.
- **§INPUT-suspension-protocol** herzien: prompt-string wordt via `screen.writeString(prompt)` in het grid gezet; `InputController.request` gebruikt dezelfde grid-input-reader als de REPL.

ADR-overweging:

- **ADR-0007 Cursor-based input-model** (nieuw). Alternatieven: `<input>`-element onder grid (slice 5 keuze af); contenteditable op het grid. Beslissing: keydown-listener op `window` + eigen cursor-sprite. Rationale: MSX-authentiek, geen tekst-flow-conflict met grid-cellen. Gevolgen: toegankelijkheid (ARIA-live blijft op de grid-container; screen-readers krijgen de cel-inhoud). Als jij liever geen ADR wilt kunnen we 't ook als aanname in dit doc houden — mijn voorkeur: wél ADR, want het is een kernkeuze die slice 5 en later bepaalt.

## Modules (nieuw en gewijzigd)

| Pad | Doel | Nieuw / Gewijzigd |
|-----|------|-------------------|
| `src/screen/palette.ts` | 16-kleur TMS9918 tabel + defaults (ADR-0002) | nieuw |
| `src/screen/screen.ts` | `ScreenState`: grid, cursor, kleuren, mode | nieuw |
| `src/screen/renderer.ts` | DOM-mount van grid + cursor + border | nieuw |
| `src/screen/input-reader.ts` | `window`-keydown → grid-input of Esc | nieuw |
| `src/interpreter/runtime.ts` | `emit()`-pad: character-voor-character naar screen i.p.v. `onOutput(text)` | gewijzigd |
| `src/interpreter/scheduler.ts` | Nieuwe cases voor `Cls`, `Locate`, `Color`, `Screen` | gewijzigd |
| `src/interpreter/parser.ts` | Nieuwe Stmt-kinds: `Cls`, `Locate`, `Color`, `Screen` | gewijzigd |
| `src/interpreter/serializer.ts` | LIST voor nieuwe statements | gewijzigd |
| `src/ui/terminal.ts` | Vervang `<form id="prompt">`-flow door grid-renderer + input-reader | gewijzigd |
| `src/ui/input.ts` (INPUT-controller) | Gebruik screen-input-reader i.p.v. eigen keydown | gewijzigd |
| `index.html` | `<main id="screen">`-wrapper met grid-container; geen `<form>` meer | gewijzigd |
| `src/style.css` | Grid + cell + cursor + border styling; `#prompt`-regels weg | gewijzigd |

## Tests (eerst rood)

- **Unit**:
  - `tests/screen/palette.spec.ts` — 16 kleuren + defaults per modus.
  - `tests/screen/screen.spec.ts` — `ScreenState`-basis: `writeChar`, cursor-advance, wrap, scroll, CR/LF/FF, `cls`, `locate`, `setColor`, `setScreen`, `tabWidth` (14 vs 8).
  - `tests/screen/renderer.spec.ts` — DOM-reconciliatie: cel-content + `data-fg`/`data-bg` komen overeen met ScreenState; cursor-sprite op juiste positie; border-CSS-variable.
  - `tests/interpreter/parser.screen.spec.ts` — parser-tests voor `CLS`, `LOCATE`, `COLOR`, `SCREEN` incl. edges (argument-weglating, negatief, teveel).
- **Runtime-integratie**:
  - `tests/interpreter/runtime.us-006.spec.ts` — AC-006.1 t/m .9 via test-screen (headless `ScreenState`).
  - `tests/interpreter/runtime.us-006-edges.spec.ts` — US-006a t/m k.
  - `tests/interpreter/runtime.print-wrap-scroll.spec.ts` — BR-11 wrap/scroll, PRINT-tab-breedte 14/8.
- **DOM-integration**:
  - `tests/ui/grid-input.spec.ts` — BR-26a t/m e via synthetic KeyboardEvent-flow op `window`.
  - `tests/ui/terminal-grid.spec.ts` — mountTerminal zet grid op, boot-regel verschijnt, user typt `PRINT 2+2` + Enter → ` 4 ` verschijnt op juiste rij.
- **Bestaande tests** die geraakt worden:
  - `tests/ui/terminal.spec.ts` — herschrijven: geen `<form>` meer, submit-handler vervalt.
  - `tests/ui/input.spec.ts` — herschrijven voor grid-input.
  - `tests/interpreter/runtime.print-separators.spec.ts` — gebruik test-screen i.p.v. `onOutput`-callback.
  - `tests/interpreter/runtime.us-004.spec.ts` — INPUT werkt nu via grid; stub-controller leest uit test-screen.
  - `tests/ui/debug-panel.spec.ts`, `tests/ui/stop-button.spec.ts` — DOM-wrapper-check aanpassen.
  - BR-20-tests uit `tests/ui/terminal.spec.ts` vervallen (worden vervangen door BR-26-tests).
- **Handmatig** (vóór done):
  - `CLS`, `COLOR 1, 15`, `PRINT "MSX"` — kleuren visueel kloppen.
  - `LOCATE 20, 12`, `PRINT "HALLO"` — tekst op midden-scherm.
  - `SCREEN 1` → 32 kolommen, `PRINT 1, 2` → tab op kolom 9.
  - 30× `PRINT i` → scroll.
  - Border zichtbaar na `COLOR , , 6`.
  - Firefox + Chrome op live Pages.

### Wat deze slice níét valideert

- Werkelijke MSX-karakter-rendering (we gebruiken `ui-monospace`, niet TMS9918 character ROM).
- Toegankelijkheid voor screen-readers op een grid-UI — ARIA-live-review komt in slice 7.
- Prestaties bij veel scrolls (24× per frame) in oudere browsers; snelle rooktest in Firefox.

## Done wanneer

- [ ] Akkoord gebruiker op dit document en alle aannames (incl. 10, 14, 18).
- [ ] Spec-review door een tweede agent; uitkomst hieronder vastgelegd.
- [ ] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check (lokaal + Pages, Chrome + Firefox): de 6 scenario's hierboven.
- [ ] Code review (`/code-review`); fixes eerst in spec, dan in code.
- [ ] Gecommit met slice-nummer en story-ID's; zichtbaar op main.

## Spec-review (<datum>)

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
|   |           |                     |

## Code review (<datum>)

| # | Finding | Severity | Status | Notitie |
|---|---------|----------|--------|---------|
|   |         |          |        |         |
