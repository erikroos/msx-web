# Technische spec — msx-web

> **Fase 2.** Gate = elke tech-keuze is herleidbaar naar een eis uit fase 1.
> **Status:** geaccepteerd (2026-12-07). Spec-review 2026-12-07 verwerkt (zie onderaan). Uitbreiding slice 12 (ADR-0013–0015): geaccepteerd (2026-12-20).

Verwijzingen tussen `[haakjes]` zijn naar fase 1 (`01-functional.md`, BR/AC/US), fase 0 (`00-product.md`) of de kick-off-dialoog (`[Dialoog 2026-12-07]` — tech-stack-afspraken die vóór fase 2 zijn gemaakt maar niet in fase 0 of 1 zijn genoteerd).

## Vooraf afgesproken (dialoog 2026-12-07)

Tijdens de kick-off zijn de volgende tech-stack-keuzes afgesproken (zie ook ADR-0001 voor "eigen interpreter vs. WebMSX"); deze dienen als anker `[Dialoog 2026-12-07]` voor de keuzes hieronder:

- **TypeScript** (geen JavaScript-first).
- **Vite + Vanilla DOM** (geen React, geen Astro, geen ander framework).
- **Canvas** pas vanaf de grafiek-slice (latere slice).
- **Statische hosting** — GitHub Pages als voorkeur, maar elke statische host zou werken.

## Stack

| Onderdeel | Keuze | Motivatie |
|-----------|-------|-----------|
| Taal (app) | **TypeScript 5.6+**, strict mode | `[Dialoog 2026-12-07]`; strict mode voorkomt silent type-conversies die MSX-BASIC's eigen type-strictheid `[BR-4]` zouden maskeren. Zie ADR-0001. |
| Runtime (app) | Browser (Chrome ≥ 110, Firefox ≥ 110, Safari ≥ 16) | `[00-product.md Aannames]` zegt "recente Chrome, Firefox, Safari"; wij concretiseren dat hier als eigen fase-2-keuze op deze minimum-versies (2022–2023). Alle API's in §Dependencies zijn op die versies beschikbaar zonder polyfill. |
| Runtime (dev/build) | **Node.js 22 LTS** | Active LTS tot okt 2027; eigen fase-2-keuze. Vite 6 en Vitest 2 draaien native. |
| Build-tool | **Vite 6.x** | `[Dialoog 2026-12-07]`; snelle dev-server, out-of-the-box TypeScript, statische build naar `dist/`. |
| UI-framework | **Geen** — Vanilla DOM + Canvas-later | `[Dialoog 2026-12-07]`; tekstmodus `[US-006]` via DOM met `data-fg`/`data-bg` `[AC-006.3]`; Canvas pas vanaf de grafiek-slice. |
| State/opslag | **`localStorage`** (geen DB) | `[BR-12]` en `[Band]` in fase-1-domeinmodel; app is client-side-only. |
| Tests (unit + integration) | **Vitest 2.x + jsdom 25.x** | Vitest is de native Vite-companion; jsdom biedt `localStorage` `[BR-12]`, DOM-attribuut-inspectie `[AC-006.3, AC-008.*]` en `KeyboardEvent` `[BR-13, AC-010.4]`. Zie ADR-0003. |
| Tests (E2E) | **Uitgesteld tot latere slice** (ADR-0003) | Wordt pas ingezet voor real-browser-afwijkingen (Esc-handling, echte `localStorage`-quota). |
| Linter + formatter | **Biome 1.9+** (ADR-0004) | Eigen fase-2-keuze: één tool voor lint + format; snel; minder config dan ESLint + Prettier. |
| CI | **GitHub Actions** | Eigen fase-2-keuze: standaard-koppel met GitHub Pages. |
| Hosting | **GitHub Pages** (statisch) | `[Dialoog 2026-12-07]`; geen runtime-dependencies op de hosting. |

**Niet gekozen (expliciet):**

- **Geen WebAssembly MSX-core** in deze fase — `[00-product.md Out of scope]` + ADR-0001.
- **Geen audio-library en geen PSG-emulatie**; `BEEP` is één WebAudio-oscillator (ADR-0013).
- **Geen framework** (React/Vue/Svelte) — `[Dialoog 2026-12-07]`.
- **Geen remote telemetry**, geen externe analytics — `[00-product.md Out of scope]`.
- **Geen i18n-library** — `[00-product.md Out of scope]`.

## Datamodel

Er is geen database. Alle persistente state zit in `localStorage`.

### `localStorage`-schema

In de kolom *Afdwinging* staat **V** (validator in de code) of **Storage** (browser-API). Een V-regel zonder validatie betekent dat foute waarden het storage-pad bereiken; dit wordt per regel apart genoemd.

| Key | Waarde | Toelichting |
|-----|--------|-------------|
| `msx-web:tape:<NAAM>` | JSON van `TapeEntry` | Eén entry per bewaard programma. `<NAAM>` is 1–6 tekens `[A-Z0-9_]` `[BR-12, Band]`. |
| `msx-web:prefs:lastProgramName` | string of leeg | Laatste `SAVE`-naam; gebruikt bij `.BAS`-download-filename `[Band]`. |

