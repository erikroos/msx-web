# Slice 12 — Joystick, BEEP, STOP/CONT en MSX-tekens

> *Correctie 2026-12-22 (slice 15, akkoord van de gebruiker):* uitspraken in dit doc dat `THEN 10` een `Syntax error` geeft (bevinding B1) beschrijven de toestand van slice 12; sinds slice 15 is `THEN <regelnr>` geldig (BR-39).

> **Status: done** (2026-12-20). Spec-review en code review verwerkt; gebruikers-akkoord op dit document, de 21 aannames en ADR-0013/0014/0015. Firefox-test door de gebruiker: akkoord.

## Doel

Vier losse gaten dichten die samen "spelen en debuggen als op een MSX" mogelijk maken: ingehouden cursortoetsen en spatie uitlezen (`STICK`, `STRIG`), een pieptoon (`BEEP`), een programma onderbreken en hervatten (`STOP`, `CONT`) en de MSX-tekens boven code 127 (`CHR$`). Daarnaast vier reparaties van fouten die hierbij boven kwamen.

## Triage (CLAUDE.md)

- **Fase 0:** ja. `BEEP` haalt een deel van "Geluid" uit out-of-scope; joystick-via-toetsen en de MSX-tekenset komen in scope.
- **Fase 1:** ja. US-016 t/m US-019, BR-32 t/m BR-35; BR-13, BR-21 en BR-28 wijzigen; nieuwe AC's bij US-002, US-003, US-012 en US-013.
- **Fase 2:** ja. ADR-0013 (geluid), ADR-0014 (tekenrepresentatie), ADR-0015 (hervatbare run); correctie op ADR-0005.
- **Fase 3:** ja. Nieuwe slice 12; slice 10 vervalt.

## Opbouw

Eén slice, vijf delen, elk met eigen rode tests, handmatige check en commit:

| Deel | Inhoud | AC's |
|---|---|---|
| 12-0 | Vier reparaties | AC-002.8–9, AC-012.9, AC-013.4–5 |
| 12a | `STICK(n)`, `STRIG(n)` | AC-016.1–.8 |
| 12b | `BEEP` | AC-017.1–.8 |
| 12c | `STOP`, `CONT` | AC-018.1–.17, AC-003.10–11 |
| 12d | MSX-tekens 128–255 | AC-019.1–.7 |

De criteria staan in [`01-functional.md`](../01-functional.md).

## Acceptance criteria

Afgevinkt op de geautomatiseerde tests; wat ook in de browser is nagekeken staat bij *Handmatige check*.

- [x] AC-002.8–10, AC-012.9–11, AC-013.4–5, AC-004.8 — `tests/ui/terminal.slice-12-repairs.spec.ts`, `tests/interpreter/runtime.us-002.spec.ts`
- [x] AC-016.1–.8 — `key-state.spec.ts`, `runtime.us-016.spec.ts`, `terminal.us-016.spec.ts`
- [x] AC-017.1–.8 — `runtime.us-017.spec.ts`, `beeper.spec.ts`, `terminal.us-017.spec.ts`. Het `CONT`-deel van AC-017.4 is niet apart getest: hervatten na `BEEP` loopt via dezelfde positie als de andere break-tests.
- [x] AC-018.1–.17, AC-003.10–12 — `runtime.us-018.spec.ts`, `terminal.us-018.spec.ts`
- [x] AC-019.1–.7 — `charset.spec.ts`, `terminal.us-019.spec.ts`

## 12-0 — Vier reparaties

| Fout | Hoe vastgesteld | Criterium |
|---|---|---|
| `RUN` wist de variabelen niet (BR-16). De test van AC-002.7 slaagt omdat regel 10 de variabele zelf zet. | proefscript: `0`, daarna `5` | AC-002.8 |
| `PRINT "A";` in een programma gaat toch naar een nieuwe regel (BR-11). | proefscript | AC-002.9 |
| `INKEY$` geeft nooit Enter (BR-28): `main.ts` laat alleen toetsen van één teken door. | code gelezen | AC-013.4–5 |
| Na een programma dat in `SCREEN 2` eindigt, is wat je typt onleesbaar; alleen herladen helpt. | proefscript (schermlaag) en `style.css` | AC-012.9 |

