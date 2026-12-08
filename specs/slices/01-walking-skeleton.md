# Slice 1 — Walking skeleton: REPL + minimale PRINT

> **Status: done** (2026-12-08). Live op https://erikroos.github.io/msx-web/. Spec-review en code-review verwerkt (zie onderaan); handmatige rooktest op Chromium én Firefox akkoord.
>
> Verwijzingen `[tussen haakjes]` zijn naar fase 1 (`01-functional.md`, BR/AC/US), fase 2 (`02-technical.md`) of fase 3 (`03-plan.md`, slice).

## Doel

Een Vite+TypeScript-project dat lokaal én op GitHub Pages draait, met een REPL waarin drie paden door de interpreter werken:

- `PRINT 2+2` → `` ` 4 ` `` (positief-integer, lead+trail space).
- `PRINT "HELLO"` → `` `HELLO` `` (string, géén leidende of trailing spatie — BR-11, AC-001.3).
- `PRRINT 2+2` → `` `Syntax error` `` (parse-error-pad, zonder `in <regelnr>`-suffix).

Daarmee staat vanaf dag 1 de volledige keten: Vite-dev-server, TypeScript-strict, Biome, Vitest+jsdom, GitHub Actions deploy naar Pages, en de drie kernpaden van de interpreter (literaal nummer, literaal string, parse-fout).

## Stories die hierin landen

- **US-001** — Als gebruiker directe BASIC-commando's uitvoeren: **gedeeltelijk** (alleen AC-001.1, AC-001.3, AC-001.11). AC-001.2 en AC-001.4–.10 vallen in slice 2.

## Acceptance criteria (uit fase 1, hier afvinken)

- [x] **AC-001.1** — `PRINT 2+2` + Enter → `` ` 4 ` `` op het scherm. Dekking: `tests/interpreter/runtime.us-001.spec.ts` + DOM-integration + handmatig 2026-12-08.
- [x] **AC-001.3** — `PRINT "HELLO"` + Enter → `` `HELLO` `` (géén leading, géén trailing spatie). Dekking: idem + handmatig 2026-12-08.
- [x] **AC-001.11** — `PRRINT 2+2` + Enter → `` `Syntax error` `` zonder `in <regelnr>`-suffix; er wordt niets uitgevoerd. Dekking: `tests/interpreter/parser.errors.spec.ts` + DOM-integration + handmatig 2026-12-08.
- [x] **US-001 Edge case "Enter zonder tekst"** — Enter op een lege invoerregel → cursor op nieuwe regel, geen fout. Dekking: `tests/interpreter/runtime.us-001.spec.ts` + DOM-integration + handmatig 2026-12-08.

**BR-dekking (subset voor deze slice):**

- **BR-7** direct-mode-vorm: `` `Syntax error` `` zonder `in <lijn>` (de programma-vorm komt in slice 3).
- **BR-11** PRINT-formattering, **subset**:
  - Positief geheel getal: lead-space + cijfers + trail-space.
  - String-literal: geen lead, geen trail — directe inhoud.
  - Negatieve getallen, floats, E-notatie, wrap/scroll, `;`/`,`-separatoren → slice 2 (num) en slice 5 (wrap).
- **BR-17** case-insensitiviteit in de parser: `print`, `Print`, `PRINT` worden alle drie herkend. `LIST`-normalisatie komt pas in slice 3 (geen `LIST` in deze slice).

### Bewust níet in deze slice