**Regels en hun afdwinging** (per regel één mechanisme; ADR-0001 scheidt interpreter en storage, lessen uit `recepten-app` zeggen dat dubbele afdwinging één pad ongetest maakt):

| # | Regel | Afdwinging |
|---|-------|-----------|
| D1 | `<NAAM>` matcht `^[A-Z0-9_]{1,6}$` | **V** (SAVE/LOAD-parser). `localStorage` zelf legt dit niet op — een key met een spatie zou zonder validatie wél accepteren. |
| D2 | `TapeEntry.source` ≤ 65_536 bytes (UTF-8); zie D5 | **V** (SAVE-helper berekent `new Blob([text]).size` vóór `setItem`). |
| D3 | `localStorage`-quota (~5–10 MB, browser-afhankelijk) | **Storage** (`localStorage.setItem` werpt `QuotaExceededError` → afgevangen → `Device I/O error` `[BR-12]`). |
| D4 | `lastProgramName` matcht `^[A-Z0-9_]{1,6}$` of is leeg | **V** bij schrijven; **V** bij lezen (ongeldig/ontbrekend → fallback `"UNTITLED"`). |
| D5 | `.BAS`-upload ≤ 64 KB = 65_536 bytes UTF-8 (zie §Weergave) | **V** (upload-handler meet via `File.size` of `new Blob([text]).size`). |

### TypeScript-types (normatief)

```ts
type TapeEntry = {
  source: string;     // 0..65_536 bytes UTF-8 (new Blob([source]).size <= 65_536)
  savedAt: string;    // ISO 8601 UTC
  // size wordt NIET los opgeslagen (afgeleide state); UI leest via helper:
  //   getSize(entry) === new Blob([entry.source]).size
};

type ProgramLine = {
  line: number;       // 0..65529 [BR-1]
  source: string;     // 0..255 tekens (code-points) [Regel]
};

type ScreenCell = {
  char: number;       // één UTF-16-code-eenheid [Scherm, BR-35, ADR-0014]
  fg: number;         // 0..15 [Palet]
  bg: number;         // 0..15
};

type ScreenMode = 0 | 1 | 2;  // [Scherm, AC-006.4, AC-006.9]; andere modes → Illegal function call; mode 2 toegevoegd slice 8 (US-012)

type SpriteSlot = {
  x: number;           // integer na INT()
  y: number;
  c: number;           // 0..15; 0 = transparent
  p: number;           // 0..15; verwijst naar patterns[p]
};

type SpritePattern = Uint8Array;  // 0, 8 of 32 bytes; 0 = gewist (BR-29)
```

> **Eenheid-discipline:** tekens voor `Regel.source` (zoals `[BR-1]` dat zegt), bytes (UTF-8) voor `.BAS`-upload en `TapeEntry.source`. Reden: bestandsgroottes zijn in bytes gegeven in fase 1 `[Band]`; regellengte in MSX-BASIC was altijd "tekens" op het invoerscherm. Zie §Weergave voor het mechanisme (`new Blob([text]).size`).

### Runtime-state (in-memory, geen opslag)

| Veld | Type | Grens | Herkomst |
|------|------|-------|----------|
| `variables` | `Map<string, number \| string>` | geen max; wist bij `NEW` en bij start van `RUN`, niet bij `CONT` | `[BR-15, BR-16, BR-34]` |
| `arrays` | `Map<string, ArrayVar>`; `ArrayVar = { bounds: number[]; isString: boolean; data: Float64Array \| string[] }`, plat opgeslagen (de sleutel van `A$` bepaalt `isString`) | max 1.000.000 elementen per rij en 4.000.000 samen; wist samen met `variables` via één `resetState()` | `[BR-36, ADR-0016]` |
| `rng` | toestand van de generator (32 bit), injecteerbaar via `createRuntime({ rng })` | blijft bij `NEW`/`RUN`/`CONT`; alleen `RANDOMIZE` en negatieve `RND` zetten hem | `[BR-38, ADR-0016]` |
| `dataPointer` | `number` (index in DATA-lijst) | reset bij `NEW`/`RUN`/`RESTORE` | `[BR-10, BR-15, BR-16]` |
| `forStack` | array van FOR-frames | max 16 | `[FOR-stack, BR-8]` |
| `gosubStack` | array van return-posities | max 16 | `[GOSUB-stack, BR-9]` |
| `cursor` | `{ col: 1..width, row: 1..24 }` | mode-afhankelijk | `[Cursor, AC-006.5–.7]` |
| `currentLine` | `number \| null` (0 in direct mode is apart, `null` = direct mode) | voor `in <regelnummer>`-suffix `[BR-7]` en voor `Break in <regelnummer>` `[BR-13]` | — |
| `breakSignal` | `AbortSignal` (zie Break-protocol) | — | `[BR-13]` |
| `resumeState` | `{ line, stmtIndex, forStack, gosubStack, programVersion } \| null` | één; zie ADR-0015 | `[BR-34]` |
| `keyState` | verzameling ingedrukte toetsen (pijltjes, spatie) | gewist bij focusverlies | `[BR-32]` |

