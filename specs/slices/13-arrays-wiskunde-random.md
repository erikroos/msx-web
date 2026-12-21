# Slice 13 — Arrays, wiskundefuncties en seedbare `RND`

> **Status: concept** (2026-12-21). Code start pas na de spec-review door een tweede agent en na akkoord van de gebruiker op dit document, inclusief de aannames en ADR-0016.

## Doel

De taal krijgt wat een programma met veel getallen nodig heeft: rijen en tabellen (`DIM`, `A(I, J)`), `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN`, en een generator die je kunt vastzetten (`RANDOMIZE`, `RND(-x)`). De aanleiding is slice 14, een kleine GPT in BASIC; de uitbreiding is ook los bruikbaar.

## Triage (CLAUDE.md)

- **Fase 0:** nee. `00-product.md` laat de lijst statements aan fase 1 over en zet arrays of wiskundefuncties niet buiten scope. De README noemde "arrays werken niet" wel als beperking.
- **Fase 1:** ja. US-020 t/m US-022, BR-36 t/m BR-38; BR-3, BR-15, BR-16 en BR-18 aangevuld; Bijlage A (vijf woorden erbij, drie uit "later") en B (drie fouten); de open vraag over de `RND`-seed gesloten.
- **Fase 2:** ja. ADR-0016; runtime-state en modulelijst in `02-technical.md`.
- **Fase 3:** ja. Slice 13, en slice 14 als voorbeeld-listing erachter.

## Wat de spec zegt (geciteerd)

> **BR-36 Arrays.** `DIM naam(b1[, b2 …])[, naam(…) …]`. [...] De indices lopen van 0 t/m grens. [...] Index buiten `0…grens`, of een ander aantal indices dan bij `DIM` → `Subscript out of range`. `DIM` op een rij die al bestaat (ook een automatisch aangemaakte) → `Redimensioned array`. Eerste gebruik zonder `DIM` maakt de rij aan met grens 10 in elke dimensie.
>
> **BR-37.** `EXP(x)` = e^x; niet eindig → `Overflow`. `LOG(x)`, `x ≤ 0` → `Illegal function call`. Hoeken in radialen; 64-bits rekenen.
>
> **BR-38.** `RANDOMIZE n` en `RND(x)` met `x < 0` zetten de generator in een vaste stand. Dezelfde seed geeft dezelfde reeks; niet dezelfde als op een MSX. `NEW`, `RUN` en `CONT` raken hem niet.

De volledige criteria staan in [`01-functional.md`](../01-functional.md).

## Opbouw

Eén slice, drie delen, elk met eigen rode tests, handmatige check en commit:

| Deel | Inhoud | AC's |
|---|---|---|
| 13a | Arrays: `DIM`, elementen lezen en schrijven, `READ`, `LIST`/`SAVE`, wissen bij `NEW`/`RUN` | AC-020.1–.17 |
| 13b | `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` | AC-021.1–.7 |
| 13c | `RANDOMIZE`, `RND(-x)`, seedbare generator | AC-022.1–.7 |

## Acceptance criteria (uit fase 1, hier afvinken)

- [ ] AC-020.1–.17 (13a)
- [ ] AC-021.1–.7 (13b)
- [ ] AC-022.1–.7 (13c)

### Bewust níet in deze slice

- **`INPUT` met een array-element** (`INPUT A(1)`): geeft `Syntax error` (AC-020.14). Het antwoord van `INPUT` wordt nu per naam bewaard; element-doelen zouden dat omgooien en geen enkel voorbeeld heeft het nodig.
- **`Overflow` bij gewone rekenkunde** (`10 ^ 400`, `1E308 * 10`): blijft `Infinity`. Alleen `EXP` geeft `Overflow`. Dat is bestaand gedrag en een eigen wijziging in BR-5.
- **`DEF FN`, `ON … GOTO`, `ERASE`, `CLEAR`, `OPTION BASE`, `TIME`**: niet nodig voor slice 14. `RANDOMIZE TIME` geeft daardoor geen fout maar zaait met 0, want `TIME` is gewoon een variabele.
- **Een reeks gelijk aan die van een MSX**: zie ADR-0016, optie c.
- **Snelheid van elementtoegang als criterium**: wordt in slice 14 gemeten met een echte trainstap.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Niet-gehele indices en grenzen** worden naar beneden afgerond (`A(1.9)` is `A(1)`), zoals `INT`. Niet nagegaan wat een echte MSX doet.
2. **Negatieve index** geeft `Subscript out of range`. Dat is vermoedelijk anders dan op een MSX (daar `Illegal function call`); niet nagegaan. Een negatieve **grens** in `DIM` geeft wel `Illegal function call`.
3. **Een ander aantal indices** dan bij `DIM` geeft `Subscript out of range`.
4. **Plafond van 1.000.000 elementen per rij** → `Out of memory`. Eigen keuze; er is geen MSX-geheugenlimiet meer om op te leunen.
5. **Geen grens op het aantal dimensies.**
6. **Automatisch aanmaken met grens 10** per dimensie (MSX-gedrag, zoals ik het ken) — ook in directe modus.
7. **`INPUT A(1)` en `FOR A(1) = …` geven `Syntax error`**; `READ A(1)` mag wel.
8. **`EXP` geeft `Overflow`** vanaf het punt dat het resultaat niet meer eindig is; verder rekenen houdt `Infinity` (zie hierboven).
9. **De wiskundefuncties zijn die van de browser.** Tests vergelijken met een marge; in de laatste cijfers kunnen Chrome en Firefox verschillen. Dat raakt ook de resultaten van slice 14.
10. **`RND(0)` geeft het volgende getal**, niet het vorige zoals op een MSX. Het argument van `RND(x)` doet voor `x ≥ 0` verder niets.
11. **De generator is mulberry32** uit één 32-bits waarde, zodat getallen veelvouden van 2⁻³² zijn. Seed = de 64 bits van het getal, tot 32 bit samengevouwen.
12. **`RANDOMIZE` zonder argument is `Syntax error`.** Op een MSX vraagt het om een seed op het scherm.
13. **De standaard-seed** komt bij het laden van de pagina uit `Math.random()`. `NEW` en `RUN` zetten de generator niet terug (AC-022.5).
14. **`LIST`-vorm:** indices en `DIM`-lijst gescheiden door `, ` (zoals functie-argumenten); `INPUT A,B` houdt zijn bestaande vorm zonder spatie.
15. **Bestaande opgeslagen programma's** met een kale `DIM`-regel (zo schreef de vorige versie `DIM A(10)` weg) laden niet meer: `10 DIM` is `Syntax error`. Dat gaat nu al mis bij `LOAD`; we repareren geen oude bestanden.

