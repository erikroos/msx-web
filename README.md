# msx-web

Web-based MSX-omgeving met een eigen MSX-BASIC-interpreter in TypeScript en een
virtuele datarecorder voor `.BAS`-listings. Alles draait in de browser — geen
backend, gehost als statische site op GitHub Pages:
**https://erikroos.github.io/msx-web/**

Primair een nostalgie-/leerproject (bij ons stond vroeger een MSX), en
tegelijk een oefen-app voor spec-driven development met AI-agents in de stijl
van `recepten-app`.

## Wat kan het

- **MSX-BASIC (een subset)**, in directe modus en als programma met
  regelnummers: `PRINT`, `INPUT`, `IF`, `FOR`, `GOSUB`, `DATA`/`READ`, de
  gangbare reken- en tekstfuncties, `STOP`/`CONT`.
- **Arrays en rekenen:** `DIM` met getallen en tekst in een of meer dimensies
  (`A(I, J)`), `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`, en `RND` die je kunt
  vastzetten met `RANDOMIZE 7` of `RND(-7)`. Zet die regel in het programma
  zelf: `RUN`, `NEW` en `CONT` laten de generator ongemoeid, dus twee keer
  `RUN` geeft anders andere getallen.
- **Scherm:** tekstmodus `SCREEN 0` en `1` met de MSX-kleuren (`CLS`, `LOCATE`,
  `COLOR`) en de MSX-tekens 128–255 via `CHR$`.
- **Graphics:** `SCREEN 2` met `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT` en
  sprites (`SPRITE$`, `PUT SPRITE`).
- **Voor spelletjes:** `INKEY$`, `STICK(0)` (cursortoetsen), `STRIG(0)`
  (spatie) en `BEEP`.
- **Datarecorder:** `SAVE`/`LOAD` (ook `CSAVE`/`CLOAD`) in de opslag van de
  browser, `.BAS` uploaden en downloaden, zoeken, en voorbeeld-listings
  (onder andere een cavia-race).
- **Klassieke listings:** `IF … THEN 100` en `ELSE 100` (naast `THEN GOTO 100`),
  `DATA` met tekst zonder aanhalingstekens (`DATA emma,julia`), `TAB(n)` in
  `PRINT`, en `DEFINT`/`DEFSNG`/`DEFDBL`. Een `.BAS`-bestand van een MSX-DOS-
  of Windows-computer (regeleinden `\r\n`, afsluitend Ctrl-Z) laadt gewoon.
- **`MSXGPT`:** een voorbeeld-listing met een kleine GPT (792 parameters, met
  handgeschreven backpropagation en Adam) die in de browser traint op 64
  Nederlandse voornamen en daarna nieuwe namen verzint. Het idee is
  geïnspireerd op bekende "micro-GPT"-demonstraties; de listing is eigen werk.
  Duizend stappen duren ongeveer drie minuten (gemeten op één machine; elke
  toets stopt de training eerder). Houd het tabblad in beeld: browsers kunnen
  een tabblad op de achtergrond vertragen, dat is hier niet gemeten. De namen
  zijn soms herkenbaar, vaak onzin.

`Esc` of de knop `[STOP]` onderbreekt een programma; `CONT` gaat verder.

```basic
10 SCREEN 2
20 X = 120
30 S = STICK(0)
40 IF S = 3 THEN X = X + 2
50 IF S = 7 THEN X = X - 2
60 CIRCLE (X, 96), 10, 15
70 IF STRIG(0) = 0 THEN GOTO 30
80 BEEP
```

### Anders dan op een echte MSX

Dit is geen hardware-emulator, en ook geen volledige MSX-BASIC. In elk geval:

- `LOCATE` telt vanaf 1, niet vanaf 0.
- Indices en grenzen van arrays worden afgerond (of een echte MSX dat ook doet,
  is niet gecontroleerd); een negatieve index geeft `Subscript out of range`.
  Een array heeft hooguit 1.000.000 elementen (alle arrays samen 4.000.000).
  `INPUT A(1)` en `FOR A(1) = …` werken niet: een element kan alleen via
  `READ` of een toewijzing een waarde krijgen.
