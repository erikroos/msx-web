# Slice 6a — Datarecorder: BASIC-commando's + localStorage

> **Status: opgeleverd** (2026-12-13). Spec-review verwerkt (zie review-tabel onderaan); gebruikers-akkoord op concept-r2 ontvangen; TDD + handmatige browser-check gedaan.
>
> Eerste helft van slice 6 (datarecorder). Levert de BASIC-kant van de virtuele cassette: `SAVE`, `LOAD`, `CSAVE`, `CLOAD` als MSX-commando's + BR-15-compliance-fix voor `NEW` + localStorage-opslag + naam-validatie. **Geen UI-paneel en geen `.BAS`-import/export**: die zitten in 6b.
>
> Verwijzingen `[tussen haakjes]` naar fase 1 (`01-functional.md`), fase 2 (`02-technical.md`) en ADR's.

## Doel

Na slice 6a kan de gebruiker in de REPL van msx-web een programma intikken en met `SAVE "CAS:DEMO"` wegschrijven naar localStorage, met `NEW` het actieve programma én alle runtime-state wissen (BR-15), en met `LOAD "CAS:DEMO"` het programma weer terugzetten. `CSAVE`/`CLOAD` werken als aliassen, en namen zonder `CAS:`-prefix worden stilzwijgend als cassette gezien (AC-007.7). Een `LOAD` van een niet-bestaande naam of een `SAVE` met een ongeldige naam levert een MSX-stijl foutmelding (`Device I/O error` / `Illegal function call`). Alles DOM-vrij tot in de runtime-laag; één dunne storage-adapter raakt de browser (zie ADR-0008).

**UI blijft onveranderd in 6a**: geen paneel, geen upload-knop, alleen de REPL. Slice 6b bouwt daarop.

## Stories die hierin landen

- **US-007 (volledig)** — Datarecorder: SAVE/LOAD via BASIC. AC-007.1 t/m AC-007.7.
- **Bijvangst: AC-NEW-tape** — nieuwe test die bevestigt dat `NEW` bewaarde band-entries niet aanraakt. BR-15-compliance-"fix" bleek bij verificatie niet nodig: FOR- en GOSUB-stacks zijn lokaal in `scheduler.ts:runProgram` (bestaan niet tussen RUNs); DATA-pointer wordt bij elke RUN gereset (`scheduler.ts:44`, "DATA-pointer reset bij elke RUN"). NEW's huidige `program.clear() + variables.clear()` dekt daarmee alle observeerbare BR-15-scenarios. Dit was een misser in de spec-review-redenering van concept-r1→r2 (zie review-tabel).
- **US-008 niet in deze slice** (bibliotheekpaneel-UI → slice 6b).
- **US-009 niet in deze slice** (`.BAS`-import/export → slice 6b).

## Acceptance criteria

(Alle uit fase 1 US-007. AC-002.4 en AC-002.6 voor NEW zijn al gedekt; nieuwe AC-NEW-stack voor de BR-15-fix.)

