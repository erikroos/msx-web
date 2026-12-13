# Slice 6d — INPUT-scheidingsteken `;` vs `,`

> **Status: concept-r2** (2026-12-13). Spec-review verwerkt (4 blockers, allemaal mechanisch; zie onderaan). Wacht op user-akkoord vóór bouw.

## Doel

MSX-trouw INPUT-prompt-gedrag: `INPUT "p";var` werkt (voegt `? ` toe aan prompt), `INPUT "p",var` werkt (geen auto-`? `), beide varianten parsen, en de prompt die op het scherm verschijnt klopt met wat een echte MSX1 doet.

Niet in 6d: nieuwe INPUT-features (meerdere prompts, meerdere regels, LINE INPUT, INPUT #).

## Stories die hierin landen

- **US-004 bijgewerkt** — AC-004.2 wordt verduidelijkt + opgesplitst; AC-004.6 nieuw voor de `;`-variant met auto-`? `.
- Bestaande AC-004.1, AC-004.3 ongewijzigd.

## Gevonden tijdens FF-check van 6c (2026-12-13)

Gebruiker zag in oude MSX1-listings de vorm `INPUT "Naam? ";N$` met puntkomma. De parser accepteert nu alleen `INPUT "..",var` en de runtime voegt altijd `? ` toe, dus:

- `INPUT "Naam? ";N$` → **Syntax error** (bug A).
- `INPUT "Naam? ",N$` → prompt op scherm `Naam? ? ` (bug B: dubbele `? `).

De bestaande test (`tests/interpreter/runtime.us-004.spec.ts` AC-004.2) valideert alleen de PRINT-uitvoer na afloop, niet de prompt-tekst. Daardoor bleef bug B onzichtbaar (een geval van "slaagt om de verkeerde reden", zie CLAUDE.md § Review).

## Acceptance criteria

- [ ] **AC-004.2 (herzien)** — Given `10 INPUT "NAAM? ", N$` / `20 PRINT "HI " + N$`, when `RUN` + gebruiker typt `ANN` + Enter, then verschijnt op het scherm EERST exact `NAAM? ` als prompt (géén extra `?`), DAARNA de echo van wat de gebruiker typte op dezelfde regel, DAARNA op een nieuwe regel `HI ANN`. **Expliciet:** de prompt-string eindigt exact zoals de programmeur hem typte; bij `,` is er GEEN auto-`? `-toevoeging.
- [ ] **AC-004.6 (nieuw)** — Given `10 INPUT "NAAM";N$` / `20 PRINT "HI " + N$`, when `RUN` + gebruiker typt `ANN` + Enter, then verschijnt eerst exact `NAAM? ` als prompt (de runtime voegt `? ` toe omdat `;` gebruikt werd), daarna de echo, daarna `HI ANN`. Zo ook `INPUT "Naam? ";N$` → prompt `Naam? ? ` (programmeur die zelf al `? ` typte krijgt 'm dubbel; MSX-authentiek).
- [ ] **AC-004.7 (nieuw)** — `INPUT A` (zonder prompt-string) blijft werken: prompt = `? `. (Bevestiging ongewijzigd gedrag, tegen regressie.)

## Edges

- **Edge US-004c** — `INPUT ;N$` (puntkomma als eerste token, zonder prompt-string): **Syntax error** op MSX1 ([verificatie nodig door geïnteresseerde, zie aanname 4]). Impl: huidige parser zou ook falen (eerste token is OP, geen IDENT in ieder geval niet-STRING pad). Geen aparte test nodig; bestaand pad werpt syntax error.
- **Edge US-004d** — `INPUT "prompt"N$` (geen scheider): nog steeds **Syntax error**. Geregeld door de huidige guard (check op `OP ','` of nu ook `OP ';'`; iets anders → throw).
- **Edge US-004e** — `INPUT "prompt";A,B` (puntkomma na string, komma's tussen vars): prompt met auto-`? `, meerdere vars; OK. `INPUT "prompt",A,B` idem maar zonder auto-`? `.
- **Edge US-004f** — `INPUT "prompt";` zonder vars: huidige parser throwt syntax error omdat `vars.length === 0`. Ongewijzigd.

## Aannames

1. **AST-wijziging**: `InputStmt` krijgt een extra veld `promptSeparator: ',' | ';' | null` (null als er geen prompt-string is). Runtime kiest op basis hiervan of auto-`? ` wordt toegevoegd.
2. **Serializer**: `LIST` toont het originele scheidingsteken terug (`INPUT "p";N$` blijft `INPUT "p";N$` na LIST; `INPUT "p",N$` blijft `,`). Belangrijk voor roundtrip-trouw bij SAVE/LOAD.
3. **Runtime-regel voor prompt** — vervangt [`runtime.ts:149`](src/interpreter/runtime.ts:149):
   - `promptString === null` → prompt = `? ` (ongewijzigd, AC-004.7).
   - `promptString !== null && promptSeparator === ';'` → prompt = `promptString + '? '`.
   - `promptString !== null && promptSeparator === ','` → prompt = `promptString` (geen auto-`? `).
4. **`INPUT ;N$` zonder prompt-string** — MSX1-gedrag onduidelijk; onze keuze: Syntax error, consistent met huidig gedrag. Als iemand dit echt wil fixen, aparte slice.
5. **Testen van de PROMPT-tekst, niet alleen de output.** De bestaande AC-004.2-test ving bug B niet. Nieuwe tests asserteren de prompt-string die runtime aan `InputController.request({prompt, ...})` meegeeft. Mechanisme: **tracking-InputController-stub** (keuze per B3-review): een variant van `makeTestInputController` die elke `req.prompt` opslaat in een array. Zuiver contract-niveau, geen afhankelijkheid van UI-grid. Runtime emit prompt bewust NIET naar `out` (comment regel 151–153 van runtime.ts); UI-echo (`src/ui/input.ts:30`) is een apart pad en blijft buiten deze slice.

## Niet in scope

- Trailing `;` bij PRINT (`PRINT "x";` → geen newline) — aparte feature.
- LINE INPUT, INPUT$-functie, INPUT # (band-INPUT).
- Case waarin BOTH `?` in prompt EN `;` gebruikt is (dat werkt gewoon: `Naam? ? `, zie AC-004.6 tweede zin).

## Technische aanpak (hoofdlijnen)

- **Parser** [`src/interpreter/parser.ts` parseInput](src/interpreter/parser.ts:304): na STRING-token accepteer `,` OF `;`, bewaar welke in AST-node. Niets anders aanpassen.
- **AST** [`src/interpreter/parser.ts` InputStmt](src/interpreter/parser.ts:63): voeg `promptSeparator: ',' | ';' | null` toe.
- **Runtime-interface** [`src/interpreter/runtime.ts:81`](src/interpreter/runtime.ts:81): `runInput`-signatuur wordt `(promptString, promptSeparator, vars, signal)`. (B2.)
- **Runtime** [`runtime.ts:149`](src/interpreter/runtime.ts:149): pas prompt-berekening aan per aanname 3.
- **Runtime-comment** [`runtime.ts:151-153`](src/interpreter/runtime.ts:151): verouderd sinds slice 5b ("UI toont hem als REPL-prefix"); wordt bijgewerkt tot: "Prompt wordt NIET als output geëmit — de UI schrijft hem direct naar het grid (zie `src/ui/input.ts:30`)." (B4.)
- **Scheduler** [`src/interpreter/scheduler.ts:346`](src/interpreter/scheduler.ts:346): geef `stmt.promptSeparator` mee aan de nieuwe `runInput`-signatuur. (B2.)
- **Serializer** [`src/interpreter/serializer.ts`]: INPUT-case bijwerken om het bewaarde scheidingsteken terug te schrijven.
- **Nieuwe/aangepaste tests** — zie Test-plan.

## Test-plan

**Nieuwe tracking-InputController-stub** (nieuw helper of inline in `runtime.us-004.spec.ts`): wrapper rond `makeTestInputController` die elke `req.prompt` in een `prompts: string[]` array opslaat. Nieuwe runtime-tests asserteren op `prompts`, niet op `out`.

**Nieuwe/bijgewerkte unit-tests:**
- `tests/interpreter/runtime.us-004.spec.ts`:
  - AC-004.2 (herzien): `INPUT "NAAM? ", N$` → `prompts[0] === 'NAAM? '` (ENKEL `?`, geen dubbel).
  - AC-004.6 (nieuw): `INPUT "NAAM";N$` → `prompts[0] === 'NAAM? '` (auto-`? ` toegevoegd).
  - AC-004.6 edge: `INPUT "Naam? ";N$` → `prompts[0] === 'Naam? ? '` (letterlijk dubbel, MSX-authentiek).
  - AC-004.7 (nieuw): `INPUT A` → `prompts[0] === '? '`.
- `tests/interpreter/parser.input-data.spec.ts` (B1): de 4 bestaande `expect(s).toEqual({ kind: 'Input', ... })`-asserts (regels 23/32/41/50) krijgen allemaal `promptSeparator: ',' | ';' | null` erbij. Dit maakt ze meteen regressie-ankers voor de parser-wijziging; nieuwe parser-test erbij: `10 INPUT "p";N$` → `promptSeparator: ';'`.
- `tests/interpreter/serializer.spec.ts` (nieuw): roundtrip `10 INPUT "p";N$` → tokenize → parse → stringify = originele regel; idem met `,`.

**Handmatige browser-check:**
- Typ `10 INPUT "NAAM? ";N$` + `20 PRINT "HI " + N$` + `RUN` + `ANN` → scherm toont `NAAM? ? ANN` dan `HI ANN`.
- Typ `10 INPUT "NAAM? ",N$` + `20 PRINT "HI " + N$` + `RUN` + `ANN` → scherm toont `NAAM? ANN` (ÉÉN `?`) dan `HI ANN`.
- LIST na beide → originele scheidingstekens terug.

Geschatte omvang: ~5 nieuwe/aangepaste tests; geen bestaande tests breken behalve AC-004.2-test die VERRIJKT wordt (en nu correct detecteert wat 'ie beweert).

## Spec-wijzigingen (fase-1)

- **`specs/01-functional.md` AC-004.2** — Herformuleren per AC hierboven (prompt exact zoals getypt bij `,`).
- **`specs/01-functional.md`** — Nieuw **AC-004.6** voor `;`-variant.
- **`specs/01-functional.md`** — Nieuw **AC-004.7** voor "geen prompt-string" (ankertest).
- **`specs/01-functional.md` regel 129 + 132** — "INPUT-prompt-emitter: `? ` of `NAME? `" uitbreiden: `NAME? ` is de default bij `;`, terwijl `NAME` (zonder `? `) ook kan bij `,`.

## Review-ronde

- Spec-reviewer (fresh subagent, 2026-12-13 — concept-r1 → r2): 4 blockers, allemaal mechanisch.

| Blocker | Besluit | Verwerkt in |
| :--- | :--- | :--- |
| B1 — Aanname 1 breekt 4 parser-tests, niet genoemd in test-plan | 4 asserts krijgen `promptSeparator` erbij; dienen als regressie-ankers | §Test-plan |
| B2 — `runInput`-signatuur + scheduler-aanroep moeten ook mee | Signatuur `(promptString, promptSeparator, vars, signal)` + scheduler.ts:346 aanpassen | §Technische aanpak |
| B3 — Prompt-emit asserteren in `out` kan niet (runtime emit 'm niet) | Keuze: tracking-InputController-stub die `req.prompt` vastlegt | Aanname 5, §Test-plan |
| B4 — Comment runtime.ts:150–153 verouderd sinds 5b | Meteen bijwerken in dezelfde commit | §Technische aanpak |

**Niet-blokkerende observaties** (geaccepteerd zoals voorgesteld):
- AC-004.6 dubbel-`?` klopt met MS-BASIC-dialecten.
- Edge US-004c/d: huidige parser werpt al Syntax error; één 1-regel-assert als regressie-anker mag, maar is niet verplicht.
- AC-004.1/4.3: geen regressie-risico.

**Conclusie reviewer:** bouwklaar na deze 4 fixes; geen conceptuele scope-uitbreiding.