Aanpak:

- De toetslistener voor `INKEY$` verhuist van `main.ts` naar een testbare module `src/ui/key-listeners.ts`. `mountTerminal` zet hem aan vóór de input-reader. De tests lopen via die listener.
- Nu `;` de regel echt openhoudt, begint een melding daarna zelf op een nieuwe regel (BR-7).
- Bij het bouwen nagaan dat geen voorbeeld-listing op een van deze fouten leunt (op 2026-12-20 gecontroleerd: alle spel-listings schakelen zelf terug naar `SCREEN 0`).

**Bijgekomen tijdens het bouwen** (2026-12-20): na een `INPUT` stond de invoer weer op de prompt terwijl het programma nog draaide, zodat toetsen werden getypt en Enter commando's uitvoerde (code gelezen, bevestigd met een test). Criterium: AC-004.8.

## 12a — `STICK` en `STRIG`

- `KeyState` (`src/interpreter/key-state.ts`): verzameling ingedrukte toetsen met `press`, `release`, `clear`. DOM-vrij.
- `key-listeners.ts` voedt hem; `blur` van het venster en het loslaten van Cmd/Meta wissen alles (macOS levert geen `keyup` zolang Cmd ingedrukt is).
- `keydown` telt niet vanuit een formulierveld of met Ctrl, Alt of Meta; `keyup` wordt altijd verwerkt, anders blijft een toets hangen.
- `STICK` en `STRIG` worden eigen expressie-soorten, zoals `Inkey` (ze hebben toestand nodig, `callFunction` is puur).
- Tijdens `RUN` krijgen pijltjes en spatie `preventDefault` op `keydown` en `keyup`, en verliest een gefocuste knop de focus bij de start. Anders scrolt de pagina, of laadt spatie een listing uit het datarecorderpaneel.

## 12b — `BEEP`

Ontwerp: [ADR-0013](../decisions/0013-geluid-webaudio.md).

- `SoundApi { beep(signal?: AbortSignal): Promise<void> }` in `src/interpreter/sound-api.ts`; implementatie in `src/ui/beeper.ts`.
- `beep()` wacht op een timer, niet op gebeurtenissen van de `AudioContext` (die komen bij geblokkeerde audio mogelijk niet), en wordt bij een break verworpen met `AbortError`.
- De `AudioContext` wordt aangemaakt of hervat bij een `keydown` of klik.

## 12c — `STOP` en `CONT`

Ontwerp: [ADR-0015](../decisions/0015-hervatbare-run.md).

- De scheduler voert elke programmaregel uit als platte lijst met sprongen, zodat ook een plek binnen een `IF`-tak een adres heeft. Daarmee verdwijnt een bestaande fout: na `GOSUB` of `FOR` in een `IF`-tak vervalt nu de rest van de tak (AC-003.10–11).
- Alleen vóór een statement wordt op een break gecontroleerd, zodat een openstaande `GOTO`, `GOSUB`, `RETURN`, `FOR` of `NEXT` altijd wordt verwerkt (AC-018.5).
- Terug naar `SCREEN 0` bij break en fout zit op één plek in de scheduler.

## 12d — MSX-tekens 128–255

Ontwerp: [ADR-0014](../decisions/0014-msx-tekenset.md).

- `src/interpreter/charset.ts`: tabel MSX-code ↔ teken, in beide richtingen.
- `CHR$`, `ASC` en de bytes van `SPRITE$` gaan via de tabel (`STRING$` neemt een string en hoeft niet). `renderer.ts` vervangt via één hulpfunctie alleen de tekens zonder gangbaar lettertype.
- Schermcellen krijgen een vaste breedte (nu alleen `min-width: 1ch`), zodat een breder reserve-lettertype de rij niet verschuift.
- **Tabel gecontroleerd** (2026-12-20) tegen een tweede bron: openMSX, `share/unicodemaps/character_set_mappings/MSXVID.TXT` (uit Unicode L2/21-235). De eerste versie (Engelse Wikipedia) week op 4 van de 127 codes af: B6 en B7 zijn `Ũ ũ` (niet `Ű ű`), BC is `◇` (niet `◊`), ED is `∅` (niet `⌀`). openMSX is aangehouden.

