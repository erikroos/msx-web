# Slice 6b — Bibliotheekpaneel (UI)

> **Status: opgeleverd** (2026-12-13). Spec-review verwerkt; gebruikers-akkoord op concept-r2 + ADR-0009 ontvangen; TDD + handmatige browser-check gedaan. 596 tests groen. Scope versmald van "US-008 + US-009" naar alleen **US-008 + `lastProgramName`-infrastructuur + CRLF-bijvangst in lexer** per gebruikers-akkoord (B4). `.BAS`-import/export staat in slice 6c (stub).

## Doel

Na slice 6b zit er naast het MSX-scherm een paneel ("Bibliotheek") met de bewaarde band-entries. Elk item toont naam + datum + grootte-in-bytes. Een klik laadt het programma (effect identiek aan `LOAD "CAS:NAAM"` incl. foutpaden); een verwijder-knop wist de entry na bevestiging. Het paneel refresht live bij SAVE/LOAD/NEW in de REPL via een subscribe-model op de TapeStore.

Dit slice legt ook de `lastProgramName`-infrastructuur neer (storage-adapter + runtime-tracking + reset-bij-NEW) zodat slice 6c meteen de `.BAS`-download-filename erop kan aansluiten.

**Niet in 6b:** `.BAS`-import en -export (→ 6c).

## Stories die hierin landen

- **US-008 volledig** — Bibliotheekpaneel (UI). AC-008.1, AC-008.2, AC-008.3.
- **Infrastructuur voor US-009** — `LastProgramNameStore` + runtime-tracking + NEW-reset. Geen AC van US-009 wordt in 6b afgedekt; alleen de hooks waar 6c op leunt.

## Acceptance criteria

- [x] **AC-008.1** — Met minstens één bewaard programma → paneel toont lijst met naam + datum + grootte-in-bytes per item.
- [x] **AC-008.2** — Klik op lijstitem `DEMO` → runtime laadt het programma (effect identiek aan `LOAD "CAS:DEMO"`); in de REPL verschijnt `LOAD "CAS:DEMO"` + `Ok` (of `Device I/O error` + `Ok` bij foutpad). Verifieerbaar via terminal-grid-inhoud én runtime-program-state.
- [x] **AC-008.3** — Klik op verwijder-icoon + bevestigen → entry verdwijnt uit paneel én uit `localStorage`; daarna is `LOAD "CAS:DEMO"` een `Device I/O error`.
- [x] **AC-last-program-name-save** — Na succesvolle `SAVE "CAS:FOO"` → `lastProgramNameStore.get() === 'FOO'`.
- [x] **AC-last-program-name-load** — Na succesvolle `LOAD "CAS:FOO"` → `lastProgramNameStore.get() === 'FOO'`.
- [x] **AC-last-program-name-new** — Na `NEW` → `lastProgramNameStore.get() === ''` (BR-15-geest: NEW wist runtime-state, inclusief deze; B9).
- [x] **AC-subscribe-save** — SAVE in de REPL triggert `tapeStore`-listeners → paneel refresht met de nieuwe entry zonder user-actie.
- [x] **AC-list-corrupt** — Corrupte `localStorage`-entry (geknoei via devtools) in `list()` → `{ name, savedAt: '', size: 0, corrupt: true }`; paneel toont de entry met een waarschuwingsmarkering; klik erop → `Device I/O error` via `LOAD`-pad.

## Edges

- **Edge US-008a** — Leeg paneel: korte tekst "Bibliotheek leeg". Geen knoppen, geen crash.
- **Edge US-008b** — Corrupte entry (zie AC-list-corrupt): waarschuwings-marker; grootte-cel toont `?`; klik laadt niet, toont `Device I/O error` in de REPL.
- **Edge US-008c** — Delete-knop vereist expliciete `window.confirm()`; annuleren = niks doet.
- **Edge US-008d** — Lange naam (6 tekens) + datum: monospace-grid blijft leesbaar.
- **Edge US-008e** — Na `SAVE`/`NEW`/`LOAD` in REPL: paneel refresht automatisch via subscribe.
- **Edge US-008f** — Klik op entry die net in een andere tab is gewist (race): `doLoad` geeft `Device I/O error`; paneel heeft (tegen die tijd) nog de stale entry zichtbaar tot de volgende refresh — acceptabel, geen cross-tab-sync in scope.

