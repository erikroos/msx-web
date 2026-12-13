# Slice 6c — .BAS-import/export

> **Status: concept-r2** (2026-12-13). Spec-review verwerkt (13 blockers; zie review-tabel onderaan). Wacht op gebruikers-akkoord vóór bouw.

## Doel

Na slice 6c zitten er twee knoppen onder het bibliotheekpaneel: "**Download .BAS**" en "**Upload .BAS**". De download-knop levert een tekstbestand `<lastProgramName || 'UNTITLED'>.BAS` met de exacte `programToSource`-output van het actieve programma plus trailing `\n`. De upload-knop opent een file-picker die een `.BAS`-bestand atomic in het actieve programma inlaadt — alleen bij 100% succes, met concrete UI-foutmeldingen voor te-groot, te-lange-regel of parse-fout.

Niet in 6c: keyboard-shortcuts, drag-and-drop, bulk-download, format-conversies (zoals CP-437).

## Stories die hierin landen

- **US-009 volledig** — Import/export .BAS. AC-009.1, AC-009.2, AC-009.3, AC-009.4 (+ nieuwe AC-009.5 voor lege-file-UX, zie §Spec-wijzigingen onderaan).

## Acceptance criteria

- [ ] **AC-009.1** — Upload van `.BAS`-tekstbestand met inhoud `10 PRINT "A"\n20 PRINT "B"\n` → `LIST` toont beide regels; `RUN` werkt.
- [ ] **AC-009.2** — "Download .BAS" → bestand bevat exact `programToSource(program) + '\n'` (LF-separated, met trailing LF). Filename = `<lastProgramName || 'UNTITLED'>.BAS`.
- [ ] **AC-009.3** — Upload van `.BAS`-bestand > 65_536 bytes UTF-8 → UI toont `"Bestand te groot (maximaal 64 KB)."`; actief programma blijft ongewijzigd.
- [ ] **AC-009.4** — Upload van `.BAS`-bestand met één regel > 255 tekens (code-points) → UI toont `"Regel <N>: te lang (maximaal 255 tekens). Niets geladen."`; actief programma blijft ongewijzigd (atomic). `<N>` = 1-based bestandsregelnummer, lege regels meegeteld (zie B4).
- [ ] **AC-009.5 (NIEUW, B3)** — Upload van een leeg bestand (of één met uitsluitend whitespace/lege regels) → UI toont `"Bestand bevat geen BASIC-regels."`; actief programma blijft **onaangeroerd** (geen stilzwijgende `program.clear()`).
- [ ] **AC-download-filename-untitled** — Download zonder `lastProgramName` (NEW net gedaan, of lege initial state) → filename = `UNTITLED.BAS`.
- [ ] **AC-download-empty-click (herzien, B1)** — Download-knop is **nooit** disabled. Klik met `program.size() === 0` → feedback-regel `"Programma is leeg, niks te downloaden."`; **geen** downloaded bestand. Keuze per gebruiker (2026-12-13): on-click-check i.p.v. disabled-gate, om live-updates op REPL-typen te vermijden (anders stale knop-state).
- [ ] **AC-upload-no-line-number** — Upload van regel zonder regelnummer (`PRINT "hi"` als eerste niet-lege regel) → UI toont `"Regel <N>: ontbreekt regelnummer. Niets geladen."`.
- [ ] **AC-upload-syntax-error** — Upload van regel met parse-fout (bv. `10 ???`) → UI toont `"Regel <N>: syntax error. Niets geladen."`.
- [ ] **AC-doLoad-stricter (NIEUW, B2)** — Na `parseProgramLines`-refactor weigert `doLoad` (SLICE 6A-pad) tape-entries met een regel > 255 tekens of een regel zonder regelnummer; vertaalt beide naar `Device I/O error`. Gedragswijziging op legacy entries; expliciet gemaakt in slice 6a-tests (één nieuwe test toegevoegd).

## Edges