### Break-protocol (`[BR-13]`)

ADR-0001 houdt `src/interpreter/` DOM-vrij. Het protocol tussen interpreter en UI:

- De scheduler neemt een `AbortSignal` (`new AbortController().signal`); de UI-laag houdt de bijbehorende `AbortController` en roept `controller.abort()` bij Esc of klik op `[STOP]`-knop.
- De scheduler-hoofdloop checkt `signal.aborted` bij elk yield-punt (zie §Niet-functionele eisen → Performance). Bij `true`: schrijf `` `Break in <currentLine>` `` via de output-callback, stop de loop, laat `variables`/FOR-stack/GOSUB-stack/`dataPointer` intact `[BR-13]`.
- In direct mode is er geen scheduler-loop (direct-mode-statements zijn sync); Break bestaat hier niet. `STOP` in een programma (slice 12) volgt het break-pad; in directe modus doet het niets.
- Sinds slice 12 wordt een openstaande sprong eerst verwerkt en pas daarna de break uitgevoerd, zodat `CONT` op de juiste plek hervat (ADR-0015).
- Tests voor `[AC-010.4]`: injecteer een eigen `AbortController`, run een lang programma, call `abort()`, assert de foutmelding en dat het programma gestopt is.

### Runtime-contract (`[01-functional.md BR-2, BR-15, BR-16]`)

Het runtime-publiek-contract scheidt **direct mode** (sync) van **programmamodus** (async, met break en incrementele output):

> *Correctie 2026-12-20:* de code wijkt op drie punten af van de oorspronkelijke tekst hieronder: de aanroep is `runtime.runProgram(signal, options)` (het programma zit in de runtime), de yield gaat via `setTimeout` (zie §Niet-functionele eisen) en `run('RUN')` geeft `{kind: 'async'}`. Slice 12 voegt de optie `resume` toe (ADR-0015).

- `runtime.run(line: string): RunResult | null` — synchroon. Eén statement of een `:`-separated chain in direct mode. Geeft één `{kind: 'out' | 'err', text}` terug, of `null` bij een geldige statement zonder output (zoals assignment). Bestaand gedrag uit slice 1/2.
- `runtime.runProgram(program: Program, signal: AbortSignal, options?: { stepsPerYield?: number }): Promise<void>` — async. Loopt het programma in regelnummer-volgorde; yield elke `stepsPerYield` statements (default 1000) via `queueMicrotask`; checkt `signal.aborted` bij elk yield-punt.
- `runtime.onOutput(cb: (text: string, kind: 'out' | 'err') => void): () => void` — registreert een callback voor incrementele output tijdens `runProgram`. Return-value is een unsubscribe-functie. Direct-mode-`run` blijft output via zijn return-value leveren, niet via deze callback.
- Een `RUN`-statement in direct mode geeft `null` terug uit `run('RUN')`; de UI neemt `Program`, maakt een `AbortController`, en roept `runtime.runProgram(program, controller.signal)` aan. De incrementele output komt via `onOutput`.

Deze scheiding zorgt dat alle slice-1/2-tests (die `run(line).text` sync aflezen) ongewijzigd blijven.

Dit contract is **de enige manier** waarop de buitenwereld de interpreter onderbreekt. Geen `setTimeout`-trukjes, geen globale flags.

### INPUT-suspension-protocol (`[US-004]`)

Tijdens `INPUT` pauzeert de interpreter op een Promise die resolvet wanneer de gebruiker Enter drukt met geldige invoer, of rejected wanneer `AbortSignal.abort()` wordt aangeroepen. De yield-strategie van §Performance (macrotask-yield via `setTimeout(resolve, 0)` elke 1000 statements) dekt steady-state iteratie; "wachten op Enter" is een ander mechanisme:

- Vlak voor `INPUT` roept de interpreter `const value = await inputController.request({ prompt, types })` aan. Zolang die Promise niet resolvet verbruikt de interpreter geen CPU.
- De UI-laag luistert op `KeyboardEvent.key === 'Enter'` in de INPUT-regel, valideert de invoer tegen de verwachte types `[BR-4]` en roept intern `resolve(parsed)` aan. Bij invalid input: `resolve({ redoFromStart: true })` → de interpreter print `?Redo from start` `[AC-004.3]` en roept `request(...)` opnieuw aan.
- **Break tijdens `INPUT`:** `inputController.request` registreert `signal.addEventListener('abort', …, {once: true})` dat de pending Promise rejectet met een `DOMException('aborted', 'AbortError')` en zijn eigen DOM-listeners opruimt. De interpreter vangt af, print `` `Break in <currentLine>` ``, stopt. De INPUT-cursor verdwijnt. Esc cancelt dus de INPUT **én** het programma; geen "alleen INPUT-cancel"-modus in fase 1.
- **Test-strategie:** `tests/interpreter/runtime.us-004.spec.ts` injecteert een stub die `inputController.request` extern resolvet (geen echte keyboard events nodig voor unit-tests); de DOM-integration-test in `tests/ui/terminal.spec.ts` gebruikt synthetic `KeyboardEvent`s en checkt de integratie.