## Aannames

1. **UI-layout** — paneel **onder** het scherm (volle breedte van `#layout`), zodat het scherm zijn eigen natuurlijke MSX-breedte behoudt. *Correctie na opleverings-feedback 2026-12-13*: oorspronkelijk stond het rechts naast het scherm (CSS-grid 2-koloms), maar dat comprimeerde het scherm bij schermen onder ~1000 px. Nu een verticale flex-kolom; `#library-panel` heeft `max-width: 80ch` zodat het paneel niet buitensporig breed wordt. *Tweede correctie na feedback 2026-12-21* (alleen opmaak, geen acceptance criteria of gedrag): de kolom onder het smalle scherm liet op brede vensters veel leegte rechts en maakte de pagina lang. Nu responsief: vanaf een venster van 62 rem (ca. 992 px) staat het paneel **rechts naast** het scherm (CSS-grid; de scherm-kolom is minimaal 28 rem, dus het scherm wordt nooit onder zijn natuurlijke breedte samengedrukt, de oorzaak van de eerste correctie), en op smallere vensters staat het paneel **onder** het scherm zoals voorheen. De lijst is een raster met kolommen van minstens 15 rem (op smal vaak twee kolommen, in de zijbalk één), de zijbalk blijft in beeld (`sticky`) en scrolt zelf als de lijst langer is dan het venster. Het geheel staat gecentreerd.
2. **Paneel is DOM-mounted bij page-load** (zoals terminal); geen collapse-knop.
3. **Panel-LOAD-mechanisme: optie B** per ADR-0009 (helper `terminal.loadFromPanel(name)` die REPL-echo + `doLoad` + `emitOk` combineert). Dit garandeert AC-008.2 "inclusief foutpaden" (B2 uit review).
4. **TapeStore-uitbreiding** (per ADR-0009):
   - Nieuwe interface-methodes: `list(): TapeEntryMeta[]` en `subscribe(listener): () => void`.
   - `TapeEntryMeta = { name: string, savedAt: string, size: number, corrupt: boolean }`.
   - `list()` loopt eigen tolerant pad (per-key JSON-parse in try/catch), niet via `load()` — zo komen corrupte entries wél in de lijst zonder throw (B10).
   - `notify()` wordt intern aangeroepen in `save`/`remove`; beide implementaties.
5. **LastProgramNameStore** (per ADR-0009): nieuwe adapter met `get(): string` + `set(name: string): void`. `LocalStorage`-impl + in-memory stub. **Geen** subscribe (download-knop in 6c leest on-demand bij klik; B5). Lees-validatie faalt (ongeldig of ontbrekend) → `""`; 6c zet `"UNTITLED"`-fallback bij download-filename.
6. **Runtime-integratie**:
   - `createRuntime(options)` accepteert `lastProgramNameStore?`.
   - `doSave`/`doLoad` roepen `store.set(name)` aan ná succes (dus niet bij `Illegal function call` of `Device I/O error`).
   - `NEW`-executor roept `store.set('')` aan (B9 — `lastProgramName`-reset).
7. **Lijst-sortering** — alfabetisch op naam oplopend; voorspelbaar en reconstruirbaar.
8. **Grootte-weergave** — in bytes (`123 B`, `1234 B`). Geen KB-conversie onder 65_536 bytes.
9. **Datum-weergave** — lokaal (`toLocaleString('nl-NL')`); `localStorage`-waarde blijft ISO-UTC.
10. **Verwijder-bevestiging** — native `window.confirm()`; prompt: `Weet je zeker dat je '<NAAM>' van de band wilt verwijderen?`.
11. **Observability-model** — alleen `TapeStore.subscribe()`, geen `LastProgramNameStore.subscribe()` (B5).
12. **DOM-structuur** — `<aside id="library-panel" aria-label="Bibliotheek">` met `<ul>` + items; vanilla, geen framework (ADR-0004).
13. **Testbaarheid** — `window.confirm` gestubt via `vi.spyOn`. Paneel-tests gebruiken `InMemoryTapeStore` + `InMemoryLastProgramNameStore`. Terminal-echo-helper test via grid-inspectie.
14. **Toegankelijkheid (minimaal)** — `aria-label` op aside + delete-knoppen; keyboard: Tab-volgorde; Enter op lijstitem = laden; focus-indicator via CSS `:focus-visible`.

