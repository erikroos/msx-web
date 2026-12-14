# Slice 7 — Voorbeeld-listings + zoeken

> **Status: concept-r2** (2026-12-14). Spec-review verwerkt (6 blockers; zie tabel onderaan). Wacht op user-akkoord vóór bouw. **Dit is de laatste slice van fase 1.**

## Doel

Bij elk bezoek toont het bibliotheekpaneel minstens drie voorbeeld-listings (eigen werk, public-domain), die klikbaar zijn als LOAD-shortcut, read-only tegen delete, en samen met de bewaarde listings doorzoekbaar via een zoekveld. Daarmee is `[00-product.md In scope]` → "kleine bibliotheek met voorbeeld-listings, doorzoekbaar via het datarecorder-paneel" afgesloten, en daarmee fase 1.

## Stories die hierin landen

- **US-011 volledig** — AC-011.1 t/m AC-011.5 + 3 genoemde edges (zie [`specs/01-functional.md:337`](specs/01-functional.md:337)).

## Acceptance criteria

- [ ] **AC-011.1** — Eerste bezoek (lege localStorage): paneel toont minstens 3 voorbeeld-listings met herkenbare namen `HELLO`, `GUESS`, `COUNT`, elk visueel herkenbaar als voorbeeld (CSS-class + sectie-kopje "Voorbeelden" boven eigen listings).
- [ ] **AC-011.2** — Klik op voorbeeld-listing `HELLO` → effect identiek aan `LOAD "CAS:HELLO"` (AC-008.2) **wanneer er geen bewaarde `HELLO` bestaat**: `LIST` toont de regels, programma is in `runtime.program`, `lastProgramName` is `HELLO`. (Bij een name-conflict: zie AC-011-edge-a — herzien per B1.)
- [ ] **AC-011.3** — Zoekveld boven de lijst: typen van `he` toont alleen listings waarvan de naam `he` bevat (case-insensitief per BR-17). Geldt voor voorbeelden én bewaarde listings in één gefilterde weergave.
- [ ] **AC-011.4** — Delete-knop op voorbeeld-listing weigert verwijderen met exacte UI-tekst `"Voorbeeld-listings kun je niet verwijderen."` als feedback-regel (hergebruik `library-upload-feedback`-mechanisme uit 6c).
- [ ] **AC-011.5 (herzien, B5)** — Elke voorbeeld-listing heeft in zijn metadata `bron` en `licentie` (hier: `bron: "eigen werk"`, `licentie: "public domain"`). Paneel toont deze metadata **altijd zichtbaar** als grijze subregel onder de naam, formaat `bron · licentie` (bv. `eigen werk · public domain`). Geen toggle-knop, geen tooltip-mechanisme — scheelt open-/sluit-gedrag en is a11y-vriendelijk by default.
- [ ] **AC-011-edge-a (herzien, B1)** — Voorbeeld + bewaarde met zelfde naam (bv. gebruiker heeft eigen `HELLO`): paneel toont ze gescheiden onder respectievelijk "Voorbeelden" en "Mijn listings" (sectie-kopjes). Gedrag naar herkomst van de klik:
  - **Klik op bewaarde-rij** → `LOAD "CAS:HELLO"` via composite → bewaarde geladen.
  - **Klik op voorbeeld-rij** → **laadt het voorbeeld rechtstreeks**, bypassing composite-LOAD (dus niet de bewaarde). `lastProgramName` wordt `HELLO`.
  - **`LOAD "CAS:HELLO"` vanuit REPL of programma** → bewaarde wint (composite-prioriteit).
  Zonder voorbeeld-rechtstreeks-pad zou een klik op voorbeeld-`HELLO` onverwacht de bewaarde laden; dat was de bug die B1 opving.
- [ ] **AC-011-edge-b** — Leeg zoekveld → toont alle listings.
- [ ] **AC-011-edge-c** — Zonder voorbeeld-listings geladen (lege examples-provider): paneel toont alleen bewaarde listings zonder een aparte "Voorbeelden"-sectie (geen leeg kopje).

## Edges

- **Edge US-011d — zoeken filtert sectie leeg** — "Mijn listings" bevat niets dat matcht: toon die sectie niet (geen leeg kopje). Zelfde voor "Voorbeelden".
- **Edge US-011e — zoeken op lege resultaat** — Beide secties leeg: toon regel "Geen listings gevonden." op dezelfde plek als "Bibliotheek leeg".
- **Edge US-011f — voorbeeld-naam collideert met LOAD-pad** — Als er GEEN bewaarde `HELLO` is, `LOAD "CAS:HELLO"` moet dan de voorbeeld-`HELLO` laden. Dit is nieuw gedrag voor de runtime (zie Aanname 2).
- **Edge US-011g — SAVE over voorbeeld-naam** — `SAVE "CAS:HELLO"` schrijft naar de bewaarde tapeStore; voorbeeld-`HELLO` blijft intact in zijn read-only laag. Volgende LOAD vindt de bewaarde (edge-a-regel).