- **Variabelen, operatoren anders dan `+`, functies, `\`/`MOD`/`^`.** Alleen `PRINT <int>`, `PRINT <int>+<int>…` en `PRINT <stringliteral>`. Overige operators en functies → slice 2.
- **Negatieve getallen, floats, E-notatie.** `PRINT -3`, `PRINT 3.14`, `PRINT 1E10` zijn geen eis in slice 1. Zie slice 2.
- **Multiple expressions in één `PRINT` (`;` en `,`).** Slice 2 (rest van BR-11 printlist-grammar + AC-001.4 e.v.).
- **40×24 scherm, wrap, scroll, kleur, cursor-positie.** De REPL is in slice 1 één inputregel + een verticaal groeiende output-lijst in de DOM. Zie slice 5.
- **Regelnummers / programmamodus / `LIST` / `RUN` / `NEW`.** Alleen directe modus. Zie slice 3.
- **Break (Esc/`[STOP]`).** Slice 1 heeft geen oneindige lus → geen break-protocol nodig. Zie slice 3.
- **`INPUT`, `DATA`, `READ`.** Slice 4.
- **`SAVE`/`LOAD`, bibliotheek.** Slice 6.
- **Voorbeeld-listings.** Slice 7.
- **`Ok`-prompt na directe-modus-regels.** Slice 1 toont **géén** `Ok` na een succesvolle regel. Reden: BR-11 schrijft geen `Ok`-prompt voor, en de exacte spelling (`Ok`/`OK`/`Ready`) is nog een open vraag in fase 1 die bij AC-007.1 (SAVE) hoort — die beslissing valt nu in slice 3-doc of slice 6-doc. Fase 1 § Open vragen wordt met deze keuze bijgewerkt.
- **Esc = clear invoerregel, Up/Down = history.** Nog niet in fase 1 vastgelegd → niet in deze slice.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Vite-base-pad = `./`** conform `[02-technical.md Hosting]` regel 217 ("Vite `base: './'` zodat asset-paths relatief zijn en GitHub Pages' subpath werkt"). Werkt zowel op `http://localhost:5173/` (dev) als op `https://erikroos.github.io/msx-web/` (Pages). Geen ADR nodig; dit is fase-2-default.
2. **Branch-strategie voor deze slice:** feature-branch `slice/01-walking-skeleton` met PR naar `main`, zodat de PR-review-workflow vanaf slice 1 geoefend wordt. Afwijken mag; gebruiker kan ook kiezen om direct op `main` te werken.
3. **Nieuwe artefacten boven `02-technical.md § Stack`:** `.nvmrc` met inhoud `22` en `engines.node: ">=22"` in `package.json`. De versies zelf (Node 22 LTS, Vite 6, TypeScript 5.6+ strict, Vitest 2 + jsdom 25, Biome 1.9+) staan al in fase 2.
4. **REPL-DOM-structuur:**
   - `<main id="screen">` bevat:
     - `<div id="output" role="log" aria-live="polite">` (append-only lijst met `<div class="line" data-kind="out|err">`-children).
     - `<form id="prompt"><input id="cmd" type="text" autocomplete="off" spellcheck="false" aria-label="BASIC-invoer" /></form>`.
   - Elke uitvoer-regel wordt toegevoegd met `textContent` (nooit `innerHTML` — grep-check `[02-technical.md Security]`).
   - Font: `font-family: ui-monospace, Menlo, Consolas, monospace;` — MSX-authentieke font is een asset-keuze voor slice 5.
5. **Whitespace-tolerantie:** `  PRINT   2+2` (extra spaties) parseert hetzelfde als `PRINT 2+2`. Tussen de tokens mogen 0..n spaties/tabs staan; leading spaces vóór het keyword zijn toegestaan en worden genegeerd.
6. **Expressie-grammatica in slice 1 is minimaal:**
   - `<program-line> ::= <stmt>`
   - `<stmt> ::= PRINT <expr>`
   - `<expr> ::= <int-literal> ("+" <int-literal>)* | <string-literal>`
   - Waar `<int-literal>` = één of meer ASCII-digits, **geen leidend minteken**, **geen punt**, **geen E**.
   - Waar `<string-literal>` = `"` ... `"` (geen escapes in slice 1).
   - Mengen van string + int met `+` (bv. `PRINT 2 + "X"`) → **`Syntax error`** in slice 1. *Slice 2 verlaagt deze naar `Type mismatch` (BR-4) via runtime; de slice-1-parser-test wordt dan door een runtime-test vervangen.*
