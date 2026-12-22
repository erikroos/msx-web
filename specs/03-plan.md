# Implementatie-plan — msx-web

> **Fase 3.** Gate = slice 1 is de kleinst mogelijke end-to-end feature.
> **Status:** geaccepteerd (2026-12-07). Spec-review 2026-12-07 verwerkt (zie onderaan). Slice 12 toegevoegd (2026-12-20): geaccepteerd (2026-12-20). Slice 13 en 14 toegevoegd (2026-12-21): slice 13 geaccepteerd en gebouwd; slice 14 geaccepteerd en gebouwd (2026-12-21).

Verwijzingen tussen `[haakjes]` zijn naar fase 1 (`01-functional.md`, BR/AC/US) of fase 2 (`02-technical.md`, ADRs).

Werk in **verticale slices**: elke slice levert iets dat end-to-end werkt en te testen is. Niet eerst alle lexers, dan alle runtimes — dat is horizontaal en levert pas laat iets werkends op.

## Slice-overzicht

Voor elke slice wordt per rij de volledige lijst AC's genoemd die de slice afsluit. "BR-partial" markeert een BR die meerdere slices raakt; de exacte sub-regel staat in de slice-doc.

| # | Slice | US's | BR's | AC's | Doel | Status |
|---|-------|------|------|------|------|--------|
| 1 | **Walking skeleton — REPL + minimale PRINT** | US-001 (subset) | BR-7 (direct-mode-vorm), BR-11 (**positieve-integer + string branch**, geen wrap/scroll), BR-17 (parser case-insens; `LIST`-normalisatie komt pas in slice 3) | AC-001.1, AC-001.3, AC-001.11 | Vite+TS-project draait lokaal én op GitHub Pages; REPL op scherm; `PRINT 2+2` → `` ` 4 ` ``, `PRINT "HELLO"` → `` `HELLO` ``, `PRRINT 2+2` → `` `Syntax error` ``. Volledige `numbers.ts` wordt **niet** gebouwd in slice 1; alleen de branch voor niet-negatieve gehele getallen en strings. | pending |
| 2 | **Directe modus compleet** | US-001 rest | BR-3, BR-4, BR-5, BR-6, BR-11 (overige branches: negatief, float, E-notatie), BR-18 | AC-001.2, AC-001.4–AC-001.10; AC-010.2 (direct-mode `Type mismatch`), AC-010.5–AC-010.19 | Variabelen; alle operators (`+ - * / \ MOD ^`, vergelijkingen, `AND`/`OR`/`NOT`/`XOR`); negatieven, floats, E-notatie; numerieke en string-functies; `?debug=1`-dev-panel. | pending |
| 3 | **Programmamodus + besturing + break** | US-002, US-003 | BR-1, BR-2, BR-7 (programma-vorm `in <lijn>`), BR-8, BR-9, BR-13 (Break-protocol), BR-14, BR-15, BR-16, BR-17 (`LIST`-normalisatie), BR-19 (`:`-separator) | AC-002.1–.7; AC-003.1–.9; AC-010.1, AC-010.3, AC-010.4; `DIM` en `REM` als parse-only no-ops | Regelnummer-invoer, `LIST`/`RUN`/`NEW`, `GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `END`, multi-statement regels met `:`. Esc-break en `[STOP]`-knop via `AbortSignal` (`[02-technical.md Break-protocol]`). | pending |
| 4 | **INPUT, DATA/READ/RESTORE** | US-004, US-005 | BR-10 | AC-004.1–.3; AC-005.1–.5 | Input-prompt tijdens `RUN` via INPUT-suspension-protocol (`[02-technical.md]`); `DATA`/`READ`/`RESTORE`; `?Redo from start`. | pending |
| 5 | **Scherm & kleur** | US-006 | BR-11 (**wrap + scroll**), palette (ADR-0002) | AC-006.1–.9 | 40×24 / 32×24 tekstmodus, kleurschema uit ADR-0002, cursor + scroll, `data-fg`/`data-bg` op cellen. SCREEN/COLOR gebruikt defaults `COLOR 15, 4, 4` uit ADR-0002. | pending |
| 6 | **Datarecorder — SAVE/LOAD + paneel + `.BAS`** | US-007, US-008, US-009 | BR-12 | AC-007.1–.7; AC-008.1–.4; AC-009.1–.4 | `SAVE`/`LOAD` (en `CSAVE`/`CLOAD`); datarecorderpaneel (lijst, klik = `LOAD`, verwijder); `.BAS`-upload/download; quota-mock-test uit ADR-0003. | pending |
| 7 | **Voorbeeld-listings + zoeken** | US-011 | — | AC-011.1–.5 | Voorgeladen listings (min. 3) met bron/licentie-metadata, read-only in het paneel; zoekveld; sluit `[00-product.md In scope]`-doel "doorzoekbare datarecorder" af. | done (2026-12-14) |
| 8 | **SCREEN 2 + grafische primitieven + INKEY$ + RACE-demo** | US-012, US-013, US-014 | BR-21 (uitgebreid), BR-27, BR-28 | AC-012.1-.8; AC-013.1-.3; AC-014.1-.3 | Bitmap-canvas 256x192 met `PSET`/`PRESET`/`LINE`/`CIRCLE`/`PAINT`; `INKEY$` non-blocking; mode-switch SCREEN 0↔2; voorbeeld-listing `RACE` demonstreert beide. Opent fase 1+ (grafiek+games). | done (2026-12-15) |
| 9 | **Sprites (SPRITE$ + PUT SPRITE)** | US-015 | BR-21 (uitgebreid), BR-29, BR-30, BR-31; BR-3 (nuance) | AC-015.1-.15 | 16 sprite-slots in 8×8 of 16×16; MSX L-vormige encoding; kleur 0 = transparent; lagere index = voorgrond; handmatige collision in BASIC; SCREEN-wissel reset alles. Nieuwe ADR-0012. Opent slice 11. | done (2026-12-16) |
| 10 | ~~STICK/STRIG + geluid~~ | — | — | — | Opgegaan in slice 12. `PLAY` en `SOUND` blijven buiten scope. | vervangen door slice 12 |
| 11 | *(optioneel)* **Caviarace-licht voorbeeld-listing** | n.v.t. (voorbeeld-listing) | — | — | Eigen werk / public domain, geïnspireerd op 1986-Kluwer-"Cavia Race" maar niet transcriptie. Cavia's racen naar finish, obstakels (eten) op pad, gok-systeem met saldo. Vraagt slice 9. | done (2026-12-17) |
| 12 | **Joystick, BEEP, STOP/CONT, MSX-tekens** | US-016–019 (+ US-002, US-003, US-012, US-013) | BR-13, BR-21, BR-28 (gewijzigd), BR-32–35 | AC-002.8–9; AC-003.10–11; AC-012.9; AC-013.4–5; AC-016.1–.8; AC-017.1–.8; AC-018.1–.17; AC-019.1–.7 | In vijf delen: 12-0 vier reparaties (`RUN` wist variabelen, `PRINT ;`, Enter in `INKEY$`, REPL na `SCREEN 2`), 12a `STICK`/`STRIG`, 12b `BEEP`, 12c `STOP`/`CONT`, 12d tekens 128–255. ADR-0013–0015. | done (2026-12-20) |
| 13 | **Arrays, wiskundefuncties en seedbare `RND`** | US-020–022 | BR-3, BR-15, BR-16, BR-18 (aangevuld), BR-36–38 | AC-020.1–.22; AC-021.1–.8; AC-022.1–.9 | In drie delen: 13a arrays (`DIM`, elementen, `READ`, `LIST`/`SAVE`), 13b `EXP`/`LOG`/`SIN`/`COS`/`TAN`/`ATN`, 13c `RANDOMIZE` en `RND(-x)`. Maakt programma's met veel getallen mogelijk, zoals slice 14. ADR-0016. | gedaan |
| 14 | **MSXGPT: een kleine GPT in BASIC (voorbeeld-listing)** | US-011 (AC-011.1, .2, .5); eigen criteria in het slice-doc | — | AC-S14.1–.12 ([slice-doc](slices/14-microgpt-voorbeeldlisting.md)) | Eigen werk, bandnaam `MSXGPT` (bandnamen zijn max. 6 tekens). 1 laag, 1 kop, 792 parameters, handgeschreven backprop en Adam, traint op 64 Nederlandse voornamen. Test tegen een TypeScript-referentie en tegen eindige differenties. Geen taalwijziging, geen scheduler-wijziging (meting beslist). Vraagt slice 13. Gemeten: 0,18 s per trainstap in de browser, 1000 stappen in ca. 3 minuten. | gedaan |
| 15 | **Klassieke listings: `THEN <regelnr>`, losse `DATA`, `DEFINT`, `TAB`, import van MSX-DOS-bestanden** | US-023 (nieuw) | BR-39–43 (nieuw) | AC-023.1–.28 ([slice-doc](slices/15-klassieke-listings.md)) | Zodat een klassieke listing (zoals de `MICROGPT.BAS` van een collega) zonder herschrijven laadt en draait. Draait niet via het voorbeeldenpaneel maar via upload. ADR-0017 (`DATA`-lexermodus). Vraagt slice 4, 5a, 6c, 13. | gedaan (lokaal; nog niet gepusht) |

Statussen: `pending` → `concept-slice-doc` → `in uitvoering` → `done (datum)`.

## Ritme per slice

1. **Slice-doc schrijven** (`specs/slices/NN-<naam>.md`, kopie van `TEMPLATE.md`), met aannames ter bevestiging.
2. **Spec-review door een verse subagent** (geen fork) op het slice-doc, vóór het bouwen. Bevindingen in het slice-doc.
3. **Akkoord van de gebruiker** op het doc en de aannames. Fase 1/2 bijwerken wanneer het doc daarvan afwijkt (vóór de code).
4. **Tests eerst schrijven** en rood zien; dan bouwen tot groen. Een test die meteen groen is, bewijst niets.
5. **Handmatige check** in de browser (Chrome + minstens één ander, en de Pages-deploy vanaf slice 1).
6. **Code review** (door jou, of door een review-agent met de spec in de hand); fixes gaan eerst in de spec, dan in de code.
7. **Slice-doc afronden en committen**; status → `done (datum)`.

## Volgorde & motivatie

- **Slice 1 (walking skeleton) eerst** — de spec-driven-template-les was dat de deploy-pipeline (Vite base-path, GitHub Actions, Pages-URL) vaak later alsnog bugs blootlegt; met slice 1 is dat vanaf dag één geadresseerd. Drie AC's (`AC-001.1`, `AC-001.3`, `AC-001.11`) dekken: getal-printen, string-printen, error-pad — de drie minimale paden door de interpreter die ook latere slices gebruiken. `numbers.ts` wordt **branch-gewijs** opgebouwd (slice 1: positief-integer + string; slice 2: negatief/float/E-notatie); dit voorkomt dat slice 1 impliciet een volledige formatter dwingt.
- **Slice 2 (directe modus compleet)** — rondt US-001 af; brede functie- en operator-set is dan beschikbaar wanneer programmamodus start. Hier worden E-notatie-drempels `[01-functional.md Open vragen]` scherp met testvoorbeelden.
- **Slice 3 (programmamodus + break)** — regelnummers, besturing, én Esc/`[STOP]`-break. Break hoort hier omdat vanaf slice 3 een oneindige lus kan ontstaan (`STEP 0`, `GOTO`-cyclus); zonder break is slice 3 niet handmatig testbaar. BR-17 `LIST`-normalisatie hoort ook bij slice 3 (eerste keer dat `LIST` iets toont).
- **Slice 4 (INPUT, DATA)** — scheidt interactieve input (`INPUT`) en inline data (`DATA/READ`) van pure programmamodus; `INPUT` heeft een eigen Promise-gebaseerd protocol dat beter apart dan verweven met slice 3 gaat (`[02-technical.md INPUT-suspension-protocol]`).
- **Slice 5 (scherm & kleur)** — SCREEN-wissel, palette, wrap/scroll. Pas hier heeft BR-11's wrap/scroll een 40×24-grid om tegen te testen.
- **Slice 6 (datarecorder)** — vraagt alleen dat er iets te bewaren valt (programma → slice 3). Kan daardoor **parallel** met slice 4 of 5, maar in dit plan sequentieel na 5 om testwerk niet te mengen.
- **Slice 7 (voorbeeld-listings)** — vraagt slice 6 (datarecorderpaneel bestaat); sluit `[00-product.md In scope]`-doel af. Ná slice 7 is fase 1 compleet.
- **Slice 8 (SCREEN 2 + INKEY$ + RACE-demo, 2026-12-15)** — breidt fase 0 uit met bitmap-graphics + non-blocking input. Vraagt nieuwe US-012/013/014 + BR-27/28 (verwerkt in fase 1) + ADR-0011 (canvas-renderer-backend naast text-grid-renderer). Introduceert de scheduler-wisselwerking "canvas-side-effects tijdens RUN".
- **Slice 9 (sprites, 2026-12-16)** — breidt fase 0 opnieuw uit: sprites in-scope (subset: 16 slots, 8×8/16×16, geen interrupts, geen MAG). Vraagt US-015 + BR-29/30/31 + BR-21-uitbreiding + ADR-0012 (sprite-architectuur). Hernoemt `BitmapRenderer` → `ScreenRenderer` (bitmap + sprite-pass in één RAF-flush).
- **Slice 10 (STICK/STRIG + geluid)** — vervallen; opgegaan in slice 12.
- **Slice 11 (Caviarace-licht)** — optionele voorbeeld-listing, eigen werk, geïnspireerd op (maar géén transcriptie van) de beschermde Kluwer-listing uit 1986. Vraagt slice 9.
- **Slice 12 (2026-12-20)** — eerst de reparaties (12-0), omdat `CONT` alleen te testen is als `RUN` wél wist. 12a, 12b en 12d zijn onderling onafhankelijk; 12c raakt de scheduler en komt na 12b, omdat ook `BEEP` een wachtend statement is.
- **Slice 13 (2026-12-21)** — taal-uitbreiding voor slice 14: arrays, wiskundefuncties, seed voor `RND`. De drie delen zijn onafhankelijk; 13a is het grootste. Volgorde 13a, 13b, 13c.
- **Slice 14** — voorbeeld-listing zoals slice 11: geen nieuwe taal, alleen een listing plus een test die haar tegen een referentie houdt. Vraagt slice 13 volledig.

**Afhankelijkheden samengevat:**

```
Slice 1 ─► Slice 2 ─► Slice 3 ─► Slice 4
                       │
                       ├─► Slice 5 ─► Slice 8 ─► Slice 9 ─┬─► Slice 11
                       │                                  └─► Slice 12 ─► Slice 13 ─► Slice 14
                       │
                       └─► Slice 6 ─► Slice 7