## Aannames

1. **Voorbeelden als aparte laag** — Nieuwe interface `ExampleProgramsSource` in `src/storage/examples-source.ts`:
   ```ts
   interface ExampleProgram {
     name: string;
     source: string;
     bron: string;
     licentie: string;
   }
   interface ExampleProgramsSource {
     list(): ExampleProgram[];
     get(name: string): ExampleProgram | null;
   }
   ```
   Default-implementatie `BuiltinExamplesSource` met hard-coded array van 3 listings (HELLO, GUESS, COUNT). Geen storage-interactie, geen subscribe (lijst is immutabel per sessie).
2. **Composite-adapter met isExample-flag** (herzien, B3) — `TapeEntryMeta` krijgt optioneel veld `isExample?: boolean` (default `false` zodat bestaande code ongemoeid blijft). Nieuwe `CompositeTapeStore` wraps een echte `TapeStore` (R/W) en een `ExampleProgramsSource` (R/O):
   - `load(name)`: probeer eerst R/W-store; bij `TapeMissingError`, val terug op examples; als examples ook mist → `TapeMissingError`. Bewaarde wint (AC-011-edge-a derde regel).
   - `save/remove`: alleen op R/W-store. `remove(name)` op een voorbeeld-only naam = stille no-op (consistent met het tolerante `remove`-contract uit ADR-0008). UI voorkomt zulke calls sowieso per aanname 4.
   - `list()`: concat van mine (als zelf uit R/W-store) + examples-entries (met `isExample: true`). **Eén codepad**, geen aparte `listSections()`-methode. Panel sorteert/sectioneert zelf op basis van de vlag.
   - Dit is een **bewuste uitbreiding van het TapeStore-contract**, niet een breuk: oude code die `TapeEntryMeta` consumeert kan `isExample` negeren. → **Nieuwe ADR-0010** "Composite tape-store met read-only examples-laag"; alternatieven (a) composite met `listSections()`, (b) **composite met isExample-flag in meta — gekozen**, (c) seed-in-store met readonly-flag per entry, (d) runtime raadpleegt beide stores apart.
3. **Panel-wijziging** — `library-panel.ts` krijgt een optionele `examples?: ExampleProgramsSource` parameter (gebruikt alleen voor voorbeeld-rechtstreeks-LOAD-pad per B1) en een nieuwe `program`-afhankelijkheid zodat het voorbeeld-pad `program.clear()` + per regel `program.set()` kan doen (hergebruik `parseProgramLines`). Als `examples` ontbreekt én geen meta `isExample` true heeft: huidige platte rendering, geen secties.
4. **Rij-kind als bron-of-truth** (herzien, B2) — Elke gerenderde rij draagt `data-kind="example" | "mine"` op het `<li>`-element en een module-local `rowKind`-vlag in de handler-closure. Delete-weiger en voorbeeld-rechtstreeks-LOAD baseren zich op deze vlag, NIET op een naam-lookup. Bij edge-a toont de panel twee rijen voor `HELLO`: bewaarde-rij heeft werkende delete + LOAD-naar-bewaarde; voorbeeld-rij heeft weigering + direct voorbeeld-laden.
5. **AC-011.5 UX** (vervalt — zie herziene AC-011.5 hierboven). Metadata altijd zichtbaar, geen info-icoon, geen toggle.
6. **Zoekveld** (herzien, B4) — `<input type="search" placeholder="Zoek…" aria-label="Zoek in bibliotheek">` **bovenaan het panel, buiten de refresh-scope**. Concreet: `refresh()` wist alleen een inner container (`<div id="library-list-container">`), niet het hele `#library-panel`. Zoekveld blijft in het panel-element wonen. Query bewaard in module-local `currentQuery` string. Filter-functie: `name.toUpperCase().includes(query.toUpperCase())` (BR-17 case-insensitief). Input-event triggert re-filter + re-render van de lijst-container. Zonder dit zou elke save/delete de zoekterm wissen (B4-regressie).
7. **3 voorbeeld-listings** (voorstel, allemaal "eigen werk / public domain"):
   - `HELLO` — `10 PRINT "HELLO, WORLD!"`
   - `COUNT` — `10 FOR I=1 TO 10` / `20 PRINT I` / `30 NEXT`
   - `GUESS` — raadspelletje met `INPUT`, `RND`, `IF`-vergelijking en `GOTO`. Krijgt ~10 regels. (Kan ik als eigen werk schrijven; staat los van Caviarace of ander beschermd materiaal.)
