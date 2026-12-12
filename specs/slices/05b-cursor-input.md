# Slice 5b — Cursor-based input in het grid

> **Status: geaccepteerd** (2026-12-12, gebruikers-akkoord op concept-r2 + alle productkeuzes). Spec-review-2 (2026-12-12) verwerkt: 9 blockers B1..B9 geadresseerd. ADR-0007 geaccepteerd. Bouw start: TDD per aanname, tests eerst rood.
>
> Vervolg op slice 5a (`05a-grid-screen-statements.md`). Introduceert BR-26 en ADR-0007; schrapt BR-20 inherent.

## Doel

Vervang het `<input>`-element onder het grid door een MSX-authentieke, cursor-gebaseerde invoer: de cursor knippert op zijn huidige (col, row) in het grid; printbare toetsen worden direct in de cel geschreven; Enter commit de regel van `inputStart` tot cursor aan `runtime.runWithTrace`; Backspace wist tot `inputStart`; ←/→/Home/End navigeren binnen de huidige regel. INPUT-mode (slice 4) gebruikt hetzelfde cursor-model met prompt als grid-tekens.

Na slice 5b voelt msx-web als een echte MSX: boot-regel, prompt, cursor, geen aparte input-balk.

## Stories die hierin landen

- **US-012** (nieuw): Grid-cursor-input — AC-012.1 t/m AC-012.10 (zie onder).
- US-001 (direct mode): prompt- en echo-gedrag migreren naar grid-model.
- US-004 (INPUT): INPUT-prompt komt in grid; echo-regel vervalt (BR-20 weg, BR-26 dekt).

## Acceptance criteria

### Uit nieuwe US-012

- [ ] **AC-012.1** — Bij page-load toont het grid: `MSX-web BASIC` (rij 1), lege rij 2, `Ok` (rij 3), `> ` (rij 4); cursor knippert op (3, 4).
- [ ] **AC-012.2** — Typ `A` op prompt → cel (3, 4) krijgt `A`, cursor op (4, 4).
- [ ] **AC-012.3** — Typ `PRINT 1` + Enter → grid toont ` 1 ` op rij 5; nieuwe prompt `> ` op rij 6; cursor op (3, 6).
- [ ] **AC-012.4** — Typ `ABC` → Backspace → cel (5, 4) wordt spatie, cursor op (5, 4). Backspace × 2 meer → cursor op (3, 4), cellen 3-5 zijn spaties.
- [ ] **AC-012.5** — Backspace op `inputStart` → geen effect (cursor blijft, cellen blijven).
- [ ] **AC-012.6** — Typ `HI`, druk `←` → cursor op (4, 4); druk `←` nog eens → cursor op (3, 4). Nog een `←` → geen effect (op `inputStart`). Dan `→` → cursor op (4, 4).
- [ ] **AC-012.7** — Typ `HELLO`, druk `Home` → cursor op (3, 4). Druk `End` → cursor op (8, 4).
- [ ] **AC-012.8** — Typ `10 FOR I=1 TO 1000000:NEXT` + Enter; tijdens `RUN` is de cursor onzichtbaar (`#screen[data-run="1"]` verbergt `.cursor`-sprite). Druk `Esc` → Break-protocol; cursor weer zichtbaar.
- [ ] **AC-012.9** — `INPUT N$` tijdens `RUN`: prompt `? ` wordt in het grid getypt vóór de cursor; typ `ANN` + Enter → `N$ = "ANN"`.
- [ ] **AC-012.10** — Enter op lege regel (cursor = `inputStart`) → nieuwe prompt-regel direct eronder, geen crash.

### Edges & regressies

