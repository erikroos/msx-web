# ADR-0011 — Canvas-renderer-backend naast text-grid-renderer

- **Status:** voorgesteld
- **Datum:** 2026-12-15

## Context

Slice 8 (US-012) voegt `SCREEN 2` toe: een 256×192-bitmap-canvas met de primitieven `PSET`, `PRESET`, `LINE`, `CIRCLE`, `PAINT`. De bestaande renderer (`src/screen/renderer.ts` + `ScreenState`) werkt met een character-grid (40×24 of 32×24, `<div>`-cellen met `data-fg`/`data-bg`). Die is gebonden aan BR-22 (Cursor-advance), BR-26 (Cursor-input-model) en de hele input-reader.

De vraag: hoe laten we bitmap-graphics naast het bestaande text-grid bestaan, met een eenvoudige mode-switch bij `SCREEN n`?

## Overwogen opties

1. **Twee DOM-lagen, één zichtbaar tegelijk.** `<div id="screen-text">` (bestaand grid) + `<canvas id="screen-bitmap" width="256" height="192">` als siblings binnen `#screen`. Mode-switch via `data-mode` op `#screen` + CSS: `[data-mode="0"] #screen-bitmap { display:none }` en andersom. Aparte modules: bestaande `ScreenState`/`renderer` voor tekst, nieuwe `BitmapState`/`bitmap-renderer` voor pixels. `SCREEN n` schakelt beide aan/uit en wist de inkomende mode.

2. **Eén unified renderer die beide kan.** Breidt `ScreenState` uit met een optioneel pixel-buffer per cel of een aparte bitmap-store; renderer kiest per update wat te tekenen. Vereist refactor van cursor-model en vergt zorgvuldige layering (pixel of char per positie?).

3. **Canvas-only (vervang text-grid).** Vervangt `<div>`-grid door canvas-renderer die SCREEN 0 via `ctx.fillText()` tekent en SCREEN 2 als bitmap. Breekt BR-26 (keyboard-listener manipuleert ScreenState-cellen direct) en de hele input-reader; vraagt hertest van slice 5b.

4. **Offscreen-canvas of iframe.** Overkill; voegt alleen complexiteit toe zonder inhoudelijke winst.

## Beslissing

**Optie 1** — Twee DOM-lagen, één zichtbaar tegelijk.

Motivatie:
- Behoudt bestaand text-grid, cursor-model en input-reader onveranderd.
- Nieuwe `BitmapState` + `bitmap-renderer` zijn aparte modules met één verantwoordelijkheid (pixel-buffer + canvas-flush).
- Mode-switch is één attribuut-write; CSS doet de rest.
- Test-infrastructuur werkt direct: `BitmapState` is pure state, test via unit-tests; renderer-integratie via jsdom + `canvas`-shim of mock.

## Gevolgen

- **DOM-structuur** verandert: `#screen` wordt een container met twee kinderen (`#screen-text`, `#screen-bitmap`); bestaande CSS past aan.
- **ScreenState** krijgt een extra veld `activeMode: 0 | 1 | 2`; `SCREEN n` schakelt beide lagen door `data-mode`-attribuut op `#screen` te zetten.
- **BitmapState** is nieuw: in-memory pixel-array (256×192 bytes, kleur-index 0–15) + pending-flush-queue → `requestAnimationFrame`-batched flush naar `<canvas>` via `putImageData`. Reden voor batching: primitieven zoals `PAINT` kunnen duizenden pixels zetten per call; een flush per pixel bevriest de UI.
- **Default-kleuren** bij `SCREEN 2` volgen ADR-0002 (fg=15 wit, bg=4 donkerblauw). Border blijft zichtbaar (BR-25).
- **Bewuste beperking**: tekst printen in SCREEN 2 (bv. `PRINT "A"` na `SCREEN 2`) wordt in slice 8 niet ondersteund: op MSX1 hoort PRINT in SCREEN 2 met vaste 8×8-font; dat valt onder een latere slice. In slice 8 is `PRINT` in SCREEN 2 een no-op naar het canvas (geen fout; cursor-state in verborgen text-grid wordt wel bijgewerkt). *(Zie ook open vraag in slice-doc 08.)*
- **SCREEN 1** verandert niet: valt onder tekst-mode-pad, blijft 32-koloms text-grid.
- **Browser-compat**: `<canvas>` + `putImageData` zijn universeel beschikbaar; `canvas` in jsdom werkt met `canvas`-npm-package of via mock.
