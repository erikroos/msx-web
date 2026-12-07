# Implementatie-plan — msx-web

> **Fase 3.** Gate = slice 1 is de kleinst mogelijke end-to-end feature.
> **Status:** concept (2026-12-07). Op akkoord + spec-review → `geaccepteerd`.

Verwijzingen tussen `[haakjes]` zijn naar fase 1 (`01-functional.md`, BR/AC/US) of fase 2 (`02-technical.md`, ADRs).

Werk in **verticale slices**: elke slice levert iets dat end-to-end werkt en te testen is. Niet eerst alle lexers, dan alle runtimes — dat is horizontaal en levert pas laat iets werkends op.

## Slice-overzicht

| # | Slice | US's / BR's (zwaartepunt) | Doel | Status |
|---|-------|---------------------------|------|--------|
| 1 | **Walking skeleton — REPL + PRINT** | US-001 (subset); BR-7, BR-11 (getal + string PRINT), BR-17 (case-insens keywords) | Vite+TS-project draait lokaal én op GitHub Pages; REPL op scherm; `PRINT 2+2` → `` ` 4 ` ``, `PRINT "HELLO"` → `` `HELLO` ``, syntax-fout toont `Syntax error`. | pending |
| 2 | **Directe modus compleet** | US-001 rest; BR-3, BR-4, BR-5, BR-6, BR-18, AC-010.5–.19 | Variabelen, alle operators (`+ - * / \ MOD ^`, vergelijkingen, `AND`/`OR`/`NOT`/`XOR`), negatieven, floats, numerieke en string-functies (`INT`, `ABS`, `SGN`, `SQR`, `RND`, `LEN`, `LEFT$`, `RIGHT$`, `MID$`, `STR$`, `VAL`, `CHR$`, `ASC`). `?debug=1`-dev-panel. | pending |
| 3 | **Programmamodus + besturing + break** | US-002, US-003; BR-1, BR-2, BR-8, BR-9, BR-13, BR-14, BR-15, BR-16 | Regelnummer-invoer, `LIST`/`RUN`/`NEW`, `GOTO`, `IF…THEN…ELSE`, `FOR…NEXT`, `GOSUB/RETURN`, `END`. Esc-break en `[STOP]`-knop (break-protocol uit `02-technical.md`). | pending |
| 4 | **INPUT, DATA/READ/RESTORE** | US-004, US-005; BR-10 | Input-prompt tijdens `RUN`; `DATA`/`READ`/`RESTORE`; `?Redo from start`. | pending |
| 5 | **Scherm & kleur** | US-006; `SCREEN`, `CLS`, `LOCATE`, `COLOR` | 40×24 / 32×24 tekstmodus, kleurschema uit ADR-0002, cursor + scroll, `data-fg`/`data-bg` op cellen. Voor SCREEN/COLOR gelden de defaults `COLOR 15, 4, 4` uit ADR-0002. | pending |
| 6 | **Datarecorder** | US-007, US-008, US-009; BR-12 | `SAVE`/`LOAD` (en `CSAVE`/`CLOAD`); bibliotheekpaneel (lijst, klik = `LOAD`, verwijder); `.BAS`-upload/download; quota-mock-test. | pending |
| 7 | *(later)* **Grafiek light** | Nieuwe AC's; buiten fase-1-scope | `PSET`, `LINE` op Canvas; eventueel `CIRCLE`, `PAINT`. Vraagt nieuwe spec-updates vóór bouwen. | out-of-scope fase 1 |
| 8 | *(later)* **Listings-bibliotheek** | US-008 uitbreiding | Voorgeladen `.BAS`-programma's (eigen werk of expliciet vrij gelicentieerd); zoeken in het paneel. | out-of-scope fase 1 |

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

