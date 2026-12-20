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
- **Scherm:** tekstmodus `SCREEN 0` en `1` met de MSX-kleuren (`CLS`, `LOCATE`,
  `COLOR`) en de MSX-tekens 128–255 via `CHR$`.
- **Graphics:** `SCREEN 2` met `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT` en
  sprites (`SPRITE$`, `PUT SPRITE`).
- **Voor spelletjes:** `INKEY$`, `STICK(0)` (cursortoetsen), `STRIG(0)`
  (spatie) en `BEEP`.
- **Datarecorder:** `SAVE`/`LOAD` (ook `CSAVE`/`CLOAD`) in de opslag van de
  browser, `.BAS` uploaden en downloaden, zoeken, en voorbeeld-listings
  (onder andere een cavia-race).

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
- Arrays werken niet (`DIM` wordt wel geaccepteerd).
- Na `THEN` en `ELSE` staat een statement: `THEN GOTO 100`, niet `THEN 100`.
- Geluid is alleen `BEEP`; geen `PLAY` of `SOUND`.
- Geen `.CAS`-images en geen getokeniseerde `.BAS`-bestanden.

De volledige afbakening staat in [`specs/00-product.md`](specs/00-product.md).

## Status

Slices 1–9, 11 en 12 zijn gebouwd (laatste: joystick, `BEEP`, `STOP`/`CONT`
en de MSX-tekens, 2026-12-20). Slice 10 is opgegaan in slice 12.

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
