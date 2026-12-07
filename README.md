# msx-web

Web-based MSX-emulator met een eigen MSX-BASIC-interpreter in TypeScript en een
virtuele datarecorder voor `.BAS`-listings. Alles draait in de browser — geen
backend, hostbaar als statische site (bijv. GitHub Pages).

Primair een nostalgie-/leerproject (bij ons stond vroeger een MSX), en
tegelijk opnieuw een oefen-app voor spec-driven development met AI-agents in
de stijl van `recepten-app`.

## Status

**Fase 0 (product-spec)** — zie [`specs/00-product.md`](specs/00-product.md).

Fases 1–3 en de slices komen één voor één na gate-overgangen. Zie
[`CLAUDE.md`](CLAUDE.md) voor de regels.

## Project-aanpak

Spec-driven. Mapstructuur:

- `specs/00-product.md` — product-spec (fase 0, gevuld)
- `specs/01-functional.md` — functionele spec (fase 1, leeg template)
- `specs/02-technical.md` — technische spec (fase 2, leeg template)
- `specs/03-plan.md` — implementatie-plan (fase 3, leeg template)
- `specs/slices/` — één bestand per slice (kopie van `TEMPLATE.md`)
- `specs/decisions/` — ADR's voor niet-triviale keuzes

## Setup

Nog geen code — tech-stack wordt in fase 2 vastgelegd. Richting (uit de
vooroverleg-beslissingen):

- **Taal/stack:** TypeScript + Vite + Vanilla DOM (Canvas waar nodig).
- **Tests:** waarschijnlijk Vitest.
- **Hosting:** statisch, GitHub Pages of equivalent.
- **Emulatiekern:** eigen MSX-BASIC-interpreter in TypeScript; een echte
  MSX-core (bijv. WebMSX) is uitdrukkelijk toekomst, niet in scope.