## Bestaande tests die wijzigen

- `tests/interpreter/parser.program.spec.ts:136` — `STOP`/`CONT` geeft nu `Syntax error`.
- `tests/interpreter/functions.spec.ts:90` — `CHR$(255)` geeft nu U+00FF.

## Niet in scope

- Echte joysticks (Gamepad API); `STICK(1..2)` en `STRIG(1..4)` geven 0.
- `ON STRIG GOSUB`, `ON STOP GOSUB`, `STOP ON/OFF`.
- `PLAY`, `SOUND`, `PRINT CHR$(7)` als piep, volumeknop of dempen.
- De grafische tekens achter `CHR$(1)` en typen via een GRAPH-toets.
- `RND`-seed.
- Bestaande voorbeeld-listings ombouwen naar `STICK` of `BEEP`.

## Aannames (ter bevestiging — niet in de spec gevonden)

Joystick:

1. Tegengestelde pijltjes heffen elkaar op (links + rechts = 0).
2. `STICK(n)` buiten 0–2 en `STRIG(n)` buiten 0–4 geven `Illegal function call`; een gebroken `n` wordt naar beneden afgerond. De geraadpleegde bronnen noemen alleen het geldige bereik.
3. Toetsen in een formulierveld of met Ctrl, Alt of Meta tellen niet.

Geluid:

4. `BEEP` is een blokgolf van 1316 Hz (msx.org, MSX1), 100 ms, op lage sterkte. Duur en sterkte zijn een keuze.
5. Het programma wacht tijdens `BEEP`; in directe modus komt `Ok` meteen. Meerdere piepjes klinken na elkaar.
6. Zonder werkende audio is `BEEP` stil en wacht het programma even lang.
7. `CONT` na een break tijdens `BEEP` gaat verder ná de `BEEP`.

Onderbreken en hervatten:

8. `CONT` gaat verder bij het eerstvolgende statement, ook midden op een regel. msx.org zegt "op de volgende regel"; Microsoft BASIC hervat per statement. Niet op een echte MSX nagekeken.
9. `CONT` kan niet (`Can't continue`) in de gevallen van BR-34. De melding en het verbod binnen een programma komen van msx.org; de overige gevallen niet.
10. `STOP` meldt `Break in <regel>`, hetzelfde als Esc. In directe modus doet `STOP` niets.
11. `A = 5 : CONT` voert eerst `A = 5` uit; wat na `CONT` staat vervalt. `CONT` in een `IF` geeft `Can't continue`.
12. Na een break tussen twee statements noemt `Break in` de regel van het statement dat aan de beurt is.
13. `RUN` en `CONT` legen de `INKEY$`-buffer.

Scherm:

14. **Break of fout in `SCREEN 2` schakelt meteen terug naar `SCREEN 0`,** anders is de melding onzichtbaar. `CONT` van een grafisch programma loopt daarna op het eerste tekenstatement vast (`Illegal function call`). Alternatief: in `SCREEN 2` blijven en de melding over het beeld tonen; dat is meer werk.
15. **Eindigt een programma gewoon in `SCREEN 2`, dan blijft het beeld staan tot je een teken of Enter typt;** dan komt `SCREEN 0` terug. Een echte MSX schakelt meteen terug, waarna een tekening zonder wachtlus direct verdwijnt. Alternatief: dat MSX-gedrag overnemen.

Tekens:

16. De variant is MSX International.
17. De 13 tekens zonder gangbaar lettertype (codes C3, C5, C9–D2, D7 hex) en code FF krijgen intern een eigen plek en tonen een benaderend teken uit U+2500–U+25FF.
18. Een teken dat niet in de MSX-tabel staat (bijv. `Ê`, `€`) geeft bij `ASC` de waarde 63 (`?`).
19. Tekstvergelijking (`<`, `>`) van tekens boven 127 volgt Unicode, niet de MSX-volgorde.
20. **Gedrag verandert:** `CHR$(233)` toont nu `é`, straks `Θ`.

Algemeen:

21. `STICK`, `STRIG` en `BEEP` worden gereserveerde woorden. Een bewaard programma met zo'n variabelenaam geeft bij `LOAD` een `Device I/O error` en bij uploaden `Regel N: syntax error`.

## Tests

