# ADR-0005 — Scheduler + runtime-contract voor programmamodus

- **Status:** geaccepteerd
- **Datum:** 2026-12-09

> **Correctie 2026-12-20** (gevonden bij de spec-review van slice 12): het gebouwde contract is `runtime.runProgram(signal, options)` zonder programma-argument, de yield gaat via `setTimeout(0)` (een `queueMicrotask` liet Esc niet door, zie `02-technical.md`), en `run('RUN')` geeft `{kind: 'async'}` in plaats van `null`. Het besluit zelf (optie 1) staat. ADR-0015 voegt een `resume`-optie toe.

## Context

Slice 3 (`specs/slices/03-programmamodus.md`) introduceert programmamodus met `RUN`, die een oneindige lus kan opleveren (`GOTO`-cyclus, `STEP 0`) en dus asynchroon moet draaien met een break-protocol via `AbortSignal` (BR-13). Slice 2 heeft `runtime.run(line): RunResult | null` als sync API — 187 tests leunen daarop.

Vraag: hoe koppelen we het nieuwe async RUN-pad aan het bestaande sync contract zonder de bestaande tests te breken?

## Overwogen opties

1. **Nieuw `runProgram(signal)` + `onOutput(cb)` callback.** `run(line)` blijft 100 % sync. Een aparte `async runtime.runProgram(program, signal, opts): Promise<void>` doet programmamodus; incrementele output loopt via een geregistreerde `onOutput`-callback. UI maakt bij `RUN` een `AbortController` en luistert via de callback.
2. **`run(line)` levert extra kind `run` terug: `{kind: 'run', promise, abort}`.** Kompakter signatuur, maar vermengt sync- en async-paden in één return-type en verplicht iedere caller zichtbaar met `switch (r.kind)` om te gaan — ook degenen die alleen slice-1/2-gedrag gebruiken.
3. **`run(line)` globaal `async` maken.** Clean op papier, maar breekt alle 187 bestaande tests die `const r = runtime.run('PRINT 2+2'); expect(r.text).toBe(…)` sync aflezen. Grote migratie, veel regressie-risico.

## Beslissing

**Optie 1 (nieuw `runProgram(signal)` + `onOutput(cb)` callback).**

Publiek contract van `runtime`:

```ts
interface Runtime {
  // Bestaand, slice 1/2 — ongewijzigd:
  run(line: string): RunResult | null;
  runWithTrace(line: string): RunTrace;
  variables: Variables;

  // Nieuw, slice 3:
  runProgram(
    program: Program,
    signal: AbortSignal,
    options?: { stepsPerYield?: number },
  ): Promise<void>;
  onOutput(cb: (text: string, kind: 'out' | 'err') => void): () => void;
}
```

Gedrag:

- `run('PRINT 2+2')` blijft sync `RunResult`.
- `run('RUN')` geeft `null` terug. De UI-layer (terminal.ts) weet dat RUN async is, pakt de Program-store, maakt een `AbortController`, en roept `runtime.runProgram(program, controller.signal)` aan.
- De `onOutput`-callback wordt aangeroepen voor **elke** PRINT-regel en elke error/Break-regel tijdens `runProgram`. UI append aan `#output`.
- Yield in `runProgram`: elke `stepsPerYield` statements (default 1000) via `await new Promise(r => queueMicrotask(r))`. `stepsPerYield` is overridable voor tests (bv. 1 voor deterministische break-tests) en voor `?steps=N`-URL-param.

## Gevolgen

- Bestaande slice-1/2-tests ongewijzigd groen.
- Nieuwe slice-3-tests gebruiken `runProgram` + stub-`onOutput` om output te verzamelen, wat test-isolatie makkelijker maakt dan DOM-gebaseerde output-checks.
- Een UI zonder DOM (hypothetisch, CLI-port) blijft mogelijk omdat `runProgram` niet DOM-afhankelijk is — strookt met ADR-0001 (interpreter DOM-vrij).
- Prijs: twee uitgangen voor output (sync return-value in direct mode, async callback in programmamodus). Dat is expliciet een trade-off: één unified pad zou alle tests breken.
- Latere `INPUT`-slice (slice 4, US-004) kan eenvoudig een analoge `onInputRequest(cb)` toevoegen; het patroon is herbruikbaar.

## Niet-gekozen alternatieven revisiteren

Mocht een latere slice de sync-direct-mode-API willen heroverwegen (bijvoorbeeld om alle output via één callback te laten lopen), dan is dat een opvolgende ADR waard. Voor slice 3 is backwards compat dominant.