- [ ] **Edge US-012a** — Typen voorbij kolom 40 (SCREEN 0): wrap naar volgende rij; `→`-nav werkt over rij-grens.
- [ ] **Edge US-012b** — Typen voorbij rij 24 (scroll): oude rijen schuiven op; `inputStart` schuift mee (anders is Backspace-grens onzichtbaar). `inputStart.row -= 1` per scroll; als `inputStart.row < 1` → `inputStart` clampt op (1, 1) en Backspace stopt daar.
- [ ] **Edge US-012c** — Paste (Cmd/Ctrl-V) van `PRINT 2+2` → tekens worden sequentieel via `writeChar` in het grid gezet; één enkele Enter aan het einde commit (geen auto-Enter bij CRLF in clipboard; CRLF wordt ook als teken geschreven en user drukt zelf Enter). *Of* paste met één regel + geen trailing CRLF: tekens in grid, geen Enter.
- [ ] **Edge US-012d** — Browser-shortcuts Ctrl+R, Cmd+Shift+I, F5 enz. worden niet door de input-reader gevangen (geen `preventDefault`).
- [ ] **Edge US-012e** — Pijl-omhoog/omlaag/PageUp/PageDown → `preventDefault` + negeer (geen page-scroll).
- [ ] **Edge US-012f** — Tab-toets: `preventDefault` + niets. (Tab-insert-ratio past niet; focus-cycle valt met geen focusbare elementen vanzelf weg.)
- [ ] **Edge US-012g** — `Enter` voordat user iets getypt heeft, maar na een programma-RUN (nieuwe prompt): commit-regel is leeg → `rt.run('')` → geen output, nieuwe prompt.
- [ ] **Edge US-012h** — Cursor-blink CSS-animation blijft lopen wanneer tabblad op achtergrond staat (geen rAF-pauze). Bij `data-run="1"` wordt de sprite verborgen.

### Bewust níet in deze slice

- Mobiel-touch-input + virtueel toetsenbord (ADR-0007 §Beperkingen).
- IME-input (Chinees/Japans/Koreaans) — fase 1 target is ASCII BASIC.
- Command-history (↑/↓): wellicht latere slice, nu ↑/↓ `preventDefault` + negeren.
- MSX-bitmap-font.
- F-key-rij / KEY ON/OFF.
- Inverse-video / cursor-blink-config.

## Productkeuzes (bevestigd 2026-12-12)

1. **Boot-regel**: simpel `MSX-web BASIC` (geen MSX/Microsoft-replica). Kleur: slice-5a-defaults (`COLOR 15, 4` = wit op blauw) — N1.
2. **Cursor-stijl**: knipperend blok (500 ms aan/uit, inverse van cel eronder, verborgen tijdens `RUN`).
3. **Pijltjes-gedrag**: `←/→` bewegen cursor binnen huidige regel (wrap over row-grens); `Home`/`End` naar `inputStart`/regel-einde. `↑/↓` + PageUp/PageDown genegeerd (met `preventDefault`).
4. **Backspace-semantiek** (open vraag 1 → bevestigd): MSX-style no-shift — Backspace wist de cel vóór de cursor + verplaatst cursor; cellen rechts van cursor schuiven niet op. "Gaten" blijven zichtbaar tot overschrijven.
5. **a11y** (open vraag 2 → bevestigd): `role="application"` op `#screen` (geen `aria-live`), met `aria-label="MSX-scherm"`. Volledige screenreader-dekking is out-of-scope in fase 1 (grid is inherent visueel). Slice-5a's `role="log"` wordt in 5b vervangen — B3.

## Aannames (concept-r2, blockers verwerkt)

1. **Input-reader-architectuur** (ADR-0007): `window.addEventListener('keydown', …)` + `paste`-listener in `src/ui/input-reader.ts`; eigen cursor-sprite. Geen `<input>`, geen `contenteditable`.
2. **State-machine** (één eigenaar — B8, B9): `input-reader.ts` bezit `mode: 'repl' | 'input' | 'run'`. Transities:
   - `repl` → `run` als `rt.run(line)` een `async`-RunResult geeft; weer naar `repl` als `runProgram`-promise settle't of Esc Break triggert.
   - `repl` → `input` wanneer `GridInputController.request()` wordt aangeroepen; weer `repl` na `ok` of definitieve abort.
   - In `run`-mode worden printbare toetsen én pijltjes/Backspace/Enter genegeerd; alleen Esc gaat door.
   - Esc-afhandeling heeft precies één owner: input-reader. `stop-button` wordt afgeslankt tot click-only + `onStop`-callback; geen eigen keyboard-listener (B8).