8. **Runtime-DI** — [`main.ts`](src/main.ts) wraps huidige `LocalStorageTapeStore` in een `CompositeTapeStore(real, new BuiltinExamplesSource())`; runtime krijgt de composite als `tapeStore`. Voor tests: `CompositeTapeStore(new InMemoryTapeStore(), examplesStub)`.
9. **Serializer/parser**: géén wijziging. Alleen store-laag + UI.
10. **Fase-1-afsluiting**: geen nieuwe BR's. US-011 wordt met deze slice volledig afgedekt. Na slice 7 is fase 1 compleet (gate check: alle AC's uit 01-functional.md afgevinkt + handmatig gecontroleerd).

## Niet in scope

- Configuratie-mechanisme om voorbeelden te vervangen (hard-coded array in deze slice).
- Voorbeeld-listings via upload van de gebruiker.
- Categorieën of tags boven "voorbeelden" vs "mijn listings".
- Debouncing van zoekveld (niet nodig bij ≤ 20 entries).
- Fuzzy-search (alleen substring-match).
- Keyboard-shortcut om zoekveld te focussen.
- Een vierde of latere voorbeeld-listing — beperkt tot 3 om de slice klein te houden.

## Technische aanpak (hoofdlijnen)

- **Nieuwe files:**
  - `src/storage/examples-source.ts` — `ExampleProgram`, `ExampleProgramsSource`, `BuiltinExamplesSource` (3 hard-coded entries).
  - `src/storage/composite-tape-store.ts` — `CompositeTapeStore implements TapeStore`; list() concat met `isExample`-flag.
- **TapeStore-interface uitbreiding** (B3): `TapeEntryMeta` krijgt `isExample?: boolean`. Geen breaking change (optional).
- **Nieuwe ADR:**
  - `specs/decisions/0010-composite-tape-store.md` — vier alternatieven, keuze (b) composite met `isExample`-flag. Noemt bewust de toekomstige beperking: SAVE over een voorbeeld-naam maskeert voor altijd eventuele voorbeeld-updates onder die naam.
- **Aangepaste files:**
  - `src/ui/library-panel.ts` — DOM-opbouw splitsen: `#library-panel` behoudt een persistente `<input type="search">` + `<div class="library-body">` die wel wordt herbouwd. `refresh()` wist alleen de body (B4). Rendering sorteert `list()`-entries op `isExample`-vlag in twee secties met h3-kopjes. Elke rij draagt `data-kind` en handler-closure-vlag (B2). Voorbeeld-klik gebruikt `examples.get(name)` + `parseProgramLines` + `program.clear/set` direct (B1), zonder `reader.runReplLine`. Delete-weiger-pad toont feedback-regel `"Voorbeeld-listings kun je niet verwijderen."` (hergebruik `library-upload-feedback`).
  - `src/main.ts` — `const composite = new CompositeTapeStore(real, new BuiltinExamplesSource())`; runtime + panel krijgen `composite`; panel krijgt ook `examples` + `program` + `lastProgramNameStore` voor het directe pad.
- **CSS:** sectie-kopjes `h3`-stijl, zoekveld-stijl, grijze metadata-subregel-stijl, "Geen listings gevonden"-stijl.

## Test-plan

**Nieuwe unit-tests:**
- `tests/storage/composite-tape-store.spec.ts` — load: bewaarde > examples prioriteit; load alleen in examples; load in geen van beide → TapeMissingError; save/remove delegeren alleen naar R/W; list()-platte vorm bevat alleen `mine`; listSections() splits correct; subscribe propageert vanuit R/W-store.
- `tests/storage/builtin-examples-source.spec.ts` — bevat ≥ 3 entries; HELLO, GUESS, COUNT aanwezig; elke entry heeft bron+licentie; `get("HELLO")` werkt; `get("ONBEKEND")` = null.

**Nieuwe UI-tests:**
- `tests/ui/library-panel.examples.spec.ts` — AC-011.1 (3 voorbeelden gerenderd onder "Voorbeelden"-kopje); AC-011.2 (klik op voorbeeld → runReplLine met `LOAD "CAS:HELLO"`); AC-011.4 (delete-klik op voorbeeld → feedback-regel, geen store-call); AC-011.5 (info-icoon toggelt tooltip-regel met bron+licentie); AC-011-edge-a (bewaarde + voorbeeld met zelfde naam → beide zichtbaar, LOAD-pad niet in UI-test — zit in composite-store-test).
- `tests/ui/library-panel.search.spec.ts` — AC-011.3 (typen filtert); AC-011-edge-b (leeg zoekveld = alles); AC-011-edge-c (geen voorbeelden-section toont geen kopje); edge US-011d (sectie leeg → kopje weg); edge US-011e (beide leeg → "Geen listings gevonden.").

