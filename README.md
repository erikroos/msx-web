# msx-web

Web-based MSX-emulator met een eigen MSX-BASIC-interpreter in TypeScript en een
virtuele datarecorder voor `.BAS`-listings. Alles draait in de browser — geen
backend, hostbaar als statische site (GitHub Pages).

Primair een nostalgie-/leerproject (bij ons stond vroeger een MSX), en
tegelijk opnieuw een oefen-app voor spec-driven development met AI-agents in
de stijl van `recepten-app`.

## Status

**Slice 4 (INPUT + DATA/READ/RESTORE + PRINT-separators) — done**
(2026-12-10). Live op https://erikroos.github.io/msx-web/. `INPUT` met
MSX-authentieke prompt-prefix (`?_`) en `?Redo from start`,
`DATA`/`READ`/`RESTORE` (incl. `RESTORE N`), multi-expr `PRINT 1;2` /
`PRINT 1,2`, trailing-sep-continuation. 358/358 tests groen, handmatig
geverifieerd in Chrome + Firefox op live Pages.

Specs:
- Fase 0 — [`specs/00-product.md`](specs/00-product.md) ✓
- Fase 1 — [`specs/01-functional.md`](specs/01-functional.md) ✓
- Fase 2 — [`specs/02-technical.md`](specs/02-technical.md) ✓
- Fase 3 — [`specs/03-plan.md`](specs/03-plan.md) ✓
- Slice 1 — [`specs/slices/01-walking-skeleton.md`](specs/slices/01-walking-skeleton.md) ✓ done
- Slice 2 — [`specs/slices/02-directe-modus-compleet.md`](specs/slices/02-directe-modus-compleet.md) ✓ done
- Slice 3 — [`specs/slices/03-programmamodus.md`](specs/slices/03-programmamodus.md) ✓ done
- Slice 4 — [`specs/slices/04-input-data.md`](specs/slices/04-input-data.md) ✓ done

Zie [`CLAUDE.md`](CLAUDE.md) voor de regels per gate.

## Project-aanpak

Spec-driven. Mapstructuur:

- `specs/00-product.md` — product-spec
- `specs/01-functional.md` — functionele spec (user stories, BR's, AC's)
- `specs/02-technical.md` — technische spec (stack, modules, hosting)
- `specs/03-plan.md` — implementatie-plan (slice-overzicht + afhankelijkheden)
- `specs/slices/` — één bestand per slice (kopie van `TEMPLATE.md`)
- `specs/decisions/` — ADR's voor niet-triviale keuzes

## Setup

Vereist Node 22 LTS (zie `.nvmrc`).

```bash
npm install
npm run dev          # Vite dev-server op http://localhost:5173/
npm test             # Vitest (jsdom) — 187 tests na slice 2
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

GitHub Actions workflow in `.github/workflows/deploy.yml` doet lint, innerHTML-grep,
typecheck, test, build en publisht naar GitHub Pages bij elke push naar `main`.
Live URL na eerste groene deploy: https://erikroos.github.io/msx-web/.