3. **`inputStart`-tracking** (B5 uitgebreid): `inputStart: {col, row}` en `lineEnd: {col, row}` leven in input-reader (niet in `ScreenState`). Wordt gezet door een expliciete `inputReader.setInputStart(screen.cursor)`-call direct na elke prompt-write. Reset-regels:
   - Bij `CLS` of `SCREEN n`: ScreenState zendt `onReset`-signaal; input-reader doet `inputStart = {col: 1, row: 1}`, `lineEnd = inputStart`.
   - Bij `LOCATE`-via-runtime: ScreenState zendt `onCursorJump`-signaal; input-reader zet `inputStart = screen.cursor`, `lineEnd = inputStart`.
   - Bij typing, Backspace, pijltjes: input-reader beheert zelf (zie aanname 6).
4. **Scroll + `inputStart`** (B5): bij scroll (`ScreenState.scroll`) stuurt ScreenState een `onScroll`-signaal; input-reader doet `inputStart.row -= 1` en `lineEnd.row -= 1`. Als `inputStart.row < 1`: clamp op `(1, 1)`, `lineEnd` idem; Backspace stopt daar dan.
5. **Regel-leesvolgorde** (B1 — drie-regel-regel): de "huidige regel" loopt van `inputStart` tot `lineEnd`; de commit-string wordt gelezen volgens:
   - **Als `inputStart.row == lineEnd.row`**: lees cellen `[inputStart.col .. lineEnd.col-1]` van die rij.
   - **Anders**:
     - startrij (`inputStart.row`): kolommen `[inputStart.col .. maxCol]`.
     - tussenrijen (`inputStart.row+1 .. lineEnd.row-1`): kolommen `[1 .. maxCol]`.
     - eindrij (`lineEnd.row`): kolommen `[1 .. lineEnd.col-1]`.
   - Concat naar één string zonder trimmen; de prompt-tekens `> ` of `? ` komen zo buiten de range te vallen.
6. **Backspace-semantiek** (bevestigd in Productkeuzes 4): wist de cel 1 positie vóór de cursor en zet cursor daar. Als `cursor == inputStart` → no-op. "Wissen" = cel-char = SPACE + fg/bg = huidige `COLOR`. Cellen rechts van cursor worden **niet** opgeschoven. Als Backspace `cursor` onder `lineEnd` brengt: `lineEnd` schuift mee naar nieuwe `cursor`-positie (MSX-style; de "gat"-cellen rechts van lineEnd gaan uit de regel).
7. **Cursor-sprite-DOM**: één extra `<div class="cursor" data-col="N" data-row="M">` kind van `#screen` (B6 — expliciete `data-col`/`data-row` voor jsdom-testbaarheid). Absolute-position op basis van cursor-coords × cel-breedte/-hoogte via `transform: translate(…)`. CSS-animation 500 ms `opacity` 1↔0. CSS-selector `#screen[data-run="1"] .cursor { display: none; }` (N4 — CSS zelf niet jsdom-testbaar; `data-run`-attribute wél, en dat is de AC).
8. **Cel-breedte/-hoogte-meting**: één keer bij mount via `.cell`-`getBoundingClientRect()`; input-reader gebruikt die constanten. Hermeten bij:
   - `window.resize`,
   - SCREEN-wissel (N7 — kolom-count verandert dus cel-breedte in CSS verandert).
   - In jsdom retourneert `getBoundingClientRect` `{0,0,…}`: dan zijn de pixel-coords `(0, 0)` en test-asserties leunen op `data-col`/`data-row` (aanname 7). Handmatige browser-check dekt het pixel-pad.