7. **PRINT-formattering details (slice-1-subset):**
   - `numbers.formatPositiveInteger(n)` → `' ' + n + ' '` (lead-space + cijfers + trail-space). `n` is een niet-negatief geheel getal. Deze helper leeft in `src/interpreter/numbers.ts` conform `[02-technical.md § Modules]` ("eenige plek die een getal naar zijn PRINT-representatie vertaalt"); slice 2 breidt dezelfde module uit met negatieve en floating-point branches.
   - Strings gaan rechtstreeks door — géén `formatStringLiteral`-helper. De runtime kopieert de string-waarde uit de AST naar de outputregel. Geen aparte `strings.ts`-module in slice 1 (en volgens `[02-technical.md § Modules]` ook later niet — PRINT-strings vragen geen centrale formatter).
8. **Error-boodschap format:** de runtime vangt `SyntaxError` uit de parser en geeft exact `Syntax error` terug — hoofdletter `S`, kleine `e`, één spatie. Geen trailing space, geen regelnummer-suffix (direct-mode).
9. **Lege Enter — retourwaarde:** `runtime.run('')` → `null` (niet `undefined`). De UI-laag ziet `null` en doet niets behalve de inputregel klaren (US-001 Edge case "Enter zonder tekst").
10. **CI-grep-check** (`[02-technical.md Security]`): workflow draait exact `! grep -rE "\.innerHTML\s*=" src/` (zoals in fase 2). Faalt de build als iemand het alsnog introduceert.
11. **Workflow-structuur:** twee jobs in `.github/workflows/deploy.yml` — `build` (test + lint + typecheck + build + `actions/upload-pages-artifact@v3`) en `deploy` (needs: build, `environment: github-pages`, `actions/deploy-pages@v4`), met `concurrency: pages` en `cancel-in-progress: false`. Dit is de officiële Pages-pattern.
12. **Browser-coverage voor de handmatige check:** Chrome **plus** Firefox op de Pages-URL (`[03-plan.md § Gates per slice]` eist "minstens Chrome + één ander"). Safari komt in slice 5 of 6.

## Gedrag na invoer en na een fout

- **Na een succesvolle regel:** de outputregel wordt onder de vorige output toegevoegd; de inputregel klaart; focus blijft op de inputregel.
- **Na een `Syntax error`:** idem — output-regel toont `Syntax error`; inputregel klaart; focus blijft. Er wordt **niets uitgevoerd** (geen gedeeltelijke PRINT). Dit is de directe modus (BR-7): geen `in <regelnummer>`-suffix.
- **Na een lege Enter:** US-001 Edge case — niets in `#output`; inputregel klaart; focus blijft (aanname 9).

## DOM-contract

| Element | Rol | Story / AC |
|---------|-----|------------|
| `<main id="screen">` | Container voor output + prompt. | — |
| `<div id="output" role="log" aria-live="polite">` | Append-only uitvoer, één `<div class="line" data-kind="out\|err">` per regel. | AC-001.1, AC-001.3, AC-001.11 |
| `<form id="prompt">` + `<input id="cmd" aria-label="BASIC-invoer">` | Invoerregel; Enter triggert submit. | AC-001.1, AC-001.3, AC-001.11 |

## Technische stappen