**Validatie:** éénmaal in de parser (BR-3, BR-11, BR-18). Runtime vertrouwt daarop; dubbele checks worden vermeden. Uitzondering: `localStorage.setItem` wordt `try`-gewrapped omdat de storage-grens buiten de validator ligt (D3).

## Projectstructuur

```
msx-web/
├── index.html
├── package.json
├── package-lock.json              # vastgezette versies; CI gebruikt `npm ci`
├── tsconfig.json
├── vite.config.ts
├── biome.json
├── .github/workflows/deploy.yml
├── specs/                         # (reeds aanwezig)
├── src/
│   ├── main.ts                    # entry: bootstraps UI + REPL
│   ├── style.css
│   ├── interpreter/
│   │   ├── index.ts               # publiek API: parse, run, step; neemt AbortSignal
│   │   ├── lexer.ts               # tokeniser; case-insensitief [BR-17]; na `DATA` een eigen lees-modus [BR-40, ADR-0017]
│   │   ├── parser.ts              # recursive-descent; case-insensitief
│   │   ├── ast.ts                 # AST-node types
│   │   ├── runtime.ts             # evaluator; direct-mode `run(line)` sync + onOutput-callback voor async RUN
│   │   ├── numbers.ts             # PRINT-formattering [BR-11]
│   │   ├── functions.ts           # BR-18 (INT, ABS, SGN, SQR, RND + strings); BR-37 (EXP, LOG, SIN, COS, TAN, ATN)
│   │   ├── variables.ts           # BR-3/BR-3a/BR-4 variable store + type-defaults
│   │   ├── arrays.ts              # [slice 13] ArrayStore: DIM, lezen, schrijven, grenzen [BR-36]
│   │   ├── rng.ts                 # [slice 13] seedbare generator [BR-38, ADR-0016]
│   │   ├── program.ts             # Program-store: set/delete/sortedLines/clear [BR-1, BR-2, BR-15]
│   │   ├── serializer.ts          # AST → canonical BASIC (BR-17 LIST-normalisatie)
│   │   ├── scheduler.ts           # async runProgram(program, runtime, signal, opts); yield-loop + break-check
│   │   ├── input-controller.ts    # INPUT-suspension-protocol: Promise + abort-listener [US-004]
│   │   ├── key-state.ts           # [slice 12] ingedrukte toetsen voor STICK/STRIG (BR-32)
│   │   ├── sound-api.ts           # [slice 12] interface voor BEEP (ADR-0013)
│   │   ├── charset.ts             # [slice 12] MSX-tekenset (BR-35, ADR-0014)
│   │   ├── data.ts                # DataTable: scan bij RUN, next, restore [BR-10]
│   │   ├── errors.ts              # foutmeldingen uit bijlage B
│   │   └── types.ts               # TapeEntry, ProgramLine, enz.
│   ├── screen/
│   │   ├── screen.ts              # ScreenState: grid, cursor, scroll, CLS/LOCATE/COLOR [slice 5a BR-21..25]
│   │   ├── palette.ts             # TMS9918 RGB-tabel + SCREEN 0/1 defaults (ADR-0002)
│   │   ├── renderer.ts            # DOM-reconciliatie tekst-grid (dirty rows + rAF-flush); CSS-vars voor bg/border
│   │   ├── bitmap-state.ts        # [slice 8] DOM-vrij 256×192 pixel-buffer; PSET/LINE/CIRCLE/PAINT
│   │   ├── screen-renderer.ts     # [slice 9] canvas-render-pass: bitmap + sprites, RAF-batched (ADR-0011/0012)
│   │   ├── sprite-state.ts        # [slice 9] DOM-vrij 16 slots + 16 patterns (BR-29/30/31)
│   │   └── input-reader.ts        # [slice 5b] window-keydown → grid-cursor-input (BR-26)
│   ├── storage/
│   │   ├── examples-source.ts     # voorbeeld-listings, read-only laag [US-011, ADR-0010]
│   │   └── examples/msxgpt.bas      # [slice 14] BASIC-listing in LIST-vorm, geladen met `?raw`
│   ├── tape/
│   │   ├── storage.ts             # localStorage-backend; wrapper rond setItem (injecteerbaar in tests)
│   │   └── bas.ts                 # .BAS import/export (LF/CRLF, trailing \n)
│   └── ui/
│       ├── terminal.ts            # REPL: toetsenbord, Esc-break (AbortController), history
│       ├── input.ts               # INPUT-mode DOM-glue: prompt-regel, Enter commit, Backspace-grens [US-004]
│       ├── key-listeners.ts       # [slice 12] toetsen voor INKEY$ en STICK/STRIG (BR-28, BR-32)
│       ├── beeper.ts              # [slice 12] WebAudio-toon (BR-33)
│       ├── library.ts             # datarecorderpaneel [US-008]
│       └── stop-button.ts         # [STOP]-UI + Esc-handler [BR-13]
└── tests/
    ├── reference/                  # [slice 14] TypeScript-referentie voor de MSXGPT-listing, alleen in tests
    ├── examples/                   # [slice 14] tests die een voorbeeld-listing echt draaien
    ├── interpreter/
    │   ├── lexer.spec.ts
    │   ├── parser.spec.ts
    │   ├── numbers.spec.ts
    │   ├── functions.spec.ts
    │   ├── runtime.us-001.spec.ts  # één bestand per user story
    │   ├── runtime.us-002.spec.ts
    │   └── …
    ├── screen/
    │   ├── palette.spec.ts
    │   ├── screen.spec.ts
    │   └── renderer.spec.ts
    ├── tape/
    │   ├── storage.spec.ts
    │   └── bas.spec.ts
    ├── ui/
    │   ├── terminal.spec.ts
    │   └── library.spec.ts
    └── setup.ts                    # gedeelde test-fixtures (zie Teststrategie)
```