9. **Paste-event** (B7): `window.addEventListener('paste', …)` in input-reader. Haalt `event.clipboardData.getData('text/plain')` op; itereert over tekens via `screen.writeChar`. CRLF en LF **in de clipboard-tekst** worden als tekens geschreven (BR-22: LF = rij+1, CR = col=1) — een geplakt `A\nB` geeft dus een "trapje" (N5). Geen auto-split op regels (security — tegen clipboard-auto-execute). Bij lange paste: scherm kan scrollen volgens BR-22. **Test-fixture**: `tests/setup-paste.ts` exporteert een `makePasteEvent(text)`-helper die een `ClipboardEvent` via `new DataTransfer()` construeert; alle paste-tests gebruiken die helper.
10. **REPL-commit** (B2 — één CRLF-pad): bij Enter in `repl`-mode:
    - Lees regel-string per aanname 5.
    - Schrijf exact één `\r\n` naar `screen` (cursor naar begin volgende rij).
    - Roep `runtime.runWithTrace(line)`. Resultaat:
      - `kind: 'out'`: `runtime.onOutput`-pipeline schrijft al zelf `text + '\r\n'` (slice 5a-pad, ongewijzigd).
      - `kind: 'err'`: idem.
      - `kind: 'async'`: `#screen.dataset.run = '1'`; `await runProgram(…)`; `#screen.dataset.run = '0'`.
      - `null` (lege regel): geen output-schrijven.
    - Schrijf dan `'> '` als nieuwe prompt (**zonder** voorafgaande CRLF — die zat al in de output-pipeline of in de Enter-CRLF bij lege regel).
    - Roep `setInputStart(screen.cursor)` + `setLineEnd(screen.cursor)`.
11. **Boot-regel-emit**: eenmalig bij `mountTerminal`-aanroep, vóór de input-reader start: `screen.writeString('MSX-web BASIC\r\n\r\nOk\r\n> ')`; daarna `inputReader.setInputStart(screen.cursor)` + `setLineEnd(screen.cursor)`. Boot-tekens dragen huidige `COLOR` (fg=15, bg=4). Cursor-positie na boot = `(3, 4)`.
12. **Shortcut-afhandeling**: toetsen met `event.ctrlKey || event.altKey || event.metaKey` worden door input-reader niet verwerkt en krijgen géén `preventDefault` (N8 — browser-shortcuts Ctrl+R enz. blijven werken; alleen jsdom-testbaar als "handler returnt early"). Paste gaat via `paste`-event, niet via Ctrl+V-keydown. Ctrl+C/Cmd+C: browser-copy werkt niet (geen selectie in grid); out-of-scope.
13. **Focus-model**: `<body>` krijgt `tabindex="-1"`; input-reader luistert op `window` zodat focus-steal niet relevant is. Geen zichtbare focus-outline; de knipperende cursor is de focus-indicator.
14. **a11y** (B3 definitief): `#screen` krijgt `role="application"` + `aria-label="MSX-scherm"`. **Geen `aria-live`** (botst met `role="application"`). `tests/index-html.spec.ts` wordt bijgewerkt: `role="application"` en géén `aria-live`-assertie meer.
15. **INPUT-mode** (B9 — input-reader blijft owner): `GridInputController` in `src/ui/input.ts` is een dunne delegatie-wrapper boven input-reader.
    - `request(prompt, vars, signal)`: `screen.writeString(prompt)`; `inputReader.setInputStart(screen.cursor)`; `inputReader.setMode('input')`.
    - Wacht op een `commit`-event van input-reader (alleen bij Enter in `input`-mode).
    - Op commit: parse via `parseInputLine(raw, vars)`. `redo` → `screen.writeString('?Redo from start\r\n? ')` + `setInputStart`; blijf in `input`-mode. `ok` → `setMode('repl')`.
    - Abort via signal: `setMode('repl')` + reject.