- [x] **AC-007.1** — Programma `10 PRINT "A"` + `SAVE "CAS:DEMO"` + Enter → `Ok` op volgende regel; localStorage-entry `msx-web:tape:DEMO` bestaat met JSON `{source, savedAt}` (zonder `size` — zie B2 + §Spec-wijzigingen `02-technical.md` D2).
- [x] **AC-007.2** — Bewaard `DEMO` + `NEW` + Enter + `LOAD "CAS:DEMO"` + Enter → `LIST` toont dezelfde regels als vóór NEW.
- [x] **AC-007.3** — `CSAVE "X"` ≡ `SAVE "CAS:X"` (ÉÉN runtime-pad, parser desugar't CSAVE → Save + alias-flag; zie B7).
- [x] **AC-007.4** — `CLOAD "X"` ≡ `LOAD "CAS:X"` (idem desugar).
- [x] **AC-007.5** — `LOAD "CAS:NOPE"` + Enter → `Device I/O error`; actief programma blijft leeg/ongewijzigd. (Fase-1-correctie op "ONBEKEND" → "NOPE", zie §Spec-wijzigingen.)
- [x] **AC-007.6** — Overschrijven: na `SAVE "CAS:DEMO"` (inhoud A), `NEW`, nieuwe inhoud B, `SAVE "CAS:DEMO"` → geen waarschuwing; `LOAD "CAS:DEMO"` levert B.
- [x] **AC-007.7** — `SAVE "DEMO"` (zonder `CAS:`) ≡ `SAVE "CAS:DEMO"`.
- [x] **AC-NEW-tape**: Given een bewaarde band-entry `DEMO` + een actief programma, when ik `NEW` + Enter typ, then is het actieve programma leeg én is `DEMO` nog op band terug te halen met `LOAD "CAS:DEMO"`.

## Edges

- **Edge US-007a** — Naam met ongeldig teken (`"CAS:my prog"`, `"CAS:a@b"`) → `Illegal function call`; niks weggeschreven; actief programma ongewijzigd.
- **Edge US-007b** — Naam langer dan 6 tekens (`"CAS:TOOLONG"`) → `Illegal function call`.
- **Edge US-007c** — Naam leeg (`"CAS:"` of `""`) → `Illegal function call`.
- **Edge US-007d** — Naam case-wisseling: `SAVE "cas:demo"` → prefix-strip is case-insensitief; de restnaam `demo` wordt uppercase-genormaliseerd tot `DEMO` vóór validatie en localStorage-key (consistent met BR-12 `[A-Z0-9_]{1,6}`).
- **Edge US-007e** — localStorage quota vol → `LocalStorageTapeStore` catcht `QuotaExceededError`, throwt `TapeQuotaError` → runtime vertaalt naar `Device I/O error`; bestaande entries blijven intact.
- **Edge US-007f** — `SAVE` zonder string-argument → `Syntax error` (parser-fout). (`SAVE` zonder argument op een echte MSX schrijft naar de laatst-opgeslagen naam; dat gedrag is in onze scope niet geïmplementeerd — bewust, zie §Niet in scope.)
- **Edge US-007g** — `LOAD` op een corrupt localStorage-entry → `Device I/O error`. Twee concrete test-paden:
  - (g1) `localStorage.setItem('msx-web:tape:X', 'niet-json!')` → `JSON.parse` throwt → `TapeCorruptError` → `Device I/O error`.
  - (g2) `localStorage.setItem('msx-web:tape:X', JSON.stringify({ source: 42 }))` → shape-check faalt (geen string) → `TapeCorruptError` → `Device I/O error`.
- **Edge US-007h (geschrapt)** — `lastProgramName`-tracking zit niet in 6a (zie B6). Verplaatst naar 6b.

## Aannames

1. **Storage-key-format**: `msx-web:tape:<NAAM>` (vast per `02-technical.md D1`). Namen altijd uppercase bij schrijven; prefix `CAS:` (case-insensitief) wordt gestript door parser-of-runtime vóór validatie.
2. **TapeEntry** (zonder `size`!): `{ source: string, savedAt: string (ISO-UTC) }` — matcht fase-2-types in `02-technical.md`. `size` wordt via `getSize(entry) = new Blob([entry.source]).size` berekend in 6b (UI-tijd).
3. **`source`-format**: dezelfde string die `Program.toSource()` of equivalent produceert — regels op volgorde van regelnummer, gescheiden door `\n`, GEEN trailing `\n` in de bewaarde string. `.BAS`-export in 6b voegt zelf trailing `\n` toe.
4. **`savedAt`**: `new Date().toISOString()` via een injecteerbare `clock()`-functie op `createRuntime({ clock })`. Default `() => new Date()`. Test-code injecteert een deterministische klok.
5. **`SAVE`/`LOAD`-parser**: statement-vorm `SAVE expr` / `LOAD expr` met `expr` een string-expressie. Prefix-strip en naam-uppercase gebeuren in de runtime, na expressie-evaluatie. Parser accepteert elke string-expr; runtime-validatie geeft `Illegal function call` bij ongeldig resultaat.
6. **`CSAVE`/`CLOAD` desugar in parser** (B7): parser-nodes `{ kind: 'Save', name: expr, alias: 'csave'|null }` en idem voor Load. Runtime heeft ÉÉN executor-pad; alias-flag alleen voor eventuele trace/debug. Zo is er geen dubbele-afdwinging-risico.
7. **LOAD-herladings-algoritme** (B3): `program.clear()` → split `source` op `\n` → voor elke regel `tokenize(line)` + `parse(line)` + `program.set(lineNumber, stmts)`. Bij parse-fail op élk regel: `program.clear()` (rollback) + throw `Device I/O error`. Atomic: óf alle regels geladen, óf geen.
8. **`NEW` blijft onveranderd** — na verificatie bleek de fix uit concept-r2 overbodig (FOR/GOSUB lokaal in scheduler; DATA-pointer wordt bij elke RUN gereset).
9. **Geen UI-events in 6a**: alle paden zijn pure interpreter + storage. Slice 6b levert de UI-koppeling.
10. **Storage-adapter als interface** (ADR-0008): `TapeStore { save(name, entry); load(name): TapeEntry; remove(name): void; }` (ZONDER `list()` — dat komt in 6b met zijn eerste consument). Default-implementatie `LocalStorageTapeStore` gebruikt `window.localStorage`; test-stub `InMemoryTapeStore`. Zie ADR-0008 voor rationale.
11. **Error-strategie**: storage-adapter throwt eigen errors (`TapeQuotaError`, `TapeCorruptError`, `TapeMissingError`). Runtime vangt die en vertaalt naar MSX-errors (`Device I/O error` of `Illegal function call`). Factory `deviceIoError()` wordt nieuw toegevoegd aan `src/interpreter/errors.ts` (B4).
12. **`NEW` schrijft niets naar localStorage**. Alleen interne state.
13. **SAVE's Ok-regel komt via slice-5c's emitOk**: `SAVE`-runtime-result is `{kind:'out', text:'', continuation:false}` (of simpelweg `null`); onOutput + CRLF + emitOk geeft het standaard `Ok`-protocol. Geen aparte "SAVED"-message. (Dit bevestigt de aanname in AC-007.1: `Ok` = de REPL-bevestiging.)
14. **`lastProgramName` zit NIET in 6a** (B6). Verplaatst naar 6b, samen met zijn eerste consument (`.BAS`-download-filename).

## Niet in scope

- Bibliotheekpaneel-UI (US-008 → slice 6b).
- `.BAS`-import/export (US-009 → slice 6b).
- `lastProgramName`-tracking en `UNTITLED.BAS`-fallback (→ slice 6b).
- `TapeStore.list()` (→ slice 6b).
- Visuele feedback over quota-limieten (→ 6b).
- `SAVE` zonder argument (echte MSX schrijft naar laatst-gebruikte naam) — `Syntax error` is onze keuze.
- `BLOAD`/`BSAVE` (binair) — buiten fase 1.
- `MERGE` — buiten fase 1.
- `getSize(entry)`-helper (gebruikt pas in 6b).

## Technische aanpak (hoofdlijnen)

- **Nieuw `src/storage/tape-store.ts`** (per ADR-0008): `TapeStore`-interface + `LocalStorageTapeStore` + `InMemoryTapeStore` + eigen error-classes (`TapeQuotaError`, `TapeCorruptError`, `TapeMissingError`).
- **Nieuw `src/interpreter/tape-ops.ts`**: `doSave(program, rawName, store, clock)`, `doLoad(rawName, store, program)`. Pure functies; gooien MSX-errors via de nieuwe `deviceIoError()`-factory.
- **Parser-uitbreiding** (`src/interpreter/parser.ts`): `SAVE`/`LOAD`/`CSAVE`/`CLOAD` als nieuwe statement-nodes (`{ kind: 'Save'|'Load', name: Expr, alias: 'csave'|'cload'|null }`). Alleen de keyword wisselt; expressie-parsing deelt.
- **Runtime-uitbreiding** (`src/interpreter/runtime.ts`):
  - `createRuntime(options?: { tapeStore?: TapeStore; clock?: () => Date })`.
  - Nieuwe cases `'Save'` / `'Load'` → delegeer naar `tape-ops`.
  - Case `'New'`: ongewijzigd (zie aanname 8).
- **Errors** (`src/interpreter/errors.ts`): nieuwe `deviceIoError()`-factory (`new MsxError('Device I/O error')`).
- **Spec-wijzigingen** (zie onderaan) worden in dezelfde commit meegenomen.

## Test-plan

**Nieuwe unit-tests:**

- `tests/storage/tape-store.spec.ts` — `InMemoryTapeStore` round-trip (save/load/remove); `LocalStorageTapeStore` round-trip tegen jsdom-localStorage; quota-pad (stub die `QuotaExceededError` throwt); corrupt-JSON-pad (g1 en g2 uit edge US-007g).
- `tests/interpreter/parser.tape.spec.ts` — parser accepteert alle 4 vormen en bouwt juiste AST (met alias-flag voor CSAVE/CLOAD); `SAVE` zonder argument → syntax error; `SAVE 42` of `SAVE A$`-vorm → accepteerd door parser (runtime-type-check doet de rest).
- `tests/interpreter/runtime.tape.spec.ts` — AC-007.1..7 + edges US-007a..g via `createRuntime({ tapeStore: new InMemoryTapeStore(), clock: () => new Date('2026-12-13T12:00:00Z') })`.
- `tests/interpreter/runtime.new.spec.ts` — AC-NEW-tape: NEW laat band-entries met rust.

**Integratie-test (UI-laag):**

- `tests/ui/terminal.tape.spec.ts` — via `mount(document)`-wrapper: round-trip `10 PRINT "A"` → `SAVE "CAS:DEMO"` → `NEW` → `LIST` (leeg) → `LOAD "CAS:DEMO"` → `LIST` (regel terug). Echte jsdom-localStorage.

Geschatte omvang: ~25 tests. Geen bestaande tests breken (NEW-executor krijgt extra resets; bestaande `AC-002.4`/`AC-002.6`-tests blijven groen).

## Spec-wijzigingen (fase-1 + fase-2)

Na gebruikers-akkoord op dit slice-doc landen in dezelfde of een voorafgaande commit:

- **`specs/01-functional.md` BR-12** — "Afdwingers: V (validator in de SAVE-parser) **én Storage** (localStorage-key)" → vervangen door "Afdwinging **V-only** (zie `02-technical.md` D1); localStorage legt dit niet op." Reden: fase 2 D1 was al V-only; BR-12 is historisch. Spec-review-les (dubbele afdwinging ≠ betrouwbaar; zie recepten-app).
- **`specs/01-functional.md` BR-15** — geen wijziging; de huidige NEW-impl is BR-15-compliant omdat FOR/GOSUB-stacks lokaal zijn in de scheduler en DATA bij elke RUN gereset wordt.
- **`specs/02-technical.md` D2** — ongewijzigd; slice-doc 6a volgt expliciet de huidige "`size` is afgeleide state"-regel.

## Review-ronde

- **Spec-review subagent** (fresh, 2026-12-13 — concept-r1 → r2): 10 blockers verwerkt.

| Blocker | Besluit | Verwerkt in |
| :--- | :--- | :--- |
| B1 — BR-28 duplicatie + regressie BR-15 | BR-28 geschrapt. BR-15-"regressie" bleek bij verificatie niet te bestaan: FOR/GOSUB-stacks lokaal in `scheduler.ts`, DATA-pointer wordt bij elke RUN gereset. NEW blijft onveranderd; wel nieuwe AC-NEW-tape die band-isolatie test. | Aanname 8, AC-NEW-tape |
| B2 — `size`-veld botst met fase 2 D2 | `size` weg uit TapeEntry; helper in 6b | Aanname 2, AC-007.1 |
| B3 — LOAD-algoritme niet gespecificeerd | Atomic reload-algoritme vastgelegd | Aanname 7 |
| B4 — `deviceIoError()`-factory ontbreekt | Expliciet in §Technische aanpak + Aanname 11 | §Technische aanpak |
| B5 — `TapeStore.list()` dead code in 6a | `list()` geschrapt uit 6a; naar 6b | Aanname 10, ADR-0008 |
| B6 — `lastProgramName` dead code in 6a | Verplaatst naar 6b | Aanname 14, Niet in scope |
| B7 — CSAVE/CLOAD dubbel-pad-risico | Desugar in parser; één runtime-executor | Aanname 6, AC-007.3/4, §Technische aanpak |
| B8 — BR-12 "V én Storage" botst met fase 2 | BR-12 wordt V-only | §Spec-wijzigingen |
| B9 — Edge US-007g niet concreet | Twee test-paden g1 + g2 benoemd | Edge US-007g |
| B10 — ADR voor TapeStore + runtime-DI | Nieuwe ADR-0008 geschreven | `specs/decisions/0008-tape-storage-adapter.md` |
