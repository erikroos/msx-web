# Slice 2 — Directe modus compleet

> **Status: concept** (2026-12-09). Code start pas na spec-review door een verse subagent en na akkoord van de gebruiker op dit document, inclusief de aannames. Deze slice beantwoordt de fase-1-open-vraag over E-notatie (zie Aannames 1-3).
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`), fase 3 (`03-plan.md`) of de slice-1-doc.

## Doel

Na deze slice is **US-001 (directe modus) volledig af** en is een flink deel van **US-010 (foutmeldingen en functies)** klaar in de directe modus. Concreet: variabelen, alle operators en functies uit fase 1, negatieven, floats, E-notatie, type-fouten, deling door nul, en een `?debug=1`-dev-panel.

Wat erin zit:
- Variabele-toewijzing (`A = 10`), type-systeem (`$` = string; `%`/`!`/`#` geaccepteerd maar betekenisloos).
- Alle operators uit BR-5 met correcte prioriteit: unaire `-`/`+`, `^`, `*`, `/`, `\`, `MOD`, `+`/`-`, vergelijkingen `= <> < > <= >=`, `NOT`, `AND`, `OR`, `XOR`.
- Numerieke functies: `ABS`, `INT`, `RND`, `SGN`, `SQR`.
- String-functies: `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`.
- Volledige PRINT-formattering: negatieven, floats, E-notatie (drempels + vorm hieronder vastgezet), lege string-literal, impliciete toewijzing (`LET` optioneel).
- Error-paden: `Type mismatch`, `Division by 0`, `Illegal function call`.
- `?debug=1`-dev-panel: tokens, AST, en variabelen-tabel voor de laatst-geëvalueerde regel.

## Stories die hierin landen

- **US-001** — rest: AC-001.2, AC-001.4 t/m AC-001.10. Daarmee is US-001 volledig gedekt (AC-001.1, .3, .11 zaten in slice 1).
- **US-010** — directe-modus-gedeelte: AC-010.2 (type mismatch in direct mode), AC-010.5 t/m AC-010.19 (vergelijkingen + alle functies). AC-010.1, AC-010.3 en AC-010.4 vragen programmamodus/break en vallen in slice 3.

## Acceptance criteria (uit fase 1, hier afvinken)

### US-001 (rest)

- [ ] **AC-001.2** — `A = 10` + Enter, daarna `PRINT A*3` + Enter → `` ` 30 ` ``. Dekt variabele-toewijzing (BR-3) en -lookup.
- [ ] **AC-001.4** — `PRINT "A" + "B"` → `` `AB` ``. String-concatenatie met `+` (BR-5 regel 6).
- [ ] **AC-001.5** — `PRINT 10 \ 3` → `` ` 3 ` ``. Integer-deling (BR-5 regel 5).
- [ ] **AC-001.6** — `PRINT 10 MOD 3` → `` ` 1 ` ``.
- [ ] **AC-001.7** — `PRINT -3` → `` `-3 ` `` (geen lead-space, wel trail-space — BR-11).
- [ ] **AC-001.8** — `PRINT 3.14` → `` ` 3.14 ` `` (float).
- [ ] **AC-001.9** — `print 2+2` → `` ` 4 ` ``. *Reeds gedekt sinds slice 1 (BR-17). Hier opnieuw bewezen via de volledige regressietest-suite.*
- [ ] **AC-001.10** — `PRINT INT(-3.5)` → `` `-4 ` `` (BR-18 floor).

### US-010 (directe modus)

- [ ] **AC-010.2** — `PRINT A + B$` → `` `Type mismatch` `` (zonder `in …`).
- [ ] **AC-010.5** — `PRINT 1 <> 2` → `` `-1 ` `` (TRUE, BR-5).
- [ ] **AC-010.6** — `PRINT 1 = 2` → `` ` 0 ` `` (FALSE).
- [ ] **AC-010.7** — `PRINT LEN("MSX")` → `` ` 3 ` ``.
- [ ] **AC-010.8** — `PRINT LEFT$("HELLO", 2)` → `` `HE` ``.
- [ ] **AC-010.9** — `PRINT RIGHT$("HELLO", 2)` → `` `LO` ``.
- [ ] **AC-010.10** — `PRINT MID$("HELLO", 2, 3)` → `` `ELL` ``.
- [ ] **AC-010.11** — `PRINT CHR$(65)` → `` `A` ``.
- [ ] **AC-010.12** — `PRINT ASC("A")` → `` ` 65 ` ``.
- [ ] **AC-010.13** — `PRINT STR$(42)` → `` ` 42` `` (lead-space, geen trail).
- [ ] **AC-010.14** — `PRINT VAL("3.14")` → `` ` 3.14 ` ``.
- [ ] **AC-010.15** — `PRINT ABS(-7)` → `` ` 7 ` ``.
- [ ] **AC-010.16** — `PRINT SGN(-2)` → `` `-1 ` ``.
- [ ] **AC-010.17** — `PRINT SQR(9)` → `` ` 3 ` ``.
- [ ] **AC-010.18** — `PRINT SQR(-1)` → `` `Illegal function call` ``.
- [ ] **AC-010.19** — Drie keer `PRINT RND(1)` → drie getallen in `[0, 1)` waarvan minstens twee verschillen.

### Edge cases uit US-001 (nu in scope)

- [ ] **Edge: `PRINT 1/0`** → `` `Division by 0` `` (BR-6, direct mode).
- [ ] **Edge: `PRINT A$`** zonder eerdere toewijzing → lege regel (string-default `""`, geen padding).
- [ ] **Edge: `PRINT`** zonder expressie → één lege regel.

**BR-dekking slice 2:**
- **BR-3** (variabelenaamgeving, suffixes `% ! # $`).
- **BR-4** (type-conversie → `Type mismatch`).
- **BR-5** (volledige operator-set + prioriteit; bitwise logica op `-1 = TRUE`).
- **BR-6** (`Division by 0` op `/`, `\`, `MOD`).
- **BR-11** rest (negatief, float, E-notatie).
- **BR-18** (numerieke functies — alle 5).
- Plus de string-functies uit *Niet-functionele eisen → BASIC-functies in fase 1* (LEN, LEFT$, RIGHT$, MID$, STR$, VAL, CHR$, ASC).

### Bewust níet in deze slice

- **Programmamodus, regelnummers, `LIST`, `RUN`, `NEW`** — slice 3.
- **`GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `END`, `DIM`, `REM`** — slice 3.
- **`:`-statement-separator (BR-19)** — slice 3.
- **Break-protocol (Esc/`[STOP]`)** — slice 3.
- **`INPUT`, `DATA`, `READ`, `RESTORE`** — slice 4.
- **`SCREEN`, `CLS`, `LOCATE`, `COLOR`, scherm-wrap/scroll** — slice 5.
- **`SAVE`/`LOAD`, bibliotheek, voorbeeld-listings** — slices 6–7.
- **`CONT` na break** — open vraag fase 1; blijft open.
- **`LIST`-range-syntax** — slice 3-vraag.
- **Reserved-word-lijst (bijlage A) exhaustive** — slice 2 weigert alleen de reserved words die als keyword gebruikt worden (`PRINT`, `LET`, `AND`, `OR`, `NOT`, `XOR`, `MOD` en alle functie-namen); een "volledige" lijst uit bijlage A komt pas in slice 3 bij regelnummer-invoer.

## Aannames (ter bevestiging — beantwoorden óf verfijnen vóór bouwen)

### PRINT-formattering van getallen (beantwoordt fase-1-open-vraag BR-11)

1. **E-notatie-drempels:** schakel over naar E-notatie wanneer `|x| ≥ 1E+16` **of** (`x ≠ 0` en `|x| < 1E-04`). *Afwijking van MSX1:* MSX1 stapte al bij `|x| ≥ 1E+08` over (gevolg van single-precision, 7 significante cijfers). Wij draaien op IEEE 754 doubles; `1E+08` is prima integer-afdrukbaar als ` 100000000 ` en afdwingen van de MSX-drempel zou PRINT met gewone gehele getallen tot `99999999` beperken — vreemd op een moderne machine. `1E+16` is de grens waar JS-integer-precisie uitloopt (`Number.MAX_SAFE_INTEGER ≈ 9.007e15`). *Ondergrens* `1E-04` volgt wel MSX. **Alternatief voor gebruiker:** als je toch authentieke MSX1-drempels wilt (`≥ 1E+08`), zeg het.
2. **E-notatie-vorm:** `1E+08`, `1E-05`, `-2.5E+10`. Dus: `E` hoofdletter, **explicit teken** (`+` of `-`), **twee-cijferig exponent** met leading zero. Mantissa wordt getoond met tot 15 significante cijfers (IEEE 754 double) en stript trailing zeros. Voorbeelden: `PRINT 1E10` → `` ` 1E+10 ``; `PRINT 1.5E-5` → `` ` 1.5E-05 ``; `PRINT -2E8` → `` `-2E+08 ``.
3. **Float-representatie:** IEEE 754 double (fase-2-keuze); PRINT toont tot **15 significante cijfers** (`Number.prototype.toPrecision(15)`-stijl) en stript trailing zeros + trailing decimale punt. Floats `|x| < 1` zonder integer-deel tonen **géén leading zero** (MSX-stijl): `PRINT 0.5` → `` ` .5 ` ``; `PRINT -0.5` → `` `-.5 ` ``. Precisie-artefacten uit JS zijn daarmee *niet* onderdrukt: `PRINT 0.1 + 0.2` → `` ` .30000000000000004 ` ``. **Alternatief:** als je MSX-single-precision-afronding wilt (7 significante cijfers → `0.1+0.2` → `` ` .3 ` ``), zeg het — dat is in slice 2 nog te doen, maar een test-boel extra.

### Variabelen en expressies

4. **`LET` optioneel:** `A = 10` ≡ `LET A = 10`. Parser herkent IDENT gevolgd door `=` als assignment aan het begin van een statement; elders is `=` een vergelijking.
5. **Variabele-opslag:** één `Variables`-store (map) in de runtime. Keys zijn genormaliseerd tot uppercase + eventueel een `$`-suffix. Suffixes `%`/`!`/`#` worden door de parser geaccepteerd maar niet opgeslagen: `A`, `A%`, `A!` en `A#` zijn dezelfde variabele. `A$` is een andere, string-typed variabele.
6. **Defaults:** gelezen maar niet-toegewezen number → `0`; gelezen maar niet-toegewezen string → `""` (dekt edge `PRINT A$` → lege regel).
7. **Operator-prioriteit:** exact zoals BR-5 voorschrijft. Implementatie: precedence-climbing (eenvoudiger te lezen dan Pratt voor onze grammatica).
8. **Bitwise-breedte voor `AND`/`OR`/`NOT`/`XOR`:** operanden eerst via `Math.round()` naar integer, daarna als **signed 16-bit** (`-32768..32767`) via `>>` / `<<` masking (MSX-conventie). `TRUE = -1` en `FALSE = 0` werken dan natuurlijk: `-1 AND -1` = `-1`, `0 OR -1` = `-1`. Buiten 16-bit range → silent truncation (MSX1-conform). *Als je een breder bereik wilt: zeg het.*
9. **Deling door nul:** `/`, `\` en `MOD` met noemer `0` → `Division by 0` (BR-6). Werkt ook voor `0/0`. IEEE 754 `Infinity` of `NaN` bereiken we daarmee niet; wel detecteren we `Infinity`/`NaN` als tussen-resultaat (bv. `1E200 * 1E200`) en converteren naar `Overflow` (`Illegal function call`-equivalent is fase-1-gat; **aanname: silent passthrough naar `Overflow`-tekst in slice 2, scherper vastgezet als het echt voorkomt**).

### Functies

10. **`INT(x)` = floor** (BR-18). `INT(-3.5)` = -4, niet -3 (dat zou truncation zijn).
11. **`SQR(x < 0)`** → `Illegal function call` (BR-18).
12. **`RND(x)`** — argument wordt geaccepteerd en genegeerd (fase-1-open-vraag `RND`-seed blijft open na slice 2). We gebruiken `Math.random()`. Reproducibility komt eventueel in een latere slice via een `?seed=...`-query-param of een settings-knop.
13. **`LEFT$`/`RIGHT$` out-of-range:** `n` groter dan `LEN(s)` → de volledige string. `n < 0` → `Illegal function call`.
14. **`MID$`:** `MID$(s, start)` (twee args) → vanaf `start` tot einde. `MID$(s, start, len)` → maximaal `len` tekens vanaf `start`. `start < 1` of `len < 0` → `Illegal function call`. `start > LEN(s)` → `""`. (MSX gebruikt 1-based indexering.)
15. **`STR$(n)`** — PRINT-vorm **inclusief** leidende spatie voor non-negatieven, **zonder** trail-spatie (AC-010.13: `` ` 42` ``). Dus voor negatief: `STR$(-3)` → `` `-3` ``.
16. **`VAL(s)`** — parset leidend getal uit `s`; whitespace vooraan wordt genegeerd; stopt bij eerste niet-numerieke teken. `VAL("3.14")` → 3.14, `VAL("3abc")` → 3, `VAL("abc")` → 0 (MSX-conform). E-notatie in de input wordt herkend: `VAL("1E3")` → 1000.
17. **`CHR$(n)`** — alleen 0..255 geldig; buiten range → `Illegal function call`. Voor slice 2 interpreteren we als Unicode code-point (dus `CHR$(65)` → `"A"`; MSX-karakterset vertaling is fase-1-open-vraag en komt later).
18. **`ASC(s)`** — code-point van het eerste karakter; `s === ""` → `Illegal function call`.
19. **Reserved words die slice 2 moet weigeren als variabelenaam:** `PRINT`, `LET`, `IF`, `THEN`, `ELSE`, `GOTO`, `GOSUB`, `RETURN`, `FOR`, `TO`, `STEP`, `NEXT`, `END`, `NEW`, `LIST`, `RUN`, `DIM`, `REM`, `DATA`, `READ`, `RESTORE`, `INPUT`, `SCREEN`, `CLS`, `LOCATE`, `COLOR`, `SAVE`, `LOAD`, `CSAVE`, `CLOAD`, `AND`, `OR`, `NOT`, `XOR`, `MOD`, `ABS`, `INT`, `RND`, `SGN`, `SQR`, `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`. Fase 1 verwijst naar bijlage A; voor slice 2 voldoet deze shortlist.

### Dev-panel

20. **`?debug=1`-dev-panel** (`[02-technical.md Non-functional → Performance → dev-panel]`): bij `?debug=1` in de URL verschijnt onder de REPL een collapsible `<details>`-blok met voor de laatst-geëvalueerde regel: (a) de source-regel, (b) `tokens` als JSON, (c) `ast` als JSON, (d) `result` (wat `run` teruggaf), (e) de volledige `variables`-tabel na afloop. Toggelen via de URL — geen UI-schakelaar in slice 2 (dat is handwerk). Zonder `?debug=1` zit het paneel niet in de DOM.

### Error-messages (fixed strings)

21. `Syntax error`, `Type mismatch`, `Division by 0`, `Illegal function call`, `Overflow`. Allemaal zonder trailing space, zonder regelnummer-suffix (direct mode, BR-7).

## Gedrag na een regel

- **Succesvolle PRINT** → één `<div class="line" data-kind="out">` met de geformatteerde tekst; inputregel klaart; focus terug (zoals slice 1).
- **Assignment** (`A = 10`) → géén output-regel, inputregel klaart, focus terug. In het dev-panel verandert de variabelen-tabel.
- **Error** → één `<div class="line" data-kind="err">` met de error-tekst; inputregel klaart.
- **Lege Enter** → niets (slice 1).
- **`PRINT` zonder expressie** → één lege `<div class="line" data-kind="out">`.

## Technische stappen

0. **Eerst de spec:**
   - `01-functional.md § Open vragen` bij **PRINT-formattering van E-notatie**: regel vervangen door "Beslissing slice-2-doc (2026-12-09): drempels `|x| ≥ 1E+16` of `|x| < 1E-04`; vorm `1E+08` (explicit sign, 2-cijferig exponent); leading dot (`.5`). Afwijking van MSX1 (daar al bij 1E+08) is bewust vanwege IEEE 754 doubles in de browser." — in detail bij acceptance.
   - Geen fase-1/2/3-wijziging voor de rest (alle BR's zoals ze zijn; fase 2 Modules noemt `strings.ts` niet als module maar een implementatie-helper is intern en vraagt geen spec-update).
1. **Lexer uitbreiden** (`src/interpreter/lexer.ts`):
   - Floats: `3.14`, `.5`, `1E10`, `1.5E-5`.
   - Operators: `*`, `/`, `\`, `^`, `=`, `<`, `>`, `<>`, `<=`, `>=`.
   - Keyword-set: `LET`, `MOD`, `AND`, `OR`, `NOT`, `XOR`, en alle functie-namen (met `$`-suffix voor string-functies).
   - Identifier-tokens (IDENT) met optionele suffix (`%`, `!`, `#`, `$`).
   - Komma + haakjes `,`, `(`, `)` voor functie-calls.
2. **Parser uitbreiden** (`src/interpreter/parser.ts`):
   - Precedence-climbing voor expressies conform BR-5.
   - Statements: `PRINT [expr [{; |,} expr]*]`, `[LET] IDENT = expr`.
   - Unary `-`/`+`/`NOT`.
   - Function-calls (vaste arity per functie; `MID$` 2 of 3 args).
   - String-literal in alle expressie-posities.
3. **AST-types uitbreiden** (`src/interpreter/parser.ts`):
   ```ts
   type Expr =
     | { kind: 'NumLit'; value: number }     // vervangt IntLit
     | { kind: 'StringLit'; value: string }
     | { kind: 'VarRef'; name: string; isString: boolean }
     | { kind: 'UnaryOp'; op: '-' | '+' | 'NOT'; operand: Expr }
     | { kind: 'BinOp'; op: Op; left: Expr; right: Expr }
     | { kind: 'Call'; fn: string; args: Expr[] };
   type Stmt =
     | { kind: 'Print'; items: Array<{ sep?: ';' | ','; expr: Expr }> }
     | { kind: 'Assign'; name: string; isString: boolean; expr: Expr };
   ```
4. **Nieuwe modules:**
   - `src/interpreter/variables.ts` — `class Variables { set(name, value); get(name): number | string; snapshot(): Record<string, number | string>; }`.
   - `src/interpreter/functions.ts` — numerieke en string-functie-registry.
   - `src/interpreter/errors.ts` — enum + factories voor de 5 error-strings.
5. **`numbers.ts` uitbreiden:**
   - `formatNumber(n: number): string` — alle branches: integer, float, E-notatie, negatief, leading-dot-strip.
   - Oude `formatPositiveInteger` blijft als smalle helper of wordt opgegaan in `formatNumber`.
6. **Runtime uitbreiden** (`src/interpreter/runtime.ts`):
   - Evaluator voor alle `Expr`-varianten.
   - Executor voor `Print` (meerdere items met `;` en `,` verwerkt, met tab-positie voor `,`) en `Assign`.
   - Error-mapping: vangt eigen error-klassen uit `errors.ts` en retourneert `{kind:'err', text}`.
   - Behoudt slice-1-contract (`run(line): RunResult | null`).
7. **UI dev-panel** (`src/ui/debug-panel.ts`, nieuw): mount als `URLSearchParams(location.search).get('debug') === '1'`; luistert op de terminal via een callback of custom event dat na elke `run()` fired.
8. **Styling** (`src/style.css`): klein stukje voor het dev-panel (collapsible details).
9. **Lexer/parser-tests** uitbreiden; nieuwe test-files voor variables, functions, numbers-full, parser-expressions, runtime-us-001-rest, runtime-us-010-direct.

## Tests

Tests komen eerst en draaien eerst rood (CLAUDE.md § Werkwijze stap 4). Elk AC heeft minstens één test (fase-2-regel).

### Unit — nieuwe/uitgebreide modules
- `numbers.spec.ts` — integer, float (met en zonder leading dot), negatief, E-notatie-drempel-tests (aanname 1 + 2). Minstens: `0`, `1`, `-1`, `3.14`, `-3.14`, `0.5`, `-0.5`, `99999999`, `1E+16`, `1E-04`, `0.00009`, `1E10`, `-2E8`.
- `variables.spec.ts` — set/get met default-rules; suffix-normalisatie (`A`/`A%`/`A!`/`A#` identiek; `A$` apart); case-insens (`a` ≡ `A`).
- `functions.spec.ts` — ABS, INT (floor-cases incl. negatief), SGN, SQR (geldig + negatief→error), RND (range + distinctness); LEN, LEFT$/RIGHT$ (normaal + out-of-range + negatief), MID$ (2-arg en 3-arg), STR$ (positief, negatief, float), VAL (`"3.14"`, `"3abc"`, `"abc"`, `"1E3"`), CHR$ (A-Z + grens 0 + grens 255 + buiten range→error), ASC (`"A"`, lege string→error).
- `errors.spec.ts` — strings exact: `Syntax error`, `Type mismatch`, `Division by 0`, `Illegal function call`, `Overflow`.

### Parser — expressie-grammatica
- `parser.expressions.spec.ts` — precedence-tests: `2+3*4` → parse-tree waar `*` beneden `+` staat; `2^3^2` → rechts-associatief (= 512, niet 64); `NOT 1 AND 0` → `NOT` beneden `AND`; `1<2 AND 3>2` → vergelijkingen beneden logica; `-3^2` → `-(3^2)` = -9 (unaire `-` boven `^` is MSX-conventie — bevestig in aanname).
- `parser.assignment.spec.ts` — `A = 10`, `LET A = 10`, `A$ = "HI"`. Reserved word als variabele (`PRINT = 10`) → `Syntax error`.

### Runtime — per AC
- `runtime.us-001.spec.ts` — uitbreiden met AC-001.2, .4-.10 + edges (`PRINT 1/0`, `PRINT A$`, `PRINT A+B$`, `PRINT`).
- `runtime.us-010-direct.spec.ts` — AC-010.2 en AC-010.5 t/m .19 (elk minstens één test, RND met distinctness-herhaling).

### DOM-integration
- `tests/ui/terminal.spec.ts` — uitbreiden met: `PRINT -3` → `-3 `; `A = 10` dan `PRINT A` → ` 10 `; assignment voegt geen regel toe; error-pad `Type mismatch`.
- `tests/ui/debug-panel.spec.ts` — nieuw: bij `?debug=1` wordt `<details>` in de DOM gemonteerd; toont tokens, AST, result, variables-tabel na één submit.

### Handmatig
- Lokaal: `npm run dev?debug=1` openen en elke AC visueel bekijken; dev-panel bekijken bij `PRINT 2+2`, `A = 10 : PRINT A` (`:` komt slice 3 — dus doe het in twee regels).
- Lokaal zonder debug: `npm run dev` + de 23 AC-regels één voor één.
- Pages: na push naar `main`, Pages-URL in Chromium + Firefox.

### Wat deze slice níét valideert
- Programmamodus en break.
- Multi-statement regels (`:`).
- Scherm-wrap/scroll.
- Precisie-vergelijking met echte MSX1-hardware (we zijn op doubles, MSX1 op singles).
- Bijlage-A reserved-words-lijst exhaustive — scheurbare keuze (zie bewust-niet).

## Done wanneer

- [ ] Spec-review door een verse subagent (geen fork) op dit slice-doc, uitkomst in §Spec-review.
- [ ] Akkoord gebruiker op dit document en de 21 aannames (vooral 1-3 over E-notatie/floats, 8 over bitwise-breedte, 15 over `STR$`-vorm, en 19 over de reserved-word-lijst).
- [ ] Fase-1-open-vraag E-notatie definitief geschrapt uit `01-functional.md § Open vragen` en vastgezet in dit doc (stap 0).
- [ ] Alle tests groen (`npm test` + `npm run typecheck` + `npm run lint`).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan (lokaal + Pages, Chromium + Firefox), uitkomst in §Handmatige check.
- [ ] Code review (`/code-review` of handmatig); fixes eerst in de spec, dan in de code.
- [ ] Niet-triviale tech-keuze onderweg → nieuwe ADR. **Mogelijke kandidaten:** parser-techniek (precedence-climbing vs Pratt) als het substantieel afwijkt van aanname 7; float-representatie-strategie als we alsnog MSX-single-precision kiezen (aanname 3 alternatief).
- [ ] Gecommit met slice-nummer en story-ID's; zichtbaar op `main`.

## Werkwijze

*(In te vullen tijdens / na uitvoering.)*

## Open vragen (slice 2)

- **MSX-single-precision afronding** (aanname 3 alternatief): wordt beslist bij acceptance, niet tijdens bouwen. Als "ja": extra test-cases rond `0.1+0.2`, `1/3` enz.; `numbers.formatNumber` krijgt een rondings-pre-processor.
- **Overflow-gedrag** (aanname 9): komt `Overflow`-tekst in de MSX-lijst voor? Fase 1 noemt hem niet expliciet. Deze slice gebruikt `Overflow` als fallback-tekst — als het nooit optreedt in de slice-2-tests, laat ik hem als dead-code staan en maakt slice 3 (`RUN` met lussen) hem levend. **Alternatief:** schrappen en bij overflow een `NaN`/`Infinity` doorlaten die `formatNumber` dan netjes afdrukt (`1.#INF` of `NaN`); geen aparte foutmelding.
- **Dev-panel UI** (aanname 20): nu alleen via `?debug=1`. Als later een toggle gewenst is → latere slice.

## Handmatige check (<datum>)

*(In te vullen na de handmatige test.)*

## Spec-review (<datum>)

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
|   |           |                     |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
