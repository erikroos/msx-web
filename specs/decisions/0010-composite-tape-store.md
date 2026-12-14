# ADR-0010 — Composite tape-store met read-only examples-laag

**Status:** geaccepteerd (2026-12-14)

**Context:** Slice 7 introduceert voorbeeld-listings (US-011) die in het bibliotheekpaneel verschijnen naast de bewaarde listings. Ze moeten klikbaar zijn als LOAD-shortcut, read-only tegen delete, en findbaar via `LOAD "CAS:HELLO"`. Hun inhoud is hard-coded in de app (geen storage).

**Alternatieven:**

- **(a) Composite met expliciete `listSections()`-methode.** `TapeStore.list()` blijft "alleen mine"; voor secties een nieuwe methode. Nadeel: stille semantiek-wijziging van `list()` t.o.v. ADR-0008, of twee codepaden in UI.
- **(b) Composite met `isExample`-flag in `TapeEntryMeta`.** Eén `list()`-codepad, voorbeelden gemarkeerd. Bestaande consumers van `TapeEntryMeta` mogen de optionele flag negeren. UI sectioneert zelf. **Gekozen.**
- **(c) Seed-in-store: voorbeelden bij eerste bezoek als gewone entries in localStorage schrijven, met een `readonly`-vlag per entry.** Nadeel: vervuilt de storage; de user kan ze weggooien of overschrijven; introduceert een migratie-vraag bij elke voorbeeld-update.
- **(d) Runtime raadpleegt beide stores apart.** Runtime moet weten van twee bronnen; LOAD-pad wordt complexer. Nadeel: lekt ontwerp-detail de interpreter in.

**Besluit:** optie (b). Een `CompositeTapeStore` wraps de echte `TapeStore` + een `ExampleProgramsSource`. Runtime blijft onwetend van lagen — het ziet één `TapeStore`-interface. Panel sectioneert op basis van `isExample`.

**Bewuste beperking:** `load(name)` laat de bewaarde winnen bij name-conflict. Dit is veilig voor slice 7 (voorbeelden zijn eigen werk, immutabel per sessie), maar **sluit voor altijd een bug-fix in een voorbeeld-listing uit** zodra een gebruiker de naam ooit ge-`SAVE`'d heeft. Als dat later een probleem wordt: een `freshen`-pad introduceren, of de regel omdraaien in een nieuwe ADR.

**Gevolgen:**

- `TapeEntryMeta` krijgt optioneel veld `isExample?: boolean` (default `false`). Bestaande code blijft werken.
- `CompositeTapeStore.list()` = `[...inner.list(), ...examples.list().map(toMeta)]`. Bewaarde eerst, examples erna. UI sorteert zelf op `isExample`.
- `LOAD "CAS:HELLO"` vanuit REPL/programma: bewaarde wint. Klik op voorbeeld-rij in het panel gebruikt een **direct pad** (`examples.get` + `parseProgramLines` + `program.clear/set`) dat composite omzeilt — anders zou een voorbeeld-klik bij name-conflict de bewaarde laden (bug uit B1 van spec-review slice 7-r1→r2).
- Delete-weiger-pad voor voorbeeld-rijen zit in de UI, niet in de store. Composite's `remove(name)` delegeert naar inner; het bestaande `remove`-contract (ADR-0008) is tolerant: een onbekende naam is een stille no-op, geen error. Op een voorbeeld-only naam is `remove(name)` dus een no-op (het voorbeeld blijft via `load` vindbaar). UI voorkomt zulke calls sowieso door de delete-weigering.
