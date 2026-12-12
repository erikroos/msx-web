# Slice 5b — Cursor-based input in het grid

> **Status: concept-r1** (2026-12-12). Wordt gebouwd nadat spec-review-2 en gebruikers-akkoord verwerkt zijn.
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

1. **Boot-regel**: simpel `MSX-web BASIC` (geen MSX/Microsoft-replica).
2. **Cursor-stijl**: knipperend blok (500 ms aan/uit, inverse van cel eronder, verborgen tijdens `RUN`).
3. **Pijltjes-gedrag**: `←/→` bewegen cursor binnen huidige regel (wrap over row-grens); `Home`/`End` naar `inputStart`/regel-einde. `↑/↓` + PageUp/PageDown genegeerd (met `preventDefault`).

## Aannames (ter bevestiging)

1. **Input-reader-architectuur** (ADR-0007): `window.addEventListener('keydown', …)` + `paste`-listener in `src/ui/input-reader.ts`; eigen cursor-sprite. Geen `<input>`, geen `contenteditable`.
2. **State-machine**: input-reader heeft twee modes: `repl` (default) en `input` (tijdens US-004 INPUT). INPUT-controller zet mode. Tijdens `run` (asynchrone programma zonder INPUT) negeert de keydown-handler printbare toetsen; Esc blijft werken (Break).
3. **`inputStart`-tracking**: `inputStart: {col, row}` leeft in de input-reader (niet in `ScreenState`). Wordt gezet door de prompt-emitter (REPL `writeString('> ')` → na laatste `> `-teken; INPUT `writeString(prompt)` → na laatste prompt-teken). Mechanisme: input-reader krijgt een expliciete `setInputStart()`-call na elke prompt-write (niet proberen af te leiden uit ScreenState).
4. **Scroll + `inputStart`**: bij scroll (`ScreenState.scroll`) stuurt ScreenState een event dat de input-reader opvangt (nieuw `subscribe`-signaal, of een `onScroll`-callback); input-reader doet `inputStart.row -= 1` en clampt op (1, 1).
5. **Regel-grenzen**: de "huidige regel" loopt van `inputStart` tot de huidige `cursor`-positie bij typing; bij ← of Home blijft de eind-grens staan tot hij overschreven of naar links voorbij gewandeld wordt. Formeel: naast `inputStart` houdt input-reader een `lineEnd: {col, row}` bij — de verst-rechterse positie waar iets getypt staat. Wordt bijgewerkt bij printbaar + bij Backspace (shrinkt mee).
6. **Backspace-semantiek**: wist cel waar cursor nu staat **nee** — wist de cel 1 positie vóór de cursor en zet cursor daar. Als `cursor == inputStart` → no-op. "Wissen" = cel-char = SPACE + cel-fg/bg = huidige `COLOR`-waarden. Als `cursor` niet op `lineEnd` staat, worden de cellen rechts van de nieuwe cursor-positie *niet* opgeschoven (MSX schuift niet in input; de ingetypte tekst heeft "gaten" tot user ze overschrijft). **Ter bevestiging**: alternatief is schuiven zoals een moderne editor; MSX deed het niet.
7. **Cursor-sprite-DOM**: één extra `<div class="cursor">` kind van `#screen`; absolute-position op basis van cursor-coords × cel-breedte/-hoogte. Gebruikt JavaScript om `transform: translate(…)` bij te werken. CSS-animation 500 ms `opacity` 1↔0. CSS-selector `#screen[data-run="1"] .cursor { display: none; }`.
8. **Cel-breedte/-hoogte-meting**: één keer bij mount gemeten via `.cell`-`getBoundingClientRect()`; input-reader gebruikt die constanten. Bij window-resize: her-meten. Fase-1-vereenvoudiging: geen zoom-reactive meting; als user zoomt kan de cursor-sprite tijdelijk een halve cel verschuiven tot de volgende hermeting.
9. **Paste-event**: `window.addEventListener('paste', …)` in input-reader. Haalt `event.clipboardData.getData('text/plain')` op; itereert over tekens via `writeChar`. CRLF en LF in clipboard worden **als tekens** geschreven (BR-22: LF = rij+1, CR = col=1). Geen auto-split op regels (tegen auto-execute-paste-aanvallen uit clipboard; user drukt zelf Enter om te commiten). Bij lange paste: scherm kan scrollen volgens BR-22.
10. **REPL-commit** (Enter): lees chars van `inputStart` tot `lineEnd` leesvolgorde: rij voor rij, kolom 1..maxCol; concat tot string, trim trailing spaties niet (voor exacte rondtrip in debug-panel). Stuur string naar `runtime.runWithTrace`. Resultaat loopt via `runtime.onOutput` → `screen.writeString` + CRLF (ongewijzigd t.o.v. slice 5a). Daarna `screen.writeString('\r\n> ')` + `setInputStart(cursor)`. Als het commit-resultaat `kind:'async'` is: `data-run="1"` op `#screen`; na await van `runProgram`: `data-run="0"` + nieuwe prompt.
11. **Boot-regel-emit**: eenmalig bij `mountTerminal`-aanroep, vóór de input-reader start: `screen.writeString('MSX-web BASIC\r\n\r\nOk\r\n> ')`; daarna `setInputStart({col: screen.cursor.col, row: screen.cursor.row})`. Boot-tekens dragen huidige `COLOR` (fg=15, bg=4).
12. **Shortcut-afhandeling**: toetsen met `event.ctrlKey || event.altKey || event.metaKey` **behalve** de pure modifiers (Shift+teken voor hoofdletter) worden niet door de input-reader verwerkt (geen `preventDefault`). Ctrl+V/Cmd+V is geen apart pad — de browser dispatcht `paste` zelf, en die listener handelt het af. Ctrl+C/Cmd+C → browser-copy werkt niet (geen selectie in grid); ok, geen scope voor copy-uit-grid in 5b.
13. **Focus-model**: het grid krijgt geen zichtbare focus-outline. `<body>` krijgt `tabindex="-1"`; input-reader luistert op `window` zodat focus-steal niet relevant is. Visuele focus-indicator: de knipperende cursor zelf.
14. **a11y**: `#screen` krijgt `role="application"` + `aria-live="polite"` (al aanwezig) + `aria-label="MSX-scherm"`; dat vertelt screenreaders dat dit een eigen-besturing-widget is en ze moeten de live-updates vertellen. Toegankelijkheid voor blinde gebruikers is **niet volledig** in fase 1 (MSX-BASIC in het grid is inherent visueel); zie open vraag onder.
15. **INPUT-mode**: slice 4's `DomInputController` wordt vervangen door `GridInputController` in `src/ui/input.ts`. Request-flow:
    - `screen.writeString(prompt)`; `setInputStart(cursor)`; `mode = 'input'`.
    - Wacht op Enter. Op commit: lees string van `inputStart` tot `lineEnd`, parse via `parseInputLine`.
    - `mode = 'repl'` bij `ok` of `redo`; bij `redo`: schrijf `?Redo from start\r\n`, nieuwe prompt `? `, opnieuw wachten.
    - Abort: zelfde als slice 4 (signal, rejectet promise).
