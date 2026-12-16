# ADR-0012 — Sprite-architectuur: één canvas, lazy pattern-lookup, RAF-batched

> **Status:** geaccepteerd (2026-12-16). Vervolgens op [ADR-0011](0011-canvas-renderer-backend.md).

## Context

Slice 9 (`specs/slices/09-sprites.md`, US-015, BR-29/30/31) voegt sprites toe als een tweede laag bovenop het bitmap-canvas van SCREEN 2. We moeten vastleggen hoe de sprite-render-laag past bij de bestaande bitmap-architectuur (ADR-0011) en bij ADR-0001 (interpreter is DOM-vrij).

Concreet: sprites hebben per frame zowel pattern-data (16 bytes-arrays) als slot-data (16 × `{x,y,c,p}`); een sprite kan onzichtbaar zijn door 3 onafhankelijke redenen (kleur 0, pattern leeg, volledig buiten canvas). Een naïeve architectuur met aparte DOM-elementen per sprite, met een `visible`-vlag in de slot, en met een eager pattern-kopie bij PUT SPRITE, zou al snel in dubbele mechanismen en synchronisatiebugs eindigen.

## Keuze

**Eén canvas (`#screen-bitmap`)** draagt zowel bitmap-pixels als sprite-pixels. Per RAF-flush:

1. `putImageData(bitmap.pixels, 0, 0)` — bitmap eerst.
2. Sprite-pass: loop over slot-indices **15 → 0** (achter-naar-voor), per sprite:
   - Lazy pattern-lookup: lees `patterns[slot.p]` nu (niet gecached).
   - Skip als `patterns[slot.p].length === 0` of `slot.c === 0`.
   - Decodeer bytes per MSX L-vormige layout (BR-29), schrijf per-pixel naar canvas-buffer **met per-pixel-clipping tegen `[0,255]×[0,191]`** (BR-30).
   - Transparante pattern-bits (bit=0) slaan de schrijf over → onderliggende pixel blijft zichtbaar.

Lagere index bovenop (MSX1-conform) ontstaat vanzelf omdat we achter-naar-voor tekenen.

### State-scheiding (DOM-vrij, ADR-0001)

- **`SpriteState`** (`src/screen/sprite-state.ts`): `patterns: Uint8Array[16]` (default lengte 0) + `slots: {x,y,c,p}[16]` + `subscribe(cb)`. **Geen** `visible`-veld — zichtbaarheid is afleidbaar en wordt door de renderer per frame bepaald (één code-pad, geen risico op out-of-sync).
- **`ScreenRenderer`** (`src/screen/screen-renderer.ts`): subscribed op `BitmapState` én `SpriteState`; één RAF-handle; één `putImageData` per frame (de hele bitmap + alle sprites in één `ImageData`-buffer).

### Rename

De bestaande `src/screen/bitmap-renderer.ts` → `src/screen/screen-renderer.ts` (klasse `BitmapRenderer` → `ScreenRenderer`). De bestaande slice-8-tests die naar de klasse verwijzen worden mee hernoemd. CI moet tussen de rename en de sprite-uitbreiding groen blijven (geen overlap).

## Alternatieven overwogen

### A. Aparte `<canvas>` per sprite, `position: absolute` bovenop bitmap-canvas

- **Voordeel**: browser-compositor handelt overlap af; per-sprite move = alleen CSS `transform: translate(…)`, geen canvas-redraw.
- **Nadeel**: 16 extra DOM-elementen; z-index-stacking gedoe; transparantie en MSX-pixel-perfect-look werken niet triviaal (sub-pixel-rendering, anti-aliasing). Clipping aan canvas-rand vraagt ook nog eens overflow-hidden op een wrapper.
- **Verworpen**: zwaarder, minder MSX-authentiek in overlap-edgecases.

### B. Twee canvas-stack: `#screen-bitmap` + `#screen-sprites` met `position: absolute`

- **Voordeel**: bitmap-flush en sprite-flush ontkoppeld; geen full-redraw als alleen sprites bewegen.
- **Nadeel**: verdubbelt DOM-structuur; compositor-ordening (welke canvas bovenop) voegt een extra plek toe om "wie wint bij overlap" fout te krijgen; bij CSS-transforms of pixelated-scaling kunnen de twee canvassen minimaal mis-alignen.
- **Verworpen**: niet duidelijk sneller dan optie C, meer kans op visuele bugs.

### C. Één canvas, één RAF-flush (gekozen)

- **Voordeel**: één bron van waarheid voor de visuele output; pixel-perfect overlap; geen compositor-flakiness; dezelfde `putImageData`-pad als slice 8.
- **Nadeel**: elke sprite-move = heel canvas her-flush. Bij 16 sprites van max 16×16 = max 4096 pixels bovenop 256×192 = 49152 bitmap-pixels, in totaal ~53 KB per frame. Op moderne hardware verwaarloosbaar.
- **Gekozen**: eenvoud + correctheid wint van micro-optimalisatie.

### D. Eager pattern-kopie bij `PUT SPRITE n, …, p`

- **Voordeel**: bij render is de pattern-data al in de slot; één stap minder.
- **Nadeel**: `SPRITE$(p) = ...` **nadat** een sprite naar p verwijst, zou eager niet door-propageren — AC-015.15 breekt, en de MSX-semantiek dat pattern-wijziging onmiddellijk zichtbaar is gaat verloren.
- **Verworpen**: botst met MSX-gedrag; vraagt extra invalidation-logic.

## Gevolgen

- `BitmapRenderer` → `ScreenRenderer` rename in slice 9 stap 3 (vóór de sprite-pass-uitbreiding).
- `SpriteState` is DOM-vrij; `ScreenRenderer` kent de DOM (canvas).
- Scheduler blijft DOM-vrij (ADR-0001 + ADR-0005); sprite-animatie gebeurt door BASIC-FOR-NEXT-wait-loops, net als in slice 8's RACE.
- Toekomstige slice 10 (`ON SPRITE GOSUB`) zou een scheduler-hook vragen; dat ligt buiten ADR-0012 en wordt in een eigen ADR behandeld wanneer die slice start.
- Performance-doel: 16 sprites bewegend @ 60 fps geen merkbare lag in Chromium of Firefox (handmatig te verifiëren in slice 9's manuele check).

## Verwijzingen

- [ADR-0001](0001-eigen-interpreter.md) — interpreter is DOM-vrij.
- [ADR-0005](0005-scheduler-contract.md) — scheduler yield-strategie.
- [ADR-0011](0011-canvas-renderer-backend.md) — canvas-renderer-backend; dit ADR bouwt daarop voort.
- [`specs/slices/09-sprites.md`](../slices/09-sprites.md) — US-015 + AC's.
- [`specs/01-functional.md`](../01-functional.md) — BR-29, BR-30, BR-31; BR-21 uitbreiding.
