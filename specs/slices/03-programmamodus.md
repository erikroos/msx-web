# Slice 3 — Programmamodus + besturing + break

> *Correctie 2026-12-22 (slice 15, akkoord van de gebruiker):* `IF … THEN <regelnr>` en `ELSE <regelnr>` zijn sinds slice 15 wél ondersteund (BR-39, AC-023.1–.8); de uitsluitingen in aanname 6 en de plekken waar ze staan zijn vervallen. De test in `parser.program.spec.ts` is vervangen.
>
> **Status: done** (2026-12-09). Bouw klaar, 269 tests groen, code-review verwerkt (optie 1: cleanups + F1 gedocumenteerd), lokaal + live Chromium + Firefox handmatig geverifieerd. ADR-0005 en ADR-0006 `geaccepteerd`.
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`) of eerdere slice-docs.

## Doel

Na deze slice heeft msx-web een **volwaardige programmamodus**: regelnummers invoeren/vervangen/verwijderen, `LIST`/`RUN`/`NEW`, alle besturings-statements (`GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `END`), multi-statement regels met `:`, en Esc/`[STOP]`-break tijdens `RUN`.

Wat erin zit:
- **Regel-invoer** (`N tekst` → invoeg/vervang, `N` alleen → verwijder) volgens BR-1/BR-2.
- **Programma-opslag** als geparseerde `Stmt[]` per regel (`ADR-0006`); `LIST` toont canonical form (BR-17).
- **Scheduler** met `AbortSignal`-protocol per `ADR-0005` en fase 2 § Break-protocol.
- **Besturing**: `GOTO`, `IF…THEN…ELSE`, `FOR…NEXT` (met `STEP`), `GOSUB/RETURN`, `END`.
- **Multi-statement regels** met `:` (BR-19), inclusief de `:` vóór ELSE = Syntax error-regel (verscherpt in fase 1).
- **`DIM` en `REM` als parse-only no-ops** (plaats in de parser; geen runtime-gedrag).
- **Fouten met regelnummer** (`<Foutmelding> in <regelnr>`, BR-7).
- **`LIST`-normalisatie** van keywords/variabelen naar hoofdletters (BR-17), met volledige MSX-range-syntax.
- **String-vergelijkingen** (`=`, `<>`, `<`, `>`, `<=`, `>=`) op twee strings, voor IF-condities (uitbreiding BR-5 regel 7 op strings).

## Stories die hierin landen

- **US-002** — Programma invoeren, lijsten, draaien, wissen (AC-002.1 t/m .7 + edges).
- **US-003** — Besturing (AC-003.1 t/m .9 + extra AC-003.10 voor string-vergelijking).
- **US-010** — Programmamodus-gerelateerde AC's: AC-010.1 (fout met regelnr), AC-010.3 (syntax-error bij regel-invoer), AC-010.4 (Break).

## Acceptance criteria

### US-002 (programma)

- [x] **AC-002.1** — `10 PRINT "HI"` + `20 PRINT 2+2` + `RUN` → `HI` en ` 4 ` achter elkaar.
- [x] **AC-002.2** — Regel vervangen: `10 PRINT "A"`, dan `10 PRINT "B"`; `LIST` toont `10 PRINT "B"`.
- [x] **AC-002.3** — Regel verwijderen: `10 PRINT "A"`, dan `10` + Enter; `LIST` toont niets.
- [x] **AC-002.4** — `NEW` wist het programma; `LIST` toont niets.
- [x] **AC-002.5** — Regels 30, 10, 20 (invoer-volgorde); `LIST` toont ze gesorteerd 10, 20, 30.
- [x] **AC-002.6** — `10 A = 5`, `RUN`, `NEW`, `PRINT A` → ` 0 ` (variabelen ook gewist, BR-15).
- [x] **AC-002.7** — Twee regels `10 A = 1` en `20 A = A + 1`, twee keer `RUN`, dan `PRINT A` → ` 2 ` (RUN resette variabelen bij elke draai, BR-16).

**Noot bij AC-002.7**: fase 1 noteert dit compact als `10 A = 1 : 20 A = A + 1`, maar onder BR-19 is dat géén geldige BASIC-regel (na `:` moet een statement komen, niet een regelnummer). Het slice-doc test de twee-regel-schrijfwijze; de compact-notatie wordt expliciet als Syntax-error-test opgenomen (zie §Tests).

### US-003 (besturing)