16. **ScreenState publieke API** (B4): slice 5a's class krijgt **drie nieuwe publieke methoden**, dus "§Scheiding ongewijzigd" is ingetrokken.
    - `setCursorUnchecked(col, row): void` — zet `_cursor` zonder throw; clamp op `[1..cols] × [1..rows]`. Bedoeld voor input-reader na BR-26-nav. Validerende `locate()` (BR-23) blijft bestaan voor runtime.
    - `subscribe` krijgt een tweede variant (of nieuw `onEvent(kind, listener)`-pad) voor `onScroll` en `onReset` en `onCursorJump`. Mechanisme: ScreenState pusht `ScreenEvent`-objecten (`{kind: 'change'|'scroll'|'reset'|'cursorJump'}`); bestaande `subscribe(fn)` blijft werken via adapter die `'change'` passet.
    - Scroll / `cls` / `setScreen` / `locate` emitten hun specifieke event bovenop de change-notify.
17. **debug-panel**: blijft werken; het panel leest `trace` uit `runWithTrace`. Geen aanpassingen nodig.
18. **stop-button** (B8): click-only + `onStop`-callback. Geen eigen keyboard-listener; input-reader roept `onStop` aan bij Esc tijdens `run`-mode.
19. **Backward-compat met tests**: bestaande `tests/ui/terminal.spec.ts` en `tests/ui/input.spec.ts` worden volledig herschreven. Nieuwe tests dispatchen `KeyboardEvent`s op `window`; test-fixtures: `tests/setup-keyboard.ts` (helpers voor printbare, Backspace, Enter, pijltjes) + `tests/setup-paste.ts`. jsdom ≥ 25 vereist (al huidige versie).
20. **Consistentie-invariant** (N6): na elke keydown/paste geldt: `inputStart <= screen.cursor <= lineEnd` in leesvolgorde (startrij-col, dan row-row). Dit wordt in een `input-reader.invariants.spec.ts` getest: random-sequences van printbaar/Backspace/←/→/Home/End mogen deze invariant niet breken (property-based test, 100 sequences).

## DOM-contract (slice 5b)

```html
<main id="app">
  <div id="screen" role="application" aria-label="MSX-scherm" data-mode="0" data-run="0">
    <div class="row">...</div>
    ... (24 rijen) ...
    <div class="cursor" data-col="3" data-row="4" style="transform: translate(…px, …px);"></div>
  </div>
  <!-- geen <form id="prompt"> / <input id="cmd"> meer -->
</main>
```

CSS:
- `.cursor { position: absolute; width: var(--msx-cell-w); height: var(--msx-cell-h); background: var(--msx-15); mix-blend-mode: difference; animation: blink 1s steps(1) infinite; pointer-events: none; }`
- `#screen[data-run="1"] .cursor { display: none; }`
- Cursor-kleur: inverse van de cel eronder via `mix-blend-mode: difference`.
- `data-col`/`data-row` op `.cursor` zijn de **primaire** test-asserties (jsdom-vriendelijk — zie aanname 7).

## Scheiding verantwoordelijkheden

- **ScreenState** (slice 5a + **uitbreiding** per aanname 16): grid + cursor + mode + kleuren + scroll. Weet niets van input. **Nieuw**: `setCursorUnchecked(col, row)` + event-signalen `onScroll` / `onReset` / `onCursorJump` naast de bestaande change-notify.
- **renderer.ts** (slice 5a + kleine uitbreiding): cursor-sprite in-position updaten bij `subscribe`-tick; `data-col`/`data-row` op `.cursor` zetten; `data-run`-attribute op `#screen` beheren; CSS-vars `--msx-cell-w`/`-h` zetten na mount en bij SCREEN-wissel.
- **input-reader.ts** (slice 5b, nieuw): keydown/paste + mode-state-machine. Houdt `inputStart` + `lineEnd`. Luistert op ScreenState's `onScroll`/`onReset`/`onCursorJump` om die te hersynchroniseren. Enige owner van Esc-afhandeling (B8).
- **terminal.ts** (slice 5b, afgeslankt): mount, hookup; geen submit-handler, geen `<form>`. REPL-commit en boot-regel-emit zijn intern aan input-reader. Voert de boot-regel uit en bindt debug-panel.
- **stop-button.ts** (slice 5b, afgeslankt — B8): click-only; `onStop` wordt zowel door clicks als door input-reader's Esc-afhandeling getriggerd (via gedeelde callback).
- **input.ts** (`GridInputController`, slice 5b, herschreven — B9): dunne wrapper die input-reader's mode-switch en commit-pad delegeert.