**Vuistregels:**

- Eén module per BR/subdomein; geen "utils.ts"-zwarte-gat.
- `src/interpreter/` kent niets van de DOM; alleen `screen/` en `ui/` raken de DOM aan.
- `tests/` schaduwt `src/`; bestandsnaam vermeldt de BR/US/AC die het dekt.

## Dependencies

**Runtime (gebundeld in `dist/`):** geen externe npm-dependencies. Alles in `src/` is eigen TypeScript, gecompileerd naar één moderne ES-bundle door Vite.

**Dev-dependencies (niet in productie):**

| Pakket | Versie | Reden |
|--------|--------|-------|
| `vite` | ^6.0 | Build + dev-server |
| `typescript` | ^5.6 | Compiler |
| `vitest` | ^2.1 | Unit + integration tests |
| `jsdom` | ^25.0 | DOM-emulatie in tests `[AC-006.3, US-008]` |
| `@biomejs/biome` | ^1.9 | Lint + format (ADR-0004) |

**Reproducible builds:** `package-lock.json` wordt in de repo gecommit. CI gebruikt `npm ci`, niet `npm install`, zodat versies vastliggen.

**Browser-API's** die de app gebruikt (geen polyfills):

- `localStorage` + `QuotaExceededError` `[BR-12]`.
- `File` + `FileReader.readAsText` (upload `.BAS`) `[US-009]`.
- `Blob` + `URL.createObjectURL` + `Blob([text]).size` (download `.BAS`; grens-meting) `[AC-009.2, D5]`.
- `KeyboardEvent.key` (Esc, Enter, karakter-invoer) `[BR-13, REPL]`.
- `AbortController` + `AbortSignal` (break-protocol) `[BR-13]`.
- `requestAnimationFrame` (eventuele cursor-knipper; niet normatief).
- `AudioContext` + `OscillatorNode` `[US-017]`; zonder `AudioContext` blijft `BEEP` stil.
- `KeyboardEvent` `keyup` en `window` `blur` `[US-016]`.

Geen `eval` of `new Function()`; de interpreter voert BASIC uit via de eigen AST.

## Niet-functionele eisen

- **Hosting:**
  - Statisch via **GitHub Pages**, workflow `.github/workflows/deploy.yml` die bij push naar `main` `vite build` draait en `dist/` publisht naar de Pages-environment (official `actions/deploy-pages@v4`).
  - URL: `https://<user>.github.io/msx-web/` (project-pages, subpath).
  - Vite `base: './'` zodat asset-paths relatief zijn en GitHub Pages' subpath werkt.
  - Geen auth, geen cookies, geen externe scripts, geen CORS-afhankelijkheden.
  - Geen `.env`-secrets: alle logica is client-side en niet-vertrouwelijk.
  - **Branch-strategie:** `main` is de enige deploy-triggerbranch (workflow luistert op `push` naar `main`). Feature-werk gebeurt op feature-branches en merged via PR naar `main`.
  - **CI-faalgedrag:** `actions/deploy-pages@v4` publisht alleen bij een groene build; bij een rode build (test-fout, lint-fout, grep-check-fout) blijft de laatst-geslaagde Pages-deploy actief. Een rode CI breekt dus de build, niet de live site.