- **Edge US-009a — niet-tekst bestand** — Upload van binary-achtig bestand (bv. `.png`): tekst-interpretatie slaagt via `file.text()`; byte-content bepaalt het pad. Als een regel te lang is → AC-009.4-pad; als parse faalt → AC-upload-syntax-error-pad. Geen MIME-check vooraf.
- **Edge US-009b — CRLF-bestand** — Windows-line-endings: 6b-bijvangst (lexer skipt `\r` in whitespace-pad) + split op `\n` levert dezelfde regels als LF-bestand. Binnen een stringliteral bewaart de lexer `\r` wél, maar `\r` komt daar in normale .BAS-tekst niet voor (zie B8-verificatie). Automatisch gedekt.
- **Edge US-009c — leeg bestand / whitespace-only** — Zie AC-009.5: programma onaangeroerd + feedback-regel. **Niet** stilzwijgend wissen.
- **Edge US-009d — case-mix keywords** — Lexer is case-insensitief (BR-17); automatisch gedekt.
- **Edge US-009e — dubbel regelnummer** — Upload van `10 PRINT "A"\n10 PRINT "B"` → beide ge-parsed, laatste wint (`program.set(10, ...)` overschrijft). MSX-authentiek: zo werkt een bron-regel ook bij LIST+re-type. Geen fout.
- **Edge US-009f — alleen whitespace-regels** — Binnen een bestand dat óók non-lege regels bevat: whitespace-regels worden stilzwijgend overgeslagen (consistent met `doLoad` in slice 6a). Als het bestand uitsluitend whitespace heeft: zie AC-009.5.
- **Edge US-009g — download tijdens RUN** — Download-knop blijft klikbaar tijdens RUN. `programToSource` leest `program` synchroon; de scheduler muteert `program` tijdens RUN niet (alleen variables/stacks). Geen race.
- **Edge US-009h — herhaalde upload** — Tweede upload-poging wist de vorige fout-regel uit de UI vóór de nieuwe poging.
- **Edge US-009i — dezelfde upload twee keer** — Standaard-workaround: `input.value = ''` ná verwerking, zodat een tweede upload van hetzelfde bestand opnieuw triggert.

## Aannames

1. **Download-filename-logica** — `<naam>.BAS` waar `naam = lastProgramNameStore.get() || 'UNTITLED'`. Casing: naam al uppercase via 6a-normalisatie; `.BAS` altijd uppercase. Geen browser-save-dialog — standaard download-pijplijn (`a[download]` + click).
2. **Download-mechanisme** — `new Blob([text], { type: 'text/plain' })` + `URL.createObjectURL` + verborgen `<a>` + `.click()` + `URL.revokeObjectURL` in `requestAnimationFrame`.
3. **Upload-input** — Verborgen `<input type="file" accept=".bas,.BAS,text/plain">` in het paneel; "Upload .BAS"-knop triggert `input.click()`. Na verwerking: `input.value = ''` (edge US-009i).
4. **Atomic upload-pipeline (B6-refactor)** — Nieuwe helper `parseProgramLines(source): ParseLinesResult` in `src/interpreter/tape-ops.ts`:
   ```ts
   type ParsedLine = { line: number; stmts: Stmt[] };
   type ParseFailReason = 'empty' | 'tooLong' | 'noLineNumber' | 'syntaxError';
   type ParseLinesResult =
     | { ok: true; lines: ParsedLine[] }
     | { ok: false; lineNumber: number; reason: ParseFailReason };
   ```
   Zowel `doLoad` (6a) als upload-handler (6c) gebruiken deze helper. `doLoad` vertaalt elk `ok: false` → `deviceIoError()`; upload vertaalt per `reason` naar UI-tekst.
