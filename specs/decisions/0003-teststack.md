# ADR-0003 — Teststack: Vitest + jsdom in fase 1; Playwright uitgesteld

- **Status:** geaccepteerd
- **Datum:** 2026-12-07

## Context

`[01-functional.md]` bevat ~50 AC's, waarvan een deel DOM-inspectie vereist (`[AC-006.3]` controleert `data-fg`/`data-bg`-attributen op een scherm-cel; `[US-008]` test het bibliotheekpaneel; `[AC-010.4]` test Esc als break-combinatie). De interpreter zelf is pure logica en kan headless draaien.

Fase 2 moet kiezen hoe deze AC's getest worden en of een real-browser-runner (Playwright) vanaf dag één meegaat.

## Overwogen opties

1. **Vitest + jsdom in fase 1; Playwright uitgesteld tot een latere slice.**
2. **Vitest + jsdom + Playwright vanaf slice 1.** Elke slice krijgt minstens één Playwright-smoketest in Chrome, Firefox en Safari.
3. **Alleen Vitest, zonder jsdom.** DOM-AC's via handmatige mocks of een eigen mini-DOM.

## Beslissing

**Optie 1.** Fase 1 draait op Vitest + jsdom. Playwright wordt pas toegevoegd wanneer een slice een echte browser-afwijking moet valideren — bijvoorbeeld:

- Esc-handling en focus-gedrag per browser (`[BR-13]`).
- `localStorage`-quota-behavior (`[BR-12]`) — jsdom werpt geen echte `QuotaExceededError`.
- Verschillen in `KeyboardEvent.key` tussen Chrome/Firefox/Safari.

Wanneer die behoefte er is, maakt een nieuwe ADR of een slice-doc de Playwright-introductie expliciet, inclusief workflow-aanpassing in `.github/workflows/deploy.yml`.

## Gevolgen

- Minder tooling in de walking skeleton; snellere CI; eenvoudiger onboarding.
- De `[BR-12]` quota-overflow-test wordt in fase 1 een *mock*: `localStorage.setItem` wordt gewrapped in een helper die een `QuotaExceededError` kan injecteren; de echte browser-quota-test komt later.
- Risico: een real-browser-bug (bijv. Safari's eigen `KeyboardEvent`-afwijking) wordt pas gevonden bij handmatige check of bij de eerste echte Playwright-run. We accepteren dit voor fase 1; de slice-doc-review checklist noemt expliciet "handmatig in elke doelbrowser gecheckt?".
- `jsdom 25.x` wordt als dev-dependency vastgelegd in `02-technical.md`; versie-bump gaat via een losse PR met versie-notes.