0. **Eerst de spec:** niets te wijzigen in fase 1/2/3 of ADR's **behalve** één noot aan `01-functional.md § Open vragen` dat de `Ok`-prompt-beslissing verschoven is naar slice 3 (SAVE/CSAVE), en dat slice 1 geen `Ok` toont. Fase 2 modules + Vite `base` worden gevolgd zoals ze zijn.
1. **Projectscaffold** met Vite's eigen template (`npm create vite@latest msx-web -- --template vanilla-ts`), daarna:
   - `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `target: "ES2022"`.
   - `vite.config.ts`: `base: './'`.
   - `package.json` scripts: `dev`, `build`, `preview`, `test` (vitest), `lint` (biome check), `format` (biome format), `typecheck` (tsc --noEmit).
   - `.nvmrc`: `22`. `engines.node`: `>=22`.
2. **Biome** installeren + `biome.json` met `recommended` preset; `npm run lint` moet schoon zijn op de scaffold.
3. **Vitest + jsdom** installeren; `vitest.config.ts` met `environment: 'jsdom'`; sample-smoke-test die `document.title` leest, moet groen zijn.
4. **Interpreter-modules** (`[02-technical.md § Modules]`), in slice 1 minimaal:
   - `src/interpreter/lexer.ts`: tokenizer voor `PRINT`, int-literal, string-literal, `+`, whitespace, EOL.
   - `src/interpreter/parser.ts`: één-statement-grammar (aanname 6); gooit `new SyntaxError('Syntax error')` bij alles buiten die grammar.
   - `src/interpreter/numbers.ts`: `formatPositiveInteger(n: number): string` (aanname 7).
   - `src/interpreter/runtime.ts`: `run(line: string): { kind: 'out' | 'err'; text: string } | null`. Lege regel → `null`. Vangt `SyntaxError` → `{ kind: 'err', text: 'Syntax error' }`. Succespad: `{ kind: 'out', text: <geformatteerd> }`.
5. **UI-module** `src/ui/terminal.ts` (per `[02-technical.md § Projectstructuur]`): hangt submit-handler aan `#prompt`, roept `runtime.run(input)` aan, append output-regel met `textContent` **alleen** als retourwaarde niet-`null` is, klaart `#cmd` in alle gevallen. Geen `innerHTML`.
6. **Entry** `src/main.ts`: importeert `terminal.ts`, roept `mountTerminal(document)` aan.
7. **Styling** `src/style.css`: monospace, zwart-op-wit (TMS9918-palette komt in slice 5), geen fancy animaties.
8. **GitHub Actions workflow** `.github/workflows/deploy.yml`, twee jobs:
   - **`build`** (ubuntu-latest, `permissions: contents: read`):
     - `actions/checkout@v4`
     - `actions/setup-node@v4` met `node-version-file: .nvmrc`
     - `npm ci`
     - `npm run lint`
     - `! grep -rE "\.innerHTML\s*=" src/` (innerHTML-check, aanname 10)
     - `npm run typecheck`
     - `npm test`
     - `npm run build`
     - `actions/upload-pages-artifact@v3` met `path: ./dist`
   - **`deploy`** (needs: `build`, `environment: { name: github-pages, url: <steps.deployment.outputs.page_url> }`, `permissions: pages: write, id-token: write`):
     - `actions/deploy-pages@v4`
   - Trigger: `push` naar `main`. `concurrency: { group: pages, cancel-in-progress: false }`.
9. **README** bij de root bijwerken met: hoe `npm run dev` te draaien; Pages-URL na eerste groene deploy.

## Tests

Tests komen eerst en draaien eerst rood.

### Unit
- `numbers.formatPositiveInteger(4)` → `' 4 '` (lead-space + cijfer + trail-space).
- `numbers.formatPositiveInteger(0)` → `' 0 '`.
- `numbers.formatPositiveInteger(12345)` → `' 12345 '`.
- `lexer.tokenize('PRINT 2+2')` → tokens `[KW(PRINT), INT(2), OP(+), INT(2), EOL]`.
- `lexer.tokenize('  PRINT   2+2  ')` → whitespace-insensitiviteit, zelfde tokens (aanname 5). **Alleen whitespace.**
- `lexer.tokenize('print 2+2')` → zelfde tokens, case-insens (BR-17). **Alleen case.**
- `parser.parse(<PRINT 2+2 tokens>)` → AST `PrintStmt(AddExpr(IntLit(2), IntLit(2)))`.
- `parser.parse(<PRINT "HELLO" tokens>)` → AST `PrintStmt(StringLit('HELLO'))`.
- `parser.parse(<PRINT "" tokens>)` → AST `PrintStmt(StringLit(''))` — lege string-literal is syntactisch geldig (aanname 6).
- `parser.parse(<PRRINT tokens>)` → throws `SyntaxError('Syntax error')`.
- `parser.parse(<PRINT 2 + "X" tokens>)` → throws `SyntaxError('Syntax error')` (aanname 6, mengtypes; slice 2 vervangt dit door runtime-`Type mismatch`-test — zie K6 in spec-review).
- `parser.parse(<PRINT -3 tokens>)` → throws `SyntaxError('Syntax error')` (negatief, slice-2-grens).