Tests komen eerst en draaien eerst rood. Uitzondering: AC-019.3, .5 en .6 slagen nu al en bewaken alleen tegen terugval.

- **Unit:** `key-state`, `charset` (heen en terug voor alle 256 codes), `beeper` met een nep-`AudioContext`, lexer/parser voor `STICK`, `STRIG`, `BEEP`, `STOP`, `CONT`, serializer (`LIST`).
- **Integration:** runtime en scheduler per AC, met nep-`SoundApi`, eigen `KeyState` en `stepsPerYield: 1` voor de break-tests.
- **DOM:** `key-listeners` (inclusief `blur`, formulierveld, volgorde met de input-reader), `preventDefault` tijdens `RUN`, `CONT` via de REPL, renderer-vervanging.
- **Handmatig (per deel, Chrome en Firefox):** pijltjes en spatie in een testprogramma; hoorbare piep na een verse paginalaad; Esc → `CONT` in een lus; `CHR$`-blokken netjes in het raster; `SCREEN 2`-programma dat eindigt.

### Wat deze slice níét valideert

- Of de piep en de tekens er precies zo uitzien en klinken als op een MSX1.
- Toetsenborden die bepaalde combinaties niet samen doorgeven (ghosting).
- Safari.

## Buiten deze slice gezien

- Niets van het gevondene blijft open; de fouten uit de review zijn in 12-0 of 12c opgenomen.

## Done wanneer

- [x] Spec-review door een tweede agent, uitkomst hieronder vastgelegd.
- [x] Akkoord van de gebruiker op dit document, de aannames en ADR-0013/0014/0015.
- [x] Alle tests groen en Biome schoon (869 tests, typecheck schoon).
- [x] Alle acceptance criteria afgevinkt.
- [x] Handmatige check gedaan: ingebouwde browser (Chromium) door de agent, Firefox door de gebruiker.
- [x] Code review gedaan; fixes eerst in de spec.
- [x] Commits met slice-nummer en story-ID's.

## Werkwijze

Per deel: tests eerst en rood, dan code, dan volledige tests, typecheck en Biome, dan de browser, dan een commit. Afwijkingen van het plan:

- Vijfde reparatie in 12-0 (AC-004.8), gevonden vóór 12c.
- AC-018.5 is met een mutatie nagetrokken: met de oude break-controle terug faalt de test op breekpunt 2 (`NEXT without FOR`).
- In de browser afgevangen: `overflow: hidden` op de schermcellen sneed accenten van hoofdletters af (jsdom ziet dat niet).

## Handmatige check

Ingebouwde browser (Chromium), dev-server, zonder iets te bewaren. Daarna Firefox door de gebruiker: akkoord (2026-12-20). De opmerkingen *niet gecontroleerd* hieronder zijn van vóór die test.

- **12-0** (2026-12-20): `PRINT X;` + `PRINT "B"` geeft `0 B` op één regel, ook bij de tweede `RUN`; `Division by 0` na `PRINT "A";` staat op een eigen regel; Enter geeft `ASC(INKEY$)` = 13; na een `SCREEN 2`-programma blijft het beeld staan en haalt `r` het tekstscherm terug.
- **12a** (2026-12-20): een wachtlus op `STICK(0)` stopt bij een vastgehouden pijl-links; spatie geeft `STRIG(0)` = -1 en na loslaten 0; de standaardactie van pijlen en spatie is tegengehouden; spatie typen tijdens `INPUT` werkt nog. Een heel korte tik kan tussen twee lezingen vallen, zoals op een echte MSX: `STICK` leest wat nú ingedrukt is.
- **12b** (2026-12-20): `BEEP : BEEP` plant twee blokgolven van 1316 Hz en 100 ms na elkaar in op een draaiende `AudioContext` (gemeten, niet beluisterd); Esc breekt een reeks pieptonen af met `Break in 20`. **Niet gecontroleerd:** of de toon goed klinkt, ook niet in Chrome of Firefox.
- **12c** (2026-12-20): Esc in een lus, `PRINT I`, `CONT` loopt door; na een regel toevoegen `Can't continue`; `INPUT` met Esc en `CONT` vraagt opnieuw; `[STOP]` in een `SCREEN 2`-programma geeft `Break in 30` in `SCREEN 0` en `CONT` hervat. Een melding na `LOCATE` overschrijft bestaande tekst, zoals gewone uitvoer.
- **Na de review** (2026-12-20): `PRINT "ABCDEF"; : PRINT "X","Y"` zet `Y` op de tweede tab-kolom; HELLO laden met een tekening op het scherm geeft `SCREEN 0` met `Ok`.
- **12d** (2026-12-20): alle tekens 128–255 getoond; de kolommen blijven recht en accenten op hoofdletters zijn heel (eerst afgesneden door `overflow: hidden`, verwijderd). Niet vergeleken met een echte MSX.

