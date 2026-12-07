# Project-regels voor AI-agents

Dit project werkt **spec-driven**. Alle agents (jij incluis) houden zich aan onderstaande regels. Lees eerst de relevante spec voor je code schrijft.

## Specs zijn de waarheid

- Geen code zonder dekking in een spec (user story of slice-doc).
- Wijkt werkelijkheid af van de spec → **eerst spec updaten, dán pas door.** Dat geldt ook voor fixes na een review: eerst de spec, dan de code.
- Scope creep = afwijzen of spec eerst bijwerken.

## Werkwijze per taak

1. Lees de relevante spec-sectie.
2. **Quote** die sectie expliciet in je antwoord voordat je code schrijft.
3. Meld ontbrekende informatie (`aanname: X, niet in spec gevonden`) — verzin niet. Zet aannames in het slice-doc, ter bevestiging door de gebruiker.
4. Schrijf eerst tests voor de acceptance criteria en **draai ze: ze moeten eerst rood zijn**. Een nieuwe test die meteen groen is, bewijst niets; zoek uit waarom (vaak slaagt hij om de verkeerde reden).
5. Implementeer tot alles groen is.
6. **Controleer het handmatig** (in de browser, of hoe de gebruiker het gebruikt) vóór je de slice groen meldt. Groene tests zijn niet hetzelfde als "werkt".
7. Commit verwijst naar de spec-sectie of story-ID.

## Gates per fase

- **Fase 0 → 1**: `specs/00-product.md` is af; scope + out-of-scope staan erin.
- **Fase 1 → 2**: elke user story heeft Given/When/Then-criteria met concrete invoer; edge cases en grenzen zijn benoemd.
- **Fase 2 → 3**: elke tech-keuze is herleidbaar naar een eis uit fase 1.
- **Fase 3 → 4**: slice 1 is de kleinst mogelijke end-to-end feature ("walking skeleton").
- **Slice-doc → bouwen**: het slice-doc is gereviewd door een tweede agent en de gebruiker heeft het, met de aannames, geaccepteerd.
- **Per slice**: alle tests groen + alle acceptance criteria afgevinkt + handmatig gecontroleerd + code review gedaan + spec bijgewerkt + gecommit.

## Beslissingen vastleggen

- Niet-triviale product- of tech-keuzes → nieuwe ADR in `specs/decisions/`, met de overwogen alternatieven.
- Nummer oplopend (0001, 0002, …).
- Status: `voorgesteld` | `geaccepteerd` | `vervangen door ADR-NNNN`. Een tech-keuze die een ADR verdient, vraagt akkoord van de gebruiker.
- Blijkt een ADR later op een punt niet te kloppen: corrigeer hem met een datum en de reden, in plaats van de oude tekst stil te vervangen.

## Commits & PR's

- Elke commit noemt de story-ID of het slice-nummer.
- Spec-wijzigingen die tussen slices in vallen (bijv. na een spec-review), krijgen een eigen commit.
- PR-beschrijving benoemt welke acceptance criteria afgedekt zijn.

## Review

- **Spec-review door een tweede agent vóór elke gate-overgang**, en in elk geval op elk slice-doc vóórdat er gebouwd wordt: daar levert hij het meest op. Dat is een verse subagent, geen fork, zodat hij de redeneringen van de schrijver niet meekrijgt. Hij leest `CLAUDE.md`, `specs/` en de code waarop de slice aansluit, wijzigt niets, en meldt tegenstrijdigheden, gaten, niet-testbare criteria en verouderde uitspraken. De uitkomst en wat ermee gedaan is, komen in het betreffende fase- of slice-doc.
- **Het rapport van een subagent is een claim, geen bewijs.** Controleer de belangrijkste punten zelf (een query, een `php -r`, een grep) voor je ze overneemt.
- **Code-review-agent krijgt de spec mee**, niet alleen de code. Documentatie die de slice wijzigt (README, deployment-handleiding) valt ook onder de review.
- **Let bij elke review in elk geval op** (lessen uit eerdere projecten):
  - validatie die de grenzen van de databasekolom niet volgt (lengte, bereik, decimalen) → databasefout in plaats van validatiefout;
  - invoer die als array, lege tekst of met rare spaties binnenkomt;
  - twee mechanismen voor één regel, waarvan er één door geen test geraakt wordt;
  - tests die om de verkeerde reden slagen (bijv. de 404 van een route die niet bestaat);
  - dubbele of afleidbare state (een veld dat niemand leest);
  - afhankelijkheid van de omgeving: PHP-/runtime-versie lokaal vs. hosting, locale, extensies.

## Testen met echte data

- Raak bij handmatig testen **nooit** data van de gebruiker aan. Maak eigen testdata (herkenbaar, bijv. met een voorvoegsel), en ruim die aan het eind zelf op.
- Experimenten met migraties, dumps of databaseconfiguratie doe je op wegwerp-databases, nooit op de database van de gebruiker.

## Triage bij wijzigings- of uitbreidingsverzoeken

Elke keer dat de gebruiker iets wil toevoegen, wijzigen of weghalen aan het bestaande project, voer je **eerst** deze triage uit — vóór je code of spec aanraakt.

1. **Benoem welke fase(s) geraakt worden.**
   - **Fase 0 (product)** — scope/doel verandert; iets uit out-of-scope erbij; andere doelgroep.
   - **Fase 1 (functioneel)** — nieuwe story, nieuw criterium, gewijzigde business rule, nieuw edge case.
   - **Fase 2 (technisch)** — tech-keuze, datamodel, dependency, niet-functionele eis.
   - **Fase 3 (plan)** — nieuwe slice of andere slice-volgorde.
   - **Alleen code** — bugfix of refactor zonder spec-impact.

2. **Werk de hoogst geraakte fase bij en cascade naar beneden.** Een fase-0-wijziging vraagt om check van 1/2/3; een fase-1-wijziging om check van 2/3; enz.

3. **Vraag expliciete bevestiging** bij wezenlijke wijzigingen in fase 0 of 1 (meer dan één AC of één BR raken), of bij een tech-keuze die een ADR verdient. Leg echte keuzes voor met een aanbeveling en het alternatief; neem ze niet stil zelf.

4. **Niet-triviale keuzes als bijvangst** → nieuwe ADR in `specs/decisions/`.

**Signaal om terug te triagen tijdens implementatie:** als tijdens coden een vraag opkomt die niet in de spec beantwoord is, is dat geen vrijbrief om te verzinnen. Terug naar de fase waar 't hoort, update de spec, dán verder.
