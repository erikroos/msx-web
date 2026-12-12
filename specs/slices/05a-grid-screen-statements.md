# Slice 5a — Grid + screen-statements (SCREEN/COLOR/CLS/LOCATE + BR-11 wrap/scroll)

> **Status: opgeleverd** (2026-12-12). Alle AC-006.1..9 + edges US-006a..k afgevinkt, 461/461 tests groen, Chrome-handmatig oké, perf `FOR I=1 TO 10000:PRINT I:NEXT` = 119 ms (ruim onder BR-11-limiet 2 s). Code-review (medium, 6 findings) verwerkt in commit `a27c319`: 3 important gefixed, 3 nits bewust overgeslagen. Firefox-check: openstaand bij gebruiker (live Pages-deploy).
>
> **Historie:** geaccepteerd 2026-12-12 (gebruikers-akkoord op concept-r2 + teletype-CR/LF-keuze); spec-review-1 (2026-12-12) verwerkt: scope gesplitst in 5a+5b (B5), blockers B1/B3 vóóraf in fase 1 geland (commit `99bcad3`), B4/B6 expliciet verwerkt.
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`), ADR-0002 (TMS9918-palet) of eerdere slice-docs.
>
> **Vervolg-slice 5b** (cursor-input-model, vervangt `<input>`, BR-20 schrappen, boot-regel, ADR-0007) staat in `05b-cursor-input.md` als concept — niet in deze slice.

## Doel

Na slice 5a renders de BASIC-uitvoer in een **MSX-authentiek cel-grid**: 40×24 in SCREEN 0, 32×24 in SCREEN 1, elke cel met character + voor-/achtergrondkleur uit het TMS9918-palet (ADR-0002), met zichtbare border. `PRINT` schrijft cel-voor-cel met wrap en scroll (BR-11 nu volledig); `CLS` wist het grid; `LOCATE` verzet de cursor; `COLOR` zet de effectieve fg/bg/border; `SCREEN 0`/`SCREEN 1` wisselt modus, wist het scherm en reset kleuren naar ADR-0002-defaults.

**De `<input>`-REPL-balk onder het grid blijft in deze slice bestaan** (zoals nu). BR-20 (REPL-echo naar het grid) blijft gelden: de getypte regel wordt geëchood als één rij characters in het grid. INPUT (slice 4) blijft via de bestaande `<input>`-input-controller + CSS-prompt-prefix werken (de prompt wordt visueel niet in het grid getypt — dat komt in 5b).

Doel is bewust kleiner dan "complete MSX-UX" — slice 5b maakt de input grid-native.

## Stories die hierin landen

- US-006 (SCREEN/COLOR/CLS/LOCATE): AC-006.1 t/m AC-006.9
- US-001 restant: BR-11 wrap + scroll + mode-afhankelijke tab-breedte (14 in SCREEN 0, 8 in SCREEN 1) — uitgesteld uit slice 4, fase-1 BR-11 is in commit `99bcad3` al mode-afhankelijk gemaakt

## Acceptance criteria (uit fase 1)

### Uit US-006

- [x] **AC-006.1** — `CLS` → scherm leeg, cursor op (1, 1). ✓ `runtime.us-006.spec.ts`
- [x] **AC-006.2** — `SCREEN 0`, `LOCATE 10, 5`, `PRINT "X"` → `X` op kolom 10, rij 5. ✓
- [x] **AC-006.3** — `COLOR 15, 4`, `PRINT "A"` → cel met `A` heeft `data-fg="15"` en `data-bg="4"`. ✓
- [x] **AC-006.4** — `SCREEN 1` → grid wordt 32×24 en wordt gewist. ✓
- [x] **AC-006.5** — `SCREEN 0`, `LOCATE 41, 1` → `Illegal function call`. ✓
- [x] **AC-006.6** — `SCREEN 1`, `LOCATE 33, 1` → `Illegal function call`. ✓
- [x] **AC-006.7** — `LOCATE 0, 0` → `Illegal function call` (1-based). ✓
- [x] **AC-006.8** — `COLOR 16` → `Illegal function call`. ✓
- [x] **AC-006.9** — `SCREEN 2` → `Illegal function call`. ✓

### Edges & BR-11-wrap/scroll

- [x] **Edge US-006a** — Bij pagina-load: SCREEN 0, cursor op (1, 1), kleuren = ADR-0002 defaults (`COLOR 15, 4, 4`). ✓ `screen.spec.ts`
- [x] **Edge US-006b** — `COLOR` zonder argumenten → effectieve fg/bg/border blijven ongewijzigd, geen fout. ✓
- [x] **Edge US-006c** — `COLOR , , 6` (alleen border) → fg/bg blijven, border wordt 6; CSS-border-kleur-variabele verandert. ✓
- [x] **Edge US-006d** — `COLOR -1` → `Illegal function call`. ✓
- [x] **Edge US-006e** — `PRINT "AAA…"` (41× `A`) → wrap na 40, kolom 1 van volgende rij. ✓ `runtime.us-006-edges.spec.ts`
- [x] **Edge US-006f** — Na scrol: `LOCATE 40, 24`, `PRINT "X"` → grid scrollt 1 rij omhoog; cursor op (1, 24). ✓
- [x] **Edge US-006g** — 30× `PRINT i` → alleen de laatste 24 rijen overleven; `1`–`7` zijn weg-gescrollt (impl. details: " 30 " op rij 23, rij 24 leeg door trailing CRLF). ✓
- [x] **Edge US-006h** — `SCREEN 0` tab=14, `SCREEN 1` tab=8. ✓ `runtime.print-tab-mode.spec.ts`
- [x] **Edge US-006i** — `COLOR 15, 0` toegestaan; kleur 0 via `data-bg="0"` krijgt `--msx-bg-effective`. ✓
- [x] **Edge US-006j** — `PRINT CHR$(12)` wist scherm identiek aan CLS. ✓
- [x] **Edge US-006k** — `PRINT CHR$(13)` → col=1 zelfde rij; `PRINT CHR$(10)` → rij+1 zelfde kolom. ✓

### Bewust níet in deze slice

- **Cursor-input-model** (BR-26, vervangt `<input>`): slice 5b.
- **BR-20 schrappen**: gebeurt pas in slice 5b (daar vervalt de REPL-echo-regel inherent).
- MSX-bitmap-font: later.
- Pijltjes/history-navigatie: later.
- `KEY ON/OFF`, function-key-rij: niet in fase 1.
- `VPEEK`/`VPOKE`, `WIDTH`: niet in fase 1.
- Inverse video / cursor-blink-config: slice 5b (cursor leeft dan pas in grid).
- Grafiek-modes `SCREEN 2+`: slice 8 (buiten fase 1).
- Datarecorder-interactie met schermstate: slice 6.

## Productkeuzes (bevestigd 2026-12-12)

1. Grid-architectuur = MSX-cel-grid (geen log-stijl).
2. Input-model = **in 5a: `<input>`-balk blijft** (grid-cursor-input is 5b-scope).
3. Border = zichtbaar maar bescheiden (CSS-rand, kleur = effectieve border).
4. Font = `ui-monospace` in slice 5a; bitmap-font eventueel later.

## Aannames (ter bevestiging)

1. **Grid-DOM**: `#screen` wordt een container met 24 rijen `<div class="row">`, elk met 40 (SCREEN 0) of 32 (SCREEN 1) `<span class="cell" data-fg="…" data-bg="…">`. Elke cel-span bevat altijd exact 1 character (default `' '`, Unicode-space).
2. **Border**: `#screen` krijgt een CSS-border van 16 px; kleur via CSS-variable `--msx-border-effective` die `renderer.ts` zet uit `screen.borderColor`. Border-breedte vast 16 px in fase 1. Visueel valt de rand samen met bg wanneer border-kleur = bg-kleur (consistent met fase-1 §Scherm post-commit `99bcad3`).
3. **Palet**: elk van kleur 1–15 uit ADR-0002 wordt gerendered als expliciete CSS-variable `--msx-1` … `--msx-15` op `#screen` (constant per pagina). Kleur 0 ("Transparent") krijgt zijn visuele waarde via CSS: `[data-bg="0"] { background: var(--msx-bg-effective); }` en `[data-fg="0"] { color: var(--msx-bg-effective); }`. `--msx-bg-effective` en `--msx-border-effective` worden door `renderer.ts` live bijgewerkt uit `screen.fg`/`screen.bg`/`screen.borderColor`.
4. **PRINT-char-write**: elke character die `PRINT` genereert wordt één-voor-één via `ScreenState.writeChar(code: number)` geschreven. Numerieke formattering + separator-logica blijven in `runtime.formatPrint`; die produceert een string, en de runtime stuurt de string via een nieuwe helper `screen.writeString(text)` door naar het grid (die itereert over character-codepoints en voor elke code `writeChar` aanroept). Hierdoor werkt wrap automatisch (BR-11). Eén trailing newline (zonder trailing `;`/`,`) = `writeChar(13)` + `writeChar(10)` (CR + LF — zie aanname 10).
5. **PRINT-tab-breedte** schakelt tussen SCREEN 0 en SCREEN 1: 14 / 8. De formatter leest `screen.tabWidth` (geen globals).
6. **Backwards-compat met `<input>`-REPL**: de REPL-submit-handler (`terminal.ts`) parseert de ingetypte regel zoals nu, en de output (direct-mode-result, error, echo per BR-20) wordt via `screen.writeString(…)` + `writeChar(13)+writeChar(10)` naar het grid gezet in plaats van naar `#output`-rijen. `#output` als DOM-element verdwijnt in slice 5a — het grid is de nieuwe output-destination. BR-20 (REPL-echo): de submit-handler schrijft nu `> <line>` + CRLF in het grid in plaats van een DOM-regel.
7. **INPUT-mode compat (slice 4)**: de slice-4-CSS-prompt-prefix (`#prompt::before { content: attr(data-prompt); }`) + `data-prompt`-attribuut blijven in slice 5a. Prompt wordt NIET in het grid getypt (dat komt in 5b). De INPUT-echo-regel (`? <ingetypte tekst>`) die slice 4 als één rij in `#output` schreef, wordt in 5a via `screen.writeString(prompt + raw)` + CRLF naar het grid gezet. `appendRow` in `ui/input.ts` wordt vervangen door `screen.writeString(prompt + raw) + screen.writeString('\r\n')`.
8. **`?Redo from start`-emit-pad (B4 uit review)**: `runtime.emitOutput(text, kind)` (slice 4) wordt aangepast tot `runtime.emitOutput(text, kind)` → `screen.writeString(text)` + `writeChar(13)+writeChar(10)`. Voor `kind='err'` wordt de getroffen rij-span tijdelijk een `data-err="true"`-marker gezet die via CSS een lichte onderlijning geeft; kleur van de cellen blijft onveranderd. Alternatief overwogen: tijdelijk `COLOR 8` (donkerrood). Keuze: **`data-err`-marker**, want (a) kleur van 'er-om-heen'-tekst van het programma blijft, (b) markering kan uit vanaf slice 5b wanneer we eventueel echte MSX-error-kleur-gedrag willen.
9. **CHR$(n)-codepoint-mapping op cel-char** (K17 uit review): `writeChar(n)` slaat `n` (0–255) als cel-char-code op. `renderer.ts` zet `cell.textContent = String.fromCharCode(n)` (Unicode-passthrough), consistent met slice 2 aanname 17. Een echte MSX-karakterset-mapping komt in een latere slice (fase-1 open vraag "MSX-karakterset").
10. **CHR$(13)/CHR$(10)-gedrag** in grid: CR = kolom 1 zelfde rij, LF = volgende rij zelfde kolom (zoals MSX en teletype-conventie). **Ter bevestiging** — strikt MSX zou je CR+LF als "goto kolom 1 volgende rij" kunnen implementeren; verschil: `PRINT CHR$(13)` alleen zou dan ook naar volgende rij gaan. Mijn keuze: teletype-stijl, consistenter met moderne verwachting + bestaande PRINT-newline-conventie.
11. **CSS-variabele voor kleur 0 effectieve-bg** (K12): `renderer.ts` zet `--msx-bg-effective` en `--msx-border-effective` als inline style op `#screen` elke keer dat `screen.setColor(…)` of `screen.setScreen(…)` gebeurt. Dit maakt kleur 0 correct "transparant naar huidige bg".
12. **Direct mode (runtime.run)** (K10): dezelfde executor-handlers voor `Cls`/`Locate`/`Color`/`Screen` worden door `runtime.run` (sync direct-mode) én door de scheduler (programma-mode) aangeroepen. Dat vraagt dat de handlers geen async/scheduler-state nodig hebben — klopt, want ze zijn puur op `ScreenState`.
13. **ScreenState is DOM-vrij** (K20): `ScreenState` leeft in `src/screen/screen.ts` en kent niets van de DOM. `src/screen/renderer.ts` subscribet op state-wijzigingen (via een `subscribe(listener)`-callback die `screen.ts` biedt) en reconcilieert het grid-DOM. Dit houdt `src/interpreter/` DOM-vrij (fase-2 §Projectstructuur).
14. **a11y-contract** (B6 uit review): `#screen` krijgt `role="log"` + `aria-live="polite"` (overgenomen van de weggevallen `#output`). Het grid-element krijgt `aria-label="MSX-scherm"`. De bestaande `#cmd`-`aria-label="BASIC-invoer"` blijft (5a houdt `<input>`). Slice 7's ARIA-review mag nog inhoudelijk polishen. `tests/index-html.spec.ts` wordt in deze slice bijgewerkt (zie §Bestaande tests).
15. **Performance-batching** (K7 uit review): `renderer.ts` werkt met een dirty-row-set en flusht per `requestAnimationFrame`. `writeChar` markeert alleen de betroffen cel; de `rAF`-callback leest `ScreenState.grid` en update de DOM-cellen in de dirty rows. Fase-2-benchmark (`FOR I=1 TO 10000 : PRINT I : NEXT` ≤ 2 s lokaal) wordt in Done-wanneer opnieuw gedraaid.
16. **Boot-state**: `mountTerminal` zorgt dat `#screen` SCREEN 0, cursor (1, 1), kleuren ADR-0002 defaults heeft. In 5a is er geen "MSX boot-regel" tekst — dat is slice 5b (want die vraagt grid-native input). `<input>`-prompt blijft met `data-prompt=">"`.

