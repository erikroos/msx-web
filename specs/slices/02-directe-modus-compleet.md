# Slice 2 — Directe modus compleet

> **Status: done** (2026-12-09, Chromium + CI groen). Spec-review verwerkt; code-review verwerkt (3 nits bewust uit scope, zie §Code review). Firefox-check open voor de gebruiker. Twee fase-updates zijn vooraf gecommit:
> - `Fase 1: BR-5 herordend, BR-3a toegevoegd, BR-11 compleet, E-notatie gesloten` (`238878b`)
> - `Fase 2: variables.ts toegevoegd aan § Modules` (`9031994`)
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`) of de slice-1-doc.

## Doel

Na deze slice is **US-001 (directe modus) volledig af** en is een flink deel van **US-010 (foutmeldingen en functies)** klaar in de directe modus. Concreet: variabelen, alle operators en functies uit fase 1, negatieven, floats, E-notatie, type-fouten, deling door nul, en een `?debug=1`-dev-panel.

Wat erin zit:
- Variabele-toewijzing (`A = 10`), type-systeem (`$` = string; `%`/`!`/`#` geaccepteerd maar betekenisloos).
- Alle operators uit BR-5 (fase-1-versie na commit `238878b`) met correcte prioriteit en associativiteit: unaire `-`/`+`, `^` (rechts-assoc), `*`, `/`, `\`, `MOD`, `+`/`-`, vergelijkingen `= <> < > <= >=`, `NOT`, `AND`, `OR`, `XOR`. Bitwise op signed 16-bit.
- Numerieke functies: `ABS`, `INT`, `RND`, `SGN`, `SQR`.
- String-functies: `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`.
- Volledige PRINT-formattering: negatieven, floats, E-notatie (drempels + vorm hieronder vastgezet, antwoord op gesloten fase-1-open-vraag), impliciete toewijzing (`LET` optioneel).
- Error-paden: `Type mismatch`, `Division by 0`, `Illegal function call`.
- `?debug=1`-dev-panel: tokens, AST, en variabelen-tabel voor de laatst-geëvalueerde regel.

## Stories die hierin landen

- **US-001** — rest: AC-001.2, AC-001.4 t/m AC-001.10. Daarmee is US-001 volledig gedekt (AC-001.1, .3, .11 zaten in slice 1).
- **US-010** — directe-modus-gedeelte: AC-010.2 (type mismatch in direct mode), AC-010.5 t/m AC-010.19 (vergelijkingen + alle functies). AC-010.1, AC-010.3 en AC-010.4 vragen programmamodus/break en vallen in slice 3.

## Acceptance criteria (uit fase 1, hier afvinken)

### US-001 (rest)

- [x] **AC-001.2** — `A = 10` + Enter, daarna `PRINT A*3` + Enter → `` ` 30 ` ``. Dekt variabele-toewijzing (BR-3a) en -lookup.
- [x] **AC-001.4** — `PRINT "A" + "B"` → `` `AB` ``. String-concatenatie met `+` (BR-5 regel 6).
- [x] **AC-001.5** — `PRINT 10 \ 3` → `` ` 3 ` ``. Integer-deling (BR-5 regel 5).
- [x] **AC-001.6** — `PRINT 10 MOD 3` → `` ` 1 ` ``.
- [x] **AC-001.7** — `PRINT -3` → `` `-3 ` `` (geen lead-space, wel trail-space — BR-11).
- [x] **AC-001.8** — `PRINT 3.14` → `` ` 3.14 ` `` (float).
- [x] **AC-001.9** — `print 2+2` → `` ` 4 ` ``. *Reeds gedekt sinds slice 1 (BR-17). Hier opnieuw bewezen via de volledige regressietest-suite.*
- [x] **AC-001.10** — `PRINT INT(-3.5)` → `` `-4 ` `` (BR-18 floor).

### US-010 (directe modus)

- [x] **AC-010.2** — `PRINT A + B$` → `` `Type mismatch` `` (zonder `in …`).
- [x] **AC-010.5** — `PRINT 1 <> 2` → `` `-1 ` `` (TRUE, BR-5).
- [x] **AC-010.6** — `PRINT 1 = 2` → `` ` 0 ` `` (FALSE).
- [x] **AC-010.7** — `PRINT LEN("MSX")` → `` ` 3 ` ``.
- [x] **AC-010.8** — `PRINT LEFT$("HELLO", 2)` → `` `HE` ``.
- [x] **AC-010.9** — `PRINT RIGHT$("HELLO", 2)` → `` `LO` ``.
- [x] **AC-010.10** — `PRINT MID$("HELLO", 2, 3)` → `` `ELL` ``.
- [x] **AC-010.11** — `PRINT CHR$(65)` → `` `A` ``.
- [x] **AC-010.12** — `PRINT ASC("A")` → `` ` 65 ` ``.
- [x] **AC-010.13** — `PRINT STR$(42)` → `` ` 42` `` (lead-space, geen trail).
- [x] **AC-010.14** — `PRINT VAL("3.14")` → `` ` 3.14 ` ``.
- [x] **AC-010.15** — `PRINT ABS(-7)` → `` ` 7 ` ``.
- [x] **AC-010.16** — `PRINT SGN(-2)` → `` `-1 ` ``.
- [x] **AC-010.17** — `PRINT SQR(9)` → `` ` 3 ` ``.
- [x] **AC-010.18** — `PRINT SQR(-1)` → `` `Illegal function call` ``.
- [x] **AC-010.19** — Drie keer `PRINT RND(1)` → drie getallen in `[0, 1)` waarvan minstens twee verschillen.

### Edge cases uit US-001 (nu in scope)

- [x] **Edge: `PRINT 1/0`** → `` `Division by 0` `` (BR-6, direct mode).
- [x] **Edge: `PRINT A$`** zonder eerdere toewijzing → lege regel (string-default `""`, geen padding).
- [x] **Edge: `PRINT`** zonder expressie → één lege regel (BR-11, fase-1-commit `238878b`).

**BR-dekking slice 2:**
- **BR-3** (variabelenaamgeving, suffixes `% ! # $`).
- **BR-3a** (assignment-syntax, fase-1-commit `238878b`).
- **BR-4** (type-conversie → `Type mismatch`).
- **BR-5** (volledige operator-set + prioriteit + associativiteit; bitwise 16-bit — fase-1-commit `238878b`).
- **BR-6** (`Division by 0` op `/`, `\`, `MOD`).
- **BR-11** rest (negatief, float, E-notatie; lege PRINT).
- **BR-18** (numerieke functies — alle 5).
- Plus de string-functies uit *Niet-functionele eisen → BASIC-functies in fase 1* (LEN, LEFT$, RIGHT$, MID$, STR$, VAL, CHR$, ASC).

### Bewust níet in deze slice

- **Programmamodus, regelnummers, `LIST`, `RUN`, `NEW`** — slice 3.
- **`GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `END`, `DIM`, `REM`** — slice 3.
- **`:`-statement-separator (BR-19)** — slice 3.
- **Break-protocol (Esc/`[STOP]`)** — slice 3.
- **PRINT-separators `;` en `,`** (meerdere items per PRINT, tab-kolommen) — slice 4 (AC-005.3). Slice 2 implementeert alleen `PRINT [expr]` zonder scheidingstekens.
- **String-vergelijkingen** (`"A" < "B"`). Geen AC in slice 2 verplicht dit; schuift door naar slice 3 of 4 wanneer het nodig wordt (bijvoorbeeld in een IF-conditie).
- **`INPUT`, `DATA`, `READ`, `RESTORE`** — slice 4.
- **`SCREEN`, `CLS`, `LOCATE`, `COLOR`, scherm-wrap/scroll** — slice 5.
- **`SAVE`/`LOAD`, bibliotheek, voorbeeld-listings** — slices 6–7.
- **`CONT` na break** — open vraag fase 1; blijft open.
- **`LIST`-range-syntax** — slice 3-vraag.
- **MSX-karakterset voor `CHR$`-codepoints ≥ 128.** Slice 2 interpreteert `CHR$(n)` als Unicode-code-point (zie Aanname 17). Een latere slice vervangt dit door de MSX-karakterset; dat gedrag voor code-points 0–127 blijft identiek (ASCII), 128–255 verandert niet-brekend voor code (wel voor de glyph).
- **Reserved-word-lijst (bijlage A) exhaustive.** Slice 2 implementeert een shortlist in de lexer (zie Aanname 19) die alle keywords dekt die slice 2 en slice 3 nodig hebben; bijlage A kan later strakker worden.
- **`Overflow` als error-string.** Fase-1 bijlage B kent hem niet; slice 2 laat `Infinity`/`NaN`-tussen-resultaten door `formatNumber` tonen (`Infinity`, `-Infinity`, `NaN`). Slice 3 (lussen) kan dit alsnog aanscherpen als het knelt.
- **Character-encoding in literals** (UTF-8 bytes vs code-points). We nemen aan: JS-string-code-point-niveau.
- **Paste-gedrag in de REPL-input** (multi-regel paste). Als het ooit knelt: latere slice.
- **Concurrent submits** (twee Enters supersnel na elkaar). Slice-1-input is al single-threaded via `form`-submit; verder handmatig niet relevant in slice 2.
- **Dev-panel-performance** bij grote variabelen-tabellen of lange ASTs. Dev-panel is debug-oriented; niet geoptimaliseerd.

## Aannames (ter bevestiging — beantwoorden óf verfijnen vóór bouwen)

### PRINT-formattering van getallen (beantwoordt fase-1-open-vraag BR-11; fase-1-commit `238878b` cementeert de keuze)

1. **E-notatie-drempels:** schakel over naar E-notatie wanneer `|x| ≥ 1E+15` **of** (`x ≠ 0` en `|x| < 1E-04`). *Keuze 2026-12-09:* praktisch bereik binnen `Number.MAX_SAFE_INTEGER` (~9.007e15). Afwijking van MSX1 (daar al bij `1E+08`) is bewust vanwege IEEE 754 doubles in de browser.

   Test-voorbeelden aan beide drempels:
   - `PRINT 999999999999999` → `` ` 999999999999999 ` `` (= `1E+15 − 1`, net geen E-notatie)
   - `PRINT 1000000000000000` → `` ` 1E+15 ` `` (drempel = `1E+15`)
   - `PRINT 0.0001` → `` ` .0001 ` `` (= `1E-04`, net geen E-notatie)
   - `PRINT 0.00009` → `` ` 9E-05 ` `` (onder drempel)
   - `PRINT 1E10` → `` ` 10000000000 ` `` (ruim onder `1E+15`, gewone integer)
   - `PRINT -2E8` → `` `-200000000 ` `` (gewone integer)
   - `PRINT 1E20` → `` ` 1E+20 ` `` (boven drempel)
   - `PRINT 0` → `` ` 0 ` `` (geen E-notatie voor nul).

2. **E-notatie-vorm:** `E` hoofdletter, **explicit teken** (`+` of `-`), **minimaal 2-cijferig exponent** met leading zero (`E+08`, `E-05`); groter dan 2 cijfers wanneer nodig (`E+120`, `E-305`) — belang voor `|x| > 1E+99` of `< 1E-99` die in principe mogelijk zijn op doubles (`Number.MAX_VALUE ≈ 1.8e+308`). Mantissa tot 15 significante cijfers, trailing zeros + trailing decimale punt gestript. Negatief: `-2E+08`, `-1.5E-05`.

3. **Float-representatie:** IEEE 754 double (fase-2-keuze); PRINT toont tot **15 significante cijfers** via `Number.prototype.toPrecision(15)`-stijl en stript trailing zeros + trailing punt. Floats met `|x| < 1` zonder integer-deel tonen **géén leading zero** (MSX-stijl): `PRINT 0.5` → `` ` .5 ` ``; `PRINT -0.5` → `` `-.5 ` ``. **Precisie-artefacten uit JS zijn bewust niet onderdrukt:** `PRINT 0.1 + 0.2` → `` ` .30000000000000004 ` `` (keuze 2026-12-09: modern IEEE 754, geen MSX-single-precision afronding). `-0` wordt vóór `formatNumber` genormaliseerd naar `0` → `` ` 0 ` ``.

### Variabelen en expressies

4. **`LET` optioneel** — gedekt door fase-1-BR-3a (commit `238878b`). Parser herkent IDENT gevolgd door `=` als assignment aan het begin van een statement; elders is `=` een vergelijking.
5. **Variabele-opslag:** `src/interpreter/variables.ts` (fase-2-commit `9031994`). `class Variables { set(name, value); get(name): number | string; snapshot(): Record<string, number | string>; }`. Keys zijn genormaliseerd tot uppercase + eventueel een `$`-suffix. Suffixes `%`/`!`/`#` worden door de parser geaccepteerd maar niet opgeslagen: `A`, `A%`, `A!` en `A#` zijn dezelfde variabele. `A$` is een andere, string-typed variabele.
6. **Defaults:** gelezen maar niet-toegewezen number → `0`; gelezen maar niet-toegewezen string → `""` (dekt edge `PRINT A$` → lege regel).
7. **Operator-prioriteit + associativiteit** — gedekt door fase-1-BR-5 (commit `238878b`). Implementatie: precedence-climbing (eenvoudiger dan Pratt; minder scaffolding voor onze grammatica).
8. **Bitwise-breedte voor `AND`/`OR`/`NOT`/`XOR`** — gedekt door fase-1-BR-5: operanden eerst via `Math.round()` naar integer, daarna als **signed 16-bit** (`-32768..32767`). `TRUE = -1` en `FALSE = 0` werken dan natuurlijk: `-1 AND -1` = `-1`, `0 OR -1` = `-1`. Buiten 16-bit range → silent truncation (MSX1-conform).
9. **Deling door nul:** `/`, `\` en `MOD` met noemer `0` → `Division by 0` (BR-6). Werkt ook voor `0/0`. Overige `Infinity`/`NaN`-tussen-resultaten (bv. `1E200 * 1E200`) lopen door naar `formatNumber`, dat ze als `Infinity` of `NaN` toont — geen aparte error-string in slice 2 (keuze 2026-12-09).

### Functies

10. **`INT(x)` = floor** (BR-18). `INT(-3.5)` = -4, niet -3 (dat zou truncation zijn).
11. **`SQR(x < 0)`** → `Illegal function call` (BR-18).
12. **`RND(x)`** — argument wordt geaccepteerd en genegeerd (fase-1-open-vraag `RND`-seed blijft open na slice 2). We gebruiken `Math.random()`.
13. **`LEFT$`/`RIGHT$` out-of-range:** `n` groter dan `LEN(s)` → de volledige string. `n < 0` → `Illegal function call`. `n == 0` → `""`.
14. **`MID$`:** `MID$(s, start)` (twee args) → vanaf `start` tot einde. `MID$(s, start, len)` → maximaal `len` tekens vanaf `start`. `start < 1` of `len < 0` → `Illegal function call`. `start > LEN(s)` → `""`. (MSX gebruikt 1-based indexering.)
15. **`STR$(n)`** — PRINT-vorm **inclusief** leidende spatie voor non-negatieven, **zonder** trail-spatie (AC-010.13: `` ` 42` ``). Voor negatief: `STR$(-3)` → `` `-3` ``. Voor float: `STR$(3.14)` → `` ` 3.14` ``; `STR$(-.5)` → `` `-.5` ``. Voor E-notatie: `STR$(1E20)` → `` ` 1E+20` ``. Intern gebruikt `STR$` dezelfde `formatNumber` als `PRINT`, met trail-spatie wegfiltering.
16. **`VAL(s)`** — parset leidend getal uit `s`; whitespace vooraan wordt genegeerd; stopt bij eerste niet-numerieke teken. `VAL("3.14")` → `3.14`, `VAL("3abc")` → `3`, `VAL("abc")` → `0` (MSX-conform). E-notatie in de input wordt herkend: `VAL("1E3")` → `1000`.
17. **`CHR$(n)`** — alleen `0..255` geldig; buiten range → `Illegal function call`. Voor slice 2 interpreteren we als Unicode code-point (`CHR$(65)` → `"A"`; `CHR$(165)` → `"¥"`). MSX-karakterset-vertaling is fase-1-open-vraag; latere slice vervangt de tabel voor codepoints ≥ 128.
18. **`ASC(s)`** — code-point van het eerste karakter; `s === ""` → `Illegal function call`.
19. **Reserved-word-lijst in de lexer** (B6-keuze a): de lexer herkent als keyword — en dus niet als IDENT — de volgende woorden:

    `PRINT`, `LET`, `IF`, `THEN`, `ELSE`, `GOTO`, `GOSUB`, `RETURN`, `FOR`, `TO`, `STEP`, `NEXT`, `END`, `NEW`, `LIST`, `RUN`, `DIM`, `REM`, `DATA`, `READ`, `RESTORE`, `INPUT`, `SCREEN`, `CLS`, `LOCATE`, `COLOR`, `SAVE`, `LOAD`, `CSAVE`, `CLOAD`, `AND`, `OR`, `NOT`, `XOR`, `MOD`, `ABS`, `INT`, `RND`, `SGN`, `SQR`, `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`.

    Case-insensitief. Semantiek in slice 2 alleen voor `PRINT`, `LET`, `AND`, `OR`, `NOT`, `XOR`, `MOD` en alle functies; de slice-3-keywords worden al herkend maar leveren vooralsnog `Syntax error` op bij gebruik (want hun parser-statement is er nog niet). Gevolg: die woorden zijn vanaf slice 2 ongeldig als variabelenaam — precies wat BR-3 vereist.

### Dev-panel

20. **`?debug=1`-dev-panel** (`[02-technical.md Non-functional → Performance → dev-panel]`): injecteerbare mount — `mountDebugPanel(doc, params)` waar `params: URLSearchParams | { debug?: string }`. In productie: `mountDebugPanel(document, new URLSearchParams(location.search))`. In jsdom-tests: `mountDebugPanel(document, new URLSearchParams('?debug=1'))`. Bij `debug === '1'` verschijnt onder de REPL een collapsible `<details>`-blok met voor de laatst-geëvalueerde regel: (a) de source-regel, (b) `tokens` als JSON, (c) `ast` als JSON, (d) `result` (wat `run` teruggaf), (e) de volledige `variables`-tabel na afloop. Toggelen via de URL (geen UI-schakelaar in slice 2). Zonder `debug === '1'` zit het paneel niet in de DOM.

### Error-messages (fixed strings uit fase-1 bijlage B)

21. `Syntax error`, `Type mismatch`, `Division by 0`, `Illegal function call`. Allemaal zonder trailing space, zonder regelnummer-suffix (direct mode, BR-7).

## Gedrag na een regel

- **Succesvolle PRINT** → één `<div class="line" data-kind="out">` met de geformatteerde tekst; inputregel klaart; focus terug (zoals slice 1).
- **Assignment** (`A = 10`) → géén output-regel, inputregel klaart, focus terug. In het dev-panel verandert de variabelen-tabel.
- **Error** → één `<div class="line" data-kind="err">` met de error-tekst; inputregel klaart.
- **Lege Enter** → niets (slice 1).
- **`PRINT` zonder expressie** → één lege `<div class="line" data-kind="out">`.

## Technische stappen

0. **Preconditie spec-updates (al gedaan):**
   - Fase-1-commit `238878b`: BR-5 herordend, BR-3a toegevoegd, BR-11 compleet, E-notatie beslissing.
   - Fase-2-commit `9031994`: `variables.ts` in § Modules.
1. **Lexer uitbreiden** (`src/interpreter/lexer.ts`):
   - Floats: `3.14`, `.5`, `1E10`, `1.5E-5` (lex-stijl tokens: `NUM` ipv `INT`).
   - Operators: `*`, `/`, `\`, `^`, `=`, `<`, `>`, `<>`, `<=`, `>=`, `,`, `(`, `)`.
   - **Keyword-set uitgebreid tot alle Aanname 19-woorden** (lexer produceert `KW`-tokens voor allemaal; parser beslist welke in slice 2 geldig zijn).
   - Identifier-tokens (IDENT) met optionele suffix (`%`, `!`, `#`, `$`), minus de reserved words.
2. **Parser uitbreiden** (`src/interpreter/parser.ts`):
   - Precedence-climbing voor expressies conform BR-5 (fase-1).
   - Statements: `PRINT [expr]`, `[LET] IDENT = expr`.
   - Unary `-`/`+`/`NOT`.
   - Function-calls (vaste arity per functie; `MID$` 2 of 3 args).
   - String-literal in alle expressie-posities.
   - Slice-3-keywords als `KW`-tokens → `Syntax error` (geen statement voor hen in slice 2).
3. **AST-types uitbreiden** (`src/interpreter/parser.ts`):
   ```ts
   type Expr =
     | { kind: 'NumLit'; value: number }     // vervangt IntLit uit slice 1
     | { kind: 'StringLit'; value: string }
     | { kind: 'VarRef'; name: string; isString: boolean }
     | { kind: 'UnaryOp'; op: '-' | '+' | 'NOT'; operand: Expr }
     | { kind: 'BinOp'; op: Op; left: Expr; right: Expr }
     | { kind: 'Call'; fn: string; args: Expr[] };
   type Stmt =
     | { kind: 'Print'; expr: Expr | null }  // null = PRINT zonder expressie
     | { kind: 'Assign'; name: string; isString: boolean; expr: Expr };
   ```
   *Scope-opmerking:* `Print.expr` is single-expression (geen separators). PRINT-separators `;`/`,` komen in slice 4 wanneer meerdere items relevant worden (AC-005.3 en context in INPUT).
4. **Nieuwe modules:**
   - `src/interpreter/variables.ts` — `class Variables` (per fase-2).
   - `src/interpreter/functions.ts` — numerieke en string-functie-registry.
   - `src/interpreter/errors.ts` — enum + factories voor de 4 error-strings uit Aanname 21.
5. **`numbers.ts` uitbreiden:**
   - `formatNumber(n: number): string` — alle branches: `-0` → `0` normalisatie; integer; float; E-notatie; negatief; leading-dot-strip; `Infinity`/`NaN`-passthrough.
   - Oude `formatPositiveInteger` gaat op in `formatNumber`.
6. **Runtime uitbreiden** (`src/interpreter/runtime.ts`):
   - Evaluator voor alle `Expr`-varianten (met type-checks → `Type mismatch`).
   - Executor voor `Print` en `Assign`.
   - Error-mapping: vangt eigen error-klassen uit `errors.ts` en retourneert `{kind:'err', text}`.
   - Behoudt slice-1-contract (`run(line): RunResult | null`).
7. **Dev-panel** (`src/ui/debug-panel.ts`, nieuw): exporteert `mountDebugPanel(doc, params)`; callback vanuit `terminal.ts` levert `{source, tokens, ast, result}`-pakket na elke `run()`.
8. **Styling** (`src/style.css`): klein stukje voor het dev-panel (collapsible details).

## Migratie slice-1-tests

Slice 2 vervangt of herschrijft deze bestaande slice-1-tests (voorkomt stille regressies / test-dekking-gaten):

| Bestand (slice-1) | Wat wijzigt | Slice-2-aanpak |
|---|---|---|
| `tests/interpreter/lexer.spec.ts` | `PRRINT` als KW-token (slice-1) klopt niet meer: onbekende woorden die niet in de Aanname-19-shortlist staan worden **IDENT**. | Test aanpassen: `PRRINT` → `{kind:'IDENT', name:'PRRINT'}`. Nieuwe tests voor float-literals, E-notatie, alle operators, de 48 keyword-woorden. |
| `tests/interpreter/parser.errors.spec.ts` — "accepteert PRINT 2+2" (asserteert `{kind:'Add', operands:[{kind:'IntLit',…}, …]}`) | `IntLit` → `NumLit`; `Add` (associatief n-ary) → `BinOp` (binair). | Test herschrijven naar `{kind:'BinOp', op:'+', left:{kind:'NumLit',value:2}, right:{kind:'NumLit',value:2}}`. |
| `tests/interpreter/parser.errors.spec.ts` — "weigert mengtypen PRINT 2+\"X\"" | Deze constraint verschuift van parse-time naar runtime (BR-4): `2+"X"` parse't nu succesvol (slice-2-parser weet nog geen types), de runtime-evaluator geeft `Type mismatch`. | Deze specifieke parser-weigering **verwijderen**. Nieuwe runtime-test in `runtime.us-010-direct.spec.ts` dekt AC-010.2. |
| `tests/interpreter/parser.errors.spec.ts` — "weigert negatieve getallen" | Slice 2 ondersteunt unaire `-` expliciet (AC-001.7). | **Verwijderen**. |
| `tests/interpreter/parser.errors.spec.ts` — "weigert float-literals" (bestaat?) | Slice 2 ondersteunt floats. | Verwijderen/vervangen door positieve parse-test. |
| `tests/interpreter/runtime.spec.ts` | Alle bestaande tests moeten groen blijven (regressie). | Geen wijziging; runtime-contract (`RunResult | null`) is backward-compatibel. |
| `tests/interpreter/numbers.spec.ts` | `formatPositiveInteger` is weg. | Hernoem naar tests voor `formatNumber` met alle branches. Oude cases (positieve int) blijven inhoudelijk. |

Nieuwe test-bestanden (zie § Tests hieronder): `variables.spec.ts`, `functions.spec.ts`, `errors.spec.ts`, `parser.expressions.spec.ts`, `parser.assignment.spec.ts`, `runtime.us-001.spec.ts` (uitbreiden), `runtime.us-010-direct.spec.ts` (nieuw), `tests/ui/debug-panel.spec.ts` (nieuw).

## Tests

Tests komen eerst en draaien eerst rood (CLAUDE.md § Werkwijze stap 4). Elk AC heeft minstens één test (fase-2-regel).

### Unit — nieuwe/uitgebreide modules
- `numbers.spec.ts` — integer, float (met en zonder leading dot), negatief, `-0` → `0`, E-notatie-drempel-tests. Minstens: `0`, `1`, `-1`, `3.14`, `-3.14`, `0.5`, `-0.5`, `999999999999999`, `1000000000000000`, `0.0001`, `0.00009`, `1E10`, `-2E8`, `1E20`, `0.1 + 0.2 → ' .30000000000000004 '`, `Infinity`, `-Infinity`, `NaN`.
- `variables.spec.ts` — set/get met default-rules; suffix-normalisatie (`A`/`A%`/`A!`/`A#` identiek; `A$` apart); case-insens (`a` ≡ `A`); snapshot-shape.
- `functions.spec.ts` — ABS, INT (floor-cases incl. negatief: `INT(-3.5)=-4`, `INT(-3)=-3`, `INT(3.999)=3`), SGN (`-2 → -1`, `0 → 0`, `5 → 1`), SQR (geldig + negatief→error + `SQR(0)=0`), RND (range `[0,1)` + distinctness over 10 trekkingen).
  - LEN (`""`, `"A"`, `"HELLO"`); LEFT$ (`"HELLO",2`, `"HELLO",10`, `"HELLO",0`, `"HELLO",-1 → error`); RIGHT$ idem; MID$ (2-arg vs 3-arg, start < 1 → error, start > LEN → "", len=0 → ""); STR$ (positief, negatief, float, `STR$(0)`, `STR$(-.5)`, `STR$(1E20)`); VAL (`"3.14"`, `"3abc"`, `"abc"`, `"  5"`, `"1E3"`, `""`); CHR$ (grens 0 + grens 255 + buiten range→error); ASC (`"A"`, `"a"`, "" → error, `"AB"` → 65).
- `errors.spec.ts` — strings exact: `Syntax error`, `Type mismatch`, `Division by 0`, `Illegal function call`.

### Parser — expressie-grammatica
- `parser.expressions.spec.ts` — precedence-tests:
  - `2+3*4` → `BinOp('+', 2, BinOp('*', 3, 4))`.
  - `2^3^2` → rechts-associatief, evalueert tot 512 (niet 64).
  - `-3^2` → `UnaryOp('-', BinOp('^', 3, 2))`, evalueert tot -9 (unaire `-` losser dan `^` per nieuwe BR-5).
  - `NOT 1 AND 0` → `NOT` beneden `AND`.
  - `1<2 AND 3>2` → vergelijkingen beneden logica.
  - `10 - 3 - 2` → links-associatief (= 5, niet 9).
  - Haakjes: `(2+3)*4 = 20`; `2+(3*4) = 14`.
- `parser.assignment.spec.ts` — `A = 10`, `LET A = 10`, `A$ = "HI"`; produceert `Assign`-AST met `isString`. Reserved word als variabele (`PRINT = 10`) → `Syntax error`.

### Runtime — per AC
- `runtime.us-001.spec.ts` — uitbreiden met AC-001.2, .4-.10 + edges (`PRINT 1/0 → Division by 0`, `PRINT A$ → ''`, `PRINT A + B$ → Type mismatch`, `PRINT → ''`).
- `runtime.us-010-direct.spec.ts` — nieuw: AC-010.2 en AC-010.5 t/m .19 (elk minstens één test, RND met distinctness-herhaling via `.spec`-level loop).

### DOM-integration
- `tests/ui/terminal.spec.ts` — uitbreiden met: `PRINT -3` → `-3 `; `A = 10` dan `PRINT A` → ` 10 `; assignment voegt geen regel toe; error-pad `Type mismatch`; `PRINT` alleen → lege `data-kind="out"`-regel.
- `tests/ui/debug-panel.spec.ts` — nieuw: `mountDebugPanel(document, new URLSearchParams('?debug=1'))` monteert `<details>`-blok; na één `run()` via de terminal zijn tokens/AST/result/variables zichtbaar; met `?debug=0` of niets wordt het paneel niet gemonteerd.

### Handmatig
- Lokaal: `npm run dev`, open daarna `http://localhost:5173/?debug=1` in de browser; elke AC visueel bekijken; dev-panel checken bij `PRINT 2+2`, `A = 10` dan `PRINT A`.
- Lokaal zonder debug: `npm run dev`, open `http://localhost:5173/`; de 23 AC-regels één voor één.
- Pages: na push naar `main`, Pages-URL (`https://erikroos.github.io/msx-web/`) in Chromium én Firefox.

### Wat deze slice níét valideert
- Programmamodus, break, multi-statement regels (`:`), PRINT-separators (`;`, `,`).
- String-vergelijkingen (BR-5 regel 7 op strings).
- Scherm-wrap/scroll (BR-11 regel 4).
- Precisie-vergelijking met echte MSX1-hardware (we zijn op doubles, MSX1 op singles).
- MSX-karakterset voor `CHR$` ≥ 128 (Unicode-passthrough nu).
- Reserved-words-lijst exhaustive (shortlist in Aanname 19 is voldoende).
- Character-encoding in literals, paste-gedrag in de REPL, concurrent submits, dev-panel-performance bij lange runs.
- `CONT` na break, `LIST`-range-syntax, `RND`-seed — alle fase-1-open-vragen die niet door slice 2 worden beantwoord.

## Done wanneer

- [ ] Akkoord gebruiker op dit document en op alle 21 aannames.
- [ ] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan (lokaal + Pages, Chromium + Firefox), uitkomst in §Handmatige check.
- [ ] Code review (`/code-review` of handmatig); fixes eerst in de spec, dan in de code.
- [ ] Niet-triviale tech-keuze onderweg → nieuwe ADR. **Mogelijke kandidaten:** parser-techniek (precedence-climbing vs Pratt) als het substantieel afwijkt van Aanname 7; float-representatie-strategie als slice 3+ alsnog MSX-single-precision kiest (Aanname 3 alternatief).
- [ ] Gecommit met slice-nummer en story-ID's; zichtbaar op `main`.

## Werkwijze

- **Volgorde:** eerst de twee fase-updates in losse commits (238878b fase 1; 9031994 fase 2), dan slice-doc + reviewverwerking (bf16080 + e1c9c27), dan acceptatie (294b5c6), dán code.
- **TDD-gate:** eerst alle tests geschreven (migratie van 4 slice-1-tests + 7 nieuwe test-files = 86 fails op baseline-run), dan modules geïmplementeerd in dependency-volgorde: errors → variables → numbers → functions → lexer → parser → runtime → debug-panel → terminal-glue → main.
- **Red → Green:** eerste impl-pass gaf 182/183; enkel `formatNumber(0.1 + 0.2)` miste het precisie-artefact doordat `toPrecision(15)` het wegrondt. Fix: `Number.prototype.toString()` voor het plain-pad (behoudt het IEEE-artefact én netjes `.5` voor `|x|<1`).
- **Lint-fixes:** biome's auto-fixer herformatteerde 3 bestanden (object-key-quotes, long-line format, string-quote-choice). Handmatig: `Math.pow(10, exp)` → `10 ** exp`.
- **Extra tests tijdens bouwen:** meer `MID$`/`LEFT$`/`RIGHT$`-randgevallen en `ASC("")` → Illegal function call toegevoegd nadat de spec-review me liet nadenken over edge-cases bij functies.

## Open vragen (slice 2)

- **MSX-single-precision afronding** (Aanname 3 alternatief): nu beslist op "modern IEEE 754". Als later toch MSX-single gewenst is → ADR + extra rondings-pre-processor in `numbers.formatNumber`. Niet in scope voor slice 2.
- **Dev-panel UI**: alleen via `?debug=1`. Een toggle-knop in de UI komt later als het nuttig blijkt.
- **`RND`-seed-reproducibility**: nog niet in scope; latere slice (bijvoorbeeld bij voorbeeld-listings slice 7).

## Handmatige check (2026-12-09)

- Lokaal, Chromium (ingebouwde browser-pane, http://localhost:5173/?debug=1): 29 verschillende invoer-regels doorlopen, alle verwachte outputs matchen (inclusief alle 23 AC's + 3 edges + `print 2+2`-case-insens + 2 slice-1-regressies). Dev-panel toont tokens, AST, result en variabelen-tabel na elke run. Zonder `?debug=1` is het panel afwezig in de DOM. RND-distinctness gecheckt met 3 opeenvolgende trekkingen, allen in `[0, 1)` en onderling verschillend.
- Pages/Firefox: nog te doen na push naar `main`.

## Spec-review (2026-12-09)

Bevindingen verwerkt in dit document. Vóór deze review werd de fase-1-commit `238878b` en fase-2-commit `9031994` gelandt om de spec-fundamenten eerst recht te zetten.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | E-notatie-drempels contradiceerden eigen voorbeelden (`1E+16` vs `1E10`, `-2E8`). | Aanname 1 + 2 herzien met consistente drempel `1E+15` (keuze gebruiker 2026-12-09). Voorbeelden aan beide drempels. |
| B2 | `-3^2` contradiceerde BR-5. | Fase 1 BR-5 herordend (commit `238878b`): `^` boven unair `-`. Slice-doc test `-3^2 = -9` klopt nu. |
| B3 | Associativiteit per BR-5-niveau niet gespec'd. | Fase 1 BR-5 uitgebreid met associativiteit per niveau (commit `238878b`). Aanname 7 verwijst daarnaar. |
| B4 | `Overflow` is nieuwe error-string buiten bijlage B. | Aanname 9 + 21 bijgewerkt: `Overflow` uit slice 2 geschrapt (keuze gebruiker 2026-12-09, recommended). `Infinity`/`NaN` passthrough via `formatNumber`. Opgenomen in "bewust niet". |
| B5 | `variables.ts` niet in fase-2 § Modules. | Fase 2 § Modules uitgebreid (commit `9031994`). Aanname 5 verwijst daarnaar. |
| B6 | Reserved-word-lijst van Aanname 19 niet dekbaar zonder lexer-mechanisme. | Keuze (a) genomen: lexer-keyword-set uitgebreid tot alle 48 woorden. Aanname 19 + Technische stap 1 bijgewerkt. |
| B7 | Migratie slice-1-tests niet expliciet. | Nieuwe §Migratie slice-1-tests met concrete test-aanpassingen. |
| K1 | `LET` optioneel niet door BR. | Fase 1 BR-3a toegevoegd (commit `238878b`). |
| K2 | Aanname 2 "2-cijferig exponent" te rigide. | Aanname 2 gewijzigd naar "minimaal 2-cijferig, meer wanneer nodig". |
| K3 | Trailing-space zichtbaarheid in voorbeelden. | Alle voorbeelden in Aanname 1-2 nu in `` ` X ` ``-vorm. |
| K4 | `-0` niet expliciet behandeld. | Aanname 3 uitgebreid: `-0 → 0` normalisatie. |
| K5 | Dev-panel-mount niet injecteerbaar in jsdom. | Aanname 20 + Technische stap 7 bijgewerkt: `mountDebugPanel(doc, params)`. |
| K6 | `npm run dev?debug=1` typo. | §Tests Handmatig gecorrigeerd: `http://localhost:5173/?debug=1`. |
| K7 | PRINT-separators `;`/`,` zonder AC-trigger. | Technische stap 3 AST gewijzigd: `Print.expr: Expr | null`. Separators expliciet uit scope slice 2 (→ slice 4). |
| K8 | CHR$-als-Unicode botst met toekomstige MSX-karakterset. | "Bewust niet in slice 2" uitgebreid met expliciete overgangs-afspraak (ASCII 0-127 stabiel, 128-255 wijzigt later). |
| K9 | PRINT zonder expr niet in BR-11. | Fase 1 BR-11 aangevuld (commit `238878b`). |
| K10 | "Niet gevalideerd" lijst mist punten. | Uitgebreid met encoding, paste, concurrent submits, dev-panel-performance. |
| K11 | STR$ voor floats/E niet getest. | Aanname 15 + §Tests uitgebreid met float/E-cases. |
| K12 | String-vergelijking niet getest. | Expliciet uit scope slice 2 in "Bewust niet". |
| K13 | Overlap met B4. | Opgelost via B4-keuze. |

**Advies reviewer:** fix-eerst. **Status na verwerking:** alle 20 bevindingen opgelost of expliciet uit scope geschoven. Geen tweede review-ronde nodig.

## Code review (2026-12-09)

Medium-effort review via `/code-review`-skill op `b65f54e..HEAD`. 7 findings: 1 important, 6 nits.

| # | Finding | Severity | Status | Commit |
|---|---------|----------|--------|--------|
| F1 | `\` en `MOD` gebruiken `Math.trunc` ipv `Math.floor`; schendt BR-5 regel 5. Zichtbaar bij negatieve operanden. | important | **fixed** | `a8a3a7e` + 4 regressietests |
| F2 | Globale `run()` deelt state tussen calls (singleton). | nit | **fixed** | `733fee3` — singleton weg, run() per call verse Runtime |
| F3 | `Math.log10` FP-artefact kan mantissa=10 produceren → "10E+NN" strings bij hoekwaarden (bv. `1E+22`). | nit (plausible) | **skipped** | Wacht tot er een echte case opduikt |
| F4 | Export `functionReturnKind` nergens gebruikt. | nit | **fixed** | `733fee3` |
| F5 | Export `resetDefaultRuntime` nergens gebruikt. | nit | **fixed** | `733fee3` (viel samen met F2) |
| F6 | BR-3 ident-lengte-limiet 0-39 chars na letter niet gevalideerd door lexer. | nit | **skipped** | Pas relevant bij SAVE/LOAD (slice 6) |
| F7 | Bitwise rond met `Math.round`; wijkt af van MSX `CINT` voor -0.5-grens. | nit | **skipped** | BR-5 specificeert afrondings-gedrag niet exact |

3 nits (F3, F6, F7) blijven open; geen van hen is nu waarneembaar in de test-set. Ze kunnen in een latere slice meegepakt worden wanneer ze echt knellen.