- **Slice 1 (walking skeleton) eerst** — want de spec-driven-template-les was dat de deploy-pipeline (Vite base-path, GitHub Actions, Pages-URL) vaak later alsnog bugs blootlegt; met slice 1 is dat vanaf dag één geadresseerd. Het beperkt zich bewust tot drie AC's (`AC-001.1`, `AC-001.3`, een syntax-error) zodat de interpreter-werkdruk minimaal is maar het **end-to-end** toch echt is.
- **Slice 2 (directe modus compleet)** — rond US-001 af en levert gelijk de brede functie- en operator-set (BR-5, BR-18). Dit maakt latere slices lichter: zodra programmamodus bestaat (slice 3), kunnen listings uit boeken al grotendeels lopen.
- **Slice 3 (programmamodus + break)** — regelnummers + besturing + Esc/`[STOP]`. Break hoort hier omdat vanaf slice 3 een oneindige lus kan ontstaan (`STEP 0`, `GOTO`-cyclus); zonder break is slice 3 niet handmatig testbaar.
- **Slice 4 (INPUT, DATA)** — scheidt interactieve input (`INPUT`) en inline data (`DATA/READ`) van de pure programmamodus; vraagt een eigen event-flow in de REPL (tekst-invoer tijdens `RUN`) die beter apart dan verweven met slice 3 gaat.
- **Slice 5 (scherm & kleur)** — pas als er iets te kleuren is. SCREEN-mode-wissel en palette komen nu; het `[STOP]`-paneel en bibliotheek-paneel uit eerdere slices stonden al in de DOM, maar zonder MSX-kleur-look.
- **Slice 6 (datarecorder)** — vraagt dat er iets te bewaren valt (programma bestaat). Dit sluit fase 1 af: alle US's uit `[01-functional.md]` zijn dan gedekt.
- **Slice 7 en 8 (grafiek + bibliotheek)** vallen **buiten fase 1-scope**; hun specs moeten eerst opnieuw door fase 1 (nieuwe US's) voordat een slice-doc kan ontstaan.

**Afhankelijkheden samengevat:**

```
Slice 1 ─► Slice 2 ─► Slice 3 ─► Slice 4
                       │
                       ▼
                     Slice 5 ─► Slice 6
                                   │
                                   ▼ (fase 1 af)
```

Slice 5 heeft slice 3 als voorwaarde omdat `CLS`/`LOCATE`/`COLOR` ook in programmamodus relevant zijn; slice 5 heeft slice 4 niet nodig en kan er desgewenst mee uitgewisseld worden, maar de huidige volgorde houdt slice 4 kleiner (geen scherm-kleur-tests nodig voor `INPUT`).

## Risico's per slice

| Slice | Grootste onbekenden |
|-------|---------------------|
| 1 | GitHub Pages subpath (`base: './'` of `/msx-web/`); deploy-workflow die bij eerste commit meteen werkt; REPL-focus-handling in de browser. |
| 2 | Operator-prioriteit uit `[BR-5]` goed krijgen (bitwise `AND`/`OR`/`XOR` op `-1 = TRUE`); `[BR-11]` E-notatie-drempels (nu nog open — eerst in slice-doc vastleggen vóór bouwen). |
| 3 | Break-protocol uit `[02-technical.md]`: de `AbortSignal`-check per 1000 statements moet onder de 100 ms yield-grens blijven, ook in jsdom. `GOSUB/FOR`-stack-max 16 testbaar maken zonder flakiness. |
| 4 | `INPUT` is synchroon in MSX-BASIC maar de JS-event-loop is asynchroon — de yield-pauze uit `[02-technical.md]` moet kunnen "wachten op gebruikersinvoer" zonder de loop te blokkeren. Eerst in slice-doc uitwerken. |
| 5 | SCREEN-mode-wissel wist het scherm `[AC-006.4]`; cursor-positie moet na scroll-wrap kloppen `[BR-11]`. Palette-RGB-mapping via CSS-variabelen in `screen/palette.ts` testbaar via DOM. |
| 6 | `localStorage`-quota kan in jsdom niet echt worden overschreden; de mock-strategie uit `[02-technical.md]` en ADR-0003 is leidend. `.BAS`-import met niet-ASCII literals tegen de 64 KB (bytes, niet tekens) grens. |

## Deployment

Splits de deployment-validatie expliciet in twee delen:

- **Lokaal (vanaf slice 1):**
  - `npm ci` → `npm run dev` → handmatige rooktest.
  - `npm run build` → `npm run preview` → handmatige rooktest op het statische `dist/`.
  - `npm test` → alle Vitest-tests groen.
  - Noteer in elk slice-doc wat lokaal **níét** bewijst: GitHub Pages' werkelijke subpath-resolver, HTTPS-headers, `localStorage`-quota per browser, Chrome/Firefox/Safari-afwijkingen (ADR-0003 houdt Playwright uitgesteld).
- **Hosting (open tot de eerste echte deploy):**
  - Vraagt een GitHub-repository (open punt — zie *Open vragen*).
  - `.github/workflows/deploy.yml` doet `vite build` en publisht `dist/` naar Pages (`actions/deploy-pages@v4`).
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
- [ ] Gecommit met slice-nummer en story-ID's.

## Open vragen (voor slice 1 of later)

- **GitHub-repository-naam en -URL.** Voor Vite's `base` en de Pages-URL moet bekend zijn: wordt dit `erikroos/msx-web` (project-pages → `https://erikroos.github.io/msx-web/`), of een user/organization-pages-pattern? Besluit nemen vóór slice 1's deploy-workflow.
- **Pages-base-path:** afhankelijk van bovenstaande. Vite `base: './'` werkt voor project-pages; `base: '/'` voor root-pages. In slice 1-doc expliciet zetten.
- **E-notatie-drempels uit `[BR-11]`:** `[01-functional.md]` noemt dit als open punt dat in slice-doc slice 1 of 2 scherp wordt met concrete testvoorbeelden. Besluit valt daar.
- **`SAVE`-bevestigings-prompt (`Ok`):** exacte spelling (`Ok`/`OK`/`Ready`) in slice 1-doc of 3-doc.
- **`CONT`-gedrag na `Break`:** `[01-functional.md Open vragen]` — besluit uiterlijk in slice-doc slice 3.