5. **Criterium voor `reason` (B5)**:
   - `empty`: alle `linesSrc` zijn leeg/whitespace. Alleen gebruikt door upload (→ AC-009.5); `doLoad` behandelt dit als "lege band" = ok met `lines: []`.
   - `tooLong`: regel passeert `[...line].length > 255`.
   - `noLineNumber`: `tokenize` + `parse` slaagt maar `result.kind !== 'ProgramLine'` **én** de regel begint niet met een digit-token (anders is 't een syntactisch-kaduuk programmaregel → `syntaxError`).
   - `syntaxError`: `tokenize` of `parse` throwt een `MsxError`, óf het resultaat is niet-`ProgramLine` én de regel begint wél met een digit (impliceert: user bedoelde een programmaregel maar tikte 'm fout).
6. **`<N>` in UI-teksten** (B4) — altijd 1-based bestandsregelnummer, **lege regels meegeteld**. Zo komt `<N>` overeen met wat een editor (VS Code, Notepad) in de linkermarge toont. De upload-handler telt daarom `source.split('\n')` zonder filtering vooraf; de parse-helper krijgt de index mee.
7. **Download-knop state (herzien, B1)** — Knop is **nooit disabled**. On-click:
   - Als `program.size() === 0` → feedback-regel + geen download.
   - Anders → Blob + anchor-click + `URL.revokeObjectURL`.
8. **UI-tekst in het Nederlands**:
   - AC-009.3: `"Bestand te groot (maximaal 64 KB)."`
   - AC-009.4: `"Regel <N>: te lang (maximaal 255 tekens). Niets geladen."`
   - AC-009.5: `"Bestand bevat geen BASIC-regels."`
   - AC-upload-no-line-number: `"Regel <N>: ontbreekt regelnummer. Niets geladen."`
   - AC-upload-syntax-error: `"Regel <N>: syntax error. Niets geladen."`
   - AC-download-empty-click: `"Programma is leeg, niks te downloaden."`
9. **File-size-meting** — `file.size` (bytes). Grens: `> 65_536` = fout; `65_536` zelf is grens-OK.
10. **Regel-lengte-meting** — code-points, `[...line].length` (BR-1 is in *tekens*).
11. **Upload-UI-feedback** — Nieuw DOM-element `<p class="library-upload-feedback" role="status">` in het paneel. Default leeg. Bij fout: tekst + CSS-class `.library-upload-feedback-error`. Verdwijnt bij elke volgende upload-click; óók bij download-click (zodat een stale upload-fout niet blijft hangen als user ondertussen typt en download).
12. **Test-infrastructuur voor download** (B10) — Vitest-harness moet `URL.createObjectURL` en `URL.revokeObjectURL` vooraf definiëren (jsdom heeft ze niet standaard). `vi.spyOn(URL, 'createObjectURL')` vangt de Blob-arg; `vi.spyOn(HTMLAnchorElement.prototype, 'click')` ving de klik; `a.download` is leesbaar als string in jsdom. Assertion-pad: `await createObjectURLSpy.mock.calls[0][0].text()` vs. verwachte string.
13. **Geen cross-slice-testdekking-overlap** — slice 6a-tests dekken `doLoad` via tape-roundtrip; slice 6c-tests dekken `parseProgramLines` direct + upload-handler-integratie. `doLoad` moet nog steeds alle 6a-tests passen na refactor — **plus** de nieuwe AC-doLoad-stricter-test (B2).
14. **Paneel-DOM-uitbreiding** — Twee knoppen + file-input + feedback-regel worden in `library-panel.ts` toegevoegd, onder de lijst. Horizontale knop-rij; feedback-regel eronder.

## Niet in scope

- Keyboard-shortcut (Ctrl+S / Ctrl+O).
- Drag-and-drop upload.
- Bulk-download (zip van alle entries).
- Format-conversie (CP-437, DOS line-endings output).
- Progress-indicator voor grote uploads (≤ 64 KB is instant).
- Download van `localStorage`-entries direct zonder LOAD.
- Confirm-modal bij download of upload.
- Runtime-subscribe/program-change-events (zou nodig zijn voor live-knop-state; niet gekozen).

## Technische aanpak (hoofdlijnen)

- **Refactor (B6)**: `parseProgramLines(source): ParseLinesResult` in `src/interpreter/tape-ops.ts`, met criterium per aanname 5. `doLoad` roept 'm aan.
- **Upload-pad in library-panel**: `parseProgramLines(text)` → bij `ok: false` UI-tekst (per `reason`), bij `ok: true` → `program.clear()` + per regel `program.set()`. Als `ok: true, lines: []` (alleen vanuit `doLoad`-pad mag dit; upload gaat via `empty`-reason).
- **Download-pad in library-panel**: on-click → `program.size() === 0` check → Blob + anchor-click + `URL.revokeObjectURL` (+ `requestAnimationFrame`).
- **DOM-uitbreiding**: knop-rij + file-input + feedback-regel in `library-panel.ts` (met `replaceChildren`/`createElement`, geen `innerHTML`; conform CI-check).
- **CSS**: knop-rij-layout + feedback-regel-stijlen (rood voor error, grijs voor info).
- **Nieuwe test voor `doLoad`-stricter (B2)**: tape-entry met `source: 'A'.repeat(256)` → `Device I/O error`.

## Test-plan

**Nieuwe unit-tests:**

- `tests/interpreter/tape-ops.parse-program-lines.spec.ts` — happy path (meerdere regels → `ok: true`); te lange regel → `reason: 'tooLong'` + juiste 1-based bestandsregelnummer (edge-case: lege regel voor de te lange, N telt 'm mee); geen regelnummer → `reason: 'noLineNumber'`; parse-fout met digit-start → `reason: 'syntaxError'`; parse-fout zonder digit-start → `reason: 'noLineNumber'`; lege source → `reason: 'empty'`; whitespace-only source → `reason: 'empty'`; whitespace-regels tussen non-lege → stilzwijgend overgeslagen in `ok: true`; CRLF-bestand → zelfde resultaat als LF.
- `tests/interpreter/runtime.tape.spec.ts` — uitgebreid met **AC-doLoad-stricter** (B2): tape-entry met een te-lange-regel-source → `Device I/O error`.

**UI/integratie-tests nieuw:**

- `tests/ui/library-panel.download.spec.ts` — AC-009.2 happy path met `lastProgramName='FOO'` → Blob-inhoud = `programToSource + '\n'`, filename = `FOO.BAS`; AC-download-filename-untitled (zonder lastProgramName); AC-download-empty-click (program leeg → feedback-regel, geen download, geen Blob aangemaakt).
- `tests/ui/library-panel.upload.spec.ts` — AC-009.1 happy path; AC-009.3 te groot; AC-009.4 te lange regel (+ test waar N correct telt bij lege regels vooraan); AC-009.5 leeg bestand (programma ongewijzigd); AC-upload-no-line-number; AC-upload-syntax-error; edge US-009e dubbel regelnummer (laatste wint); edge US-009f whitespace-regels overgeslagen tussen non-lege; edge US-009h feedback wist bij volgende upload; edge US-009i `input.value` wordt gereset na verwerking.

**Handmatige browser-check:**

- Typ programma → Download → check downloaded bestand (vermoedelijk default `~/Downloads`).
- Upload bestand terug → programma zichtbaar.
- Upload te-groot-bestand → zie foutmelding.
- Download met leeg programma → feedback-regel.
- Upload leeg bestand → feedback-regel, programma onveranderd.
- Firefox-check doet gebruiker.

Geschatte omvang: ~25 nieuwe tests; geen bestaande tests breken (behalve bewuste aanscherping van `doLoad` per AC-doLoad-stricter).

## Spec-wijzigingen (fase-1 + fase-2)

- **`specs/01-functional.md` AC-009.2** — Herformuleren: "inhoud is `programToSource(program) + '\n'` (LF-separated, met trailing LF); filename is `<lastProgramName || 'UNTITLED'>.BAS`".
- **`specs/01-functional.md` AC-009.3** — Exacte UI-tekst vastleggen: `"Bestand te groot (maximaal 64 KB)."`.
- **`specs/01-functional.md` AC-009.4** — Exacte UI-tekst `"Regel <N>: te lang (maximaal 255 tekens). Niets geladen."`; `<N>` = 1-based bestandsregelnummer (lege regels meegeteld).
- **`specs/01-functional.md`** — **NIEUW AC-009.5** voor lege-file-UX: `"Bestand bevat geen BASIC-regels."` + programma onaangeroerd.
- **`specs/02-technical.md`** — Geen wijziging.

## Review-ronde

- **Spec-review subagent** (fresh, 2026-12-13 — concept-r1 → r2): 13 blockers.

| Blocker | Besluit | Verwerkt in |
| :--- | :--- | :--- |
| B1 — Download-knop stale state | Knop nooit disabled; on-click-check met feedback-regel (user-keuze) | AC-download-empty-click, Aanname 7 |
| B2 — doLoad wordt strikter | Expliciet gemaakt; nieuwe test AC-doLoad-stricter in 6a-tests | AC-doLoad-stricter, §Technische aanpak, Test-plan |
| B3 — Lege file destructief | Programma onaangeroerd + feedback-regel (nieuw AC-009.5) | AC-009.5, Edge US-009c, §Spec-wijzigingen |
| B4 — `<N>` dubbelzinnig | 1-based bestandsregelnummer, lege regels meegeteld | Aanname 6, AC-009.4, Fase-1-update |
| B5 — noLineNumber vs syntaxError onscherp | Concreet criterium (digit-start-regel) | Aanname 5 |
| B6 — `programToSource + '\n'` testbaar | Bevestigd; roundtrip met AC-009.1 | AC-009.2 |
| B7 — Geen ADR-trigger | Akkoord; ontwerpnotitie in slice-doc volstaat | — |
| B8 — CRLF-in-string non-issue | Geverifieerd; geen edge nodig | Edge US-009b (verduidelijkt) |
| B9 — `file.size` vs code-points asymmetrie coherent | Akkoord | — |
| B10 — jsdom-mock voor URL.createObjectURL | Expliciet in test-plan | Aanname 12, Test-plan |
| B11 — Dubbele afdwinging via helper correct | Akkoord; parse-pad is enig | §Technische aanpak |
| B12 — `input.value = ''` werkt in jsdom | Akkoord; opnemen in test | Edge US-009i, Test-plan |
| B13 — Scope-balans OK | Akkoord | — |