```

Slice 6 heeft **alleen slice 3** nodig (programmamodus bestaat), niet slice 5. De huidige plan-volgorde (5 vóór 6) is een voorkeur, geen eis: als slice 5 later vastloopt op palette-details, kan slice 6 vooruitgeschoven worden zonder herschrijven.

**Trigger voor slice 8** (en voor eventuele andere out-of-scope-slices): de gebruiker beslist dit na akkoord op fase-1-afronding (na slice 7). Nieuwe US's gaan dan door de volle gate (fase 0 → 1 → 2 → 3 → slice-doc).

## Risico's per slice

| Slice | Grootste onbekenden |
|-------|---------------------|
| 1 | GitHub Pages subpath (`base: './'` of `/msx-web/`); deploy-workflow die bij eerste commit meteen werkt; REPL-focus-handling cross-browser; `numbers.ts`-branching zodanig dat slice 2 er zonder herschrijven op kan voortbouwen. |
| 2 | Operator-prioriteit uit `[BR-5]` goed krijgen (bitwise `AND`/`OR`/`XOR` op `-1 = TRUE`); `[BR-11]` E-notatie-drempels (nu nog open — eerst in slice-doc vastleggen vóór bouwen); float-edges zoals `PRINT 0.1 + 0.2` (precisie-artefacten, zie `[02-technical.md Weergave]`). |
| 3 | Break-protocol uit `[02-technical.md]`: `AbortSignal`-check per 1000 statements moet onder de 100 ms yield-grens blijven, ook in jsdom. Multi-statement regels met `:` `[BR-19]` (FOR + `:` + NEXT op één regel), nested FOR-loops, `GOSUB` naar niet-bestaand regelnummer. `LIST`-sortering vraagt stabiele parser-output. |
| 4 | `INPUT` is in MSX-BASIC synchroon; de JS-event-loop is asynchroon. `[02-technical.md INPUT-suspension-protocol]` dekt dit, maar de interactie met de yield-loop (break tijdens wachten) vraagt zorgvuldige tests. |
| 5 | SCREEN-mode-wissel wist het scherm `[AC-006.4]`; cursor-positie na scroll-wrap `[BR-11]`. Palette-RGB-mapping via CSS-variabelen in `screen/palette.ts` testbaar via DOM. |
| 6 | `localStorage`-quota kan in jsdom niet echt worden overschreden; de mock-strategie uit `[02-technical.md]` en ADR-0003 is leidend. `.BAS`-edge-cases: `\r\n` (Windows), BOM (`﻿`), pure `\r` (klassieke Mac), trailing lege regels — slice-doc kiest alles-of-niets-normalisatie óf expliciete regels per edge. |
| 7 | Voorbeeld-listings-metadata (naam, bron, licentie) — welke drie worden meegeleverd? Alleen eigen werk of expliciet vrij gelicentieerd. Visuele scheiding voorbeeld- vs. bewaarde-listings in het paneel. |

## Deployment

Splits de deployment-validatie expliciet in twee delen:

- **Lokaal (vanaf slice 1):**
  - `npm ci` → `npm run dev` → handmatige rooktest.
  - `npm run build` → `npm run preview` → handmatige rooktest op het statische `dist/`.
  - `npm test` → alle Vitest-tests groen.
  - Noteer in elk slice-doc wat lokaal **níét** bewijst: GitHub Pages' werkelijke subpath-resolver, HTTPS-headers, `localStorage`-quota per browser, Chrome/Firefox/Safari-afwijkingen (ADR-0003 houdt Playwright uitgesteld).
- **Hosting (open tot de eerste echte deploy):**
  - Vraagt een GitHub-repository (open punt — zie *Open vragen*).
  - `.github/workflows/deploy.yml` doet `vite build` en publisht `dist/` naar Pages (`actions/deploy-pages@v4`, `main` als enige triggerbranch — zie `[02-technical.md Hosting]`).
  - CI-faalgedrag: rode build → laatste groene deploy blijft actief (`[02-technical.md Hosting]`).
  - Eerste deploy = eerste moment waarop de subpath-resolver, HTTPS, en de daadwerkelijke MIME-types gevalideerd zijn.
- **Na elke deploy:** de lokale rooktest herhalen op de Pages-URL, inclusief een `SAVE`/`LOAD`-roundtrip (vanaf slice 6).

## Gates per slice (herhaling uit `CLAUDE.md`)

Elke slice haalt zijn eigen gate pas als:

- [ ] Het slice-doc gereviewd en geaccepteerd is.
- [ ] Alle acceptance criteria in het slice-doc zijn afgevinkt (naar fase-1-AC's verwezen).
- [ ] Alle tests groen (`npm test` — unit + integration + DOM-integration).
- [ ] Biome-lint schoon (`npm run lint`), inclusief de grep-check voor `innerHTML =` uit `[02-technical.md]` §Security.
- [ ] Handmatig gecontroleerd (lokaal + Pages-deploy; minstens Chrome + één ander).
- [ ] Code review gedaan (door jou, of door een review-agent met de spec in de hand).
- [ ] Spec geüpdatet als er tijdens coden iets afweek (eerst spec, dan code).
- [ ] **Niet-triviale tech-keuzes tijdens de slice → nieuwe ADR** (CLAUDE.md triage). Bijvoorbeeld: een performance-tweak die het break-protocol raakt, of een nieuwe dev-dependency.
- [ ] Gecommit met slice-nummer en story-ID's.

## Open vragen (voor slice 1 of later)

- **GitHub-repository-naam en -URL.** Vite's `base` en de Pages-URL hangen hier van af: wordt dit `erikroos/msx-web` (project-pages → `https://erikroos.github.io/msx-web/`) of een user/organization-pages-pattern? Besluit vóór slice 1's deploy-workflow.
- **Pages-base-path:** afhankelijk van bovenstaande. In slice 1-doc expliciet zetten.
- **E-notatie-drempels uit `[BR-11]`:** `[01-functional.md Open vragen]` noemt dit — besluit in slice-doc slice 2, met concrete testvoorbeelden.
- **`SAVE`-bevestigings-prompt (`Ok`):** exacte spelling in slice 1-doc of 3-doc.
- **`CONT`-gedrag na `Break`:** `[01-functional.md Open vragen]` — besluit uiterlijk in slice-doc slice 3.
- **Voorbeeld-listings — concrete set, bron, licentie:** minimaal 3 (AC-011.1). Keuze in slice-doc slice 7.
- *Terug-verwijzing:* overige open vragen uit `[01-functional.md]` (LIST-bereik, `RND`-seed, MSX-karakterset, UI-foutmeldings-strings) worden per bijbehorende slice-doc besloten.

