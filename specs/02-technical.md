# Technische spec — msx-web

> **Fase 2.** Gate = elke tech-keuze is herleidbaar naar een eis uit fase 1.
> **Status:** concept (2026-12-07). Op akkoord + spec-review → `geaccepteerd`.

Verwijzingen tussen `[haakjes]` zijn naar fase 1 (`01-functional.md`, BR/AC/US) of fase 0 (`00-product.md`).

## Stack

| Onderdeel | Keuze | Motivatie |
|-----------|-------|-----------|
| Taal (app) | **TypeScript 5.6+**, strict mode | `[Fase 0 scope]` eist "eigen MSX-BASIC-interpreter in TypeScript". Strict mode voorkomt silent type-conversies die MSX-BASIC's eigen type-strictheid (`[BR-4]`) zouden maskeren. Zie ADR-0001. |
| Runtime (app) | Browser (Chrome ≥ 110, Firefox ≥ 110, Safari ≥ 16) | `[Fase 0 Aannames]`: "recente Chrome, Firefox, Safari; geen polyfill-jacht". |
| Runtime (dev/build) | **Node.js 20 LTS** | LTS-support tot april 2026; draait Vite en Vitest native. |
| Build-tool | **Vite 6.x** | `[Fase 0 scope]`: "Vite + TypeScript + Vanilla DOM"; snelle dev-server, statische build. |
| UI-framework | **Geen** — Vanilla DOM + Canvas | `[Fase 0]`: expliciete keuze tegen React/Astro. Canvas pas vanaf latere slice (grafiek); tekstmodus `[US-006]` via DOM met `data-fg`/`data-bg` attributen `[AC-006.3]`. |
| State/opslag | **`localStorage`** (geen DB) | `[BR-12]` en `[Band]` in domeinmodel; app is client-side-only. |
| Tests (unit + integration) | **Vitest 2.x + jsdom 25.x** | Vitest is de native Vite-companion; jsdom biedt `localStorage` `[BR-12]`, DOM-attribuut-inspectie `[AC-006.3, AC-008.*]` en `KeyboardEvent` `[BR-13, AC-010.4]`. Zie ADR-0003. |
| Tests (E2E) | *(voorgesteld: Playwright in latere slice; nog niet in fase 1)* | Vereist pas wanneer we real-browser-afwijkingen moeten valideren (Esc-handling per browser, `localStorage` quota-behavior). ADR-0003 beslist. |
| Linter + formatter | *(voorgesteld: Biome 1.9+; zie ADR-0004)* | Eén tool voor lint + format; snel; minder config dan ESLint + Prettier. |
| CI | **GitHub Actions** | Standaard-koppel met GitHub Pages. |
| Hosting | **GitHub Pages** (statisch) | `[Fase 0]`: "statisch, hostbaar als statische site". Geen runtime-dependencies op de hosting. |

**Niet gekozen (expliciet):**

- **Geen WebAssembly MSX-core** in deze fase — `[Fase 0 Out of scope]` + ADR-0001.
- **Geen framework** (React/Vue/Svelte) — `[Fase 0]`.
- **Geen remote telemetry**, geen externe analytics — `[Fase 0]`.
- **Geen i18n-library** — `[Fase 0]`.

## Datamodel

Er is geen database. Alle persistente state zit in `localStorage`.

### `localStorage`-schema

In de kolom *Afdwinging* staat **V** (validator in de code) of **Storage** (browser-API). Een V-regel zonder validatie betekent dat foute waarden het storage-pad bereiken; dit wordt per rij genoemd.

| Key | Waarde | Toelichting | Afdwinging |
|-----|--------|-------------|-----------|
| `msx-web:tape:<NAAM>` | JSON van `TapeEntry` | Eén entry per bewaard programma. `<NAAM>` is 1–6 tekens `[A-Z0-9_]` `[BR-12, Band]`. | **V** (SAVE-parser matcht `^[A-Z0-9_]{1,6}$`); **Storage** (`localStorage.setItem` werpt `QuotaExceededError` → `Device I/O error`). |
| `msx-web:prefs:screen` | JSON `{ mode: 0\|1, color: { fg, bg, border } }` | Laatste gebruikte SCREEN-mode en COLOR-settings; optioneel in fase 1, wordt per slice besloten of dit persisteert. | **V** alleen (shape-check op read). |
| `msx-web:prefs:lastProgramName` | string of leeg | Laatste `SAVE`-naam; gebruikt bij `.BAS`-download-filename (`[Band]`). | **V** (zelfde patroon als `<NAAM>`). |

