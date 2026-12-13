## ADR-0009 — Panel-LOAD-pad + observability-model

- **Status:** voorgesteld (2026-12-13; wacht op gebruikers-akkoord op slice-doc 6b concept-r2 + optie B)
- **Datum:** 2026-12-13

## Context

Slice 6b bouwt een bibliotheekpaneel (US-008) naast het MSX-scherm. Elk lijstitem is klikbaar en moet "hetzelfde effect" hebben als wanneer de gebruiker `LOAD "CAS:NAAM"` in de REPL typt — inclusief het `Ok`-regelgedrag na succes en de `Device I/O error`-regel bij een gewist entry (AC-008.2).

Drie dingen moeten we architecturaal beslissen:

1. **Hoe komt de LOAD het runtime-pad in?** (A) Synthetische keypress-events door de bestaande `input-reader` pompen, of (B) `doLoad()` rechtstreeks aanroepen plus handmatig een `Ok`/`err`-regel in de terminal echoën.
2. **Hoe weet het paneel dat `localStorage` veranderde?** Een subscribe/notify-model op `TapeStore`, polling, of niets (handmatig refreshen)?
3. **Moet de `LastProgramNameStore` ook subscribe krijgen?**

Slice 6a (ADR-0008) zette het patroon al: `TapeStore` is een geïnjecteerde interface met een in-memory-stub voor tests. Dit ADR extrapoleert dat naar de UI-laag.

## Overwogen opties

### Vraag 1 — Panel-LOAD-mechanisme

**Optie A — Synthetische keypress + input-reader-roundtrip.**
- Panel-click → voor elk teken van `LOAD "CAS:X"` een `new KeyboardEvent('keydown', {key: c})` op `window` dispatchen + `Enter`.
- Voordelen: één code-pad voor alle LOAD-acties (user types vs. panel click); scherm-historie toont de ingetypte regel letterlijk; geen nieuwe exposure uit input-reader naar buiten.
- Nadelen: fragiel — synthetische `KeyboardEvent` heeft geen `isTrusted=true`, en de huidige input-reader (`src/ui/input-reader.ts`) leest `.key` + doet `preventDefault()`. Werkt vandaag toevallig, maar elke wijziging aan de input-reader (bijv. filter op `isTrusted`) breekt het paneel. Alternatief binnen A — nieuwe publieke methode `reader.submit(line: string)` die de grid vult + commit triggert — verplaatst het probleem naar de input-reader-API en duplicateert de commit-logica.

**Optie B — Directe `doLoad` + handmatige terminal-echo.**
- Panel-click → helper `loadFromPanel(name)` die:
  1. de REPL de regel `LOAD "CAS:<NAAM>"` toont alsof de user hem typte (via een nieuwe `terminal.echoCommand(line)` of een bestaande emit-route);
  2. `doLoad(name, store, program)` aanroept;
  3. bij succes `emitOk()` triggert; bij `MsxError` `onOutput(err.msxMessage, 'err')` + `emitOk()` triggert.
- Voordelen: eenvoudig, expliciet, betrouwbaar; AC-008.2 "inclusief foutpaden" is afdwingbaar met een try/catch-wrapper.
- Nadelen: splits het LOAD-pad in twee (REPL vs. panel). Als één pad niet getest wordt divergeert de echo-logica. Wordt beperkt door punt 5 uit slice-doc 6b: er komt één helper die beide paden delen, dus de wrapper die `doLoad` omringt is er maar één.

### Vraag 2 — TapeStore-observability

**Optie 1** — Geen subscribe; panel polst elke N ms of refresht alleen op expliciete user-actie. Nadeel: SAVE in de REPL update het paneel niet; verwarrend voor AC-008.1 (lijst met nieuwe entry).

**Optie 2** — `storage`-event (cross-tab-sync via `window.addEventListener('storage', ...)`). Werkt alleen cross-tab, niet same-tab. Niet in fase-2-scope.

**Optie 3** — `TapeStore.subscribe(listener): unsubscribe` met `notify()` in `save`/`remove`. Same-tab live-update, DI-conform, testbaar via de bestaande `InMemoryTapeStore`-stub.

### Vraag 3 — LastProgramNameStore-subscribe