---

## Spec-review (2026-12-07)

Gereviewd door een verse general-purpose subagent, op basis van `CLAUDE.md`, `00-product.md`, `01-functional.md`, `02-technical.md`, de ADRs en dit document (concept-versie vóór deze verwerking). Advies: `fix-eerst`.

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
| B1 | Slice 1 vroeg een syntax-error-AC die niet in fase 1 bestond | **AC-001.11** toegevoegd aan `01-functional.md` (`PRRINT 2+2` → `Syntax error`); slice 1 verwijst er expliciet naar. |
| B2 | AC-010.1–.4 niet aan slices gealloceerd | Slice-tabel noemt nu per rij de volledige AC-lijst: AC-010.2 → slice 2; AC-010.1, AC-010.3, AC-010.4 → slice 3. |
| B3 | BR-11 split slice 1/5 impliciet | Slice-tabel BR-kolom expliciet: slice 1 = "positief-integer + string branch" (geen wrap/scroll); slice 5 = "wrap + scroll". |
| B4 | BR-11-omvang slice 1 ambiguous | Slice 1-doel maakt expliciet: `numbers.ts` wordt branch-gewijs opgebouwd; slice 1 heeft alleen de positief-integer + string branch; slice 2 vult aan. |
| B5 | 5→6 dependency onjuist | Dependency-graaf omgezet naar `3 → {4, 5, 6}`; slice 5 vs. slice 6 is nu voorkeur, geen eis. |
| B6 | Fase-0-scope "voorbeeld-listings, doorzoekbaar" niet in fase 1 | **US-011** toegevoegd aan `01-functional.md` (AC-011.1–.5); **slice 7** wordt "Voorbeeld-listings + zoeken" binnen fase 1; grafiek-light schuift op naar slice 8 (buiten fase 1). |
| B7 | INPUT-asynchronie fase-2-gat | `02-technical.md` uitgebreid met *INPUT-suspension-protocol* (Promise-gebaseerd, reject bij break). Slice 4 risks verwijst ernaar. |
| K1 | `:`-statement-separator zonder BR | **BR-19** toegevoegd aan `01-functional.md`; AC-003.9 herzien om `:` en `/` consistent te gebruiken. |
| K2 | Float-edge-cases ontbrak in slice 2 risks | Slice 2 risks noemt nu expliciet `PRINT 0.1 + 0.2` en float-precisie-artefacten. |
| K3 | `.BAS`-edge-cases ontbrak in slice 6 risks | Slice 6 risks noemt nu `\r\n`, BOM, pure `\r`, trailing lege regels. |
| K4 | CI-faalgedrag ongedefinieerd | `02-technical.md Hosting` noemt nu expliciet: rode build → vorige deploy blijft actief. |
| K5 | Branch-strategie `main` impliciet | `02-technical.md Hosting` expliciet: `main` als enige triggerbranch; feature-branches via PR. |
| K6 | Trigger voor slice 8 (grafiek) onbepaald | *Volgorde & motivatie* zegt nu: gebruiker beslist na akkoord op fase-1-afronding; vraagt nieuwe US's en volle gate-pass. |
| K7 | Gates-lijst mist ADR-trigger | Checklist uitgebreid: "Niet-triviale tech-keuzes tijdens de slice → nieuwe ADR". |
| K8 | AC-notatie-inconsistentie `:` vs. `/` | `01-functional.md Notatie` vast; AC-003.9 herzien met `/` voor regel-overgang en `:` voor statement-separator (BR-19). |
| K9 | BR-17 alleen aan slice 1 toegewezen | Slice 3 BR-kolom noemt BR-17 (`LIST`-normalisatie) expliciet; parser-case-insens blijft slice 1. |
| K10 | Fase-1-open-vragen niet terug-genoemd | Open vragen in dit doc eindigt met expliciete terug-verwijzing naar `01-functional.md`. |
| K11 | `DIM`/`REM` zonder slice-allocatie | Slice 3 AC-kolom noemt `DIM` en `REM` als parse-only no-ops. |

