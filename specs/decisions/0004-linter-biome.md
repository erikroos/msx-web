# ADR-0004 — Linter/formatter: Biome 1.x i.p.v. ESLint + Prettier

- **Status:** geaccepteerd
- **Datum:** 2026-12-07

## Context

`02-technical.md` eist een linter/formatter voor TypeScript-strict code. De keuze is tussen de klassieke combinatie ESLint + Prettier en de nieuwere, geïntegreerde tool Biome.

## Overwogen opties

1. **Biome 1.9+** — één tool, één config (`biome.json`), lint + format in één pass, snel.
2. **ESLint + Prettier** — twee tools, ruime ecosystem, veel plugins en documentatie, meer config-overhead.
3. **Geen linter in fase 1** — alleen TypeScript-compiler (strict) als kwaliteitsrem.

## Beslissing

**Optie 1 (Biome 1.9+).**

Config: `biome.json` in de projectroot met `linter.enabled: true` en `formatter.enabled: true`. We starten met Biome's **recommended** preset; aanpassingen daaraan maken we per concreet knelpunt dat in een slice naar boven komt, niet op voorhand.

Biome draait:
- Lokaal via `npm run lint` en `npm run format`.
- In CI via de GitHub Actions `deploy.yml` workflow, als check vóór `vite build`.

## Gevolgen

- Eén dev-dependency (`@biomejs/biome`) i.p.v. ESLint + Prettier + plugins.
- Snellere lint-runs (Biome is in Rust geschreven; typisch 10×+ sneller dan ESLint).
- Minder plugin-ecosystem dan ESLint; als we een regel willen die Biome niet heeft (bv. een XSS-specifieke check op `innerHTML`-assignments), leunen we op TypeScript of op een extra grep-check in CI (`02-technical.md` §Security).
- Als Biome later niet meer onderhouden wordt, is de switch naar ESLint + Prettier via een nieuwe ADR mogelijk; de code zelf hoeft daarvoor niet te veranderen.