## Spec-wijzigingen vóór bouwen (eerst de spec)

Al geland (commit `99bcad3`):

- Fase-1 BR-11 regel 4: tab-kolom-breedte mode-afhankelijk (14 / 8).
- Fase-1 §Scherm: border-formulering verduidelijkt voor beide modi.

Nog te doen vóór bouw (als onderdeel van eerste 5a-commit):

- **Nieuwe BR-21 in fase 1**: Screen-mode default & wissel. Bij pagina-load SCREEN 0, cursor (1,1), `COLOR 15, 4, 4`. `SCREEN n` met `n ∈ {0, 1}` wist het grid, reset cursor + ADR-0002 defaults. `n ∉ {0, 1}` → `Illegal function call`, grid blijft.
- **Nieuwe BR-22 in fase 1**: Cursor-advance. Printbare char → cel + `col += 1`; `col > maxCol` → `col = 1, row += 1`; `row > 24` → scroll 1 op, `row = 24`. CR = kolom 1 zelfde rij; LF = volgende rij zelfde kolom (met scroll); CHR$(12) = CLS.
- **Nieuwe BR-23 in fase 1**: `LOCATE col, row [, cursor_on]`. 1-based. Buiten bereik → `Illegal function call`. 3e argument wordt geparsed maar genegeerd.
- **Nieuwe BR-24 in fase 1**: `COLOR [fg][, bg][, border]`. Elke waarde 0–15 of weggelaten; buiten bereik → `Illegal function call`. Weggelaten = behoud; `COLOR` alleen = no-op.
- **Nieuwe BR-25 in fase 1**: Border effectief visueel als CSS-border 16 px op `#screen`.
- **Fase-2 §Projectstructuur** uitbreiden met `src/screen/renderer.ts` en (voor 5b) `src/screen/input-reader.ts`. `src/screen/palette.ts` en `screen.ts` staan al.
- **Fase-2 §DOM-contract**: `#output` vervalt; `#screen` wordt de output-destination met `role="log"` + `aria-live="polite"`.