---

## Lange-termijn verkenning — Cavia Race (buiten fase 1, geen commitment)

Op 2026-12-13 vroeg de gebruiker naar het programma **"Cavia Race"** uit *Basic programma's voor MSX computers* (Kluwer Technische Boeken, 1986; auteursrechtelijk beschermd, geen open licentie — zie [00-product.md Out-of-scope §"Importeren van auteursrechtelijk beschermde listings"](00-product.md)). Een inventarisatie van wat zo'n typisch SCREEN 2-spel nodig heeft, is hieronder vastgelegd zodat we weten wat *gezien* is maar **nog niet** in scope staat. Dit document maakt deze functies niet in-scope; dat vereist een expliciete fase-0-wijziging + nieuwe US's + ADR-ronde.

### Benodigde uitbreidingen (globaal, op volgorde van afhankelijkheid)

1. **Graphics-mode SCREEN 2** — 256×192 bitmap, 16-kleuren TMS9918-palet. Nieuwe renderer-backend (canvas 2D naast huidige grid-renderer). Raakt `src/screen/*` fundamenteel.
2. **Graphics-primitieven** — `LINE`, `PSET`, `PRESET`, `CIRCLE`, `PAINT`; `COLOR fg,bg,border` ook in graphics-context; eventueel `VDP()`, `VPEEK`, `VPOKE`.
3. **Sprites** — `SPRITE$(n) = "bitpattern"`, `PUT SPRITE n,(x,y),kleur,patroon`, `SPRITE ON/OFF`, botsingsdetectie. VDP-sprite-tabel-emulatie (max 32 sprites, 4 per scanline op MSX1).
4. **Game-input** — `STICK(n)` (joystick/cursor-richting 0–8), `STRIG(n)` (fire-knop). `INKEY$` bestaat nog niet; mogelijk hier erbij.
5. **Geluid** — `PLAY "mml-string"` (MML-parser) en/of `SOUND reg,waarde` (directe PSG AY-3-8910-registers). Nieuwe audio-backend (Web Audio API).
6. **Scheduler voor animatie** — 60 Hz frame-loop i.p.v. huidige event-driven tick; `ON INTERVAL=n GOSUB` (timer-interrupt); `TIME`-systeemvariabele.
7. **Klein spul** — `KEY OFF`, computed `ON x GOTO lijst` (als nog niet aanwezig), `DEF FN` (als nodig).