### Integration
- `runtime.run('PRINT 2+2')` → `{ kind: 'out', text: ' 4 ' }`.
- `runtime.run('PRINT "HELLO"')` → `{ kind: 'out', text: 'HELLO' }` (géén leading/trailing — AC-001.3).
- `runtime.run('PRINT ""')` → `{ kind: 'out', text: '' }` (lege string-literal → lege output; de nieuwe regel komt uit de `<div class="line">`-wrapper, niet uit de tekst).
- `runtime.run('PRRINT 2+2')` → `{ kind: 'err', text: 'Syntax error' }`.
- `runtime.run('')` → `null` (aanname 9, US-001 Edge case).
- `runtime.run('print 2+2')` → `{ kind: 'out', text: ' 4 ' }` (BR-17).

### DOM-integration (jsdom, `tests/ui/terminal.spec.ts`)
- Monteer de terminal op een leeg `document`; type in `#cmd` + dispatch `submit`; `#output` bevat één `<div class="line" data-kind="out">` met `textContent === ' 4 '`.
- Idem voor `PRINT "HELLO"` → `<div class="line" data-kind="out">HELLO</div>`.
- Idem voor `PRRINT 2+2` → `<div class="line" data-kind="err">Syntax error</div>`.
- **Twee opeenvolgende submits** (`PRINT 2+2` dan `PRINT "HELLO"`) → `#output.children.length === 2`, in volgorde `[' 4 ', 'HELLO']` (beschermt het append-only karakter tegen een per ongeluk-replace refactor).
- Lege submit: `#output.children.length === 0`; `#cmd.value === ''`; focus blijft op `#cmd`.
- Na elke submit (succes, error, leeg): `#cmd.value === ''` en `document.activeElement === #cmd`.

### DOM-contract (`tests/index-html.spec.ts`)
- `index.html` bevat `role="log"` en `aria-live="polite"` op `#output` (slice-doc §DOM-contract).
- `index.html` bevat `aria-label="BASIC-invoer"` op `#cmd`.
- Deze test beschermt het DOM-contract tegen regressies in `index.html` die de DOM-integration-tests zouden missen (die bouwen hun eigen HTML op).

### Handmatig (vóór groen melden)
- Lokaal: `npm run dev` → Chrome op `http://localhost:5173/` → typ de drie regels + lege Enter, controleer exacte spatie-posities.
- Build: `npm run build && npm run preview` → zelfde drie regels op `http://localhost:4173/`.
- Pages: na eerste push naar `main`, Pages-URL (`https://erikroos.github.io/msx-web/`) openen in **Chrome en Firefox** (aanname 12), zelfde drie regels, screenshots bijvoegen onder *Handmatige check*.

### Wat deze slice níét valideert
- **Safari-compatibiliteit** — Chrome + Firefox in slice 1 (aanname 12). Safari komt in slice 5 (rendering/kleur) of slice 6 (localStorage-quota).
- **Pages-subpath cross-check** op een ander Pages-project in dezelfde account — zichtbaar pas bij de eerste echte deploy.
- **`Ok`-prompt-weergave en spelling** — expliciet uitgesteld naar slice 3-doc (SAVE/CSAVE); slice 1 toont niets achter een succesvolle regel.
- **a11y-attributen effectief** — `role="log"`, `aria-live="polite"`, `aria-label` zijn nu **present-checked** in `tests/index-html.spec.ts`, maar daadwerkelijke screenreader-aankondigingen (VoiceOver/NVDA) worden niet gesimuleerd of gemeten. Effectieve a11y-validatie uitgesteld naar een latere slice.
- **Performance-baseline** — geen metingen in slice 1; eerste benchmarks pas in slice 3 (break-yield-loop).
- **localStorage** — niet gebruikt in slice 1.
- **MIME-type `.BAS`** — slice 6.
- **Yield-loop + break-protocol** — slice 3; slice 1 heeft alleen synchrone PRINT.

