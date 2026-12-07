# Functionele spec

> **Fase 1.** Gate = elk acceptance-criterium is als test te schrijven, met concrete invoer; edge cases en grenzen benoemd.

**Notatie in deze spec:** <!-- Leg vast hoe getallen hier geschreven worden (decimaalteken, wel/geen duizendtalscheiding), zodat "1.000" niet tegelijk duizend en één kan betekenen. -->

## Domeinmodel

<!-- Entiteiten, relaties, belangrijkste velden. Geef bij elk veld het type én de grenzen:
     tekst: min/max lengte; getal: onder- én bovengrens, geheel of decimaal, aantal decimalen.
     Een veld zonder bovengrens wordt later een databasefout. -->

## Business rules

<!-- Niet-triviale regels die de app moet afdwingen. Per regel:
     - concrete grenzen (niet alleen "> 0", ook het maximum);
     - wat er gebeurt bij gelijke waarden, volgorde en sorteren;
     - hoe tekst vergeleken wordt (hoofdletters, accenten, spaties — ook harde spaties uit geplakte tekst);
     - hoe getallen getoond worden (afronding, decimaalteken, heel kleine of heel grote waarden). -->

- **BR-1**
- **BR-2**

## User stories

### US-001 — <korte titel>

**Als** <rol>
**wil ik** <wat>
**zodat** <waarom>.

**Acceptance criteria**

<!-- De Given beschrijft concrete invoer, niet een uitkomst ("Given schaling leidt tot 66,67" is niet testbaar;
     "Given 100 g bij basis 3 en 2 porties" wel). Elk criterium wordt minstens één test. -->

- **AC-001.1** — Given <concrete invoer>, when <actie>, then <waarneembaar resultaat>.
- **AC-001.2** — Given …, when …, then …

**Edge cases**

<!-- Grenzen (net wel / net niet geldig), lege waarden, dubbele invoer, wat er gebeurt bij een
     onbekend ID, en wat de gebruiker ziet na een validatiefout (blijft zijn invoer staan?). -->

-

---

### US-002 — <korte titel>

<!-- Zelfde structuur. -->

---

## Gesloten vragen

<!-- Open vragen die later beantwoord zijn: hier met het antwoord en waar het staat.
     Laat geen beantwoorde vraag als open vraag staan; een spec-review vindt die anders terecht als "verouderd". -->
