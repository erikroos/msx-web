# Implementatie-plan

> **Fase 3.** Gate = slice 1 is de kleinst mogelijke end-to-end feature.

Werk in **verticale slices**: elke slice levert iets dat end-to-end werkt en getest kan worden.
Niet eerst alle models, dan alle views — dat is horizontaal en levert pas laat iets werkends op.

## Slice-overzicht

| # | Slice            | Stories | Doel                                   | Status  |
|---|------------------|---------|----------------------------------------|---------|
| 1 | Walking skeleton | US-…    | Deployt + één story werkt end-to-end   | pending |
| 2 |                  |         |                                        | pending |
| 3 |                  |         |                                        | pending |

Statussen: `pending` → `concept-slice-doc` → `in uitvoering` → `done (datum)`.

## Ritme per slice

1. Slice-doc schrijven (`specs/slices/`), met aannames ter bevestiging.
2. **Spec-review door een verse agent** op het slice-doc; bevindingen verwerken.
3. Akkoord van de gebruiker op het doc en de aannames.
4. Spec bijwerken waar het doc ervan afwijkt (vóór de code).
5. Tests schrijven en rood zien; dan bouwen tot groen.
6. Handmatige check; daarna code review; fixes (spec eerst).
7. Slice-doc afronden en committen.

## Volgorde & motivatie

<!-- Waarom deze volgorde? Welke afhankelijkheden? Wat schuift er door naar een latere slice, en waarom? -->

## Risico's per slice

<!-- Waar zitten de onbekenden? Bij welke slice horen de lastigste business rules? -->

## Deployment

<!-- Splits de validatie van de deployment-handleiding expliciet: -->

- **Lokaal deel:** de handleiding volgen in een schone kopie (bouwen, database, migraties, starten, rooktest). Noteer wat dit **niet** bewijst (bijv. serverconfiguratie die de lokale server negeert, versies en extensies op de hosting, toegangsbeveiliging).
- **Hosting-deel (open tot de eerste echte deploy):** de rest van de handleiding op de echte hosting. Een lokale check mag niet stilzwijgend voor een echte deploy doorgaan.
- **Na elke deploy:** de rooktest herhalen, inclusief toegangsbeveiliging.

## Gates per slice (herhaling uit CLAUDE.md)

Elke slice haalt zijn eigen gate pas als:
- [ ] Het slice-doc gereviewd en geaccepteerd is.
- [ ] Alle acceptance criteria in het slice-doc zijn afgevinkt.
- [ ] Alle tests groen (unit, integration, HTTP).
- [ ] Handmatig gecontroleerd.
- [ ] Code review gedaan (door jou, of door een review-agent met de spec in de hand).
- [ ] Spec geüpdatet als er tijdens coden iets afweek.
- [ ] Gecommit met slice-nummer en story-ID's.