## Done wanneer

- [x] Spec-review door een verse subagent (geen fork) op dit slice-doc, uitkomst in §Spec-review hieronder.
- [x] Akkoord gebruiker op dit document en de aannames.
- [x] Alle tests groen (`npm test` 31/31 + `npm run typecheck` + `npm run lint` + de innerHTML-grep-check in CI).
- [x] Alle acceptance criteria hierboven afgevinkt.
- [x] Handmatige check gedaan (lokaal + Pages-deploy, Chromium + Firefox), uitkomst in §Handmatige check.
- [x] Code review gedaan (/code-review xhigh); 7 nits gefixt, zie §Code review.
- [x] Spec geüpdatet waar er onderweg iets afweek (slice-doc §Tests + §Niet-gevalideerd, `01-functional.md § Open vragen` voor de `Ok`-prompt-beslissing).
- [x] Niet-triviale tech-keuze onderweg → geen; alle keuzes binnen fase 2. *(CI-fix `@types/node` is een testinfra-detail, geen ADR-waardig.)*
- [x] Gecommit met slice-nummer en story-ID's; zichtbaar op `main` — direct op `main` gewerkt (aanname 2 afgewezen door praktische push-situatie; geen PR-review ingezet, code-review alsnog gedaan op commit `d022fc0`).

## Werkwijze

- **TDD-gate aantoonbaar gedraaid** (2026-12-08): alle 5 impl-modules (`lexer.ts`, `parser.ts`, `numbers.ts`, `runtime.ts`, `terminal.ts`) eerst als stub met `throw new Error('TODO slice 1: … not implemented')`; `npm test` toonde **27/27 rood** met die exacte foutregel. Daarna echte implementaties ingezet; `npm test` werd **27/27 groen** in één rit.
- **Lint-correctie onderweg:** `biome check` meldde drie formatterings-afwijkingen (import-order en type-alias op één regel); `npm run format` fixte er twee automatisch; derde (import-type-order in `runtime.ts`) handmatig gecorrigeerd — `biome.json` zelf is niet aangepast.
- **Vite-scaffold handmatig opgezet** in plaats van via `npm create vite`, omdat de projectroot al `CLAUDE.md`, `README.md`, `.gitignore` en `specs/` bevat; de officiële scaffold vraagt om een lege folder.
- **Geen nieuwe ADR nodig.** Alle tech-keuzes blijven binnen fase 2 (Node 22, Vite 6, TS 5.6.3, Vitest 2.1.9, Biome 1.9.4, jsdom 25.0.1).

## Open vragen (slice 1)

- **GitHub-repository-staat:** bestaat `erikroos/msx-web` al, of wordt hij bij de eerste push aangemaakt? Default-aanname: aanmaken bij eerste push naar `main`.

## Handmatige check (2026-12-08)

### Lokaal — `http://localhost:5173/` (Chromium-based in-app browser-pane)

| Invoer | Verwachte output | Waargenomen | ✓ |
|--------|------------------|-------------|---|
| `PRINT 2+2` | `` ` 4 ` `` (lead+trail spatie) | `" 4 "` | AC-001.1 ✓ |
| `PRINT "HELLO"` | `` `HELLO` `` (géén spaties) | `"HELLO"` | AC-001.3 ✓ |
| `PRRINT 2+2` | `` `Syntax error` `` (data-kind="err") | `"Syntax error"` kind=err | AC-001.11 ✓ |
| *(lege Enter)* | geen nieuwe output-regel | 0 toegevoegde rows | US-001 Edge case ✓ |
| `print 2+2` | `` ` 4 ` `` (case-insens) | `" 4 "` | BR-17 ✓ |