- **Performance:**
  - **Doel (lokaal, developer-machine):** `FOR I = 1 TO 10000 : PRINT I : NEXT` draait binnen 2 s. Dit is géén AC maar een `vitest bench`-doel dat op een developer-machine wordt gevalideerd — niet in CI.
  - **CI-grens:** dezelfde benchmark mag op GitHub Actions ≤ 5 s duren (losser; shared-runner-fluctuaties). Overschrijding faalt de CI.
  - **Yield-strategie:** een lopende `RUN` yield elke **1000 statements** (default `stepsPerYield`, overridable; zie fase-2 § Runtime-contract en slice-3-doc). Yield gebeurt via `await new Promise(resolve => setTimeout(resolve, 0))` (macrotask-yield). *Keuze-geschiedenis:* tijdens slice-3-bouw bleek `queueMicrotask` de macrotask-queue te starven — `setInterval` en `setTimeout` kregen geen slot, dus Esc-callbacks en `[STOP]`-clicks arriveerden niet binnen een lopende scheduler-loop. Macrotask-yield via `setTimeout(resolve, 0)` lost dat op; de call-stack blijft nog steeds plat.
  - Scherm-render per cel via DOM-attributen; geen full-re-render.

- **Security:**
  - **XSS-regel:** nooit `innerHTML` met user-strings (string-literals, variabelen, listings); altijd `textContent`.
  - Afdwinging in CI via `biome.json` (geen custom rule beschikbaar; `biome lint` wordt aangevuld met een grep-check in de workflow: `! grep -rE "\.innerHTML\s*=" src/` → faalt de build als iemand het alsnog introduceert).
  - Geen remote resources op pagina-load.
  - `.BAS`-upload: content wordt als tekst gelezen met `FileReader.readAsText` (UTF-8); geen `script`-executie.
  - CSP (optioneel, slice-doc latere slice): `default-src 'self'; script-src 'self'; style-src 'self'`.

- **Observability:**
  - `console.error` voor runtime-exceptions van de interpreter in dev-build.
  - Query `?debug=1` toont een dev-panel met laatste tokens, laatste AST-knoop, laatste runtime-state.
  - Productie-build logt niets naar de console.

- **Toegankelijkheid (minimum):**
  - Alle tekst in de REPL is tekst, niet een canvas-afbeelding, zodat screenreaders meekomen.
  - Kleurcontrast binnen TMS9918 kan laag zijn; we accepteren dit voor de MSX-weergave. UI buiten de MSX-weergave (`[STOP]`-knop, datarecorderpaneel) volgt WCAG AA-contrast.

## Weergave van getallen en tekst

- Eén centrale module `src/interpreter/numbers.ts` is de **enige** plek die een getal naar zijn PRINT-representatie vertaalt (`[BR-11]`). Zowel `PRINT`, `STR$` als de dev-panel-weergave gebruikt deze module.
- De formatter is **locale-onafhankelijk**. Nooit `Number.prototype.toLocaleString` of `Intl.NumberFormat`.
- **E-notatie:** `1E+10`-stijl met expliciet `+` of `-` bij de exponent, minimale cijfers (geen `1E+010`). Exacte drempels en afronding worden in het slice-doc van slice 1 met testvoorbeelden vastgelegd `[01-functional.md Open vragen]`.
- **Float-valkuilen:** `0.1 + 0.2 !== 0.3` wordt niet goedgemaakt met rationale-math; MSX-BASIC had vergelijkbare precisie-artefacten.
- **Strings** zijn Unicode. `CHR$`, `ASC` en `SPRITE$` vertalen tussen MSX-code en teken via `src/interpreter/charset.ts` (BR-35, ADR-0014); andere tekens in literals worden getoond zoals getypt.
- **Byte-meting (D2, D5):** altijd via `new Blob([text]).size` — dit is de officiële manier om UTF-8-bytes uit een JS-string te halen zonder handmatige encoding-tabel.

## Teststrategie

| Laag | Tool | Wat we testen |
|------|------|----------------|
| Unit | Vitest | Pure functies: lexer per token-type; parser per statement; `numbers.ts` (BR-11); `functions.ts` (BR-18); `variables.ts` (BR-3/BR-3a/BR-4); `errors.ts` (bijlage B); `palette.ts` (RGB-mapping + SCREEN 0 defaults); `bas.ts` (LF/CRLF-parsing). |
| Integration (headless) | Vitest | Interpreter end-to-end voor alle AC's uit US-001, US-002, US-003, US-005, US-010: feed broncode, injecteer `AbortSignal`, assert PRINT-output en foutmeldingen. Geen DOM nodig. |
| DOM-integration | Vitest + jsdom | US-004 (`INPUT` — synthetic keyboard events in REPL); AC-006.3 (`data-fg`/`data-bg`); cursor-positie; scroll; US-008 (datarecorderpaneel klik → LOAD; verwijderen); US-009 (`.BAS` upload/download via `FileReader`/`Blob`); AC-010.4 (Esc-break via `AbortController`). |
| Handmatig | — | Hoofdpaden per slice, vóór groen melding `[CLAUDE.md]`. |
| E2E | **Uitgesteld** (ADR-0003) | Playwright wordt in een latere slice toegevoegd wanneer real-browser-afwijkingen onderzocht moeten worden. |