### Impact op bestaande specs

- **Fase 0**: huidige out-of-scope-regels ("geen VDP, geen PSG, geen sprites, geen geluid") zouden **omgedraaid** moeten worden. Vereist fase-0-wijziging én ADR (bv. "ADR-00XX: Emulatie-diepte verhogen naar SCREEN 2 + sprites + PSG"). Alternatief: WebMSX of blueMSX-wasm inhuren achter dezelfde schil (nu óók als optie genoemd in fase 0).
- **Fase 2**: huidige renderer-architectuur (text-grid) heeft geen hook voor pixel-buffer. Een tweede backend-interface naast de bestaande. Audio-stack is er helemaal niet.
- **Fase 3**: minimaal 3–5 nieuwe slices (SCREEN 2 + primitieven → sprites → game-input → geluid → timer-scheduler). Niet triviaal naast lopende fase-1-slices te plannen; eerder een eigen fase (4 of 5).

### Juridisch (herhaald voor zichtbaarheid)

Cavia Race letterlijk overnemen in deze publieke repo of op een publieke demo = inbreuk zonder toestemming Kluwer/auteur. Zelf intypen voor privégebruik = thuiskopie-exceptie (art. 16c Aw). Techniek/speelidee opnieuw implementeren = vrij (ideeën niet beschermd). **Deze repo neemt geen beschermde listings op**, consistent met fase 0.

### Status

Verkenning, 2026-12-13. Geen slice, geen ADR, geen gewijzigde scope. Als later besloten wordt dit op te pakken: start met expliciete fase-0-herziening en user-akkoord.
