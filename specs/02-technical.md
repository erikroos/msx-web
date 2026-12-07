# Technische spec

> **Fase 2.** Gate = elke keuze is herleidbaar naar een eis uit fase 1.

## Stack

| Onderdeel  | Keuze | Motivatie (verwijzing naar fase 1 / ADR) |
|------------|-------|------------------------------------------|
| Taal       |       | <!-- Doelversie op de hosting én de versie waarop je lokaal ontwikkelt. --> |
| Framework  |       |                                          |
| Database   |       |                                          |
| Tests      |       |                                          |
| Deployment |       |                                          |

## Datamodel

In de kolom Constraints staat bij elke regel wie hem afdwingt: **DB** (de database weigert of regelt het) of **V** (de validator; de database kent de regel niet). Een V-regel zonder validatie betekent dat foute invoer de database bereikt.

<!-- Per tabel: kolom | type | constraints (met DB of V).
     Let op bij migratietools: controleer na het draaien welk type er echt is aangemaakt
     (bijv. Phinx' 'limit' op een integer is alleen een weergavebreedte). -->

## Projectstructuur

<!-- Mappenindeling en wat waar hoort. -->

## Dependencies

<!-- Externe libraries met reden. Noem ook runtime-extensies die de code nodig heeft,
     en of die bij het starten gecontroleerd worden. Let op polyfills die een ontbrekende
     extensie stil vervangen: dat is een ongetest pad. -->

## Niet-functionele eisen

- **Hosting:**
  - runtime-versie op de hosting, en hoe je voorkomt dat pakketten een nieuwere versie eisen dan daar draait (bijv. Composer `config.platform`);
  - vereiste extensies, en hoe de app controleert dat ze er zijn;
  - document root (wat mag van buitenaf niet op te vragen zijn?);
  - eigen (sub)domein of submap (absolute links werken alleen op een domeinroot);
  - serverconfiguratie (bijv. rewrite-regels) en debug-modus uit in productie.
- **Performance:**
- **Security:**
- **Observability:**

## Weergave van getallen en tekst

<!-- Eén plek voor: afronding (en de float-valkuil: 1,005 + 2,01 is geen 3,015),
     decimaalteken, locale-onafhankelijkheid van de formattering, en hoe spaties
     weggehaald worden (ook Unicode-spaties). Eén formatter/functie per regel, niet per pagina. -->

## Teststrategie

| Laag        | Tool | Wat we testen |
|-------------|------|----------------|
| Unit        |      | Pure domeinregels, validators, middleware (beveiliging **zonder** eventuele test-bypass). |
| Integration |      | Repositories tegen een echte test-database. |
| HTTP        |      | Elke geregistreerde route minstens één test; ook wat er na een validatiefout getoond wordt. |
| Handmatig   | —    | Hoofdpaden per slice, vóórdat de slice groen gemeld wordt. |

Vaste regels:

- **Validatie volgt de kolomgrenzen.** Wie een kolom toevoegt of wijzigt, past de validator in dezelfde wijziging aan, met een test op de grens.
- **Eén gedeelde test-helper** zet de test-database klaar en leegt **alle** tabellen; een vergeten tabel laat rijen achter die naar nieuwe records met hetzelfde id wijzen.
- **Eén gedeelde basis voor HTTP-tests** (app opzetten, requests doen), niet per testklasse gekopieerd.
- **Fixtures die bewijzen wat ze moeten bewijzen:** test een sortering met data die niet al gesorteerd is.

## Beslissingen die een ADR verdienen

<!-- Verwijs naar specs/decisions/. -->

## Gesloten vragen

<!-- Zoals in 01: beantwoorde vragen met het antwoord, niet als open vraag laten staan. -->