### TypeScript-types (normatief)

```ts
type TapeEntry = {
  source: string;     // 0..65_536 bytes (max .BAS-upload, [Band])
  savedAt: string;    // ISO 8601 UTC
  size: number;       // bytes van source (UTF-8)
};

type ProgramLine = {
  line: number;       // 0..65529 [BR-1]
  source: string;     // 0..255 tekens [Regel]
};

type ScreenCell = {
  char: number;       // 0..255 [Scherm]
  fg: number;         // 0..15
  bg: number;         // 0..15
};

type ScreenMode = 0 | 1;  // [BR-16, Scherm]; andere modes → Illegal function call [AC-006.9]
```

### Runtime-state (in-memory, geen opslag)

| Veld | Type | Grens | Herkomst |
|------|------|-------|----------|
| `variables` | `Map<string, number \| string>` | geen max; wist bij `NEW` en bij start van `RUN` | `[BR-15, BR-16]` |
| `dataPointer` | `number` (index in DATA-lijst) | reset bij `NEW`/`RUN`/`RESTORE` | `[BR-10, BR-15, BR-16]` |
| `forStack` | array van FOR-frames | max 16 | `[FOR-stack, BR-8]` |
| `gosubStack` | array van return-posities | max 16 | `[GOSUB-stack, BR-9]` |
| `cursor` | `{ col: 1..width, row: 1..24 }` | mode-afhankelijk | `[Cursor, AC-006.5–.7]` |

**Validatie:** éénmaal in de parser (BR-3, BR-11, BR-18). Runtime vertrouwt daarop; dubbele checks worden vermeden (lessen uit `recepten-app`). Uitzondering: `localStorage.setItem` wordt `try`-gewrapped omdat de storage-grens buiten de validator ligt (`[BR-12]`).

## Projectstructuur

```
msx-web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── biome.json                     # (indien ADR-0004 = Biome)
├── .github/workflows/deploy.yml
├── specs/                         # (reeds aanwezig)
├── src/
│   ├── main.ts                    # entry: bootstraps UI + REPL
│   ├── style.css
│   ├── interpreter/
│   │   ├── index.ts               # publiek API: parse, run, step
│   │   ├── lexer.ts               # tokeniser; case-insensitief [BR-17]
│   │   ├── parser.ts              # recursive-descent; case-insensitief
│   │   ├── ast.ts                 # AST-node types
│   │   ├── runtime.ts             # evaluator + state; break-handling [BR-13]
│   │   ├── numbers.ts             # PRINT-formattering [BR-11]
│   │   ├── functions.ts           # BR-18 (INT, ABS, SGN, SQR, RND + strings)
│   │   ├── errors.ts              # foutmeldingen uit bijlage B
│   │   └── types.ts               # TapeEntry, ProgramLine, enz.
│   ├── screen/
│   │   ├── screen.ts              # tekst-grid, cursor, scroll, CLS/LOCATE/COLOR
│   │   └── palette.ts             # TMS9918 RGB-tabel (ADR-0002)
│   ├── tape/
│   │   ├── storage.ts             # localStorage-backend (setItem/getItem, QuotaError → Device I/O)
│   │   └── bas.ts                 # .BAS import/export (LF/CRLF, trailing \n)
│   └── ui/
│       ├── terminal.ts            # REPL: toetsenbord-input, Esc-break, history
│       ├── library.ts             # bibliotheekpaneel [US-008]
│       └── stopButton.ts          # [STOP]-UI [BR-13]
└── tests/
    ├── interpreter/
    │   ├── lexer.spec.ts
    │   ├── parser.spec.ts
    │   ├── numbers.spec.ts
    │   ├── functions.spec.ts
    │   ├── runtime.us-001.spec.ts  # één bestand per user story
    │   ├── runtime.us-002.spec.ts
    │   └── …
    ├── screen/
    │   └── screen.spec.ts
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
- `src/interpreter/` kent niets van de DOM; alleen de `screen/` en `ui/` lagen raken de DOM aan. Dit maakt de interpreter headless-testbaar met `vitest` zonder jsdom.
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
| `@biomejs/biome` | ^1.9 | Lint + format (indien ADR-0004 = Biome) |

**Browser-API's** die de app gebruikt (geen polyfills):

- `localStorage` + `QuotaExceededError` `[BR-12]`.
- `File` + `FileReader` (upload `.BAS`) `[US-009]`.
- `Blob` + `URL.createObjectURL` (download `.BAS`) `[AC-009.2]`.
- `KeyboardEvent.key` (Esc, Enter, karakter-invoer) `[BR-13, REPL]`.
- `requestAnimationFrame` (eventuele cursor-knipper; niet normatief).
- `CustomEvent` voor interne event-bus tussen interpreter en UI (break-signaal).

Geen `eval` of `new Function()`; de interpreter voert BASIC uit via de eigen AST.

## Niet-functionele eisen

- **Hosting:**
  - Statisch via **GitHub Pages**, workflow `.github/workflows/deploy.yml` die bij push naar `main` `vite build` draait en `dist/` publisht naar de Pages-environment (official `actions/deploy-pages@v4`).
  - URL: `https://<user>.github.io/msx-web/` (project-pages, subpath).
  - Vite `base: './'` zodat asset-paths relatief zijn en GitHub Pages' subpath werkt.
  - Geen auth, geen cookies, geen externe scripts, geen CORS-afhankelijkheden.
  - Geen `.env`-secrets: alle logica is client-side en niet-vertrouwelijk.