## Technische stappen

0. **Eerst de spec:** gedaan (zie Triage). Nog te doen na de review: bevindingen verwerken, ADR-0016 op `geaccepteerd` zetten.
1. **13a — arrays.** Rode tests eerst:
   - `src/interpreter/arrays.ts`: `ArrayStore` (`dim`, `get`, `set`, `clear`), platte opslag, grenzen, plafond.
   - Lexer/parser: `ArrayRef` als uitdrukking, element als toekenningsdoel, `Dim` met lijst `{key, isString, bounds}`, element als `READ`-doel. De parser zet de genormaliseerde sleutel (ADR-0016). `INPUT`/`FOR` weigeren een element.
   - Runtime en scheduler: `Dim` uitvoeren (nu een no-op in `scheduler.ts` en `runtime.ts`), arrays wissen bij `NEW` en `RUN`, niet bij `CONT`.
   - Serializer: `DIM`-lijst en elementen.
   - Bestaande tests die bewust veranderen: `parser.program.spec.ts` (`DIM A(10)` is geen no-op meer; `A(0)` is geen `Syntax error` meer) en `serializer.spec.ts` (`DIM` → volledige regel).
2. **13b — functies.** `EXP`, `LOG`, `SIN`, `COS`, `TAN`, `ATN` in `functions.ts`; `Overflow` in `errors.ts`; keywords in de lexer.
3. **13c — generator.** `src/interpreter/rng.ts`; `RANDOMIZE` als statement; `RND` met negatief argument; de runtime houdt één generator.
4. **README bijwerken:** de beperking "Arrays werken niet" eruit, de nieuwe functies erin.

## Tests

Tests komen eerst en draaien eerst rood. Een nieuwe test die meteen groen is, wordt nagelopen.

- **Unit:** `tests/interpreter/arrays.spec.ts` (grenzen, plafond, indexberekening bij 1, 2 en 3 dimensies), `rng.spec.ts` (zelfde seed, andere seed, bereik `[0, 1)`), `functions.spec.ts` (de zes functies, fouten).
- **Parser/serializer:** `parser.program.spec.ts`, `serializer.spec.ts`, plus array-gevallen.
- **Runtime:** `runtime.us-020.spec.ts`, `runtime.us-021.spec.ts`, `runtime.us-022.spec.ts` — elk AC één test. AC-020.16 gaat door `SAVE`, `NEW`, `LOAD` met een `InMemoryTapeStore`.
- **Mutatiecheck** bij het wissen: laat `RUN` de arrays niet wissen en de test van AC-020.11 moet falen.
- **Handmatig** (vóór groen melden, in de ingebouwde browser, met eigen testdata die ik zelf opruim):
  - 13a: een programma met `DIM`, twee dimensies, een stringrij en `READ`; `LIST` toont de `DIM`-regel volledig; `SAVE`, `NEW`, `LOAD`, `RUN`.
  - 13b: `PRINT EXP(710)` toont `Overflow`; een kleine sinusgolf in `SCREEN 2` met `PSET`.
  - 13c: `RANDOMIZE 7` en twee keer `RUN` geven dezelfde getallen.

### Wat deze slice níét valideert

- Snelheid met arrays in lussen van honderdduizenden stappen: slice 14.
- Verschillen in de wiskundefuncties tussen browsers: de gebruiker draait de slice zelf in Firefox.
- Gelijkheid met een echte MSX (indexafronding, negatieve index, reeksen van `RND`): niet te controleren zonder een MSX of emulator.

## Done wanneer

- [ ] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [ ] Gebruikers-akkoord op dit document, de aannames en ADR-0016.
- [ ] Alle tests groen en Biome schoon.
- [ ] Alle acceptance criteria hierboven afgevinkt.
- [ ] Handmatige check gedaan, vóór de slice groen gemeld wordt.
- [ ] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [ ] README bijgewerkt.
- [ ] Commits met slice-nummer en story-ID's.

## Werkwijze

<!-- in te vullen bij het bouwen -->

## Handmatige check

<!-- in te vullen -->

## Spec-review (2026-12-21)

<!-- in te vullen na de review -->

## Code review

<!-- in te vullen na de review -->
