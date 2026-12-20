# ADR-0015 — Hervatbare run voor `STOP` en `CONT`

- **Status:** geaccepteerd (2026-12-20, gebruikers-akkoord op slice-doc 12)
- **Datum:** 2026-12-20

## Context

US-018 vraagt `CONT` na `STOP`, Esc of `[STOP]`. Positie, FOR-stack en GOSUB-stack leven nu in lokale variabelen van de scheduler (ADR-0005 noemt geen hervatten). Na een programmawijziging mag hervatten niet meer. Een positie binnen een `IF`-tak heeft nu geen adres: een break daar is niet precies te hervatten, en na `GOSUB` of `FOR` in een tak vervalt de rest van de tak.

## Overwogen opties

Voor de toestand:

1. **De run-toestand als object** dat de runtime bewaart; de scheduler start met een lege of een bewaarde toestand.
2. De scheduler-functie laten wachten in plaats van eindigen. Dan blijft de REPL bezet of moeten twee lussen naast elkaar leven.
3. Bij `CONT` het programma opnieuw afspelen tot het break-punt. Niet bruikbaar door `INPUT`, `RND` en uitvoer.

Voor de positie binnen een `IF`-tak:

- a. **De regel bij uitvoering platslaan** tot een lijst met voorwaardelijke sprongen.
- b. In de positie ook de resterende statements van de tak bewaren. Werkt voor `CONT` en `GOSUB`, niet voor `FOR`.
- c. De afwijking accepteren: `CONT` gaat verder na het hele `IF`.

## Beslissing

**Optie 1 met a.**

- De scheduler zet `IF c THEN a : b ELSE d` om in: spring naar `d` als `c` niet waar is; `a`; `b`; spring naar het einde van de regel; `d`. Een positie is (regel, index in die lijst). Programma-opslag, `LIST` en directe modus veranderen niet.
- Bij een break of `STOP` bewaart de runtime `{regel, index, forStack, gosubStack, programmaversie}`.
- `Program` krijgt een versieteller die oploopt bij elke wijziging. De waarde wordt vastgelegd **bij de start van `RUN`** en bij hervatten behouden; `CONT` vergelijkt die met de huidige. Zo valt ook een wijziging tijdens de run eronder.
- Een runtime-fout en een gewoon einde gooien de toestand weg.
- `run('CONT')` geeft `{kind: 'async', resume: true}`; de UI roept `runProgram` aan met `resume: true`. Bij hervatten worden variabelen, DATA-pointer en scherm niet opnieuw ingesteld.

## Gevolgen

- Op een break wordt alleen nog vóór een statement gecontroleerd; de tweede controle na de yield vervalt. Zo wordt een openstaande sprong altijd verwerkt.
- `GOSUB`, `FOR` en `INPUT` in een `IF`-tak gedragen zich als op een eigen regel.
- Het zoeken naar de bijbehorende `NEXT` leest dezelfde platte lijsten. *Aanvulling 2026-12-20 (code review):* het slaat andere `IF`-takken over, anders springt een lus van nul keer de tak in zonder naar de voorwaarde te kijken (AC-003.12).
- Het contract uit ADR-0005 krijgt er een optie bij.