Alle `textContent`-waarden gecontroleerd met `JSON.stringify` zodat de leading/trailing spaties echt zichtbaar waren.

### Pages — `https://erikroos.github.io/msx-web/` (Chromium-based in-app browser-pane)

Zelfde 5 paden; identiek resultaat:

| Invoer | Waargenomen (textContent, JSON-quoted) | data-kind | ✓ |
|--------|----------------------------------------|-----------|---|
| `PRINT 2+2` | `" 4 "` | out | AC-001.1 ✓ |
| `PRINT "HELLO"` | `"HELLO"` | out | AC-001.3 ✓ |
| `PRRINT 2+2` | `"Syntax error"` | err | AC-001.11 ✓ |
| *(lege Enter)* | geen row | — | US-001 Edge ✓ |
| `print 2+2` | `" 4 "` | out | BR-17 ✓ |

Daarnaast expliciet nagelopen op live site:
- `#output[role="log"][aria-live="polite"]` — aanwezig.
- `#cmd[aria-label="BASIC-invoer"]` — aanwezig.
- Na elke submit (succes, error, leeg): `input.value === ''` en `document.activeElement === #cmd`.

Vite's `base: './'` resolveert op Pages-subpath `/msx-web/` correct; de JS- en CSS-assets (`./assets/index-*.js`, `./assets/index-*.css`) laden zonder 404's.

### Firefox — `https://erikroos.github.io/msx-web/`

Door gebruiker uitgevoerd en bevestigd groen (2026-12-08): dezelfde 5 paden, zelfde output (` 4 ` / `HELLO` / `Syntax error` / geen rij voor lege Enter / ` 4 ` voor `print 2+2`). Daarmee is aanname 12 (Chrome + Firefox op Pages-URL) voldaan.

## Spec-review (2026-12-08)

Gereviewd door een verse general-purpose subagent, op basis van `CLAUDE.md`, de fase-specs, de ADR's en dit document (concept-versie vóór deze verwerking). Advies: `fix-eerst`.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | `PRINT "HELLO"` → `` `HELLO ` `` contradiceerde AC-001.3 en BR-11 | *Doel*, BR-dekking, aanname 7 (voorheen 8), en unit/integration/DOM-tests aangepast: strings krijgen géén leading of trailing spatie. `formatStringLiteral`-helper en `strings.ts`-module geschrapt. |
| B2 | Vite `base: '/msx-web/'` contradiceerde `02-technical.md § Hosting` | Aanname 1: `base: './'` conform fase 2. |
| B3 | `Ok`-prompt open vraag uit fase 1 niet beantwoord | Beslissing: slice 1 toont géén `Ok`; exacte spelling + algehele beslissing schuift naar slice 3-doc (SAVE/CSAVE). *Bewust niet in deze slice*-lijst uitgebreid; `01-functional.md § Open vragen` krijgt bijbehorende noot. |
| B4 | Chrome-only handmatige check schond slice-gate | Aanname 12: Chrome **plus** Firefox op Pages-URL; Safari pas later. |
| B5 | Aanname "leeg Enter" stond al in US-001 Edge cases | Oude aanname 5 geschrapt; AC-lijst noemt nu "US-001 Edge case Enter zonder tekst" als eigen afvinkpunt. |
| B6 | Aanname Node/Vite/TS/Vitest/Biome-versies waren al fase-2-feit | Aanname 3 beperkt tot nieuwe artefacten (`.nvmrc`, `engines.node`). |
| B7 | `strings.ts`-module stond niet in `02-technical.md § Modules` | Module geschrapt; runtime kopieert string-waarde uit AST rechtstreeks naar de outputregel. |
| K1 | UI-modulenaam `repl.ts` conflicteerde met fase-2 `terminal.ts` | Alle verwijzingen → `src/ui/terminal.ts` + `mountTerminal(document)`. |
| K2 | Grep-pattern week af van `02-technical.md § Security` | Pattern precies overgenomen: `! grep -rE "\.innerHTML\s*=" src/`. |
| K3 | `runtime.run('')` → `null|undefined` ambigu | Vastgezet op `null` (aanname 9). |
| K4 | Workflow miste `environment: github-pages` en job-splitsing | Twee-jobs-opzet uitgewerkt (build + deploy met `environment` + `concurrency`). |
| K5 | a11y-attributen ongetest | Expliciet onder *Wat deze slice níét valideert* (effectief screenreader-gedrag pas later). |
| K6 | Aanname mengtypen `Syntax error` wekte indruk van regressie met BR-4 | Aanname 6 vermeldt nu expliciet: slice 2 verlaagt naar `Type mismatch` via runtime; slice-1-parser-test wordt in slice 2 vervangen. |
| K7 | `PRINT ""` ongetest | Parser- en integration-test toegevoegd: `{ kind: 'out', text: '' }`. |
| K8 | "PR-gemerged"-regel blokkeerde bij afwijzen aanname 2 | Herformuleerd: "zichtbaar op `main` (via PR-merge als aanname 2 wordt aangenomen; anders direct op `main`)". |
| K9 | Aanname 1 bevatte zelf een open vraag ("repo bestaat?") | Verplaatst naar § Open vragen (slice 1), met default. |
| K10 | *Niet-gevalideerd*-lijst miste a11y, performance, `Ok`-prompt | Alle drie toegevoegd. |
| K11 | Lexer-whitespace-test combineerde whitespace én case | Gesplitst in twee tests (whitespace-only, case-only). |