**Optie X** — Ook subscribe. Nadeel: alleen de download-knop leest `lastProgramName`, en die leest altijd on-demand (klik → `store.get()`). Subscribe is overkill.

**Optie Y** — Geen subscribe; download-knop leest `lastProgramNameStore.get()` bij elke klik.

## Beslissing

- **Vraag 1: Optie B.** Directe `doLoad` + helper met try/catch die Ok/err-regel echoët via dezelfde `emitOk`-route als de REPL. Rationale: Optie A is fragieler dan dat hij lijkt (de input-reader-API is bewust intern; publiceren ervan kost meer dan de echo-wrapper); Optie B's dubbel-pad-risico wordt beperkt doordat `doLoad` zelf de enige bron van `MsxError` is — de wrapper doet alleen presentatie.
- **Vraag 2: Optie 3.** `TapeStore.subscribe()` + `notify()` in save/remove. Tests via in-memory-stub.
- **Vraag 3: Optie Y.** Geen subscribe op `LastProgramNameStore`; on-demand read bij download-klik.

## Gevolgen

### Code-impact (slice 6b)

- Uitbreiding `src/storage/tape-store.ts`:
  - `subscribe(listener: () => void): () => void` op interface.
  - `notify()` intern in `save`/`remove`; beide implementaties.
  - `list(): TapeEntryMeta[]` — eigen tolerant pad dat `JSON.parse`-fouten per-key opvangt en `corrupt: true` markeert in plaats van te throwen (B10 uit review).
  - `getSize(entry: TapeEntry): number` module-helper.
- Nieuw `src/storage/last-program-name.ts`:
  - `LastProgramNameStore { get(): string; set(name: string): void }` interface.
  - `LocalStorageLastProgramNameStore` + `InMemoryLastProgramNameStore`.
- Uitbreiding runtime:
  - `createRuntime(options)` neemt `lastProgramNameStore?` en `onBreak?` op.
  - `doSave`/`doLoad` roepen `lastProgramNameStore.set(name)` aan ná succes.
  - `NEW`-executor reset `lastProgramNameStore.set('')`.
- Nieuw `src/ui/library-panel.ts`:
  - `mountLibraryPanel(doc, { tapeStore, lastProgramNameStore, terminal }): LibraryPanel`.
  - Subscribed op `tapeStore`; refresht bij events.
  - Lijstitem-click → `terminal.loadFromPanel(name)`-helper die de echo-wrapper draait.
- Uitbreiding `src/ui/terminal.ts`:
  - Nieuwe helper `loadFromPanel(name: string)` die: `writeString('LOAD "CAS:' + name + '"\r\n')`-achtig stuurt, `doLoad` aanroept, bij succes `emitOk`, bij MsxError de error-regel + `emitOk`. Eén helper, ook bruikbaar vanuit toekomstige shortcuts.

### Test-impact

- `tests/storage/tape-store.spec.ts`: subscribe-notify-paden; `list()`-tolerantie bij corrupte entries.
- `tests/storage/last-program-name.spec.ts`: round-trip + fallback.
- `tests/ui/library-panel.spec.ts`: paneel-mount, klik-load (met InMemoryTapeStore), delete-flow (met `vi.spyOn(window, 'confirm')`), subscribe-refresh na SAVE in REPL.
- `tests/ui/terminal.load-from-panel.spec.ts`: Ok-echo bij succes; `Device I/O error`-echo bij missing entry — dus AC-008.2 "inclusief foutpaden" direct afgedekt.

### Beperkingen

- Cross-tab live-sync niet ondersteund in 6b (fase 2 noemt dit ook niet). User moet refreshen om wijzigingen uit een andere tab te zien.
- `TapeStore.subscribe()` werkt niet bij handmatige `localStorage.setItem` via devtools (geen `notify()`). Acceptabel.

## Relatie tot andere ADR's

- **ADR-0008** — zet het TapeStore-interface-patroon neer; dit ADR verdiept het naar UI-observability.
- **ADR-0001** — DOM-vrij interpreter-pad blijft gewaarborgd: `LastProgramNameStore` is een nieuwe adapter, geen DOM-koppeling vanuit de runtime.