- **Performance:**
  - Doel (niet AC): `FOR I = 1 TO 10000 : PRINT I : NEXT` draait binnen 2 s op een moderne laptop.
  - Een lopende `RUN` mag de UI niet langer dan **100 ms** blokkeren zonder een yield-punt. De interpreter voegt een yield in bij elke 1000ste statement of bij elke `PRINT`-wrap, afhankelijk van wat eerst komt. Dit maakt Esc-break `[BR-13]` responsief.
  - Scherm-render per cel via DOM-attributen; geen full-re-render.

- **Security:**
  - **XSS-regel:** nooit `innerHTML` met user-strings (string-literals, variabelen, listings); altijd `textContent`. Reviewers controleren deze regel bij elke code-review.
  - Geen remote resources geladen op pagina-load.
  - `.BAS`-upload: content wordt als tekst gelezen met `FileReader.readAsText` (UTF-8); geen `script`-executie.
  - CSP (optioneel, slice-doc latere slice): `default-src 'self'; script-src 'self'; style-src 'self'`.

- **Observability:**
  - `console.error` voor runtime-exceptions van de interpreter in dev-build.
  - Query `?debug=1` toont een dev-panel met laatste tokens, laatste AST-knoop, laatste runtime-state (handig voor slice-tests).
  - Productie-build logt niets naar de console.

- **Toegankelijkheid (minimum):**
  - Alle tekst in de REPL is tekst, niet een canvas-afbeelding, zodat screenreaders meekomen.
  - Kleurcontrast volgens TMS9918 kan laag zijn (donkere kleuren op donkere achtergrond); we accepteren dit als onderdeel van de MSX-ervaring, maar de `[STOP]`-knop en de bibliotheek-UI buiten de MSX-weergave volgen WCAG AA-contrast.

## Weergave van getallen en tekst

- Eén centrale module `src/interpreter/numbers.ts` is de **enige** plek die een getal naar zijn PRINT-representatie vertaalt, zodat `[BR-11]` niet op twee plekken gereconstrueerd kan worden. Zowel `PRINT`, `STR$` als de dev-panel-weergave gebruikt deze module.
- De formatter is **locale-onafhankelijk**. Nooit `Number.prototype.toLocaleString` of `Intl.NumberFormat`.
- **E-notatie:** `1E+10`-stijl met expliciet `+` of `-` bij de exponent, minimale cijfers (geen `1E+010`). Exacte drempels en afronding worden in het slice-doc van slice 1 met testvoorbeelden vastgelegd `[Open vragen 01-functional.md]`.
- **Float-valkuilen:** `0.1 + 0.2 !== 0.3` wordt niet goedgemaakt met rationale-math; MSX-BASIC had vergelijkbare precisie-artefacten. Slice-doc slice 1 noemt expliciet welke PRINT-outputs we níét garanderen.
- **Strings** zijn UTF-8 in de bron; alleen ASCII in literals is binnen scope `[Fase 1 Edge cases]`. Niet-ASCII in een literal is toegestaan maar niet gegarandeerd correct in alle screen-cellen (de screen-cel heeft char 0–255).

## Teststrategie