## Spec-review

2026-12-20, verse general-purpose subagent op concept-r1. Advies: `fix-eerst`. De blockers en de punten over `THEN`, `PRINT` in `SCREEN 2`, `IF`-takken, het paneel en de bestaande fouten zijn daarna met code of proefscript nagelopen.

| # | Bevinding | Verwerkt |
|---|-----------|----------|
| B1 | AC-013.4 en AC-016.8 gebruikten `THEN 10` (`Syntax error`) | `THEN GOTO 10` |
| B2 | AC-018.13: `PRINT 1/0` in `SCREEN 2` faalt al op `PRINT` | `A = 1/0` |
| B3 | AC-018.5 kon een overgeslagen `GOTO` niet zien | nieuw programma; met proefscript: ` 51  50 ` en zonder `GOTO` ` 51  0 ` |
| B4 | AC-018.8 slaagde ook als de toestand nooit werd weggegooid | eerst `STOP`, dan `CONT` naar einde, `END` of fout |
| B5 | programmaversie werd bij de break vastgelegd; het paneel kan tijdens een run laden | vastleggen bij de start van `RUN`; AC-018.15 |
| K1 | `CONT` naast andere statements, `BEEP : BEEP` direct | aanname 11 en 5; AC-018.16 |
| K2 | `BEEP` en onderbreken onbeslist; duur zonder test | aanname 7; AC-017.4, .6, .8 |
| K3 | `INPUT` in een `IF`-tak hervatte verkeerd | platte uitvoering (ADR-0015); AC-018.17 |
| K4, K5 | listener niet testbaar; filters en buffer onbeslist | `key-listeners.ts`; AC-013.4–5, AC-016.8; aanname 13 |
| K6 | drie AC's al groen | gemarkeerd als regressiebewaking; AC-019.6 kreeg code 219 |
| K7 | AC-019.7 vroeg iets wat een gebruiker niet kan | herschreven |
| K8 | celbreedte, dubbele schrijfplek, vervangtekens | 12d en aanname 17 |
| K9 | aanname over `LOAD`-melding klopte niet | aanname 21 |
| K10 | brekende tests niet genoemd | sectie *Bestaande tests die wijzigen* |
| K11 | veel uitgangen voor `SCREEN 0`; dubbele break-controle | 12c |
| K12 | ADR-0005 en runtime-contract verouderd | gecorrigeerd met datum |
| Buiten slice | dode REPL, `PRINT ;`, `Break` achter de prompt | 12-0 en AC-018.6 |

## Code review

2026-12-20, verse general-purpose subagent met spec en diff `7b17dc4..9048045`. Alle punten eerst met een rode test gereproduceerd, spec bijgewerkt, dan gerepareerd.

| # | Bevinding | Verwerkt |
|---|-----------|----------|
| 1 | `PRINT ,` rekende de tab-kolom vanaf het begin van het statement, niet vanaf de cursor (zichtbaar geworden door AC-002.9) | AC-002.10 |
| 2 | voorbeeld laden uit het paneel verliet `SCREEN 2` niet; de test riep `runReplLine` aan en raakte dat pad niet | AC-012.10, ook voor upload |
| 3 | een `FOR` van nul keer kon een `NEXT` in een `IF`-tak vinden (regressie uit 12c) | AC-003.12, aanvulling ADR-0015 |
| 4 | plakken in het zoekveld belandde op het BASIC-scherm (bestond al) | formulierveld-regel |
| Ontwerp | een nog ingedrukte speltoets die herhaalt wiste de eindtekening | AC-012.11, verfijnt aanname 15 |