## Bijvangst-fix (pre-6b, eigen commit): CRLF in lexer

Spec-reviewer (B7) merkte op dat `src/interpreter/lexer.ts:84` alleen `' '` en `'\t'` als whitespace skipt; `\r` valt in de default-tak → `Syntax error`. Als latere bronnen (clipboard-paste, upload in 6c, toekomstige `MERGE`) `\r` doorgeven, breekt dat stilletjes. **Fix in de lexer**: `\r` ook skippen. Eén regel; één nieuwe test. Verwerkt in dezelfde commit of een voorafgaande; geen impact op bestaande tests.

Geen fase-1-wijziging nodig: BR-17 (case-insensitiviteit) raakt dit niet; `\r` is al nergens in de spec een token.

## Niet in scope

- `.BAS`-download (6c).
- `.BAS`-upload (6c).
- Download-filename-logica (`UNTITLED.BAS`, `.BAS`-casing): komt in 6c met zijn eerste consument.
- Mobile-responsive layout.
- Collapsible paneel.
- Drag-and-drop upload (ook 6c).
- Rename van entries vanuit paneel.
- Cross-tab live-sync.
- Confirmation-modal met eigen styling (native `confirm()` volstaat).
- Zoek-/filter-balk.

## Technische aanpak (hoofdlijnen)

- **Uitbreiding `src/storage/tape-store.ts`**:
  - `TapeEntryMeta`-type + `list()` op interface + beide implementaties (tolerant corruptie-pad per aanname 4).
  - `subscribe(listener): () => void` op interface + `notify()` intern in `save`/`remove`.
  - `getSize(entry)`-module-helper.
- **Nieuw `src/storage/last-program-name.ts`**:
  - Interface + `LocalStorage`-impl + in-memory stub + validatie bij lezen.
- **Lexer-bijvangst**: `src/interpreter/lexer.ts` skipt ook `\r`.
- **Runtime-uitbreiding** (`src/interpreter/runtime.ts` + `src/interpreter/tape-ops.ts`):
  - `createRuntime(options)` neemt `lastProgramNameStore?`.
  - `doSave`/`doLoad` zetten `lastProgramNameStore?.set(name)` ná succes.
  - `NEW`-executor zet `lastProgramNameStore?.set('')`.
- **Nieuw `src/ui/library-panel.ts`**:
  - `mountLibraryPanel(doc, { tapeStore, lastProgramNameStore, terminal })`.
  - Subscribed; refresh-render; delete-flow met confirm.
  - Lijstitem-click → `terminal.loadFromPanel(name)`.
- **Uitbreiding `src/ui/terminal.ts`**:
  - Nieuwe helper `loadFromPanel(name)`: echoed `LOAD "CAS:<NAAM>"` in de grid + `doLoad` + `emitOk` (of err + `emitOk`). Zie ADR-0009.
- **`index.html` + `src/style.css`**: `<aside id="library-panel">` naast `<main id="app">`; CSS-grid-layout voor 2-koloms; monospace-styling; MSX-blauw header.

## Test-plan

**Unit-tests nieuw:**

- `tests/storage/tape-store.list.spec.ts` — `list()` sorts alphabetically; geeft `TapeEntryMeta` per entry; tolerant pad voor corrupte key; `subscribe/notify` werkt + unsubscribe stopt updates.
- `tests/storage/last-program-name.spec.ts` — round-trip; fallback bij corrupt/leeg/ongeldig.
- `tests/interpreter/runtime.last-program-name.spec.ts` — SAVE/LOAD update store; NEW reset naar `''`.
- `tests/interpreter/lexer.crlf.spec.ts` — `\r` wordt stilzwijgend geskipt (B7-bijvangst).