| Laag | Tool | Wat we testen |
|------|------|----------------|
| Unit | Vitest | Pure functies: lexer per token-type; parser per statement; `numbers.ts` (BR-11); `functions.ts` (BR-18); `errors.ts` (bijlage B); `palette.ts` (RGB-mapping). |
| Integration (headless) | Vitest | Interpreter end-to-end voor elk AC uit fase 1: feed broncode, assert PRINT-output en foutmeldingen. Geen DOM nodig. |
| DOM-integration | Vitest + jsdom | Scherm-grid-update met `data-fg`/`data-bg` `[AC-006.3]`; cursor-positie; scroll; bibliotheekpaneel klik → LOAD `[AC-008.2]`; verwijderen `[AC-008.3]`; .BAS upload/download `[US-009]`; Esc-break `[AC-010.4]`. |
| Handmatig | — | Hoofdpaden per slice, vóór groen melding `[CLAUDE.md]`. |
| E2E | *(voorgesteld voor latere slice; zie ADR-0003)* | Chrome/Firefox/Safari real-browser-check. |

**Vaste regels:**

- **Elk AC uit fase 1 krijgt minstens één test.** Bestandsnaam-conventie: `runtime.us-NNN.spec.ts` (zie Projectstructuur).
- **Validatie volgt domeinmodel-grenzen.** Een PR die een grens aanpast, past tegelijk de validator én een grens-test aan.
- **Eén gedeelde test-fixture** in `tests/setup.ts`:
  - reset `localStorage` vóór én na elke test;
  - bouwt een verse interpreter-instance;
  - cleant `document.body` voor jsdom-tests.
- **Fixtures die bewijzen wat ze moeten bewijzen:** bijv. `LIST`-sorteer-test `[AC-002.5]` krijgt invoer die al niet gesorteerd is.
- **Case-insensitiviteit `[BR-17]`** wordt per statement minstens één keer in lowercase gedraaid (`AC-001.9` is de start; `print`, `for`, `goto` enz. in volgende slice-specs).
- **Tijdsgebonden tests** (STEP 0 `[US-003 edge]`, performance-doel) gebruiken een iteratie-teller of `Promise.race` met een harde timeout; geen bare `setTimeout`.
- **Spec-review per slice-doc** `[CLAUDE.md]`: verse subagent, geen fork; uitkomst in het slice-doc.

## Beslissingen die een ADR verdienen

- **ADR-0001 — Eigen MSX-BASIC-interpreter in TypeScript (geen WebMSX in scope).** Status: `geaccepteerd`. Zie [`decisions/0001-eigen-interpreter.md`](decisions/0001-eigen-interpreter.md).
- **ADR-0002 — TMS9918 palet-tabel (RGB-waarden kleurnummer 0–15).** Status: `geaccepteerd`. Zie [`decisions/0002-tms9918-palet.md`](decisions/0002-tms9918-palet.md). Sluit de laatste open vraag uit `00-product.md`.
- **ADR-0003 — Teststack: Vitest + jsdom in fase 1; Playwright-additie uitgesteld.** Status: **`voorgesteld`** — vraagt akkoord van de gebruiker. Zie Open vragen hieronder.
- **ADR-0004 — Linter/formatter: Biome 1.x i.p.v. ESLint + Prettier.** Status: **`voorgesteld`** — vraagt akkoord. Zie Open vragen.

## Gesloten vragen

Fase-0-vraag "MSX-kleur-palet-definitie" is beantwoord met **ADR-0002** (TMS9918-tabel overgenomen uit publieke documentatie). De sectie *Open vragen* in `00-product.md` kan bij akkoord op deze fase 2 worden leeggemaakt / verwezen naar ADR-0002.

## Open vragen (vraagt akkoord gebruiker vóór fase 3)

1. **Teststack (ADR-0003):** starten we met Vitest + jsdom en voegen we Playwright pas toe in een latere slice (minder tooling nu, risico dat we browser-specifieke bugs laat zien), of nemen we Playwright nu al mee (meer dekking, meer setup-werk)?
2. **Linter/formatter (ADR-0004):** Biome (één tool, snel, één config) of ESLint + Prettier (klassiek, meer plugins/docs beschikbaar)?
3. **`msx-web:prefs:screen`-persistentie:** wil je dat SCREEN-mode en COLOR-instellingen tussen sessies bewaard blijven, of elke sessie opnieuw op SCREEN 0 standaard-kleur starten? Fase 1 zegt hier niets over; voorstel = niet persisteren in fase 1 (eenvoud), eventueel in latere slice.
