# Slice <nummer> — <titel>

> Kopieer dit bestand en hernoem (`01-walking-skeleton.md`, `02-…`).
> **Status: concept** (<datum>). Code start pas na de spec-review door een tweede agent en na akkoord van de gebruiker op dit document, inclusief de aannames.

## Doel

<!-- Wat kan de gebruiker na deze slice? Eén of twee zinnen. -->

## Stories die hierin landen

- US-…
- US-…, deels: AC-… <!-- doorgeschoven criteria uit eerdere slices hier expliciet noemen -->

## Acceptance criteria (uit fase 1, hier afvinken)

<!-- Bij afvinken: noem de test(s) die het dekken, en "handmatig" als het ook in de browser is nagelopen. -->

- [ ] **AC-…** —
- [ ] **Edge …** —

### Bewust níet in deze slice

<!-- Wat schuift door, naar welke slice, en waarom. -->

## Aannames (ter bevestiging — niet in de spec gevonden)

<!-- Alles wat de spec niet zegt en je toch moet kiezen: URL's, gedrag bij fouten, volgorde,
     wat er gebeurt bij dubbelklikken, enz. Zeg het erbij als een aanname afwijkt van de
     fase-1- of fase-2-spec; die spec gaat dan bij akkoord eerst mee. -->

1.
2.

## Gedrag na opslaan en na een fout

<!-- Statuscodes, waar een redirect heen gaat, wat een validatiefout toont (blijft de invoer staan?),
     en wat er gebeurt bij een onbekend ID. -->

## Routes

| Methode | Pad | Doel | Story / AC |
|---------|-----|------|------------|
|         |     |      |            |

<!-- Elke route krijgt minstens één HTTP-test. -->

## Technische stappen

0. **Eerst de spec:** wat moet er in fase 1/2/3 of een ADR veranderen voordat er code komt?
1.
2.

## Tests

Tests komen eerst en draaien eerst rood.

- **Unit:**
- **Integration:**
- **HTTP** — elke route minstens één test:
- **Handmatig** (vóór groen melden):

### Wat deze slice níét valideert

<!-- Wat lokaal of in tests niet te bewijzen is (hosting, serverconfiguratie, andere runtime-versie,
     externe diensten), en wanneer dat wél gecontroleerd wordt. -->

## Done wanneer

- [ ] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [ ] Alle tests groen (`composer test` of equivalent).
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan, vóór de slice groen gemeld wordt.
- [ ] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [ ] Spec geüpdatet als er iets afweek.
- [ ] Commit met slice-nummer en story-ID's.

## Werkwijze

<!-- Kort: spec-stappen vooraf, hoeveel tests rood, wat er onderweg opviel. -->

## Handmatige check (<datum>)

<!-- Wat is nagelopen, met welke (zelf aangemaakte en daarna opgeruimde) testdata, en wat zag je. -->

## Spec-review (<datum>)

| # | Bevinding | Verwerkt in dit doc |
|---|-----------|---------------------|
|   |           |                     |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