**Vaste regels:**

- **Elk AC uit fase 1 krijgt minstens één test.** Bestandsnaam-conventie: `runtime.us-NNN.spec.ts` (zie Projectstructuur).
- **BR-12 quota-mock** (ADR-0003 §Gevolgen): `src/tape/storage.ts` neemt een optionele `setItem`-override mee (default: `localStorage.setItem.bind(localStorage)`). Tests injecteren een override die `QuotaExceededError` gooit en checken dat de helper `Device I/O error` propageert. De echte browser-quota-overflow blijft gedekt door de code-review (en in toekomstige Playwright-slice).
- **AC-010.19 flakiness-beheersing:** test neemt *drie* `RND(1)`-samples; assert alle drie in `[0, 1)` én minstens twee waarden zijn verschillend. Geen seeding in fase 1 (zie `01-functional.md` Open vragen).
- **Validatie volgt domeinmodel-grenzen.** Een PR die een grens aanpast, past tegelijk de validator én een grens-test aan.
- **Eén gedeelde test-fixture** in `tests/setup.ts`:
  - reset `localStorage` vóór én na elke test;
  - bouwt een verse interpreter-instance mét een eigen `AbortController`;
  - cleant `document.body` voor jsdom-tests.
- **Fixtures die bewijzen wat ze moeten bewijzen:** `LIST`-sorteer-test `[AC-002.5]` krijgt invoer die al niet gesorteerd is.
- **Case-insensitiviteit `[BR-17]`** wordt per statement minstens één keer in lowercase gedraaid (`AC-001.9` is de start).
- **Tijdsgebonden tests** (`STEP 0` `[US-003 edge]`, performance-doel) gebruiken een iteratie-teller of `Promise.race` met een harde timeout; geen bare `setTimeout`.
- **Spec-review per slice-doc** `[CLAUDE.md]`: verse subagent, geen fork; uitkomst in het slice-doc.

## Beslissingen die een ADR verdienen

- **ADR-0001 — Eigen MSX-BASIC-interpreter in TypeScript (geen WebMSX in scope).** Status: `geaccepteerd`. Zie [`decisions/0001-eigen-interpreter.md`](decisions/0001-eigen-interpreter.md).
- **ADR-0002 — TMS9918 palet-tabel + SCREEN 0/1 defaults.** Status: `geaccepteerd`. Zie [`decisions/0002-tms9918-palet.md`](decisions/0002-tms9918-palet.md). Sluit de laatste open vraag uit `00-product.md`.
- **ADR-0003 — Teststack: Vitest + jsdom in fase 1; Playwright uitgesteld.** Status: `geaccepteerd`. Zie [`decisions/0003-teststack.md`](decisions/0003-teststack.md).
- **ADR-0004 — Linter/formatter: Biome 1.x i.p.v. ESLint + Prettier.** Status: `geaccepteerd`. Zie [`decisions/0004-linter-biome.md`](decisions/0004-linter-biome.md).
- **ADR-0012 — Sprite-architectuur: één canvas, lazy pattern-lookup.** Status: `geaccepteerd` (2026-12-16). Zie [`decisions/0012-sprite-architectuur.md`](decisions/0012-sprite-architectuur.md).
- **ADR-0013 — `BEEP` via WebAudio.** Status: `geaccepteerd` (2026-12-20). Zie [`decisions/0013-geluid-webaudio.md`](decisions/0013-geluid-webaudio.md).
- **ADR-0014 — MSX-tekenset.** Status: `geaccepteerd` (2026-12-20). Zie [`decisions/0014-msx-tekenset.md`](decisions/0014-msx-tekenset.md).
- **ADR-0015 — Hervatbare run.** Status: `geaccepteerd` (2026-12-20). Zie [`decisions/0015-hervatbare-run.md`](decisions/0015-hervatbare-run.md).

## Gesloten vragen

**Fase 0-niveau:**

- **MSX-kleur-palet-definitie** → **ADR-0002** (TMS9918-tabel + SCREEN 0/1 defaults).

**Fase 2-niveau (beantwoord 2026-12-07):**

- **Teststack** → **ADR-0003** (Vitest + jsdom in fase 1; Playwright uitgesteld tot een latere slice).
- **Linter/formatter** → **ADR-0004** (Biome 1.x; één tool, snel, één config).
- **`msx-web:prefs:screen`-persistentie** → **niet persisteren in fase 1**. Elke pagina-load start op `SCREEN 0` met default-kleur (ADR-0002).
- **Node-versie** → **Node 22 LTS** (Active LTS tot okt 2027; spec-review 2026-12-07).
- **Byte- vs. tekens-eenheid** → **bytes (UTF-8) voor `.BAS`-upload en `TapeEntry.source`** via `new Blob([text]).size`; **tekens voor `Regel.source`** (volgt `[BR-1]`). Zie §Datamodel D2/D5 en §Weergave.
- **Default kleur SCREEN 0** → `COLOR 15, 4, 4` (wit op donkerblauw; ADR-0002).