16. **debug-panel**: blijft werken; het panel leest `trace` uit `runWithTrace`. Geen aanpassingen nodig behalve de callers die de regel inlezen.
17. **stop-button**: blijft werken; `onStop` aborteert net als slice 4. Tijdens `RUN` is de knop zichtbaar (niet via grid).
18. **Backward-compat met tests**: bestaande `tests/ui/terminal.spec.ts` en `tests/ui/input.spec.ts` worden herschreven. Nieuwe tests dispatchen `KeyboardEvent`s op `window`. We gebruiken één helper die KeyboardEvents voor printbare tekens en speciale toetsen produceert.

## DOM-contract (slice 5b)

```html
<main id="app">
  <div id="screen" role="application" aria-live="polite" aria-label="MSX-scherm" data-mode="0" data-run="0">
    <div class="row">...</div>
    ... (24 rijen) ...
    <div class="cursor" style="transform: translate(…px, …px); --cur-cell-bg: #ffffff;"></div>
  </div>
  <!-- geen <form id="prompt"> / <input id="cmd"> meer -->
</main>
```

CSS:
- `.cursor { position: absolute; width: var(--msx-cell-w); height: var(--msx-cell-h); background: var(--cur-cell-bg, #ffffff); mix-blend-mode: difference; animation: blink 1s steps(1) infinite; }`
- `#screen[data-run="1"] .cursor { display: none; }`
- Cursor-kleur: inverse van de cel eronder, ongeveer, via `mix-blend-mode: difference`.

## Scheiding verantwoordelijkheden

- **ScreenState** (slice 5a, ongewijzigd): grid + cursor + mode + kleuren + scroll. Weet niets van input.
- **renderer.ts** (slice 5a + kleine uitbreiding): cursor-sprite elk in-position updaten bij `subscribe`-tick; CSS-vars `--msx-cell-w`/`-h` + `--cur-cell-bg` zetten.
- **input-reader.ts** (slice 5b, nieuw): keydown/paste. Houdt `inputStart` + `lineEnd`. Schrijft via `screen.writeChar/writeString`, verplaatst `screen._cursor` via een nieuwe helper (niet direct de private, maar `screen.setCursor(col, row)` zonder validatie-gooi want we komen altijd uit valide state). Scope-wissel via `setMode('repl'|'input'|'run')`.
- **terminal.ts** (slice 5b, afgeslankt): mount, hookup; geen submit-handler; geen Form. REPL-commit is nu intern aan input-reader.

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

## Open vragen (voor gebruiker vóór bouw)

1. **Backspace op "gat"-regel** (aanname 6): MSX-style no-shift, of modern shift-left? Mijn aanbeveling: MSX-style (geen shift). Bevestigen.
2. **a11y-niveau**: `role="application"` voor volledige keyboard-control is standard, maar blokkeert screenreader-voorlezen. Bevestigen dat volledige screenreader-dekking out-of-scope is in fase 1.
3. **Boot-regel-kleur**: in het palet is het slice-5a-default `COLOR 15, 4` (wit op blauw). Boot-regel volgt dit. OK?

## Status

Nog niet door spec-review-2. Zodra gebruiker akkoord geeft op aannames + open vragen: subagent-review, verwerken, bouwen.