## Tests (contract)

- `tests/ui/input-reader.spec.ts` — nieuw, dekt AC-012.1..10 + edges a-h. Dispatcht `KeyboardEvent`s op `window`.
- `tests/screen/screen.spec.ts` — uitbreiding: nieuwe `setCursor(col, row)` zonder throw; `onScroll`-signaal.
- `tests/screen/renderer.spec.ts` — uitbreiding: cursor-sprite DOM, positie-update, `data-run`-attribute.
- `tests/ui/input.spec.ts` — herschrijf: `GridInputController` i.p.v. `DomInputController`.
- `tests/ui/terminal.spec.ts` — herschrijf: geen `<form>` + `<input>`; init-boot-regel verifiëren; REPL-commit via keyboard-events.
- `tests/interpreter/runtime.us-004.spec.ts` — check: bestaande INPUT-redo-pad blijft werken via de nieuwe controller.
- `tests/index-html.spec.ts` — update: geen `#prompt`, geen `#cmd` meer; `#screen` krijgt `data-run="0"` initieel.

## Afhankelijkheden

- Slice 5a (opgeleverd; palette, screen, renderer, screen-statements).
- ADR-0007 geaccepteerd.

## Open vragen

Geen meer na concept-r2: Backspace no-shift, a11y-niveau en boot-regel-kleur zijn verwerkt in Productkeuzes 4, 5 en 1. Overige open vragen zijn verwerkt in aannames of expliciet "bewust níet in deze slice".

## Review-tabel (spec-review-2 — 2026-12-12)

| Blocker | Thema | Status | Waar verwerkt |
| --- | --- | --- | --- |
| B1 | Leesvolgorde Enter-commit (aanname 5 vs 10) | Opgelost | Aanname 5 drie-regel-regel |
| B2 | Triple CRLF-emit bij Enter+PRINT | Opgelost | Aanname 10 — één Enter-CRLF, onOutput's trailing CRLF behouden, prompt zonder voorafgaande CRLF |
| B3 | `role="application"` vs `role="log"` | Opgelost | Productkeuze 5 + aanname 14 (geen `aria-live` meer) |
| B4 | ScreenState publieke API | Opgelost | Aanname 16 — `setCursorUnchecked` + event-signalen; "ongewijzigd" is ingetrokken |
| B5 | CLS/SCREEN/LOCATE reset `inputStart` | Opgelost | Aanname 3 + 4 — `onReset`/`onCursorJump` events |
| B6 | `getBoundingClientRect` in jsdom | Opgelost | Aanname 7 — `data-col`/`data-row` als primaire test-assertie |
| B7 | Paste-event in jsdom | Opgelost | Aanname 9 — `tests/setup-paste.ts` + `makePasteEvent` helper |
| B8 | Esc-ownership botst met stop-button | Opgelost | Aanname 2 + 18 — input-reader is enige owner, stop-button click-only |
| B9 | GridInputController vs input-reader owner | Opgelost | Aanname 2 + 15 — input-reader bezit mode-state; controller delegeert |

Niet-blockers N1, N4, N5, N6, N7, N8 verwerkt. N2, N3 geaccepteerd als handmatige-check-rond-de-automatische-tests.

## Status

Concept-r2, klaar voor gebruikers-akkoord. Na akkoord: ADR-0007 → geaccepteerd, bouwen volgens TDD (tests eerst rood, dan groen).
