# ADR-0006 — Serializer-strategie voor `LIST`-normalisatie

- **Status:** geaccepteerd
- **Datum:** 2026-12-09

## Context

BR-17 (`01-functional.md`) eist dat `LIST` keywords en variabelenamen naar hoofdletters normaliseert, terwijl stringliterals en REM-commentaar letterlijk blijven. Slice 3 (`specs/slices/03-programmamodus.md`) voert `LIST` in.

Vraag: hoe slaan we een programmaregel op zodat zowel invoer, `LIST` als latere `SAVE` (slice 6) correct werken?

## Overwogen opties

1. **Program-store bewaart alleen Stmt[]; LIST serializt via `stringifyStmt()`.** Compact (één representatie), maar ruwe source (met originele spaties, niet-genormaliseerde tabs) is verloren.
2. **Program-store bewaart Stmt[] én originele ruwe source.** Twee representaties per regel; LIST gebruikt serializer (canonical, normalized), SAVE kan kiezen tussen beide. Meer geheugen, maar flexibeler.
3. **Program-store bewaart alleen ruwe source; LIST herparseert en serializt bij elke aanroep.** Minimaal geheugen, maar elke LIST is een parse-pass, en invalid-after-input is dubbel extra werk.

## Beslissing

**Optie 1 (Program-store bewaart alleen Stmt[]).**

Program-store API:

```ts
class Program {
  set(lineNumber: number, stmts: Stmt[]): void;
  delete(lineNumber: number): void;
  sortedLines(): number[];
  getStmts(lineNumber: number): Stmt[] | null;
  clear(): void;
}
```

- Bij `set(10, stmts)` wordt de parse-outcome opgeslagen; de originele getypte string wordt **niet** bewaard.
- `LIST` loopt door `sortedLines()`, roept `stringifyStmt(stmts)` aan per regel, en levert de canonical form.
- `SAVE` (slice 6) gebruikt dezelfde canonical form; dat garandeert portable output (dezelfde spelling van keywords, dezelfde spatiëring) ongeacht hoe de gebruiker het typte.

## Gevolgen

- **Canonical form is de bron van waarheid.** De gebruiker ziet via `LIST` nét iets anders dan wat getypt is (hoofdletters, normale spaties), maar dat is MSX-authentiek: de echte MSX-ROM deed hetzelfde via tokenisatie.
- **Geen roundtrip-loss** zolang de serializer compleet is. Dit vraagt een `serializer.spec.ts` dat voor elke AST-node de canonical form test. Een regressie in die suite zou op `LIST`-niveau direct zichtbaar worden.
- **Geen originele witespace** — zoals `PRINT   42` (drie spaties) wordt `PRINT 42` (één spatie). Niet eerder gespec'd dat we dat moeten bewaren; BR-17 spreekt ook niet over whitespace.
- **Volledig parsen bij invoer** is strikt noodzakelijk: elke `set(line, source)` moet een parse doen zodat `LIST` later niet opnieuw hoeft. Een syntactisch foute regel wordt dus bij invoer afgewezen (AC-010.3), niet pas bij `LIST` of `RUN`.
- **SAVE** (slice 6) krijgt automatisch een genormaliseerde source zonder extra werk.

## Niet-gekozen alternatieven revisiteren

Als in een latere slice formatting-opties nodig blijken (bijvoorbeeld `LIST` dat inspringing behoudt voor FOR/NEXT), kan optie 2 heroverwogen worden met een opvolgende ADR. Voor fase 1 is canonical-only voldoende.