**Nieuwe runtime-test:**
- `tests/interpreter/runtime.tape.spec.ts` — `LOAD "CAS:HELLO"` met composite-store waarin alleen examples HELLO heeft → programma geladen (AC-011.2 ↔ AC-008.2 pariteit).

**Nieuwe end-to-end UI-integratietest** (B6):
- `tests/ui/library-panel.examples.spec.ts` — scenario met BEIDE `HELLO` (bewaarde en voorbeeld):
  - Klik op bewaarde-rij → runtime.program bevat inhoud van bewaarde.
  - Klik op voorbeeld-rij → runtime.program bevat inhoud van voorbeeld (bypassing composite-LOAD, per B1).
  - Delete op bewaarde-rij → bewaarde weg uit tapeStore.
  - Delete op voorbeeld-rij → feedback-regel `"Voorbeeld-listings kun je niet verwijderen."`, voorbeeld nog aanwezig.
- Scenario voor zoekveld-persistence (B4): typ `he`, trigger een save/delete, zoekveld moet nog `he` bevatten en de lijst nog gefilterd zijn.

**Handmatige browser-check:**
- Eerste bezoek (localStorage legen): 3 voorbeelden zichtbaar, klik op HELLO → LIST toont inhoud.
- SAVE "CAS:HELLO" eigen variant → beide zichtbaar, LOAD "CAS:HELLO" laadt de eigen.
- Zoekveld: `he` toont alleen HELLO.
- Delete-poging op voorbeeld → feedback-tekst.
- Info-icoon → tooltip zichtbaar.
- FF-check door gebruiker.

Geschatte omvang: ~20 nieuwe tests; bestaande library-panel-tests moeten groen blijven (de huidige harness geeft geen `examples` door → oude pad blijft werken).

## Spec-wijzigingen

- **Geen fase-1-wijziging**: AC's zijn al in [`01-functional.md:343`](specs/01-functional.md:343) t/m 347 vastgelegd. Dit slice-doc concretiseert alleen UI-teksten en edges.
- **Nieuwe ADR-0010** in [`specs/decisions/`](specs/decisions/).
- **`03-plan.md` slice 7-rij**: status `pending` → `done (2026-12-??)` na oplevering.

## Dependency-opmerking (uit review)

- Slice 7 eist impliciet `INPUT` (slice 4) omdat `GUESS` een raadspelletje is dat gebruiker-invoer vraagt. We zitten na slice 6d, dus slice 4 is al gedekt. Geen blokkade, wel vermeldenswaardig voor toekomstige rearrangement.

## Review-ronde

- Spec-reviewer (fresh subagent, 2026-12-14 — concept-r1 → r2): 6 blockers, allemaal functioneel/UX. Keuze bij elk verwerkt:

| Blocker | Verwerkt in |
| :--- | :--- |
| B1 — Klik op voorbeeld-rij laadt per ongeluk bewaarde bij name-conflict | AC-011.2 herzien + AC-011-edge-a herzien (voorbeeld-klik direct pad, bypass composite); Aanname 3+4 |
| B2 — Delete-detectie via naam-lookup breekt bij name-conflict | Aanname 4 herzien: `data-kind` + closure-vlag per rij als bron-of-truth |
| B3 — `list()`-contract stille breuk in composite | Aanname 2 herzien: `isExample` optioneel veld in `TapeEntryMeta`; één `list()`-codepad; ADR-0010 alternatievenlijst uitgebreid |
| B4 — Zoekveld-state overleeft refresh() niet | Aanname 6 herzien: zoekveld + body-container splits; `currentQuery` module-local; filter bij re-render opnieuw toegepast |
| B5 — AC-011.5 "info-icoon of hover" botst met click-only aanname | AC-011.5 herzien: altijd-zichtbare grijze subregel, geen toggle-mechanisme |
| B6 — Edge-a LOAD-pad niet end-to-end gedekt | Test-plan uitgebreid: nieuwe UI-integratietest met beide HELLO's + zoekveld-persistence-scenario |

**Niet-blokkerende observaties:** overgenomen (ADR-0010 noemt de bewaarde-wint-toekomstige-beperking expliciet; INPUT-dependency vermeld in eigen alinea hierboven; fase-1-afsluiting na slice 7 bevestigd; auteursrecht OK; bestaande LibraryPanelOptions-signatuur blijft backward-compatible).

**Conclusie reviewer:** bouwklaar na deze 6 fixes.
