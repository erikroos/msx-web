# ADR-0017 — `DATA` in vrije tekst: een eigen lees-modus in de lexer

- **Status:** geaccepteerd (2026-12-22, gebruikers-akkoord op slice-doc 15)
- **Datum:** 2026-12-22

## Context

US-023 vraagt dat `DATA emma,julia` werkt, zoals in klassieke MSX-listings. Dat keert slice 4, productkeuze 3 om (alleen `\"…\"`-strings). De lexer maakt nu tokens (identifiers, getallen, strings, operatoren); tekst als `mooi weer` of `café` komt daar niet als één stuk uit, en de tekens die erin mogen staan zijn andere dan die in code. `REM` kent al een uitzondering: de rest van de regel is tekst.

## Overwogen opties

- **A. Lexer-modus (gekozen).** Na het sleutelwoord `DATA` aan het begin van een statement levert de lexer één token `DATA_TEXT` met de ruwe tekst tot de `:` buiten aanhalingstekens of het einde van de regel. De parser splitst die tekst in items (`parseDataItems`: één plek met de regels van BR-40). Voordeel: de lexer blijft de enige plek die een bronregel in stukken knipt (net als bij `REM`). Nadeel: de lexer is niet langer contextvrij.
- **B. Ruwe bronpositie meegeven.** Tokens krijgen een offset en de parser leest na `DATA` de bron opnieuw. Voordeel: de lexer blijft contextvrij. Nadeel: twee plekken lezen dezelfde tekst, foutgevoelig bij `:` en aanhalingstekens.
- **C. Voorbewerking van de regel.** Vóór het lexen `DATA`-statements tekstueel afsplitsen. Nadeel: dubbele logica voor `:` en aanhalingstekens.

## Besluit

Optie A. Een `DATA`-item krijgt in de AST een vlag "gequote", zodat `LIST` een item teruggeeft zoals het getypt is (BR-17, BR-40) en een regel nooit langer wordt dan hij was.

## Gevolgen

- `DATA` binnen `IF … THEN DATA …` blijft, zoals nu, onverzameld (`data.ts` loopt over statements op het hoogste niveau).
- Een tikfout in een `DATA`-regel met getallen (`DATA 1,2,e`) is pas bij `READ` een fout (`Type mismatch`).
- `Type mismatch` bij het lezen van tekst in een getalvariabele (AC-005.5) blijft ongewijzigd.