Geen nieuwe ADR in 5a. ADR-0007 (cursor-input-model) komt pas in 5b.

## Modules (nieuw en gewijzigd)

| Pad | Doel | Nieuw / Gewijzigd |
|-----|------|-------------------|
| `src/screen/palette.ts` | 16-kleur TMS9918-tabel + defaults | nieuw |
| `src/screen/screen.ts` | `ScreenState`: grid, cursor, kleuren, mode, `writeChar`/`writeString`/`cls`/`locate`/`setColor`/`setScreen`/`tabWidth`; `subscribe(listener)` | nieuw |
| `src/screen/renderer.ts` | DOM-mount van grid + border; dirty-row-reconciliatie via rAF; CSS-vars `--msx-bg-effective`/`--msx-border-effective` | nieuw |
| `src/interpreter/parser.ts` | Nieuwe Stmt-kinds: `Cls`, `Locate` (col/row + optioneel cursor_on), `Color` (fg/bg/border optioneel), `Screen` (n) | gewijzigd |
| `src/interpreter/runtime.ts` | Nieuwe handlers in `InternalRuntime` voor Cls/Locate/Color/Screen; `onOutput`-pad wordt `screen.writeString(…) + writeChar(13) + writeChar(10)` i.p.v. append-row | gewijzigd |
| `src/interpreter/scheduler.ts` | Nieuwe executeStmt-cases voor Cls/Locate/Color/Screen | gewijzigd |
| `src/interpreter/serializer.ts` | LIST voor nieuwe statements | gewijzigd |
| `src/ui/terminal.ts` | `#output` vervangen door `screen`-mount; submit-handler stuurt echo + output naar `screen` | gewijzigd |
| `src/ui/input.ts` | INPUT-echo-regel (`? ANN`) via `screen.writeString` + CRLF; prompt-prefix via CSS (`data-prompt`) blijft onveranderd | gewijzigd |
| `index.html` | `<div id="output">` → `<div id="screen">`; `<form id="prompt">` + `#cmd` blijven | gewijzigd |
| `src/style.css` | Grid-/cell-/border-styling; `#output`-regels weg; `#screen`-grid-layout | gewijzigd |

