# ADR-0001 — Eigen MSX-BASIC-interpreter in TypeScript (geen WebMSX in scope)

- **Status:** geaccepteerd
- **Datum:** 2026-12-07

## Context

Bij de kick-off op 2026-12-07 kwam de keuze voor welke emulatiekern het project gebruikt: een eigen BASIC-interpreter in TypeScript, of een bestaande MSX-core (WebMSX, blueMSX-in-wasm) die de volledige Z80 + VDP + PSG emuleert.

Het project is primair een nostalgie-/leerproject (`[00-product.md]`) en tegelijk een oefen-app voor spec-driven development, in dezelfde stijl als `recepten-app`. "Klaar" is: listings uit typische MSX-basiscursusboeken lopen; niet: 100% hardware-compatibiliteit.

## Overwogen opties

1. **Eigen BASIC-interpreter in TypeScript.** Lexer, parser, AST-evaluator, scherm-schil. Geen Z80, geen hardware. Beperkte dialect-set (`[01-functional.md Bijlage A]`). *Nostalgie uit MSX-BASIC zelf; grafiek/geluid/games later of nooit.*
2. **Bestaande MSX-core integreren (WebMSX of blueMSX-wasm).** Volledig MSX1/2, echte Z80 + VDP + PSG, cartridges, `.CAS`-tapes. *Nostalgisch het sterkst, maar project wordt in hoofdzaak "schil om een bestaande emulator", met weinig eigen interpreter-werk.*
3. **Hybride: eigen interpreter nu, core later.** Begin met de eigen interpreter; houd de UI/datarecorder-schil generiek genoeg dat er later een core onder kan hangen. *Compromis.*

## Beslissing

**Optie 3 — hybride.** De slices 1–6 (zoals later in `03-plan.md` genummerd) bouwen een eigen BASIC-interpreter in TypeScript. Een eventuele WebMSX-integratie is expliciet **buiten scope** van dit project (`[00-product.md Out of scope]`).

De interpreter leeft als zelfstandige module (`src/interpreter/`) die niets van de DOM weet; de UI-schil (`src/ui/`, `src/screen/`) is de enige laag die de browser aanraakt. Het break-protocol (zie `[02-technical.md]`) gebruikt een `AbortSignal` om die scheiding niet te breken. Deze scheiding is wat het later mogelijk maakt een core onder dezelfde schil te hangen, zonder dat het nu al voorbereiding kost.

## Gevolgen

- Dialect-scope is bewust beperkt tot wat `[01-functional.md]` noemt; geen jacht op volledige MSX-BASIC-compatibiliteit.
- Geen Z80, geen VDP, geen PSG, geen sprites, geen cartridges, geen `.CAS`, geen diskette, geen printer.
- Grafiek en geluid vragen eigen implementatie; tot de grafiek-slice blijft het bij tekstmodus.
- Testbaarheid is hoog: de interpreter kan volledig headless getest worden (Vitest zonder jsdom), met een `AbortSignal` als enige externe afhankelijkheid voor break.
- Als de scope-grens later knelt, kan via een nieuwe ADR de deur naar WebMSX worden opengezet; de UI-schil is al bedoeld om dat mogelijk te maken, maar verdere architectuur-wijzigingen zijn dan nodig (event-bus, synchrone vs. asynchrone uitvoering).