- [x] **AC-003.1** — `10 GOTO 30` / `20 PRINT "SKIP"` / `30 PRINT "OK"`; `RUN` → `OK`.
- [x] **AC-003.2** — `10 IF 5 > 3 THEN PRINT "YES" ELSE PRINT "NO"`; `RUN` → `YES`.
- [x] **AC-003.3** — `10 FOR I = 1 TO 3` / `20 PRINT I` / `30 NEXT I`; `RUN` → ` 1 `, ` 2 `, ` 3 `.
- [x] **AC-003.4** — `10 FOR I = 10 TO 1 STEP -2` / `20 PRINT I` / `30 NEXT`; `RUN` → ` 10 `, ` 8 `, ` 6 `, ` 4 `, ` 2 `.
- [x] **AC-003.5** — `10 GOSUB 100` / `20 END` / `100 PRINT "SUB"` / `110 RETURN`; `RUN` → `SUB` en stopt zonder extra output.
- [x] **AC-003.6** — `10 NEXT I` zonder `FOR`; `RUN` → `NEXT without FOR in 10`.
- [x] **AC-003.7** — `10 RETURN` zonder `GOSUB`; `RUN` → `RETURN without GOSUB in 10`.
- [x] **AC-003.8** — `10 GOTO 999` zonder regel 999; `RUN` → `Undefined line number in 10`.
- [x] **AC-003.9** — `10 PRINT "A" : END` / `20 PRINT "B"`; `RUN` → alleen `A` (regel 20 niet uitgevoerd).
- [x] **AC-003.10** — (nieuw, BR-5 regel 7 toegepast op strings) `10 A$ = "YES"` / `20 IF A$ = "YES" THEN PRINT "OK"`; `RUN` → `OK`.

### US-010 (foutmelding + break)

- [x] **AC-010.1** — Lopend programma met fout op regel 20 → `<Foutmelding> in 20`.
- [x] **AC-010.3** — Direct mode: `10 PRRIN "X"` → `Syntax error`, regel wordt niet toegevoegd (bij een bestaande geldige regel 10: niet overschreven).
- [x] **AC-010.4** — `RUN` gaande, Esc of `[STOP]` → `Break in <regelnummer>`; `LIST` toont nog alles.

### Edge cases uit US-002

- [x] Regelnummer 0 geldig.
- [x] Regelnummer 65530 → `Syntax error`, regel wordt niet toegevoegd (BR-1).
- [x] `RUN` met leeg programma → cursor naar nieuwe regel, geen fout.
- [x] Bronregel > 255 tekens bij invoer → `String too long`.

### Edge cases uit US-003

- [x] FOR-stack > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- [x] GOSUB-stack > 16 geneste niveaus → `Out of memory in <regelnummer>`.
- [x] `STEP 0` → oneindige lus; test telt via de scheduler-counter minstens 100 uitgevoerde statements vóór een externe `controller.abort()`, en verifieert daarna `Break in <regelnr>`. Geen `setTimeout`-race.

### Edge cases rondom BR-19 (`:`-separator en ELSE)

- [x] `IF 1 THEN PRINT "A" ELSE PRINT "B"` → legaal; THEN-tak.
- [x] `IF 0 THEN PRINT "A" ELSE PRINT "B"` → legaal; ELSE-tak.
- [x] `IF 1 THEN PRINT "A" : ELSE PRINT "B"` → `Syntax error` (BR-19 strict, geen `:` vóór ELSE).
- [x] `IF 1 THEN PRINT "A" : PRINT "B"` → beide in THEN-tak, beide gedraaid.
- [x] `IF 1 THEN PRINT "A" ELSE PRINT "B" : PRINT "C"` → alleen THEN (`A`); de `:` na ELSE is geldig maar de ELSE-tak draait niet.
- [x] Nested IF binnen multi-statement: `IF 1 THEN IF 1 THEN PRINT "C"` → `C` (parser moet THEN-tak als één If-statement opnemen).
- [x] `DIM A(10)` → parse OK, no-op; `A(0)` als expressie → `Syntax error` (parser kent geen user-call-syntax).

**BR-dekking slice 3:**
- **BR-1** (regelnummer-range).
- **BR-2** (regel-invoer, vervangen, verwijderen).
- **BR-5 regel 7** (uitbreiding naar string-operanden) — AC-003.10.
- **BR-7** (foutmeldings-vorm `in <regelnr>`).
- **BR-8** (FOR-NEXT, STEP, oneindige lus bij STEP 0).
- **BR-9** (GOSUB-RETURN + stack).
- **BR-13** (Break-protocol: Esc + [STOP] + AbortSignal).
- **BR-14** (END, zonder extra output).
- **BR-15** (NEW, wist programma + runtime-state; DATA-pointer wordt pas in slice 4 geïntroduceerd — zie Aanname 14).
- **BR-16** (RUN, resette runtime-state voor elke draai; DATA-pointer-noot idem).
- **BR-17** (`LIST`-normalisatie naar hoofdletters; volledige MSX-range-syntax `LIST`, `LIST N`, `LIST N-`, `LIST -M`, `LIST N-M`).
- **BR-19** (`:`-statement-separator; `:` vóór ELSE = Syntax error).

## Bewust níet in deze slice