**UI/integratie-tests nieuw:**

- `tests/ui/library-panel.spec.ts` — mount; lege staat; één entry render; alfabetische volgorde; subscribe-refresh na SAVE in REPL (echte runtime).
- `tests/ui/library-panel.delete.spec.ts` — delete-flow (`confirm` → yes/no); entry weg na confirm; blijft na annuleren.
- `tests/ui/library-panel.load.spec.ts` — klik op entry: AC-008.2 — scherm toont `LOAD "CAS:X"` + `Ok`, runtime-program geladen. Ook foutpad (gewist entry → `Device I/O error` op scherm).
- `tests/ui/library-panel.corrupt.spec.ts` — AC-list-corrupt: pre-seeded corrupte localStorage-entry → paneel toont waarschuwing + klik geeft `Device I/O error`.
- `tests/ui/terminal.load-from-panel.spec.ts` — helper geïsoleerd: Ok + err paden.

**Handmatige browser-check:**

- SAVE → paneel toont entry → klik → LOAD + Ok op scherm → DELETE → paneel leeg → SAVE opnieuw → paneel toont live. Firefox-check doet gebruiker.

Geschatte omvang: ~20 nieuwe tests (zonder US-009); geen bestaande tests breken.

## Spec-wijzigingen (fase-1 + fase-2)

- **`specs/02-technical.md` §TypeScript-types**: `TapeEntryMeta`-type expliciet toevoegen; `getSize(entry)`-helper-signature expliciet.
- **`specs/01-functional.md`**: geen inhoudelijke wijziging (BR-15 blijft; `lastProgramName`-reset bij NEW is geïmpliceerd maar krijgt een verwijzing in de BR-15-tekst als bijvangst).

## Review-ronde

- **Spec-review subagent** (fresh, 2026-12-13 — concept-r1 → r2): 11 blockers.

| Blocker | Besluit | Verwerkt in |
| :--- | :--- | :--- |
| B1 — Panel-LOAD A vs B open | Optie B gekozen + ADR-0009 | Aanname 3, ADR-0009 |
| B2 — AC-008.2 "foutpaden" niet afdwingbaar in B | Expliciete echo-wrapper `loadFromPanel` die error + Ok emit | Aanname 3, §Technische aanpak, `loadFromPanel`-test |
| B3 — ADR-0009 ontbreekt | Geschreven | `specs/decisions/0009-panel-load-pad.md` |
| B4 — Scope te breed (US-008 + US-009) | **Splitten**: 6b = US-008 + lastProgramName-infra; 6c = US-009 | Scope-herformulering + stub-doc 6c |
| B5 — Asymmetrisch observability-model | LastProgramName krijgt géén subscribe; on-demand read bij klik | Aanname 5+11, ADR-0009 Vraag 3 |
| B6 — Upload dupliceert doLoad | Geen upload meer in 6b; parse-helper-extractie naar 6c | Niet in scope; 6c heeft hierover een punt |
| B7 — CRLF-normalisatie hoort in lexer | Bijvangst-fix: lexer skipt ook `\r` | §Bijvangst-fix + lexer-test |
| B8 — AC-009.2 "exact LIST-output" onscherp | Naar 6c verplaatst; daar wordt geherformuleerd tot `programToSource(program) + '\n'` | Niet in scope 6b |
| B9 — lastProgramName bij NEW niet gespecificeerd | Aanname 6: `NEW` reset naar `''`; AC-last-program-name-new | Aanname 6, AC |
| B10 — `list()`-corruptie-pad onder-gespecificeerd | Aanname 4 expliciet: eigen tolerant pad; AC-list-corrupt + edge US-008b | Aanname 4, AC, Edge |
| B11 — Download-test-strategie onvoldoende | Naar 6c verplaatst; daar Blob-content-asserts via spy-vanger | Niet in scope 6b |
