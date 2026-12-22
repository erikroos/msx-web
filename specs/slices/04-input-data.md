# Slice 4 — INPUT, DATA/READ/RESTORE, PRINT-separators

> *Correctie 2026-12-22 (slice 15, akkoord van de gebruiker):* Productkeuze 3 (alleen `"…"`-strings in `DATA`; `DATA HELLO` → `Syntax error`, bevestigd 2026-12-10) is omgekeerd: sinds slice 15 mag `DATA`-tekst zonder aanhalingstekens (BR-40, ADR-0017). De test "DATA HELLO (unquoted) → Syntax error" in `parser.input-data.spec.ts` is vervangen. De overige regels van dit doc (aanname 7, afsluitende komma) blijven gelden.

> **Status: done** (2026-12-10). Gebruikers-akkoord op concept-r2, spec-review-1 verwerkt, code-review (medium, 9 findings: 7 fixed/skipped) verwerkt, Chrome + Firefox handmatig bevestigd op live Pages (incl. F9: INPUT-prompt als REPL-prefix).
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`) of eerdere slice-docs.

## Doel

Na deze slice kan een programma tijdens `RUN` **interactief invoer vragen** (`INPUT`) en **inline data** uitlezen (`DATA`/`READ`/`RESTORE`). Daarnaast landt hier de `PRINT`-separators `;` en `,` (uitgesteld uit slice 3, zie [`specs/slices/03-programmamodus.md:103`](../slices/03-programmamodus.md#bewust-niet-in-deze-slice)). Daarmee is user ↔ programma-interactie compleet (US-004), zijn lijsten/tabellen in listings bruikbaar (US-005), en krijgt `PRINT` de volledige BR-11-vorm.

## Stories die hierin landen

- US-004 (INPUT): AC-004.1, AC-004.2, AC-004.3
- US-005 (DATA/READ/RESTORE): AC-005.1, AC-005.2, AC-005.3, AC-005.4, AC-005.5
- US-001 restant: multi-expr `PRINT` met separators `;` en `,` (uit [BR-11]; AC's hieronder in §Edge cases, AC-005.3/.4 maken er direct gebruik van)

BR's die hier geraakt worden: **BR-10** (DATA/READ/RESTORE), **BR-11** (multi-expr PRINT met `;`/`,` + trailing-separator-gedrag), **BR-7**-uitzondering (`?Redo from start` zonder `in <regelnr>`-suffix), BR-3 (INPUT-variabelenamen), BR-4 (INPUT/READ-waarde-typing).

## Productkeuzes (bevestigd door gebruiker op 2026-12-10)

1. **INPUT default-prompt** = `? ` (vraagteken + spatie) op een nieuwe regel, cursor erachter. MSX-authentiek.
2. **Multi-variabele INPUT** = komma in één invoerregel (bv. user typt `3, 5` + Enter voor `INPUT A, B`). Spaties rond de komma optioneel. Ontbrekende waarde → `?Redo from start`. MSX-authentiek.
3. **DATA string-syntax** = **alleen `"..."`-quoted strings**. `DATA HELLO` → `Syntax error` (afwijking van MSX-1). `DATA "HELLO"` → OK, 1 item. `DATA "A, B"` → OK, 1 item met komma. Motivatie: simpeler parser; AC-005.5 gebruikt al quoted-syntax.

## Acceptance criteria (uit fase 1, hier afvinken)

### US-004 — INPUT

- [x] **AC-004.1** — `10 INPUT A` / `20 PRINT A*2` → `? ` prompt, user typt `7` + Enter → ` 14 `.
- [x] **AC-004.2** — `10 INPUT "NAAM? ", N$` / `20 PRINT "HI " + N$` → `NAAM? ` prompt, user typt `ANN` + Enter → `HI ANN`.
- [x] **AC-004.3** — `10 INPUT A` → `? ` prompt, user typt `abc` + Enter → `?Redo from start` (zonder `in <regelnr>`), nieuwe `? ` prompt wacht.

### US-005 — DATA / READ / RESTORE

- [x] **AC-005.1** — `10 DATA 1,2,3` / `20 READ A,B,C` / `30 PRINT A+B+C` → ` 6 `.
- [x] **AC-005.2** — `10 DATA 1` / `20 READ A,B` → `Out of DATA in 20`.
- [x] **AC-005.3** — `10 DATA 1,2,3` / `20 READ A` / `30 RESTORE` / `40 READ B` / `50 PRINT A;B` → ` 1  1 ` (leading + trailing spatie per BR-11, geen scheidings-spatie na de `;`).
- [x] **AC-005.4** — `10 DATA 1,2` / `20 DATA 3,4` / `30 READ A` / `40 RESTORE 20` / `50 READ B` / `60 PRINT A;B` → ` 1  3 `.
- [x] **AC-005.5** — `10 DATA "HELLO"` / `20 READ A` → `Type mismatch in 20`.

### Edge cases (uit fase 1 + aannames hieronder)

INPUT:
- [x] **Edge US-004a** — `10 INPUT N$` + user typt niets, alleen Enter → `N$` wordt `""`; programma vervolgt.
- [x] **Edge US-004b** — `10 INPUT A, B` + user typt alleen `5` + Enter → `?Redo from start`.
- [x] **Edge US-004c** — `10 INPUT A, B` + user typt `3, 5` + Enter → `A=3`, `B=5`; programma vervolgt.
- [x] **Edge US-004d** — `10 INPUT A` + user typt `3, 5` (één variabele, twee waarden) + Enter → `?Redo from start` (zie aanname 6).
- [x] **Edge US-004e** — Esc tijdens `INPUT`-wacht → `Break in <regelnr>`; INPUT-prompt verdwijnt (zie fase-2 INPUT-suspension-protocol).
- [x] **Edge US-004f** — Numerieke INPUT accepteert VAL-notatie: `3.14`, `-5`, `1E3`, `.5` werken (hergebruikt VAL-regex uit `functions.ts`).
- [x] **Edge US-004g** — `10 INPUT` zonder variabelen → `Syntax error` bij parsen (bij regel-invoer).
- [x] **Edge US-004h** — `10 INPUT A,` (trailing komma) → `Syntax error` bij parsen.

DATA / READ:
- [x] **Edge US-005a** — Trailing komma `10 DATA 1,2,` → `Syntax error` bij parsen (zie aanname 7).
- [x] **Edge US-005b** — `DATA` zonder items `10 DATA` → `Syntax error`.
- [x] **Edge US-005c** — `RESTORE 999` zonder DATA ≥ regel 999 → pointer na einde; eerstvolgende `READ` → `Out of DATA in <regelnr>`.
- [x] **Edge US-005d** — DATA-pointer resette bij `RUN` (BR-16-analoog: bij nieuwe RUN beginnen we van voren).
- [x] **Edge US-005e** — `DATA "A, B"` (quoted, met komma) → één item, string `"A, B"`.
- [x] **Edge US-005f** — `10 DATA 42` / `20 READ A$` → `Type mismatch in 20` (BR-4 + BR-10: geen impliciete cross-type-coercie bij READ).
- [x] **Edge US-005g** — Eén `READ` dat over een DATA-regel-grens heen loopt: `10 DATA 1,2` / `20 DATA 3,4` / `30 READ A,B,C,D` / `40 PRINT A+B+C+D` → ` 10 ` (K2 uit review).

PRINT-separators (BR-11, nieuw in deze slice):
- [x] **Edge BR-11a** — `PRINT 1;2` → ` 1  2 ` (elke getal met leidende én trailing spatie, `;` plakt direct aaneen).
- [x] **Edge BR-11b** — `PRINT "A";"B"` → `AB` (strings hebben geen omliggende spaties).
- [x] **Edge BR-11c** — `PRINT 1,2` → ` 1 ` + tab-kolom + ` 2 ` (BR-11 tab-breedte = 14 kolommen in SCREEN 0; in deze slice volstaat: `,` plaatst volgend item op volgende tab-grens, geïmplementeerd als padding tot kolom-multiple van 14; in slice 5 wordt dit scherm-breed).
- [x] **Edge BR-11d** — `PRINT 1;` (trailing `;`) → ` 1 ` **zonder** newline; de volgende `PRINT` begint op dezelfde regel.
- [x] **Edge BR-11e** — `PRINT 1,` (trailing `,`) → ` 1 ` + tab-padding **zonder** newline.

### Bewust níet in deze slice

- `?Extra ignored` bij teveel INPUT-waarden (aanname 6 kiest `?Redo from start`): afwijking van MSX, gedocumenteerd.
- Unquoted DATA-strings (aanname 3; zie Productkeuzes).
- INPUT-line-editing met pijltjestoetsen: slice 4 gebruikt dezelfde REPL-line-editor (Backspace tot aan prompt-grens), geen apart edit-regime.
- SCREEN/COLOR interactie met INPUT-prompt (kleur van prompt-regel): slice 5.
- Datarecorder-opslag van programma's met INPUT/DATA: slice 6.
- `PRINT`-tab-breedte volgt pas in slice 5 de actieve SCREEN-mode (14 in SCREEN 0, 8 in SCREEN 1); hier vaste 14 voor SCREEN 0 (de enige modus in fase 1 tot slice 5).
- `INPUT` en `DATA`/`READ`/`RESTORE` **in direct mode** (buiten een programmaregel): parser geeft `Syntax error`. Zie OV-1/OV-2 onder §Spec-review (keuze: beide `Syntax error`, consistent, geen fase-1-wijziging nodig).

## Aannames (ter bevestiging)

1. **INPUT echo real-time**: tijdens typen verschijnt elke letter direct in de terminal-regel, zelfde line-editor als de direct-mode-REPL (Backspace werkt). **Backspace-grens**: de cursor stopt op de eerste kolom direct achter de INPUT-prompt — de `? ` of de expliciete prompt-string kan niet worden gewist (K1 uit review).
2. **INPUT-prompt visueel als REPL-prefix** (herzien na handmatige Firefox/Chrome-check 2026-12-10): de prompt (`? ` of de expliciete prompt-string) wordt **niet** als aparte output-regel geëmit. In plaats daarvan wordt de REPL-prompt-prefix `>` tijdelijk vervangen door de INPUT-prompt (via CSS `#prompt::before`). De cursor staat visueel direct achter de prompt (MSX-authentiek: `? _` of `NAAM? _`). Pas na Enter wordt de volledige regel (prompt + ingetypte tekst) als één output-regel gelogd, en gaat de REPL-prefix terug naar `>` voor verdere direct-mode-invoer.
3. **INPUT-parsing**: numeriek-INPUT valideert via de **bestaande VAL-regex** uit [`src/interpreter/functions.ts:112`](../../src/interpreter/functions.ts) (`/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/`, geëxtraheerd naar een shared helper). String-INPUT neemt de hele regel letterlijk (zie aanname 4). Hergebruik voorkomt "twee mechanismen voor één regel" (CLAUDE.md §Review).
4. **String-INPUT whitespace**: leading/trailing spaties worden **niet** getrimd (MSX trimt alleen bij numeriek). `INPUT N$` + `" HI "` + Enter → `N$` = `" HI "`. Bij multi-INPUT met komma-separator wordt elk item wel ge-`trim`'d voor parsing.
5. **`?Redo from start` reset**: alle al ingevulde variabelen die bij de huidige INPUT-call horen worden niet gezet; de user begint de hele regel opnieuw, zelfde prompt.
6. **Teveel waarden bij INPUT** → `?Redo from start` (afwijking van MSX `?Extra ignored`; bewust eenvoudiger).
7. **Trailing komma in DATA** (bv. `DATA 1,2,`) → `Syntax error` bij parsen. Een lege regel tussen DATA's is uiteraard legaal.
8. **DATA-pointer-reset**: `RUN` reset pointer op 0 (eerste DATA van laagste regelnummer), zoals variabelen bij BR-16. `NEW` wist alle DATA. `RESTORE` zonder argument = pointer op 0. `RESTORE N` = eerste DATA-item op het eerste DATA-statement met regelnummer ≥ N; bestaat zo'n statement niet → pointer na einde (eerstvolgende `READ` → `Out of DATA`).
9. ~~`READ A$` op numeriek item → stringificatie zonder spaties.~~ **Geschrapt (B2 uit review)**: `READ` volgt BR-10/BR-4 strikt. Type-mismatch tussen DATA-item-type en var-type → `Type mismatch in <regelnr>`. Zie Edge US-005f.
10. **INPUT-suspension geen variabele-set vóór validatie**: variabelen worden pas gezet nadat álle waarden geparseerd en gevalideerd zijn. Bij `?Redo from start` blijven oude waarden intact (geen half-ingevulde state).
11. **Inputcontroller is één instantie per Runtime** en **abort-aware**: `request({prompt, vars, signal})` registreert `signal.addEventListener('abort', …, {once: true})` dat de pending Promise rejectet met `DOMException('aborted', 'AbortError')` en zijn DOM-listeners opruimt (B6 uit review). Omdat scheduler strikt sequentieel is, geen stack; nested INPUT via GOSUB → INPUT hergebruikt de controller.
12. **UI-INPUT-regel bevestigen met Enter**: dezelfde Enter-keybinding als de REPL. Tijdens INPUT-wacht is `[STOP]`-knop + Esc actief; andere REPL-input (nieuwe BASIC-regel) wordt geweigerd tot INPUT klaar is.
13. **Bij Esc tijdens INPUT**: eerst `?` of wat de user heeft ingetypt wissen (visueel schoon), dan `Break in <regelnr>` printen, cursor terug naar REPL.
14. **DATA-scanner tijdstip**: scanner loopt bij elke `RUN` eenmaal over de sorted lines en bouwt een vlakke lijst DATA-items met herkomst (`{lineNumber, items: DataItem[]}`). `RESTORE N` doet lineaire of binary search op lineNumber. Append/delete van DATA-regels na `RUN`-start triggert geen rescan.
15. **INPUT-stroom-parsing — komma scheidt altijd**: binnen de INPUT-invoerregel heeft `"..."` géén speciale betekenis; komma is onvoorwaardelijk de separator (K3 uit review). Voorbeeld: `INPUT A$, B$` + user typt `"HI, THERE", "X"` → `?Redo from start` (want 3 items geïnterpreteerd). Voor single-string-INPUT (`INPUT N$`) is dit geen issue: de hele regel is één string.
16. **`?Redo from start`-emit-pad** (K4 uit review): rechtstreeks via `runtime.emitOutput('?Redo from start', 'err')` vanuit de Input-handler. De scheduler's `formatProgramError` wordt **niet** aangeroepen (die voegt altijd `in <lijn>` toe). DOM krijgt `data-kind="err"` zoals bij andere errors. Dit is één expliciete bypass; alle andere runtime-errors blijven via de normale `MsxError`-weg lopen.
17. **PRINT-separators-gedrag** (BR-11): `;` plaatst het volgende item direct achter het vorige (met inachtneming van BR-11's leading/trailing spaties voor getallen). `,` padt tot de volgende tab-kolom (vaste breedte 14 in fase 1 tot slice 5). Trailing `;` of `,` onderdrukt de newline aan het eind.

## Technische stappen

0. **Eerst de spec**: ✅ fase 2 §INPUT-suspension-protocol bijgewerkt (macrotask-yield, concrete abort-listener). ✅ fase 2 §Projectstructuur uitgebreid met `input-controller.ts`, `data.ts`, `ui/input.ts`. Geen nieuwe ADR nodig (alle keuzes zijn productkeuzes of aannames binnen bestaande BR's).
1. **Parser**: nieuwe Stmt-kinds `Input`, `Data`, `Read`, `Restore`. Uitbreiding `Print`: `exprs: Array<{expr: Expr; sep: ';' | ',' | 'end'}>` (laatste item heeft `'end'`, trailing `;` of `,` behouden via het laatste element). `Input` heeft optioneel `promptString` en `vars: Array<{name: string, isString: boolean}>`. `Data` heeft `items: Array<string | number>` (al bij parsetijd omgezet; string via `"..."`-literal, numeriek via VAL-parser). `Read` heeft `vars: Array<...>`. `Restore` heeft optioneel `lineNumber: number`.
2. **InputController** (`src/interpreter/input-controller.ts`): interface `InputController { request({prompt, vars, signal}): Promise<Record<string, Value>> }`. Testable-stub (`makeTestInputController()`) voor runtime-tests. UI-implementatie in `src/ui/input.ts`.
3. **DataTable** (`src/interpreter/data.ts`): `class DataTable { constructor(program); next(): DataItem | null; restore(lineNum?: number): void; }`. Bouwen bij elke RUN uit `program.sortedLines()`.
4. **Runtime + Scheduler**:
   - Nieuwe handlers in scheduler's `executeStmt` voor `Input` (async-step, returnt pas na await), `Read`, `Restore`.
   - `Input` is het eerste statement dat echt tussentijds wacht; `executeStmt`-signature is al `async`, dus technisch past het. De blokkerende wacht gebeurt in `inputController.request`; abort gaat via de listener uit aanname 11.
   - `?Redo from start`-pad bypasst `formatProgramError`: emit direct als `('err', '?Redo from start')` (zie aanname 16).
   - `Print` krijgt een nieuwe serialisatie-logica (`emitPrint(items)`) die BR-11-separators toepast en trailing-sep-newline-onderdrukking regelt.
5. **UI-glue** (`src/ui/input.ts`): bij `inputController.request(...)` zet de UI de CSS-prompt-prefix op de prompt-string (via een data-attribute op `#prompt`), zet de REPL in "input mode" (geen nieuwe BASIC-regel accepteren), luistert op Enter → parse → resolve of `?Redo from start`. Bij commit wordt `prompt + ingetypte tekst` als één regel in `#output` gelogd en de prefix teruggezet naar `>`. Bij Esc → bestaande `AbortController` van `runProgram` doet `.abort()`; InputController-listener rejectet en zet de prefix terug.
6. **Error-wiring**: `?Redo from start` is een message, geen MsxError. In `errors.ts` als string-constante (al aanwezig: `ERROR_?`, zo niet toevoegen). Scheduler-bypass per aanname 16.
7. **Serializer**: `Print`-serialisatie moet ook de nieuwe multi-item-vorm renderen voor `LIST` (BR-17: canonical). `PRINT 1;2` → `PRINT 1;2` (geen tussen-spaties); `PRINT 1,2` → `PRINT 1,2`; trailing-sep behouden.

## Modules (nieuw)

| Pad | Doel |
|-----|------|
| `src/interpreter/input-controller.ts` | Promise-based INPUT-wacht met abort-ondersteuning. |
| `src/interpreter/data.ts` | DataTable: scannen bij RUN, pointer, RESTORE. |
| `src/ui/input.ts` | DOM-integration: UI-INPUT-mode, keyboard-events, resolve. |

## Tests (eerst rood)

Tests komen eerst en draaien eerst rood.

- **Unit**:
  - `tests/interpreter/parser.input-data.spec.ts` — nieuwe statements parsen (incl. edge cases: trailing komma, `DATA` leeg, `INPUT` zonder vars, `RESTORE` met/zonder arg, unquoted-string → Syntax error).
  - `tests/interpreter/parser.print-separators.spec.ts` — `PRINT 1;2`, `PRINT 1,2`, trailing `;`/`,`.
  - `tests/interpreter/data.spec.ts` — DataTable: scan, next, restore, restore N, out of data.
  - `tests/interpreter/input-controller.spec.ts` — Promise lifecycle: request → resolve, request → reject on abort.
  - `tests/interpreter/serializer.spec.ts` — uitbreiden met PRINT-multi-item canonical.
- **Runtime (scheduler-integratie met stub-InputController)**:
  - `tests/interpreter/runtime.us-004.spec.ts` — AC-004.1–.3 + edges US-004a–h (Esc-test met real AbortController).
  - `tests/interpreter/runtime.us-005.spec.ts` — AC-005.1–.5 + edges US-005a–g.
  - `tests/interpreter/runtime.print-separators.spec.ts` — Edge BR-11a–e.
- **DOM-integration**:
  - `tests/ui/input.spec.ts` — synthetic KeyboardEvent-flow: prompt-regel verschijnt, Enter commit, Backspace stopt bij prompt-grens, `?Redo from start` toont, Esc → Break.

## Bestaande tests die geraakt worden

| Test | Wijziging |
|------|-----------|
| `tests/interpreter/parser.errors.spec.ts` | Slice-3-test verifieerde dat INPUT/DATA/READ/RESTORE `Syntax error` gaven; nu worden ze geparseerd. Herschrijven: alleen slice-5+-keywords (`CLS`, `LOCATE`, `COLOR`, `SCREEN`, `SAVE`, `LOAD`, `CSAVE`, `CLOAD`) blijven `Syntax error`. |
| `tests/interpreter/serializer.spec.ts` | Uitbreiden: PRINT-multi-item canonical. Bestaande single-expr-PRINT tests blijven groen. |
| `tests/interpreter/runtime.us-010-direct.spec.ts` | Niets; INPUT/DATA/READ/RESTORE in direct mode blijven `Syntax error` (zie "Bewust níet in deze slice"). |

## Spec-review (2026-12-10, agent-1)

Uitgevoerd door verse general-purpose subagent. 6 B-bevindingen (blokkers) + 5 K-bevindingen; alle geverifieerd in de bronbestanden.

| # | Bevinding | Verwerkt in |
|---|-----------|-------------|
| B1 | PRINT-separators `;`/`,` ontbraken; AC-005.3/.4 gebruikt `;`. | Scope uitgebreid, BR-11 toegevoegd aan BR-lijst, aanname 17, Edge BR-11a–e, parser-/serializer-/runtime-stappen. |
| B2 | Aanname 9 (impliciete cross-type-coercie bij READ) strijdig met BR-10/BR-4. | Aanname 9 geschrapt; Edge US-005f herformuleerd naar `Type mismatch`. Optie (b) uit review. |
| B3 | Fase-2 §INPUT-suspension-protocol verwees nog naar "microtask" + §Modules miste nieuwe files. | Fase 2 bijgewerkt: macrotask + abort-listener; `input-controller.ts`/`data.ts`/`ui/input.ts` toegevoegd aan §Projectstructuur. |
| B4 | Numerieke regex uit aanname 3 verwerpt `.5` maar Edge US-004f vereist het. | Aanname 3 vervangen: hergebruik van bestaande VAL-regex uit `functions.ts:112` (`\d+\.?\d*\|\.\d+`). |
| B5 | OV-1 `Illegal direct` = fase-1-wijziging + inconsistent met OV-2. | Keuze: beide INPUT en DATA/READ/RESTORE in direct mode → `Syntax error`. Opgenomen in "Bewust níet in deze slice". OV-sectie verwijderd. |
| B6 | Abort-listener-wiring tijdens INPUT-wacht niet uitgespeld. | Aanname 11 uitgebreid + fase-2 regel over AbortError concreter. |
| K1 | Backspace-grens bij `? `-prompt onbepaald. | Aanname 1: cursor stopt op kolom direct achter prompt. |
| K2 | `READ` over DATA-regel-grens niet getest. | Edge US-005g toegevoegd. |
| K3 | Komma in quoted INPUT-waarde niet behandeld. | Aanname 15 toegevoegd: geen quoted-escape in INPUT-stroom. |
| K4 | `?Redo from start`-emit-pad onduidelijk. | Aanname 16 + stap 6 concreter: scheduler-bypass. |
| K5 | Edges `INPUT` zonder vars + `INPUT A,` niet gespec'd. | Edge US-004g + US-004h toegevoegd. |

## Risico's

- **INPUT-await-interactie met scheduler**: scheduler's `await executeStmt(...)` moet werken met een `Input`-handler die zelf `await inputController.request()` doet. Abort tijdens de wacht gaat via de listener uit aanname 11; scheduler's abort-check vangt het óók vóór elke stmt op.
- **DOM-DOM-race bij INPUT-prompt**: de prompt verschijnt via `onOutput`-callback (gelijk aan andere PRINT-output); input-regel moet daarná verschijnen. In tests sequentieel via `await`; in de browser kan `requestAnimationFrame` nodig zijn.
- **PRINT-separator-canonical in serializer**: `PRINT 1;2` moet exact `PRINT 1;2` zijn, niet `PRINT 1 ; 2`. Test in `serializer.spec.ts` dekt dit. Trailing `;`/`,` behouden is een extra regel in de serializer.
- **DataTable-opbouw-kosten**: bij elke RUN opnieuw scannen is O(regels × stmts). Voor fase-1-programma's (max paar honderd regels) prima.

## Done wanneer

- [x] Akkoord gebruiker op dit document en alle aannames.
- [x] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [x] Alle acceptance criteria hierboven afgevinkt.
- [x] Handmatige check (lokaal + Pages, Chromium + Firefox): `10 INPUT N$ / 20 PRINT "HI "+N$ / RUN` + eigen naam intypen; `10 DATA 1,2,3 / 20 READ A,B,C / 30 PRINT A;B;C / RUN`; Esc tijdens `10 INPUT A / 20 GOTO 10 / RUN`.
- [x] Code review (`/code-review`); fixes eerst in spec, dan in code.
- [x] Gecommit met slice-nummer en story-ID's; zichtbaar op main.

## Code review (2026-12-10)

Uitgevoerd via `/code-review medium`. 8 bevindingen: 1 important + 7 nits.
Gebruikerskeuze: optie 2 (F1 fix + F5-redesign + cleanups; F2 overgeslagen).

| # | Finding | Severity | Status | Notitie |
|---|---------|----------|--------|---------|
| F1 | Geen nieuwe `? `-prompt na `?Redo from start` | important | fixed | `emit(prompt, ...)` verplaatst binnen de while-loop in `runtime.runInput`. UX-regressie opgelost; live bevestigd. |
| F2 | Module-scope `activeSignal` global in scheduler | nit | skipped | Niet triggerable in praktijk (één runProgram per runtime); redesign uitgesteld. |
| F3 | Redundant try/catch in runInput | nit | fixed | Verwijderd; abort propageert nu direct naar scheduler. |
| F4 | Dood val-undefined-pad in runInput | nit | fixed | Opgelost door F5-redesign: InputResult.values is nu gegarandeerd compleet. |
| F5 | `__redo`-marker als leaky abstraction | nit | fixed | `InputResult = {kind:'ok', values} \| {kind:'redo'}` als expliciete union; raakt input-controller.ts, ui/input.ts, runtime.ts. Weg met `as unknown`-casts. |
| F6 | Dode "trailing — niets extra" comment in serializer | nit | fixed | Dood if-blok + comment verwijderd uit `stringifyPrint`; forEach → for-of. |
| F7 | Test-coverage voor redo-prompt-redruk ontbreekt | nit | fixed | AC-004.3 + US-004b + US-004d verwachten nu `['? ', '? ', ...]`. |
| F8 | Duplicate van F6 | nit | fixed | Idem als F6. |
| F9 | INPUT-prompt op aparte regel i.p.v. voor cursor | important | fixed | Handmatig in Chrome/Firefox: `? ` verscheen als eigen output-regel; REPL-cursor stond daaronder bij `>`. Fix: prompt wordt nu via CSS `#prompt::before` als REPL-prefix getoond (MSX-authentiek). Aanname 2 herzien. Raakt runtime.runInput, ui/input.ts, style.css, runtime-tests (prompt niet meer in `out`). |