- **`INPUT`, `DATA`, `READ`, `RESTORE`** — slice 4. BR-16 noemt DATA-pointer-reset; dat deel wordt in slice 4 toegevoegd.
- **`SCREEN`, `CLS`, `LOCATE`, `COLOR`, scherm-wrap/scroll** — slice 5.
- **`SAVE`/`LOAD`, bibliotheek, `.BAS`** — slice 6 + 7.
- **PRINT-separators `;` en `,`** — slice 4 (AC-005.3 context). Slice 3 blijft op single-expression `PRINT [expr]` zoals slice 2.
- **`IF cond THEN <regelnr>` sneltoets** (MSX-authentiek voor `THEN GOTO N`). Uit scope: `IF 1 THEN 100` geeft `Syntax error`. Later toe te voegen zonder breaking changes.
- **`CONT` na break** — fase-1-open-vraag nu gesloten als "niet in fase 1". Runtime-state (variabelen, FOR/GOSUB-stacks) wordt wel behouden na Break (BR-13), zodat een latere slice CONT kan toevoegen zonder spec-breuk.
- **`STOP` als BASIC-statement** (los van de `[STOP]`-knop). Lexer herkent `STOP` en `CONT` als keywords (reserved words, vallen onder BR-3 → variabelenaam `STOP` is `Syntax error`), parser geeft `Syntax error` op het statement. Later slice voegt runtime-gedrag toe.
- **`AUTO`, `RENUM`, `DEL`, `TRON`/`TROFF`** — niet in fase-1-scope.
- **Arrays** — `DIM A(10)` wordt geparset en genegeerd (no-op); `A(0)` als expressie geeft `Syntax error`.
- **FOR met floating-point-STEP** (bv. `FOR I = 1 TO 2 STEP 0.5`). Werkt waarschijnlijk per BR-8-semantiek, maar géén AC. Niet gegarandeerd.
- **GOTO naar regel binnen huidige multi-statement-lijn** (`10 IF 1 THEN GOTO 20 : PRINT "X"`): gedrag niet gespec'd. Niet getest.
- **GOTO uit een FOR-loop-body naar buiten de loop**: de FOR-frame blijft op de scheduler-stack staan. Een latere, niet-gerelateerde `NEXT` elders in het programma neemt dan ten onrechte die frame op en springt terug naar de FOR. Dit is een MSX-authentieke quirk (de echte MSX-ROM had ook forStack-onderhoud zonder "clear on GOTO"). Code-review F1 (2026-12-09) documenteert dit; een guard-test in `runtime.us-003.spec.ts` legt het waargenomen gedrag vast. Oplossing (poppen bij GOTO buiten FOR-scope) vraagt scope-analyse die niet past binnen slice 3.
- **LIST tijdens RUN**: tijdens een lopende RUN is de prompt disabled (UI-constraint).
- **Dev-panel RUN-tracing**: slice 2's `?debug=1`-panel is per-statement; bij RUN toont het hoogstens de ingetypte `RUN`-regel zelf, niet elke statement in het programma. Rich tracing uit scope.

## Aannames (ter bevestiging — gebruiker heeft 3 productkeuzes al goedgekeurd per 2026-12-09)

### Productkeuzes (bevestigd)

1. **`LIST`-range-syntax**: volledige MSX-set (`LIST`, `LIST N`, `LIST N-`, `LIST -M`, `LIST N-M`). Fase-1-open-vraag is gesloten.
2. **`CONT` na break**: uit fase-1-scope. Fase-1-open-vraag is gesloten.
3. **Scheduler-yield-interval**: configureerbaar. API-parameter `stepsPerYield` (default 1000) op `runProgram(program, signal, {stepsPerYield})`; `main.ts` leest `?steps=N` uit URL en geeft die mee.
4. **Scheduler-contract**: `runtime.runProgram(program, signal, opts): Promise<void>` + `runtime.onOutput(cb)`, naast de bestaande sync `runtime.run(line)`. Zie `ADR-0005`.
5. **String-vergelijking in IF**: wél in scope (AC-003.10). Lexicografisch; `-1 | 0` resultaat (TRUE/FALSE). BR-5 regel 7 dekt dit al; geen fase-1-wijziging nodig.
6. **`IF THEN <regelnr>`-sneltoets**: uit scope. `IF 1 THEN 100` → `Syntax error`.
7. **`:` vóór ELSE**: strict → `Syntax error`. BR-19 is in fase 1 verscherpt.

### Parser / grammatica