- `RND(0)` geeft het volgende getal van de reeks.
- `RANDOMIZE` heeft altijd een getal nodig. `RANDOMIZE TIME` zaait elke keer
  met 0, want `TIME` bestaat niet en is dus een gewone variabele. De reeksen
  van `RND` zijn niet dezelfde als op een echte MSX.
- Rekenen gebeurt met 64-bits getallen; `EXP` geeft `Overflow` bij een te
  groot resultaat; een te grote vermenigvuldiging of macht geeft `Infinity`
  (`1/0` geeft wel `Division by 0`).
- Variabelen die `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`, `RANDOMIZE`, `TAB`,
  `DEFINT`, `DEFSNG`, `DEFDBL` of `DEFSTR` heten, kunnen niet meer: dat zijn gereserveerde woorden. Een eerder
  opgeslagen programma dat zo'n naam gebruikt, laadt niet meer.
- `IF … GOTO 100` zonder `THEN` bestaat niet; schrijf `IF … THEN 100`.
- **`DEFINT` doet niets.** Op een echte MSX kapt `DEFINT A-Z : X=7/2` af op een
  geheel getal (`PRINT X` geeft 3); hier rekent elke variabele met
  64-bits getallen en geeft het 3.5. Dat geldt ook voor de suffixen `%`, `!` en
  `#`. `DEFSTR` werkt niet.
- `TAB(n)` werkt alleen als onderdeel van `PRINT` en telt vanaf 0:
  `PRINT TAB(5);"B"` zet de `B` in kolom 6.
- In `DATA` houdt een tekst zonder aanhalingstekens op bij een komma of een
  dubbele punt; wil je die erin, zet de tekst dan tussen aanhalingstekens.
- Geluid is alleen `BEEP`; geen `PLAY` of `SOUND`.
- Geen `.CAS`-images en geen getokeniseerde `.BAS`-bestanden.

De volledige afbakening staat in [`specs/00-product.md`](specs/00-product.md).

## Status

Slices 1–9 en 11–15 zijn gebouwd (laatste: klassieke listings laden, 2026-12-22;
daarvoor `MSXGPT`, een kleine GPT in BASIC). Slice 10 is opgegaan in slice 12.

## Project-aanpak

Spec-driven. Mapstructuur:

- [`specs/00-product.md`](specs/00-product.md) — product-spec
- [`specs/01-functional.md`](specs/01-functional.md) — functionele spec (user
  stories, BR's, AC's)
- [`specs/02-technical.md`](specs/02-technical.md) — technische spec (stack,
  modules, hosting)
- [`specs/03-plan.md`](specs/03-plan.md) — slice-overzicht en afhankelijkheden
- [`specs/slices/`](specs/slices/) — één bestand per slice (kopie van
  `TEMPLATE.md`)
- [`specs/decisions/`](specs/decisions/) — ADR's voor niet-triviale keuzes

Zie [`CLAUDE.md`](CLAUDE.md) voor de regels per gate.

## Setup

Vereist Node 22 LTS (zie `.nvmrc`).

```bash
npm install
npm run dev          # Vite dev-server op http://localhost:5173/
npm test             # Vitest (jsdom)
npm run typecheck    # tsc --noEmit (strict)
npm run lint         # Biome check
npm run build        # Vite build → dist/
npm run preview      # preview van de build op :4173/
```

Grep-check uit `02-technical.md § Security` (ook in CI):

```bash
! grep -rE "\.innerHTML\s*=" src/
```

## Deploy

De GitHub Actions-workflow in `.github/workflows/deploy.yml` doet lint,
innerHTML-grep, typecheck, test en build, en publiceert naar GitHub Pages bij
elke push naar `main`.
