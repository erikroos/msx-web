## ADR-0008 — Storage-adapter voor cassette-entries (TapeStore-interface + runtime-DI)

- **Status:** geaccepteerd (2026-12-13, gebruikers-akkoord op slice-doc 6a concept-r2 + optie 3)
- **Datum:** 2026-12-13

## Context

Slice 6a introduceert `SAVE`/`LOAD`/`CSAVE`/`CLOAD` als BASIC-commando's die een programma naar `localStorage` schrijven en terughalen. Twee dingen moeten we architecturaal beslissen:

1. Raakt de interpreter direct `window.localStorage` aan, of via een laagje?
2. Hoe testen we fouten die `localStorage` throwt (quota-vol, corrupt JSON), gegeven dat jsdom's `localStorage` dat niet op commando doet?

De interpreter is tot nu toe DOM-vrij (ADR-0001) en scheduler/runtime hebben een eigen `ScreenApi`-interface zodat de kern geen DOM kent. De SAVE/LOAD-commando's zouden hierin passen als ze dezelfde patroon volgen.

Drie realistische kandidaten:

1. **Directe localStorage-import.** `src/interpreter/tape-ops.ts` roept `window.localStorage.setItem/getItem` direct aan.
2. **Factory-functie.** `createRuntime({ storage: () => window.localStorage })` — runtime krijgt een ophaalpunt, kiest zelf wat te doen.
3. **TapeStore-interface + runtime-DI.** `TapeStore { save, load, remove }`-interface in `src/storage/tape-store.ts`. `LocalStorageTapeStore` is de productie-impl; `InMemoryTapeStore` een stub voor tests. Runtime krijgt een `TapeStore` via `createRuntime({ tapeStore })`.

## Overwogen opties

### Optie 1 — Directe localStorage-import

**Voordelen:**
- Minste code; geen interface, geen DI, geen stub.

**Nadelen:**
- Interpreter raakt `window` direct aan. Breekt ADR-0001-geest (DOM-/browser-API-vrij).
- Quota-vol niet realistisch testbaar in jsdom (geen native 5-10 MB-limiet). Mock-strategie vereist `vi.spyOn(Storage.prototype, 'setItem')` — fragiel, global side-effect per test.
- Corrupt-JSON-pad (edge US-007g) vereist directe localStorage-modificatie in tests → makkelijk opgaanlopen met andere test-state.

### Optie 2 — Factory-functie

**Voordelen:**
- Interpreter zelf hoeft `window` niet te kennen; krijgt storage via injectie.
- Minder abstractie dan een eigen interface.

**Nadelen:**
- Runtime moet dan intern nog steeds `localStorage.getItem/setItem`-calls doen op het geleverde object. Quota-tests vereisen alsnog een `Storage`-mock.
- Corrupt-JSON-pad onveranderd fragiel.
- Signatuur van storage-object is impliciet (`Storage`-type) — minder duidelijk welke operaties de tape-code nodig heeft; het maakt refactor naar bijv. IndexedDB (ooit) moeilijker.

### Optie 3 — TapeStore-interface + runtime-DI (**voorkeur**)

**Voordelen:**
- Interpreter blijft DOM-vrij (ADR-0001-conform).
- Quota-fout, corrupt-JSON en missing-entry triviaal testbaar: `InMemoryTapeStore` met opt-in `throwOnSave`, `corruptEntry`-vlaggen, of een `ThrowingStub`.
- Eén interface = één contract voor de runtime; latere IndexedDB- of file-system-impl drop-in-vervangbaar.
- Past bij het bestaande `ScreenApi`-patroon (slice 5a); interpreter-tests zijn al gewend aan geïnjecteerde adapters.
- Fase-2 D1/D3 (V-only afdwinging + quota-storage-pad) wordt natuurlijk afgedekt: `LocalStorageTapeStore` catch't `QuotaExceededError` en gooit een eigen `TapeQuotaError`; de runtime-laag vertaalt die naar `Device I/O error`.

**Nadelen:**
- Een extra interface + bestand. Marginaal meer code dan optie 1-2.
- `InMemoryTapeStore` is strict genomen extra test-infrastructuur; iemand moet 'm actueel houden als het schema verandert.

## Beslissing

**Optie 3** — `TapeStore`-interface + runtime-DI.

Rationale:
- Past bij de rest van de codebase (ScreenApi, InputController zijn vergelijkbare interfaces).
- Dekt alle edges (quota, corrupt JSON, missing) met testbare stubs zonder Vi-spies.
- Houdt ADR-0001-isolatie intact.

## Gevolgen

### Code-impact

- Nieuw bestand `src/storage/tape-store.ts`:
  - `interface TapeStore { save(name, entry): void; load(name): TapeEntry; remove(name): void; }` (geen `list()` in 6a — zie B5 in slice-doc; 6b breidt uit).
  - `class LocalStorageTapeStore implements TapeStore`: wrapt `window.localStorage`, catcht `QuotaExceededError` → eigen `TapeQuotaError`; `JSON.parse`-fail of ontbrekend/ongeldig-shape → eigen `TapeCorruptError`.
  - `class InMemoryTapeStore implements TapeStore`: Map-backed; configurabel om errors te throwen voor test-paden.
- `src/interpreter/runtime.ts`: `createRuntime(options?: { tapeStore?: TapeStore, clock?: () => Date })`. Default: `LocalStorageTapeStore` + `() => new Date()`.
- `src/interpreter/tape-ops.ts` (of inline in runtime): pure functies `doSave(program, name, store, clock)` en `doLoad(name, store, program)` die `TapeStore`-errors vertalen naar MSX-errors (`Device I/O error`, `Illegal function call`).

### Test-impact

- `tests/storage/tape-store.spec.ts`: round-trip tegen `InMemoryTapeStore`; quota-pad via een `ThrowingTapeStore`-decorator (`throwOnSave: 'quota'`); corrupt-JSON-pad via vooraf-geseeded `InMemoryTapeStore` met kapotte entry.
- `tests/interpreter/runtime.tape.spec.ts`: runtime-flows met `InMemoryTapeStore`-injectie; deterministisch zonder mocks op `Date` of `Storage`.
- `tests/ui/terminal.tape.spec.ts`: integratie via echte jsdom-localStorage (default-pad), one-shot round-trip.

### Beperkingen

- Geen migratie-logica voor het JSON-schema; schema-verandering = brekende verandering voor bewaarde entries. Acceptabel in fase 1 (persoonlijke opslag, geen deel-usecase).
- De runtime kan nooit "ongeldig, maar herstelbaar" state detecteren — elke parse-fail bij LOAD = complete reload-fail. Dit matcht MSX-gedrag (cassette-fout = `Device I/O error`, geen partial load).

## Relatie tot andere ADR's

- **ADR-0001** (eigen interpreter, DOM-vrij) — deze ADR verdiept het principe naar storage-laag.
- **ADR-0003** (teststack) — gebruikt de stub-strategie die daar genoemd wordt (geen real-browser E2E tot latere slice).
- **ADR-0005** (scheduler-contract) — de runtime-DI-aanpak is consistent met hoe `ScreenApi` + `InputController` daar al geïnjecteerd worden.