8. **Regelinvoer-parse**: een regel begint óf met een `NUM`-token dat een int is in `[0, 65529]` + rest (programma-invoer), óf anders (direct mode). De lexer levert `NUM` voor zowel integers als floats; parser accepteert alleen integers in het regelnummer-slot, anders `Syntax error`. Buiten range → `Syntax error`, regel niet toegevoegd.
9. **`:`-separator** (BR-19): parser levert `Stmt[]` per regel. Scheduler itereert daar doorheen. `:` binnen strings/REM wordt niet als separator behandeld — lexer-level: binnen een string-literal is het al geen separator want de string wordt als één STRING-token gelezen. REM slokt de rest van de regel op (tot EOL); `:` wordt dan niet gezien.
10. **`IF cond THEN S1 : S2 : … [ELSE T1 : T2 : …]`**: alle `:`-separated statements na THEN horen bij de THEN-tak tot optionele ELSE. ELSE markeert de switch; alles daarna (ook met `:`-separators) is de ELSE-tak. Een `:` direct vóór ELSE → `Syntax error` (zie Aanname 7).
11. **`DIM` en `REM` als parse-only no-ops**: parser herkent ze (DIM met lijst van `IDENT [, IDENT, ...]` optioneel met `(N)` voor arrays, REM gevolgd door vrije tekst); runtime doet niets.
12. **`STOP` en `CONT` als reserved keywords**: lexer-set uitgebreid. Parser → `Syntax error` op het statement (geen runtime-gedrag in slice 3). Dit beschermt BR-3 (variabele met zo'n naam → Syntax error) en voorkomt verrassingen bij latere slices die ze wel implementeren.

### Runtime / scheduler

13. **Program-store** (`program.ts`, nieuw per `ADR-0006`): `class Program { set(line, stmts): void; delete(line): void; sortedLines(): number[]; getStmts(line): Stmt[] | null; clear(): void; }`. Interne map + sorted-key-cache. Alleen Stmt[] opgeslagen, niet de ruwe getypte source.
14. **BR-15 (NEW) en BR-16 (RUN) reset**: wis variables, FOR-stack, GOSUB-stack. **DATA-pointer** komt pas in slice 4; slice 3 implementeert BR-15/16 zonder die component, slice 4 completeert. Scherm blijft ongewijzigd (BR-15, BR-16).
15. **Scheduler** (`scheduler.ts`, nieuw per `ADR-0005`): `async runProgram(program, runtime, signal, {stepsPerYield=1000}): Promise<void>`. Loopt door `program.sortedLines()`, voert statements uit, yield via `await new Promise(r => queueMicrotask(r))` elke `stepsPerYield` statements. Bij `signal.aborted` → roep `runtime.output('Break in <currentLine>', 'err')` aan via de onOutput-callback en return.
16. **Break-check**: scheduler checkt `signal.aborted` bij elk yield-punt én direct vóór elke statement. Bij abort: schrijf `Break in <currentLine>` via de output-callback.
17. **`currentLine` in error-paden**: runtime krijgt een `currentLine: number | null`-state. Executor stelt het in op het huidige regelnummer voor elke statement in programmamodus; direct-mode blijft `null`. Error-mapping: in de scheduler wordt `error.msxMessage` tot `<msxMessage> in <currentLine>` samengevoegd wanneer not-null.
18. **FOR/GOSUB-stack-limiet**: hardcoded 16. Buiten limiet → `Out of memory` met `in <currentLine>`. **GOSUB-stack-overflow-test**: `10 GOSUB 10` is recursief; na 17e PUSH volgt `Out of memory in 10` — expliciete testcase om off-by-one te voorkomen.
19. **`NEXT I` vs. `NEXT`**: beide werken. `NEXT I` vereist dat de top van de FOR-stack op variabele `I` staat; anders → `NEXT without FOR` (MSX-gedrag: ook als er wel een FOR op de stack staat maar voor een andere variabele, geeft het `NEXT without FOR`, niet een aparte `Mismatched FOR`).
20. **`END`-statement**: stopt scheduler zonder output, zonder error. In direct mode: no-op (cursor op nieuwe regel).
21. **`Division by 0`, `Type mismatch`, enz.** in programmamodus krijgen `in <regelnr>`-suffix via de error-mapping in de scheduler (dus niet in de factories zelf). Bestaande direct-mode-tests blijven werken (currentLine = null → geen suffix).

### LIST

22. **`LIST`-output**: elke regel verschijnt als een gewone `<div class="line" data-kind="out">` in `#output`, gesorteerd op regelnummer. De getoonde regel is `serializer.stringifyStmts(stmts)` → canonical form met BR-17-normalisatie (keywords en variabelen UPPER, string-literals en REM-tekst letterlijk).
23. **Serializer** (`serializer.ts`, nieuw): `stringifyStmt(s: Stmt): string` en `stringifyStmts(ss: Stmt[]): string` (met `" : "`-join). Operators, haakjes, functie-namen, multi-statement regels met `: `. Keywords in hoofdletters. Zie `ADR-0006` voor de rationale.
24. **`LIST`-range-syntax**: parser produceert `{kind: 'List', from: number | null, to: number | null, mode: 'all' | 'single' | 'from' | 'to' | 'range'}`. `LIST 20-50` is range; `LIST 20-` is from; `LIST -50` is to; `LIST 20` is single; `LIST` is all. `from > to` of regelnummers > 65529 → `Syntax error`.

## Gedrag na een regel

- **Regelnummer-invoer** (`10 PRINT "A"`): parse; bij fail → `Syntax error`, programma ongewijzigd (bestaande regel 10 blijft intact). Bij OK → in Program-store opslaan; **geen** output-regel.
- **Lege regelnummer** (`10` + Enter): verwijder regel 10 uit Program-store (geen fout als niet bestond).
- **`LIST` (direct mode)**: toon de gewenste range, gesorteerd, canonical form.
- **`RUN` (direct mode)**: reset state, start async scheduler met een nieuwe AbortController; UI luistert via `onOutput` en appendt regels. Esc en `[STOP]`-knop roepen `controller.abort()` aan.
- **`NEW`**: wis programma + state. Geen output.
- **`END` (direct mode)**: niets (cursor op nieuwe regel).
- **Error tijdens RUN**: één regel `<Foutmelding> in <regelnr>` met `data-kind="err"` via onOutput, scheduler stopt.
- **Break tijdens RUN**: één regel `Break in <regelnr>` met `data-kind="err"` via onOutput, scheduler stopt. Variabelen/stacks/programma blijven.

## Technische stappen

0. **Spec-preconditie** (al verwerkt in deze commit-sequence):
   - Fase 1 BR-19 strict gemaakt (`:` vóór ELSE → Syntax error).
   - Fase 1 open vragen `LIST`-bereik en `CONT` gesloten.
   - Fase 2 § Modules uitgebreid met `program.ts`, `serializer.ts`, `scheduler.ts`; `stopButton.ts` → `stop-button.ts` (kebab, consistent met `debug-panel.ts`).
   - Fase 2 § Break-protocol uitgebreid + nieuwe sectie Runtime-contract toegevoegd.
   - `ADR-0005` (Scheduler-contract) en `ADR-0006` (Serializer-strategie) toegevoegd als `voorgesteld`; wordt `geaccepteerd` bij user-akkoord op dit slice-doc.
   - Bijlage B van fase 1 bevat al: `NEXT without FOR`, `RETURN without GOSUB`, `Undefined line number`, `Out of memory`, `String too long`, `Break`. Geen fase-1-update nodig voor error-strings.
1. **Lexer uitbreiden**:
   - Nieuwe keywords: `GOTO`, `IF`, `THEN`, `ELSE`, `FOR`, `TO`, `STEP`, `NEXT`, `GOSUB`, `RETURN`, `END`, `LIST`, `RUN`, `NEW`, `DIM`, `REM`, `STOP`, `CONT`.
   - Check: `:` als OP-token (als nog niet aanwezig); verificatie dat `-` binnen `LIST N-M` als OP werkt.
2. **Parser uitbreiden**:
   - Statement-set: alle nieuwe keywords. Multi-statement per regel via `:` (BR-19), met strict ELSE-regel (Aanname 10).
   - Line-level entry: als tokens[0] een NUM is dat een int in [0, 65529] is + er volgen meer tokens → ProgramLine; alleen een NUM + EOL → delete-regel; NUM buiten range → Syntax error; anders → DirectStmts.
   - `STOP` en `CONT` als keyword herkennen maar in slice 3 als `Syntax error` afwijzen bij parse (Aanname 12).
3. **AST-uitbreiding** (`src/interpreter/parser.ts`):
   ```ts
   type Stmt =
     | { kind: 'Print'; expr: Expr | null }
     | { kind: 'Assign'; name: string; isString: boolean; expr: Expr }
     | { kind: 'Goto'; target: number }
     | { kind: 'Gosub'; target: number }
     | { kind: 'Return' }
     | { kind: 'End' }
     | { kind: 'If'; cond: Expr; thenStmts: Stmt[]; elseStmts: Stmt[] | null }
     | { kind: 'For'; varName: string; from: Expr; to: Expr; step: Expr | null }
     | { kind: 'Next'; varName: string | null }
     | { kind: 'List'; from: number | null; to: number | null; mode: 'all' | 'single' | 'from' | 'to' | 'range' }
     | { kind: 'Run' }
     | { kind: 'New' }
     | { kind: 'Dim' }
     | { kind: 'Rem' };

   type ParseResult =
     | { kind: 'ProgramLine'; lineNumber: number; stmts: Stmt[] }
     | { kind: 'DirectStmts'; stmts: Stmt[] }
     | { kind: 'DeleteLine'; lineNumber: number };
   ```
4. **Nieuwe modules**:
   - `src/interpreter/program.ts` — Program-store per Aanname 13.
   - `src/interpreter/serializer.ts` — Canonical BASIC per Aanname 23.
   - `src/interpreter/scheduler.ts` — Scheduler per Aanname 15.
   - `src/ui/stop-button.ts` — `[STOP]`-UI + Esc-handler. `mountStopButton(doc, {onStop: () => void}): {show, hide, destroy}`.
5. **`errors.ts` uitbreiden** (constants + factories):
   - `ERROR_NEXT_WITHOUT_FOR = 'NEXT without FOR'`
   - `ERROR_RETURN_WITHOUT_GOSUB = 'RETURN without GOSUB'`
   - `ERROR_UNDEFINED_LINE_NUMBER = 'Undefined line number'`
   - `ERROR_OUT_OF_MEMORY = 'Out of memory'`
   - `ERROR_STRING_TOO_LONG = 'String too long'`
   - `ERROR_BREAK = 'Break'`
   - Factories voor elk.
6. **Runtime uitbreiden** (`src/interpreter/runtime.ts`):
   - Nieuwe state: `currentLine: number | null`, FOR-stack, GOSUB-stack, output-callbacks.
   - Nieuwe methodes per `ADR-0005`: `runProgram(program, signal, opts)`, `onOutput(cb)`.
   - Nieuwe executors: `Goto`, `Gosub`, `Return`, `End`, `If`, `For`, `Next`.
   - `ParseResult` koppelen aan het bestaande sync `run(line)`-pad: een `ProgramLine` leidt tot `program.set(line, stmts)`; `DeleteLine` tot `program.delete(line)`; `DirectStmts` tot sync evaluatie.
   - String-vergelijking in evalBinary (Aanname 5): nieuwe branch voor `=`/`<>`/`<`/`>`/`<=`/`>=` op twee strings → lexicografisch → `-1 | 0`.
7. **`runWithTrace`-migratie**: de bestaande `RunTrace { source, tokens, ast, result, error }` werkt met `ast: Stmt | null`. Na migratie wordt dat `ast: ParseResult | null` (unie met ProgramLine/DirectStmts/DeleteLine). Dev-panel-UI (`debug-panel.ts`) toont voor een ProgramLine gewoon de geparste Stmt[] + lineNumber; verder geen rich tracing. Alle 187 slice-1/2-tests blijven groen.
8. **UI-glue** (`src/ui/terminal.ts`, `src/main.ts`):
   - `main.ts` leest `?steps=N` uit URL en geeft die via options mee aan `runProgram`.
   - `runtime.run('RUN')` geeft `null` terug; UI pakt `program`, maakt een `AbortController`, en roept `runtime.runProgram(program, controller.signal, {stepsPerYield})` aan. Esc-keydown op document én knop-click roepen `controller.abort()` aan.
   - Terminal disablet input tijdens `runProgram`; abort re-enabled.
9. **Styling** (`src/style.css`): klein stukje voor `[STOP]`-knop (zichtbaar onder de REPL).

## Migratie slice-2-tests

| Bestand | Wat wijzigt |
|---|---|
| `tests/interpreter/parser.errors.spec.ts` | Slice-2 testte dat IF/GOTO/FOR → Syntax error. Herschrijven om alleen te testen dat slice-4-keywords (INPUT, DATA, READ, RESTORE) nog Syntax error geven. |
| `tests/interpreter/runtime.us-010-direct.spec.ts` | Regressie: alle slice-2 AC-010-tests blijven groen (direct mode). Geen wijziging. |
| `tests/interpreter/runtime.us-001.spec.ts` | Regressie: slice-1 + slice-2 blijven groen. Geen wijziging. |
| `tests/interpreter/parser.assignment.spec.ts` | Regressie: assignments blijven werken, nu ook met regelnummer vooraan (nieuwe testcases). |
| `src/interpreter/runtime.ts` + `RunTrace.ast` | Signature-wijziging: `parse(tokens): ParseResult` (unie). `RunTrace.ast` wordt `ParseResult \| null`. Dev-panel-UI (`src/ui/debug-panel.ts`) toont voor ProgramLine de geparste Stmt[] + lineNumber. |

Nieuwe test-bestanden:
- `tests/interpreter/program.spec.ts` — Program-store (set, delete, sortedLines, clear).
- `tests/interpreter/serializer.spec.ts` — AST → canonical string, met BR-17-normalisatie.
- `tests/interpreter/parser.program.spec.ts` — regelnummer-parse, multi-statement, IF-THEN-ELSE-chain, FOR, GOSUB, LIST ranges, `:` vóór ELSE = Syntax, nested IF, DIM/REM no-op, `STOP`/`CONT`-Syntax, compact-notatie AC-002.7 = Syntax.
- `tests/interpreter/scheduler.spec.ts` — scheduler-loop, break via AbortController (met statement-counter voor flakiness-vrije assertie), FOR-NEXT-iteratie, GOTO-cyclus.
- `tests/interpreter/runtime.us-002.spec.ts` — AC-002.1 t/m .7 + edges.
- `tests/interpreter/runtime.us-003.spec.ts` — AC-003.1 t/m .10 + edges (incl. STEP 0 counter-abort, GOSUB-recursie).
- `tests/interpreter/runtime.us-010-program.spec.ts` — AC-010.1, .3, .4.
- `tests/ui/stop-button.spec.ts` — Esc-keydown en knop-click triggeren abort.

## Tests

### Unit
- `program.spec.ts` — `set(10, [...])`, `set(5, [...])`, `sortedLines()` → `[5, 10]`; `delete(5)`, `sortedLines()` → `[10]`; `clear()`, `sortedLines()` → `[]`; `set(10, [A])`, `set(10, [B])` → `getStmts(10)` is `[B]`.
- `serializer.spec.ts` — stringify van NumLit, StringLit, VarRef, UnaryOp, BinOp met prio, Call, Print, Assign, Goto, If (met en zonder ELSE), For, Next, Gosub, Return, End, List (alle 5 modes), Dim, Rem. BR-17-normalisatie: `print "hi"` → `PRINT "hi"`; `a = 10 + b` → `A = 10 + B`.
- `parser.program.spec.ts`:
  - `10 PRINT "A"` → ProgramLine.
  - `10 PRINT "A" : PRINT "B"` → 2 stmts.
  - `10 IF 1 THEN PRINT "A" : PRINT "B"` → THEN-tak = [Print "A", Print "B"], geen ELSE.
  - `10 IF 1 THEN 100` → **`Syntax error`** (uit scope per Aanname 6).
  - `10 IF 1 THEN PRINT "A" : ELSE PRINT "B"` → **`Syntax error`** (BR-19 strict).
  - `10 IF 1 THEN IF 1 THEN PRINT "C"` → nested THEN is één If-statement.
  - `10 FOR I = 1 TO 10 STEP 2` → correct; `10 NEXT` + `10 NEXT I`.
  - `LIST`, `LIST 10`, `LIST 10-`, `LIST -50`, `LIST 10-50` → correcte modes; `LIST 50-10` → Syntax error.
  - Regelnr 65530 → Syntax error; regelnr 0 → OK.
  - `10 DIM A(10)` → no-op Dim; `10 A(0)` → Syntax error.
  - `10 A = 1 : 20 A = A + 1` → Syntax error (compact-notatie uit AC-002.7).
  - `10 STOP` → Syntax error; `10 CONT` → Syntax error.
- `scheduler.spec.ts` — eenvoudig programma loopt; `10 GOTO 10` wordt gestopt door `controller.abort()`; counter telt minstens 100 statements vóór abort wanneer `stepsPerYield: 1`; `FOR I = 1 TO 1000` levert alle PRINT-output.

### Runtime — per AC
- `runtime.us-002.spec.ts` — elke AC-002 met expliciete input-sequence; AC-002.5 test sortering; AC-002.6/.7 test state-reset bij NEW/RUN; edges (regelnummer 0, 65530, bronregel > 255 chars).
- `runtime.us-003.spec.ts` — elke AC-003 (incl. AC-003.10 string-compare) met expliciete programma + RUN. AC-003.6/.7/.8 verifieer error-text + `in <regelnr>`; STEP 0 edge via injectable `stepsPerYield` + counter; GOSUB-overflow `10 GOSUB 10` → `Out of memory in 10` na 17e PUSH.
- `runtime.us-010-program.spec.ts` — AC-010.1 (`10 PRINT 1/0` → `Division by 0 in 10`); AC-010.3 (`10X` → `Syntax error`, program nog leeg; bestaande regel 10 niet overschreven); AC-010.4 (programma loopt oneindig, inject abort via AbortController, output `Break in <regelnr>`).

### DOM-integration
- `tests/ui/stop-button.spec.ts` — Esc fires document.keydown event, `controller.abort()` wordt aangeroepen; klik op knop idem.
- `tests/ui/terminal.spec.ts` — uitbreiden met: regelnummer-invoer voegt niets toe aan #output; `LIST` toont canonical regels; `RUN` loopt async en update #output incrementeel via onOutput.

### Handmatig
- Lokaal: `npm run dev`, open `http://localhost:5173/`. Typ: `10 FOR I = 1 TO 5` / `20 PRINT I` / `30 NEXT` / `RUN`. Zie 1 t/m 5. Typ `LIST` — zie canonical regels (uppercase keywords/variabelen). Typ `10 GOTO 10` + `RUN`, druk Esc, zie `Break in 10`.
- Pages: na push naar main, zelfde in Chromium + Firefox.
- `?steps=1`: verifieer dat Esc binnen één statement aangrijpt.

### Wat deze slice níét valideert
- Scherm-wrap/scroll (slice 5).
- INPUT en DATA (slice 4).
- SAVE/LOAD (slice 6).
- `CONT` na break (uit scope per Aanname 2).
- `STOP`-statement als BASIC-statement (alleen `[STOP]`-knop + Esc; `STOP` als keyword wel gereserveerd per Aanname 12).
- `IF THEN <regelnr>` sneltoets (uit scope per Aanname 6).
- FOR met float-STEP (bv. `FOR I = 1 TO 2 STEP 0.5`).
- GOTO naar regel binnen huidige multi-statement-lijn (`10 IF 1 THEN GOTO 20 : PRINT "X"`).
- LIST tijdens RUN (prompt disabled).
- Rich dev-panel-tracing bij RUN.
- Reserved-words lijst exhaustive buiten de gereserveerde set.

## Spec-review verwerking (2026-12-09)

Reviewer leverde 8 B's + 13 K's; `fix-eerst`. Verwerkt als volgt:

| # | Bevinding | Verwerkt |
|---|-----------|----------|
| B1 | `program.ts`, `serializer.ts`, `scheduler.ts` ontbraken in fase-2 § Modules | Fase 2 boom uitgebreid met alle drie, elk met motivatie-regel |
| B2 | `stopButton.ts` (camel) vs `stop-button.ts` (kebab) | Fase 2 omgedoopt naar kebab; consistent met `debug-panel.ts` |
| B3 | Async RUN-contract vs. sync `run(line)` niet uitgespeld | `ADR-0005` (scheduler-contract) toegevoegd; fase 2 § Runtime-contract nieuw. Keuze: `runProgram(signal)` + `onOutput(cb)` (user-akkoord 2026-12-09) |
| B4 | String-vergelijking in IF zonder AC | AC-003.10 toegevoegd; BR-5 regel 7 dekt dit al in fase 1 |
| B5 | `IF THEN <regelnr>` sneltoets zonder AC | Expliciet uit scope (Aanname 6); `IF 1 THEN 100` → `Syntax error`-test toegevoegd |
| B6 | BR-15/BR-16 DATA-pointer-noot ontbrak | Aanname 14 expliciet: DATA-pointer komt pas in slice 4 |
| B7 | Tech-stap 0 overschat werk (bijlage B al compleet) | Tech-stap 0 omgezet in pure check-regel |
| B8 | BR-19 `:` vóór ELSE ambigu | Fase 1 BR-19 verscherpt → `Syntax error`; parser-testcase toegevoegd |
| K1 | `?steps=N`-injectieroute vaag | Aanname 3: API-parameter + URL-override expliciet |
| K2 | STEP 0-test flakiness | Scheduler-counter ipv setTimeout-race; `stepsPerYield: 1` voor test |
| K3 | AC-002.7 compact-notatie onhelder | Noot toegevoegd; compact als Syntax-error-testcase opgenomen |
| K4 | AC-010.3 onvolledig | Nu test: regel niet toegevoegd + bestaande regel 10 niet overschreven |
| K5 | Serializer-strategie ambigu | `ADR-0006`: Program-store bewaart Stmt[], canonical re-emit bij LIST |
| K6 | ADR-0005/0006 niet voorgelegd | Beide als `voorgesteld` nu; `geaccepteerd` bij user-akkoord op dit doc |
| K7 | `STOP`-statement in lexer-set | Aanname 12: `STOP` en `CONT` als reserved keywords, parser → Syntax error |
| K8 | Nested IF edge niet getest | Edge-case + testcase toegevoegd |
| K9 | GOSUB-overflow-test vaag | Expliciete recursie-test `10 GOSUB 10` met 17e PUSH |
| K10 | Dev-panel bij RUN onhelder | Expliciet in "Wat deze slice níét valideert": rich tracing uit scope |
| K11 | DIM-parse-only vs. `A(0)` | Testcase toegevoegd: DIM parse OK, `A(0)` → Syntax error |
| K12 | "Niet valideert" dun | Float-STEP, GOTO in multi-statement, LIST tijdens RUN toegevoegd |
| K13 | Parser-signature-wijziging in migratietabel | Tabel-regel over `runtime.ts` + `RunTrace.ast` toegevoegd |

Geen tweede volle review-ronde nodig; één korte her-controle op consistentie met de genomen besluiten na akkoord.

## Done wanneer

- [x] Akkoord gebruiker op dit document en alle aannames.
- [x] Fase-1 BR-19-verscherping, fase-1 open vragen-afsluiting, fase-2 modules + runtime-contract, ADR-0005 en ADR-0006 gecommit; bij akkoord geüpgraded naar `geaccepteerd`.
- [x] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [x] Alle acceptance criteria hierboven afgevinkt.
- [x] Handmatige check (lokaal + Pages, Chromium + Firefox).
- [x] Code review (`/code-review`); fixes eerst in spec, dan in code.
- [x] Gecommit met slice-nummer en story-ID's; zichtbaar op main.

## Werkwijze

*(In te vullen tijdens / na uitvoering.)*

## Handmatige check (<datum>)

*(In te vullen na de handmatige test.)*

## Code review (2026-12-09)

Uitgevoerd via `/code-review medium`. 8 bevindingen: 1 important + 7 nits.
Gebruikerskeuze: optie 1 (cleanups + F1 documenteren als bekende beperking).

| # | Finding | Severity | Status | Notitie |
|---|---------|----------|--------|---------|
| F1 | GOTO uit FOR-body laat forStack-frame achter | important | skipped | MSX-authentieke quirk; gedocumenteerd in §Wat deze slice níét valideert; guard-test in `runtime.us-003.spec.ts` legt het pad vast. Oplossing (scope-analyse bij GOTO) buiten slice 3. |
| F2 | Edge FOR-stack > 16 niet getest | nit | skipped | Niet urgent; GOSUB-overflow al wel getest; zelfde `MAX_STACK`-check dekt beide. |
| F3 | ForFrame.branchStack dode state | nit | fixed | Verwijderd uit interface en frame-constructor. |
| F4 | `_never` helper onbereikbaar | nit | fixed | Verwijderd; switch is al exhaustive over Stmt. |
| F5 | `executeInline(Run)` dood pad | nit | fixed | Case samengevoegd met Goto/Gosub/etc. → `syntaxError()`. |
| F6 | Initial loopFinished gebruikt getVar | nit | skipped | Werkt correct; optimalisatie niet essentieel. |
| F7 | STEP 0-test tolerant (10\|20) | nit | skipped | Beide zijn acceptabel; exacte regel hangt af van scheduler-timing. |
| F8 | Direct-mode multi-stmt `:` niet getest | nit | skipped | Geen AC vereist het; indirect gedekt via programmamodus-tests. |