## Tests (eerst rood)

- **Unit**:
  - `tests/screen/palette.spec.ts` — 16 kleuren + defaults per modus (ADR-0002).
  - `tests/screen/screen.spec.ts` — `ScreenState`-basis: `writeChar`, cursor-advance, wrap, scroll, CR/LF/FF, `cls`, `locate`, `setColor` (incl. optionele args + kleur 0 geldig), `setScreen`, `tabWidth` (14 vs 8).
  - `tests/screen/renderer.spec.ts` — DOM-reconciliatie: cel-content + `data-fg`/`data-bg` komen overeen met ScreenState; border-CSS-variabelen worden gezet; `--msx-bg-effective` updatet bij `setColor`.
  - `tests/interpreter/parser.screen.spec.ts` — parser-tests voor `CLS`, `LOCATE` (incl. optioneel 3e arg), `COLOR` (incl. weggelaten args), `SCREEN`.
- **Runtime-integratie**:
  - `tests/interpreter/runtime.us-006.spec.ts` — AC-006.1 t/m .9 via test-screen (headless `ScreenState`).
  - `tests/interpreter/runtime.us-006-edges.spec.ts` — US-006a t/m k (incl. 41-char-wrap met letterlijke string, scroll-na-30-prints, CHR$(12/13/10)).
  - `tests/interpreter/runtime.print-wrap-scroll.spec.ts` — BR-11 wrap/scroll + tab 14/8.