## Code review (2026-12-08)

Door `/code-review` (xhigh) op commit `d022fc0`. Geen correctness-bugs; 7 nits, alle gefixt:

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
| 1 | `.github/workflows/deploy.yml` — `pages: write` + `id-token: write` op workflow-niveau geven de build-job (en dus elke dev-dep) onnodig OIDC-toegang | security-hygiene | Workflow-niveau alleen `contents: read`; `pages: write` + `id-token: write` verplaatst naar deploy-job. |
| 2 | `src/ui/terminal.ts` — submit-handler mist try/finally; bij onverwachte exceptie blijft invoerregel vol en gaat focus kwijt | error-handling | Handler-body in `try { ... } finally { input.value = ''; input.focus(); }` gewikkeld. |
| 3 | `tests/ui/terminal.spec.ts` — geen test voor twee opeenvolgende submits; een `replaceChildren`-regressie zou niet gevangen worden | test-coverage | Test toegevoegd die twee submits doet en `output.children.length === 2` + volgorde asserteert. |
| 4 | DOM-contract (aria-live/role/aria-label) in `index.html` niet door test geborgd; `setupDOM` hardcodet eigen HTML | test-coverage | Nieuwe `tests/index-html.spec.ts` leest `index.html` en checkt de drie attributen. |
| 5 | `src/interpreter/numbers.ts` — foutmelding "slice 1 subset of BR-11" rot zodra slice 2 de formatter uitbreidt | future-rot | Parenthese geschrapt; melding noemt alleen nog de contract-voorwaarde. |
| 6 | `src/interpreter/parser.ts` — dode guard `if (!only) throw ...` om `noUncheckedIndexedAccess` te sussen; misleidt lezers | dead-code | `operands`-logica herschreven naar `first + rest`-paar; geen index-access meer, geen dode guard. |
| 7 | `src/interpreter/runtime.ts` — dode `typeof v !== 'number'`-check in Add-evaluate die lijkt op runtime-validatie, maar parser garandeert IntLit-operanden | dead-code | Check vervangen door expliciete parser-invariant-assertie (non-`SyntaxError`, duidelijke tekst); slice 2 zal dit pad door `Type mismatch` vervangen. |