## Open vragen (voor fase 3 / latere slices)

Alle fase-2-niveau-vragen zijn beantwoord via ADR-0001 t/m ADR-0004 (zie boven). Latere slice-docs leggen UX-details vast die hier niet horen; zie ook `[01-functional.md Open vragen]` voor fase-1-overloop (PRINT E-notatie-drempels, `CONT`-gedrag, `LIST`-bereik, `RND`-seed, UI-strings).

---

## Spec-review (2026-12-07)

Gereviewd door een verse general-purpose subagent, op basis van `CLAUDE.md`, `00-product.md`, `01-functional.md`, dit document (concept-versie vóór deze verwerking) en de vier ADRs. Advies: `fix-eerst`.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | Gefabriceerde "Fase 0"-quotes in Stack-tabel | Sectie *Vooraf afgesproken (dialoog 2026-12-07)* toegevoegd; Stack-tabel-rijen verwijzen naar `[Dialoog 2026-12-07]` i.p.v. verzonnen quotes; browser-versies expliciet als eigen fase-2-keuze. |
| B2 | Node 20 LTS reeds in maintenance-fase | **Node 22 LTS** gekozen (Active LTS tot okt 2027). Opgenomen onder Gesloten vragen. |
| B3 | `TapeEntry.source` bytes/tekens/KB-inconsistentie | Eenheid-discipline onder TypeScript-types: *bytes (UTF-8) voor `.BAS`-upload + `TapeEntry.source`*, *tekens voor `Regel.source`*. D2/D5 in `localStorage`-schema vermelden `new Blob([text]).size`. |
| B4 | `ScreenMode` fout BR-anker | `[Scherm, AC-006.4, AC-006.9]` i.p.v. `[BR-16, Scherm]`. |
| B5 | Break-mechanisme architectuur onbepaald | Subsectie *Break-protocol* toegevoegd: interpreter neemt `AbortSignal`; UI houdt `AbortController`; yield-loop checkt `signal.aborted`. `currentLine` in runtime-state voor `Break in <regelnummer>`. |
| B6 | Quota-mock niet in teststrategie | §Teststrategie noemt BR-12-mock expliciet; `storage.ts` neemt injecteerbare `setItem`-override; `localStorage`-schema regel D3 verwijst daar impliciet naar via "Storage werpt QuotaExceededError". |
| B7 | Afdwinging-kolom mixte twee regels | `localStorage`-schema gesplitst in een keys-tabel + een aparte *Regels en hun afdwinging*-tabel (D1–D5). Elk regel heeft één mechanisme. |
| B8 | `TapeEntry.size` afleidbare state | `size`-veld geschrapt uit `TapeEntry`; expliciet gemarkeerd als afleide (`getSize(entry) = new Blob([entry.source]).size`). UI haalt het via die helper (`[AC-008.1]`). |
| B9 | Palet-default "border/achtergrond-default" niet gespecificeerd | ADR-0002 uitgebreid met **SCREEN 0 default** `COLOR 15, 4, 4` (wit op donkerblauw) en **SCREEN 1 default** idem. Opgenomen onder Gesloten vragen. |
| K1 | Fase-anker ontbreekt op Node/CI/Hosting | *Vooraf afgesproken* + motivatie "eigen fase-2-keuze" toegevoegd. |
| K2 | Performance-doel zonder referentie-hardware | Doel gesplitst: lokale `vitest bench` ≤ 2 s, CI ≤ 5 s. |
| K3 | XSS-regel alleen in code-review | §Security noemt expliciet grep-check in CI-workflow (`! grep -rE "\.innerHTML\s*=" src/`). |
| K4 | `requestAnimationFrame` yield-strategie vaag | §Performance: yield via `queueMicrotask`; rAF alleen voor cosmetische cursor-knipper. |
| K5 | AC-010.19 flakiness | AC-010.19 herzien in `01-functional.md` (3 samples, minstens 2 verschillend); §Teststrategie bevestigt. |
| K6 | INPUT-AC's niet gealloceerd | §Teststrategie wijst US-004 expliciet toe aan DOM-integration (synthetic keyboard events). |
| K7 | ADR-0001 "fase 1–6" i.p.v. "slices" | ADR-0001 bijgewerkt. |
| K8 | ADR-0004 non-default Biome-regels zonder reden | ADR-0004 bijgewerkt (regels geschrapt). |
| K9 | Palet-vraag nog open in `00-product.md` | 00-product.md bijgewerkt (verplaatst naar Gesloten vragen). |
| K10 | Palet-open-punt in `01-functional.md` | 01-functional.md bijgewerkt (verplaatst naar Gesloten vragen). |
| K11 | `lastProgramName` corrupt/leeg | D4 toegevoegd: fallback `"UNTITLED"` bij ongeldig/leeg. |
| K12 | Geen afspraak over `package-lock.json` / reproducible builds | §Dependencies: lockfile in repo, CI gebruikt `npm ci`. |