- **DOM-integration**:
  - `tests/ui/terminal-grid.spec.ts` — mountTerminal zet grid op (24 rijen × 40 cellen), ADR-0002 defaults, PRINT via `<input>` → juiste cel.
  - `tests/ui/input-grid-echo.spec.ts` — INPUT-echo (`? ANN`) via grid.
- **Bestaande tests** die geraakt worden:
  - `tests/ui/terminal.spec.ts` — herschrijven: output niet in `#output` maar in grid. `> PRINT 2+2`-echo verschijnt als twee rijen in het grid (`> PRINT 2+2`-chars dan ` 4 `-chars). BR-20 blijft gelden in 5a.
  - `tests/ui/input.spec.ts` — INPUT werkt onveranderd via `data-prompt` + echo via grid.
  - `tests/interpreter/runtime.print-separators.spec.ts` — vervang `onOutput`-callback-check door test-screen-check (character-stream).
  - `tests/interpreter/runtime.us-004.spec.ts` — INPUT output via screen i.p.v. callback. Stub-input-controller wijzigt niet.
  - `tests/ui/debug-panel.spec.ts`, `tests/ui/stop-button.spec.ts` — DOM-wrapper-check aanpassen (`#output` → `#screen`).
  - `tests/index-html.spec.ts` — `#output`-tests worden `#screen` + check op `role="log"` + `aria-live="polite"` + `aria-label="MSX-scherm"`. `#cmd`-`aria-label="BASIC-invoer"` blijft (5a houdt `<input>`).
- **Handmatig** (vóór done):
  - `CLS`, `COLOR 1, 15`, `PRINT "MSX"` — zwarte tekst op witte bg zichtbaar.
  - `LOCATE 20, 12`, `PRINT "HALLO"` — tekst midden-scherm.
  - `SCREEN 1` → 32 kolommen, `PRINT 1,2` → `2` op kolom 9.
  - `FOR I=1 TO 30 : PRINT I : NEXT` → scroll, laatste 24 zichtbaar.
  - `COLOR , , 6` → border verandert visueel.
  - `COLOR 15, 0` → `PRINT "X"`: data-bg="0" en visueel = effectieve bg.
  - Perf-check: `FOR I=1 TO 10000 : PRINT I : NEXT` onder 2 s lokaal (K7).
  - Firefox + Chrome op live Pages.

### Wat deze slice níét valideert

- Cursor-input-model (BR-26): slice 5b.
- Werkelijke MSX-bitmap-font: later.
- Toegankelijkheid bij een puur grid-UI zonder `<input>`: slice 5b + 7.
- VPEEK/VPOKE / WIDTH / KEY: niet in fase 1.

## Done wanneer

- [ ] Akkoord gebruiker op dit document en alle aannames (incl. 10, 15 batching-strategie).
- [ ] Alle BR-21 t/m BR-25 in fase 1 geland (losse spec-commit vóór bouw of in dezelfde commit-reeks als scaffold).
- [ ] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Fase-2 perf-benchmark ≤ 2 s lokaal (K7) opnieuw groen.
- [ ] Handmatige check (lokaal + Pages, Chrome + Firefox): 7 scenario's hierboven.
- [ ] Code review (`/code-review`); fixes eerst in spec, dan in code.
- [ ] Gecommit met slice-nummer en story-ID's; zichtbaar op main.

## Spec-review (2026-12-12)

Uitgevoerd door verse general-purpose subagent. 20 bevindingen (6 B / 14 K). Advies: `fix-eerst`. Verwerkt in concept-r2:

| # | Bevinding | Verwerkt |
|---|-----------|----------|
| B1 | BR-11 tab mode-afhankelijk niet in fase 1 | Fase-1 commit `99bcad3` (vooraf). |
| B2 | BR-20 schrappen zonder fase-1-update | Verschoven naar slice 5b (BR-20 blijft gelden in 5a). |
| B3 | Border-zichtbaarheid strijdig met fase-1 §Scherm | Fase-1 commit `99bcad3` (vooraf) verduidelijkt formulering. |
| B4 | `?Redo from start` emit-pad niet interop met character-stream | Aanname 8: expliciete bridge `emitOutput → screen.writeString + CRLF` + `data-err`-marker op rij-span. |
| B5 | Scope te groot | **Scope gesplitst**: 5a (grid + screen-statements, `<input>` blijft) en 5b (cursor-input-model, concept apart). |
| B6 | a11y-contract verdwijnt zonder vervanging | Aanname 14: `#screen` krijgt `role="log"` + `aria-live="polite"` + `aria-label="MSX-scherm"`; `tests/index-html.spec.ts` in migratielijst §Bestaande tests. |
| K7 | Char-per-char DOM-writes raken perf-doel | Aanname 15: dirty-row-set + rAF-flush; benchmark in Done-wanneer. |
| K8 | BR-26b Backspace wrap-semantiek | Verschoven naar slice 5b (BR-26 leeft daar). |
| K9 | BR-26e preventDefault | Verschoven naar slice 5b. |
| K10 | runtime.run direct-mode-pad niet genoemd | Aanname 12. |
| K11 | Aanname 18 error-kleur ter bevestiging | Beslist: `data-err`-marker (aanname 8). |
| K12 | CSS-var voor effectieve bg bij kleur 0 | Aanname 11: `renderer.ts` zet `--msx-bg-effective` en `--msx-border-effective` live. |
| K13 | ADR-0007 status | Verschoven naar slice 5b (ADR hoort bij cursor-input-model). |
| K14 | Boot-regel edge-test | Verschoven naar slice 5b (boot-regel leeft daar). |
| K15 | `inputStart` setter | Verschoven naar slice 5b. |
| K16 | Fase-2 §Scherm-rendering onnauwkeurig | Spec-wijzigingen vóór bouw: §Projectstructuur alleen uitbreiden (niet nieuwe sectie). |
| K17 | CHR$(n) codepoint-mapping | Aanname 9. |
| K18 | 41-chars-test onduidelijk | Edge US-006e noemt nu letterlijke string (`"AAAA…"` × 41). |
| K19 | REPL/INPUT mode-switch in input-reader | Verschoven naar slice 5b (input-reader leeft daar). |
| K20 | Observable-pattern ScreenState / renderer | Aanname 13: `screen.subscribe(listener)`. |

## Code review (<datum>)

| # | Finding | Severity | Status | Notitie |
|---|---------|----------|--------|---------|
|   |         |          |        |         |
