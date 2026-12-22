# Slice 15 — Klassieke listings: `THEN <regelnr>`, losse `DATA`, `DEFINT`/`DEFSNG`/`DEFDBL`, `TAB` en `.BAS`-import van MSX-DOS-bestanden

> **Status: gedaan, lokaal gecommit; nog niet gepusht** (2026-12-22). Code review verwerkt. Spec-review verwerkt (zie onderaan). Gebruikers-akkoord op dit document, de aannames en ADR-0017 ("Akkoord, bouwen", 2026-12-22).

## Doel

Een gewone, "klassieke" MSX-BASIC-listing laadt en draait in msx-web zonder dat je hem eerst moet herschrijven. Aanleiding: de `MICROGPT.BAS` van een collega van de gebruiker (91 regels) wordt nu op 11 regels afgewezen met `Syntax error`; doordat regel 110 ontbreekt doet de training 0 stappen. Er zijn vijf obstakels, vier in de taal en één in de import:

1. `IF … THEN <regelnummer>` en `ELSE <regelnummer>` (4 regels in dat bestand).
2. `DATA`-items zonder aanhalingstekens (6 regels).
3. `DEFINT`, `DEFSNG`, `DEFDBL` (1 regel).
4. `TAB(n)` in `PRINT`. Nu leest `TAB(6)` als een array-element met waarde 0 en `TAB(15)` geeft `Subscript out of range` (de automatische rij heeft 11 elementen); regel 330 van de listing zou dus crashen.
5. **De bestandsvorm.** Het bestand heeft CRLF-regeleinden en eindigt op een Ctrl-Z (`0x1A`, het MSX-DOS-eindteken). De upload geeft nu `Regel 92: ontbreekt regelnummer. Niets geladen.` en een `\r` aan het eind van een regel blijft in `REM`-tekst en zou in `DATA`-tekst terechtkomen.

## Triage (CLAUDE.md)

- **Fase 0:** nee; gedrag binnen de bestaande scope ("MSX-BASIC, een subset").
- **Fase 1: ja.** Nieuwe story US-023, nieuwe regels BR-39 t/m BR-43; aanpassing van BR-3, BR-4, BR-10, BR-11, BR-17, de import (US-009) en Bijlage A; en twee eerdere productkeuzes worden omgedraaid: slice 3, aanname 6 (`IF THEN <regelnr>` uit scope) en slice 4, productkeuze 3 (alleen `"…"`-strings in `DATA`, door de gebruiker bevestigd op 2026-12-10). Meer dan één AC en BR geraakt: **expliciete bevestiging van de gebruiker nodig**.
- **Fase 2: ja.** De lexer wordt contextgevoelig voor `DATA`: **ADR-0017** (voorgesteld, met alternatieven; vraagt akkoord). Verder parser, `PRINT`-uitvoer, `ScreenApi` (regelbreedte), serializer, import.
- **Fase 3:** nieuwe slice 15 in `03-plan.md`.

## Wat de spec nu zegt (geciteerd)

- **BR-4:** "Alleen `$` maakt een string-variabele; `%`, `!`, `#` wijzigen type noch gedrag."
- **Slice 3, aanname 6:** "`IF THEN <regelnr>`-sneltoets: uit scope. `IF 1 THEN 100` → `Syntax error`." (staat op vier plekken in dat doc; code: `parser.ts`, `parseIf`; test: `tests/interpreter/parser.program.spec.ts`).
- **Slice 4, productkeuze 3:** "alleen `"…"`-quoted strings; `DATA HELLO` → `Syntax error`" (test: `tests/interpreter/parser.input-data.spec.ts`, "DATA HELLO (unquoted) → Syntax error").
- **BR-10:** "DATA-items staan in regelvolgorde in één gedeelde lijst. `READ V` neemt het volgende item … type-mismatch → `Type mismatch`." AC-005.5: `DATA "HELLO"` in een getalvariabele geeft `Type mismatch in 20`. Slice 4, aanname 7: een afsluitende komma is `Syntax error`. Slice 4, aanname 3: `VAL` volgt `/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/`.
- **BR-17:** "`LIST` normaliseert alle keywords en variabelenamen naar hoofdletters; stringliterals en REM-commentaar blijven letterlijk zoals getypt."
- **Edge cases:** "Niet-ASCII in source: toegestaan in string-literals; buiten literals → `Syntax error`."
- **Bijlage A:** `TAB`, `SPC`, `WHILE`, `WEND`, `USING` zijn "gereserveerd voor latere slices". (De lexer kent geen van de vijf als sleutelwoord; dat is een bestaande afwijking, zie "Opgemerkt".)

## Voorgestelde spec-tekst (gaat bij stap 0 in `01-functional.md`)

> **US-023 — Klassieke listings laden.** **Als** gebruiker **wil ik** een listing uit een MSX-boek of van een collega kunnen laden en draaien **zodat** ik hem niet hoef te herschrijven voor msx-web. *(Slice 15.)*
>
> - **BR-39 `THEN`/`ELSE` met regelnummer.** `IF cond THEN <regelnr>` en `ELSE <regelnr>` springen naar dat regelnummer, als `GOTO`; het regelnummer volgt de regels van `GOTO` (BR-1; een regel die niet bestaat geeft bij uitvoeren `Undefined line number`). Elke tak mag een regelnummer of statements zijn (`IF c THEN 100 ELSE PRINT "N"`). Na `THEN <regelnr>` mag alleen het einde van de regel of `ELSE` volgen, en na `ELSE <regelnr>` alleen het einde van de regel; al het andere (`THEN 100 : PRINT 1`, `ELSE 200 ELSE 300`, `THEN 100 ELSE` zonder tak) is `Syntax error`. In directe modus doet een genomen `THEN <regelnr>` wat `GOTO` daar doet: `Syntax error`. `LIST` toont de vorm zoals getypt: `THEN 100` blijft `THEN 100` en `THEN GOTO 100` blijft `THEN GOTO 100`.
> - **BR-40 `DATA` zonder aanhalingstekens.** Een `DATA`-item is een getal, een tekst tussen aanhalingstekens, of tekst zonder aanhalingstekens. Tekst zonder aanhalingstekens loopt tot de volgende `,` of `:` of het einde van de regel; spaties en tabs vooraan en achteraan vallen weg, spaties binnenin blijven, hoofd- en kleine letters blijven zoals getypt, en sleutelwoorden zijn gewone tekst (`DATA rem,print`). Een item is een getal als het (na wegtrimmen) voldoet aan `/^[+-]?\s*(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/` (de regel van `VAL`, slice 4, aanname 3, met toegestane spaties na het teken zoals tot nu toe); al het andere is tekst, ook `1.2.3`, `-`, `.`, `1E`, `&H10` en `1 2`. Een tekst die in een getalvariabele wordt gelezen geeft `Type mismatch`. Niet-ASCII-tekens zijn toegestaan in `DATA`-tekst (`DATA café`); stuurtekens (code < 32, behalve tab) zijn `Syntax error` in tekst zonder aanhalingstekens (tussen aanhalingstekens zijn ze toegestaan, zoals in een stringliteral). Een `\r` aan het eind van de regel wordt genegeerd, zoals elders in de lexer. Een getal dat niet eindig is (`1E999`) is `Syntax error`. Een leeg item (`DATA 1,,2`), een afsluitende komma, een aanhalingsteken midden in een item zonder aanhalingstekens (`ab"c`) en rommel na een gesloten tekst (`"a"b`) zijn `Syntax error`; een `:` binnen aanhalingstekens hoort bij de tekst. `LIST` en `SAVE` geven een item terug zoals het getypt is, getrimd: een tekst zonder aanhalingstekens blijft zonder, een tekst met aanhalingstekens blijft met (zodat een tekstitem een regel nooit langer maakt en opnieuw intypen altijd kan; een getal wordt zoals altijd in de gewone schrijfwijze teruggegeven, `1E5` wordt `100000`). Een `DATA` in een `IF`-tak wordt, zoals nu, niet verzameld; een `ELSE` achter zo'n `DATA` hoort bij de `DATA`-tekst (zoals op een MSX), dus `IF c THEN DATA 5 ELSE PRINT 1` is geen `IF` met twee takken. *(Aangevuld 2026-12-22 na de code review van slice 15.)*
> - **BR-41 `DEFINT`/`DEFSNG`/`DEFDBL`.** `DEFINT lijst` (ook `DEFSNG`, `DEFDBL`), waarbij de lijst bestaat uit enkele letters en letterbereiken (`I-N`, `A-H,O-Z`, `X`, `I-I`), wordt geaccepteerd als statement en doet niets, net als de suffixen `%`, `!`, `#` (BR-4). Hoofd- en kleine letters zijn gelijk; `LIST` toont hoofdletters en `, ` tussen de delen (`DEFSNG A-H, O-Z`). Fout (`Syntax error`): geen letters, een bereik dat niet oploopt (`N-I`), een afsluitende komma, een letter met suffix (`A$`), een naam van meer dan één letter (`AB`) en cijfers. `DEFSTR` is gereserveerd, maar niet ondersteund (`Syntax error`), omdat het het type zou veranderen. **Let op:** op een echte MSX kapt `DEFINT` af op gehele getallen (`DEFINT A-Z : X=7/2 : PRINT X` geeft 3); msx-web geeft 3.5. De README en deze regel zeggen dat.
> - **BR-42 `TAB(n)` in `PRINT`.** `TAB(n)` is een `PRINT`-item (naast uitdrukkingen, gescheiden door `;` of `,`) en zet de cursor op kolom `n` (0 is de linkerrand; `PRINT TAB(5);"B"` zet de `B` in kolom 6) door spaties af te drukken. `n` wordt afgerond op een geheel getal (`TAB(2.7)` is `TAB(3)`). Staat de cursor al op of voorbij kolom `n`, dan gebeurt er niets. `n` ligt tussen 0 en de regelbreedte min 1 (39 in `SCREEN 0`, 31 in `SCREEN 1`); daarbuiten `Illegal function call`. Een tekst als argument is `Type mismatch`. `TAB` buiten `PRINT` of als onderdeel van een uitdrukking (`A=TAB(3)`, `PRINT 1+TAB(3)`, `PRINT "A" TAB(3)`) is `Syntax error`. In `SCREEN 2` geeft elke `PRINT` al `Illegal function call` (AC-012.8). De kolom wordt bepaald uit de cursor aan het begin van de `PRINT` plus wat in dezelfde `PRINT` al is afgedrukt; regels die langer zijn dan het scherm breed is (wrap, BR-11) vallen buiten deze regel.
> - **BR-43 Import van `.BAS`-bestanden uit MSX-DOS en Windows.** De import (upload, US-009) behandelt `\r\n` en een los `\r` als regeleinde en negeert één afsluitend `\x1A` (het MSX-DOS-eindteken) met eventueel regeleinden erna. Een `\r` komt daardoor nooit in `REM`-tekst, `DATA`-tekst of een stringliteral terecht. Een `\x1A` midden in het bestand, of meer dan één `\x1A` aan het eind, blijft een fout: de melding van een regel zonder regelnummer (`Regel N: ontbreekt regelnummer`). *(Aangevuld 2026-12-22 na de code review van slice 15.)*
>
> **Bijlage A:** `TAB` van "later" naar "in scope"; `DEFINT`, `DEFSNG`, `DEFDBL` en `DEFSTR` erbij. **BR-3:** die woorden zijn dus geen variabelenamen meer. **BR-11:** `TAB` als `PRINT`-item. **BR-17/`LIST`:** `TAB`, `DEF…`, `DATA` en `THEN <regelnr>` zoals hierboven. **Edge cases:** de regel over niet-ASCII krijgt "behalve in `DATA`-tekst".

## Acceptance criteria (uit dit doc, hier afvinken)

Bij afvinken: noem de test(s) en "handmatig" waar het ook in de browser is nagelopen. Alle voorbeelden draaien als programma (`RUN`), tenzij anders staat. De criteria die al groen zijn voordat er code is (regressiewaarborgen, bijvoorbeeld `Syntax error` die blijft) zijn met ⚓ gemerkt; die zijn niet rood te krijgen en dat is de bedoeling.

**`THEN`/`ELSE` met regelnummer (BR-39)**

- [x] **AC-023.1** — Given `10 IF 1 THEN 100` / `20 PRINT "A"` / `30 END` / `100 PRINT "B"`, then verschijnt `B` (en niet `A`).
- [x] **AC-023.2** — Given `10 A=0` / `20 IF A THEN 100` / `30 PRINT "X"` / `40 END` / `100 PRINT "Y"`, then verschijnt `X` en niet `Y`.
- [x] **AC-023.3** — Given `10 A=1` / `20 IF A THEN 100 ELSE 200` / `30 END` / `100 PRINT "J" : END` / `200 PRINT "N"`, then verschijnt `J`; met `A=0` verschijnt `N`. Ook gemengd: `IF A THEN 100 ELSE PRINT "N"` en `IF A THEN PRINT "J" ELSE 200`. Een geneste `IF 1 THEN IF 0 THEN 100 ELSE 200 ELSE 300` kiest de dichtstbijzijnde `ELSE` (zoals nu bij statements).
- [x] **AC-023.4** — Given `10 IF 1 THEN 999`, then verschijnt `Undefined line number in 10`. Given `10 IF 0 THEN 999` / `20 PRINT "OK"`, then verschijnt `OK`.
- [x] **AC-023.5** ⚓ — Given een regel `10 IF 1 THEN 100 : PRINT 1`, of `10 IF 1 THEN 1.5`, of `10 IF 1 THEN 70000`, of `10 IF 1 THEN -5`, of `10 IF 1 THEN 100 ELSE`, of `10 IF 1 THEN 100 ELSE 200 : PRINT 1`, of `10 IF 1 THEN 100 ELSE 200 ELSE 300`, when ik de regel invoer, then verschijnt `Syntax error` en de regel wordt niet bewaard. *(De eerste en de laatste drie zijn rood vóór de bouw; de middelste drie zijn al `Syntax error`.)*
- [x] **AC-023.6** — Given de regels `20 IF A THEN 100 ELSE 200` en `30 IF A THEN GOTO 100`, when `LIST`, then staan ze er precies zo (de vorm blijft zoals getypt); `SAVE` en `LOAD` geven hetzelfde terug. Het gedrag van `THEN GOTO 100` is ongewijzigd.
- [x] **AC-023.7** — Given `10 A=A+1 : IF A<20000 THEN 10` / `20 PRINT A`, when ik midden in de lus afbreek (`Break in 10`) en `CONT` geef, then eindigt het programma met `20000` (BR-13, BR-34).
- [x] **AC-023.8** — In directe modus geeft `IF 1 THEN 20` `Syntax error` (zoals `GOTO 20` en `IF 1 THEN GOTO 20`); `IF 0 THEN 20` doet niets. *(Let op: de eerste helft slaagt nu al, maar om een andere reden: de parser weigert `THEN 20` nog. De tweede helft is rood. De test moet dus ook `IF 0 THEN 20` bevatten, anders bewijst hij niets.)*

**`DATA` zonder aanhalingstekens (BR-40, ADR-0017)**

- [x] **AC-023.9** — Given `10 DATA emma,julia` / `20 READ A$,B$` / `30 PRINT A$;B$`, then verschijnt `emmajulia` (kleine letters blijven klein).
- [x] **AC-023.10** — Given `10 DATA   mooi weer  ,  a b ` (ook met een tab als scheiding) / `20 READ A$,B$` / `30 PRINT "[";A$;"][";B$;"]"`, then verschijnt `[mooi weer][a b]`.
- [x] **AC-023.11** — Given `10 DATA 1,twee,"3,4",-5,.5` / `20 READ A,B$,C$,D,E` / `30 PRINT A;B$;C$;D;E`, then verschijnt ` 1 twee3,4-5  .5 ` (getallen krijgen hun gewone `PRINT`-spaties; de aanhalingstekens beschermen de komma).
- [x] **AC-023.12** — Given `10 DATA a,b : PRINT "X"` / `20 READ A$,B$` / `30 PRINT A$;B$`, then verschijnt `X` en daarna `ab` (de `:` beëindigt de `DATA`). Given `10 DATA "a:b",c` / `20 READ A$,B$`, then is `A$` gelijk aan `a:b`. Een `DATA` midden in een regel (`10 PRINT "X" : DATA a`) werkt als nu.
- [x] **AC-023.13** — Given `10 DATA abc` / `20 READ A`, then verschijnt `Type mismatch in 20`. Idem voor `DATA &H10`, `DATA 1.2.3` en `DATA 1 2`. Given `10 DATA 1E5,+5,5.,- 5` / `20 FOR I=1 TO 4 : READ A : PRINT A; : NEXT`, then verschijnt ` 100000  5  5 -5 ` (het getalpatroon van BR-40; `- 5` blijft −5).
- [x] **AC-023.14** ⚓ — Given `10 DATA a,` of `10 DATA 1,,2` of `10 DATA ab"c` of `10 DATA "a"b` of `10 DATA "abc`, when ik de regel invoer, then verschijnt `Syntax error`. Given `10 DATA a` + een stuurteken (code 7) in de tekst, then idem.
- [x] **AC-023.15** — Given `10 DATA café,Zoë`, when `RUN`, then geeft `READ` die woorden terug; tekst met niet-ASCII-tekens buiten `DATA` en buiten literals blijft `Syntax error` (`10 PRINT é`).
- [x] **AC-023.16** — Given `10 DATA rem,print,data` / `20 READ A$,B$,C$ : PRINT A$;B$;C$`, then verschijnt `remprintdata` (sleutelwoorden zijn tekst).
- [x] **AC-023.17** — Given de regels van AC-023.9, when `LIST`, then staat er `10 DATA emma,julia`; `10 DATA "a b",c` blijft zoals getypt, en `10 DATA   x  ,y` komt terug als `10 DATA x,y`. `LIST` van de teruggelezen regel is gelijk; dit geldt ook via `SAVE`/`LOAD` en download/upload van `.BAS`. Een regel van 250 tekens met losse `DATA`-tekst is na `LIST` nooit langer.
- [x] **AC-023.18** ⚓ — Bestaand gedrag blijft: `DATA 1,2,3`, `DATA "HELLO"`, `DATA ""`, `RESTORE N` (ook naar een regel met losse `DATA`-tekst), `READ` van een tekst in een getalvariabele en de foutgevallen uit US-005; een `DATA` in een `IF`-tak wordt niet verzameld (`10 IF 1 THEN DATA 5` / `20 READ A` → `Out of DATA in 20`); `10 DATA 5 : REM hi` werkt.

**`DEFINT`/`DEFSNG`/`DEFDBL` (BR-41)**

- [x] **AC-023.19** — Given `10 DEFINT I-N : K=2.7 : PRINT K` (ook `DEFSNG A-H,O-Z`, `DEFDBL X`, `DEFINT I-I`, kleine letters `defint a-c`), then verschijnt ` 2.7 ` zonder fout; in directe modus ook. `LIST` toont `10 DEFINT I-N : K = 2.7 : PRINT K` en `DEFSNG A-H, O-Z`.
- [x] **AC-023.20** ⚓ — Given een regel `10 DEFINT N-I` of `10 DEFINT` of `10 DEFINT 5` of `10 DEFINT A,` of `10 DEFINT A$` of `10 DEFINT AB` of `10 DEFSTR A`, when ik de regel invoer, then verschijnt `Syntax error`. *(Al `Syntax error` vóór de bouw.)*

**`TAB` (BR-42)**

- [x] **AC-023.21** — Given `SCREEN 0` en `10 PRINT "A";TAB(5);"B"`, then staat `A` in kolom 1 en `B` in kolom 6 (vier spaties ertussen). Given `10 PRINT 7;TAB(6);"X";TAB(15);"Y"`, then staan `X` en `Y` in kolom 7 en 16. Given `PRINT "ABCDEFGH";TAB(3);"Z"`, then staat `Z` direct achter `ABCDEFGH`. `TAB(0)` doet niets; `TAB(2.7)` is `TAB(3)`. `PRINT TAB(5)` zet de cursor en geeft een nieuwe regel. `LIST` van de regel is `10 PRINT "A";TAB(5);"B"` (de vorm die `PRINT` nu al krijgt: `;` en `,` zonder spaties eromheen). *(Gecorrigeerd 2026-12-22 tijdens het bouwen: het eerste concept noemde een spatie na `;`, maar de serializer schrijft die niet.)*
- [x] **AC-023.22** — Given `SCREEN 0` en `10 PRINT TAB(40)`, then verschijnt `Illegal function call in 10`. Given `SCREEN 1` en `10 PRINT TAB(32)`, idem. `TAB(-1)` en `TAB(256)` idem. Given `10 PRINT TAB("a")`, then `Type mismatch in 10`.
- [x] **AC-023.23** ⚓/rood — Given een regel `10 A=TAB(3)` of `10 PRINT 1+TAB(3)` of `10 PRINT "A" TAB(3)` of `10 PRINT TAB(3)+1`, when ik de regel invoer, then verschijnt `Syntax error`. Given `10 TAB=5`, then `Syntax error` (gereserveerd woord, BR-3). *(De eerste vier zijn rood omdat `TAB(3)` nu een geldig array-element is.)*
- [x] **AC-023.24** — Given `SCREEN 2` en `10 PRINT TAB(5)`, then verschijnt `Illegal function call in 10` (AC-012.8 gaat voor).

**Import (BR-43)**

- [x] **AC-023.25** — Given een `.BAS`-bestand met regeleinden `\r\n`, een laatste regel `\x1A`, en `REM`- en `DATA`-regels, when ik het upload, then worden alle regels geladen zonder foutmelding; `REM`-tekst en `DATA`-tekst bevatten geen `\r` (bijvoorbeeld `LIST` van `10 REM abc` geeft `10 REM abc`, en `READ A$` uit `DATA noor` + CRLF geeft `noor` van 4 tekens). Idem met een los `\r` als regeleinde en met `\x1A` gevolgd door regeleinden.
- [x] **AC-023.26** ⚓ — Given een bestand met `\x1A` in het midden (voor andere regels), then geeft de import `Regel N: ontbreekt regelnummer` (N = het regelnummer in het bestand, 1-based) en laadt niets (zoals andere foute bestanden, AC-009.x); hetzelfde bij meer dan één `\x1A` aan het eind; een bestand zonder `\x1A` en zonder CR laadt zoals nu.

**Het eigenlijke doel en afronding**

- [x] **AC-023.27** — *Handmatig:* de `MICROGPT.BAS` van de collega (een bestand buiten de repo) laadt in msx-web via upload in het datarecorderpaneel, zonder foutmelding; ook regel voor regel invoeren geeft geen `Syntax error`. `RUN` met 100 stappen toont 100 stapregels en daarna 20 gegenereerde namen. Er is geen vaste seed (`RND(-TIME)` seedt niet, zie "Bewust níet"), dus het criterium is een steekproef: het gemiddelde van de loss over de laatste 10 stappen ligt onder dat van de eerste 10. De gemeten tijd per stap staat in dit doc.
- [x] **AC-023.29** — Given `10 IF 0 THEN DATA 5 ELSE PRINT "x"`, then verschijnt `Syntax error` (de `ELSE` hoort bij de `DATA`-tekst, BR-40); given `10 IF 0 THEN DATA 5 ELSE PRINT 1` / `20 READ A$ : PRINT A$`, then is het eerste item `5 ELSE PRINT 1`.
- [x] **AC-023.30** — Given `10 DATA 1,2` of `10 DATA "a"` met een `\r` aan het eind (via de runtime-API), then wordt de regel geaccepteerd en bevat geen item een `\r`; `10 DATA "a\x07b"` (stuurteken tussen aanhalingstekens) wordt geaccepteerd, `10 DATA a\x07b` niet. Given `10 DATA 1E999`, then `Syntax error`.
- [x] **AC-023.31** — `TAB` rekent vanaf de cursor aan het begin van de `PRINT` (BR-42): na `PRINT "abc";` geeft `PRINT TAB(6);"x"` de `x` in kolom 6 (drie spaties ertussen), `PRINT "abcdefgh";` gevolgd door `PRINT TAB(6);"x"` voegt niets toe; `PRINT "A";TAB(5),"B"` loopt na de `TAB` door naar de volgende tabzone; `IF 1 THEN PRINT TAB(3);"x"` werkt; `PRINT TAB(3);` met `;` laat de cursor staan.
- [x] **AC-023.28** — Alle bestaande tests blijven groen, behalve de twee die de omgekeerde besluiten vastlegden (`parser.program.spec.ts` rond `THEN <nummer>`/`ELSE <nummer>` en `parser.input-data.spec.ts` "DATA HELLO (unquoted) → Syntax error"), die in dezelfde commit worden vervangen door AC-023.1, AC-023.5 en AC-023.9; Biome en typecheck schoon; README en Bijlage A bijgewerkt (inclusief de waarschuwing bij `DEFINT`).

### Bewust níet in deze slice

- **`IF cond GOTO n`** (zonder `THEN`): ook MSX-authentiek, maar de collega-listing gebruikt het niet. Blijft `Syntax error`.
- **Echte typen voor `DEFINT`/`%`** (afkappen, `Overflow` boven 32767, enkele precisie): msx-web rekent overal met 64-bits getallen (BR-5).
- **`DEFSTR`, `SPC`, `PRINT USING`, `WHILE`/`WEND`**: ongewijzigd.
- **`TIME` en `FRE`.** `RND(-TIME)` leest `TIME` als gewone variabele met waarde 0; BR-38 telt `-0` als 0 en alleen `x < 0` zet de seed, dus `RND(-TIME)` seedt niet en elke run is anders (gecontroleerd: twee runs gaven twee andere eerste getallen). `FRE(0)` leest als array-element en geeft 0 ("Vrij geheugen: 0"). Aanpassen kan, in een eigen slice.
- **Esc als toets in de listing.** De collega stopt met `IF INKEY$=CHR$(27) THEN 400`. In msx-web komt Esc nooit in de `INKEY$`-buffer (BR-28): Esc geeft `Break in <regel>` en daarna kan alleen `CONT`; naar regel 400 springen kan niet vanuit de directe modus. De listing draait dus, maar "Esc = stoppen en namen maken" werkt er niet zoals bedoeld. Dat is gedrag van msx-web (BR-13, BR-28) en blijft zo.
- **De listing van de collega als voorbeeld in het paneel.** Bron en licentie zijn niet bekend en het is niet mijn werk; hij is niet in de repo opgenomen en geen test leest hem. De handmatige check gebruikt het bestand op zijn plek buiten de repo; wie hem wil gebruiken, uploadt het `.BAS`-bestand.
- **Lege `DATA`-items** (`DATA 1,,2`), die op een echte MSX 0 of "" geven: blijven `Syntax error`.
- **`TAB` bij regels die langer zijn dan het scherm breed is (wrap) en bij een fout midden in een `PRINT`.** `formatPrint` telt de kolom door zonder wrap; een fout gooit de uitvoer van die ene `PRINT` weg, terwijl een echte MSX de eerdere items al toont. Beide zijn bestaand gedrag.

### Opgemerkt, buiten deze slice

- `TAB`, `SPC`, `WHILE`, `WEND` en `USING` staan in Bijlage A als gereserveerd, maar de lexer kent ze niet als sleutelwoord (alleen `TAB` wordt hier opgelost). Voor `SPC` geldt hetzelfde stille array-gedrag.
- Een tikfout in een `DATA`-regel met getallen (`DATA 1,2,e`) wordt nu pas bij `READ` een fout (`Type mismatch`), niet bij het invoeren. Dat is het bedoelde gedrag van BR-40.
- Een getal in `DATA` lezen in een tekstvariabele (`DATA 12` / `READ A$`) geeft `Type mismatch`; op een echte MSX is `A$` dan `"12"`. Bestaand gedrag, valt nu meer op omdat `DATA 007,agent` klassiek is. Voorstel voor later.
- De `\r` in `REM`-tekst bij import is een bestaand gebrek dat BR-43 meeneemt; `\r` in tekst die met de hand is ingetypt bestaat niet.
- De slice-docs 12, 13 en 14 bevatten uitspraken als "`THEN 100` bestaat niet" of "`DATA` zonder aanhalingstekens geeft `Syntax error`"; bij stap 0 krijgen ze een datering.

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **Na `THEN <regelnr>` alleen einde regel of `ELSE`.** Een echte MSX accepteert ook `THEN 100 : PRINT 1` (de `PRINT` is onbereikbaar). Ik geef `Syntax error`, omdat dat zeker geen fout verbergt.
2. **`THEN 100` blijft in de AST en in `LIST` te onderscheiden van `THEN GOTO 100`** (eigen vlag of knoop), zodat bestaande listings (`msxgpt.bas`, de voorbeelden) en `LIST`-uitvoer niet veranderen. In directe modus gedraagt een genomen `THEN <regelnr>` zich als `GOTO`: `Syntax error`.
3. **`DATA`-tekst.** Eindigt op `,` of `:`; trimmen van spaties en tabs; hoofd- en kleine letters blijven (de collega rekent met `ASC(…)-96` op kleine letters); sleutelwoorden zijn tekst; niet-ASCII mag (Nederlandse namen), stuurtekens niet. Het getalpatroon is dat van `VAL`; `&H10` is dus tekst en geeft bij `READ` in een getalvariabele `Type mismatch` (geen hexadecimale getallen in deze slice). Lege items, afsluitende komma, `ab"c` en `"a"b` blijven `Syntax error`; een echte MSX is hier toleranter.
4. **`LIST` toont een `DATA`-item zoals getypt** (met of zonder aanhalingstekens, getrimd), in plaats van altijd te quoten. Reden: een altijd-gequote vorm maakt een regel tot 50% langer, waardoor `SAVE` kan slagen en `LOAD` falen (`Device I/O error` bij > 255 tekens); en bestaande gequote listings blijven letterlijk gelijk. De prijs: de interne `DATA`-items krijgen een vlag "gequote".
5. **`DEFINT` en vrienden doen niets**, in lijn met BR-4 en de suffixen; de afwijking (3 op een MSX, 3.5 hier) staat in README en BR-41. Voor de collega-listing maakt het niets uit: alle toekenningen aan variabelen met een beginletter I–N zijn gehele waarden (in de bron nagelopen; de enige uitzondering is `NS`, het ingevoerde aantal stappen). **Geen ADR voor dit punt** (de suffixen kregen er ook geen). De `DATA`-modus krijgt wel een ADR (ADR-0017), zie hieronder.
6. **`TAB(n)`: kolom `n` van links, 0 is de rand; al voorbij is niets; `n` afgerond; buiten 0 … breedte−1 is `Illegal function call`.** Dit volg ik uit Microsoft-BASIC-gebruik en niet uit een gemeten MSX; de randgevallen kies ik zelf. De regelbreedte komt uit een nieuwe eigenschap van `ScreenApi` (`columns`, nu alleen in `ScreenState`); testschermen implementeren die ook. Zonder gekoppeld scherm (unit-tests zonder scherm) is `TAB` een no-op, zoals de tabzones nu terugvallen op 14.
7. **Import (BR-43).** `\r\n`, los `\r` en `\n` zijn regeleinden; één afsluitende `\x1A` wordt genegeerd. Dat verandert de import voor alle `.BAS`-bestanden, ook voor bestanden die al werkten (die hadden geen `\x1A`, dus blijft hun gedrag gelijk).
8. **De collega-listing komt niet in de repo**; de tests gebruiken eigen korte voorbeelden (ook voor CRLF en `\x1A`, in code gebouwd). De handmatige check raakt geen data van de gebruiker aan (eigen herkenbare banden, DEMO en FRESH ongemoeid).
9. **Tempo.** De scheduler blijft ongewijzigd. De listing drukt elke stap een regel af en zoekt de naam met `RESTORE`/`READ` (gemiddeld ca. 32 `READ`s per stap); ik meet de tijd per stap in de browser en leg die vast. Is hij ver boven 1 s per stap, dan meld ik dat en bouw ik niets om.
10. **Volgorde van de onderdelen:** import (BR-43), `THEN`/`ELSE`, `DEF…`, `TAB`, en als laatste `DATA` (raakt de lexer, de serializer en de ADR).

## ADR-0017 (voorgesteld): `DATA` in vrije tekst

Het besluit is een nieuwe afspraak tussen lexer en parser: na het sleutelwoord `DATA` is de rest van het statement geen tokenstroom meer. Overwogen:

- **A. Lexer-modus (gekozen):** de lexer herkent `DATA` aan het begin van een statement, en levert dan één token `DATA_TEXT` met de ruwe tekst tot de `:` buiten aanhalingstekens of het einde van de regel; de parser splitst die tekst in items (`parseDataItems`, één plek met de regels van BR-40). Voordeel: de lexer blijft de enige plek die de bronregel in stukken knipt; `REM` werkt al zo. Nadeel: de lexer is niet langer contextvrij.
- **B. Ruwe bronpositie meegeven:** tokens krijgen een offset en de parser leest na `DATA` de bron opnieuw. Voordeel: de lexer blijft contextvrij. Nadeel: twee plekken lezen dezelfde tekst; foutgevoelig bij `:` en aanhalingstekens.
- **C. Voorbewerking van de regel:** vóór het lexen `DATA`-statements tekstueel afsplitsen. Nadeel: dubbele logica voor `:` en aanhalingstekens, en `REM`/strings tonen dezelfde problemen.

Een `DATA` binnen `IF … THEN DATA …` blijft, zoals nu, onverzameld (de verzameling in `data.ts` loopt over statements op het hoogste niveau). Gevolgen voor de serializer: items dragen een vlag "gequote" (aanname 4).

## Technische stappen

0. **Eerst de spec** (eigen commit): US-023, BR-39–43, wijzigingen in BR-3, BR-4 (verwijzing), BR-10, BR-11, BR-17, US-009/import, Edge cases en Bijlage A in `01-functional.md`; gedateerde correcties in slice 3 (aanname 6, vier plekken), slice 4 (productkeuze 3, tekst en testlijst), en een dateringsregel in de slice-docs 12, 13 en 14; ADR-0017 op `geaccepteerd`; `02-technical.md` (lexer-modus, `ScreenApi.columns`, import); `03-plan.md` rij 15.
1. **Tests schrijven en rood draaien** per onderdeel (zie *Tests*). Een test die op de huidige code al groen is, is een regressiewaarborg en staat als ⚓ in de AC's; elke andere test die meteen groen is, onderzoek ik op de verkeerde reden.
2. **Import (BR-43):** `parseProgramLines` in `tape-ops.ts`.
3. **`THEN`/`ELSE <regelnr>`:** parser (`parseIf`), AST-vlag, `scheduler.flatten`, serializer, `executeInline` (directe modus).
4. **`DEFINT`/`DEFSNG`/`DEFDBL`:** lexer, parser, `executeInline`, `scheduler` (no-op), serializer (alle uitputtende `switch`es).
5. **`TAB`:** lexer-sleutelwoord, `PRINT`-parser (alleen als item), `ScreenApi.columns` (en alle testschermen), `formatPrint`.
6. **`DATA` vrije tekst:** lexer-modus, parser, `data.ts`, serializer, upload/download.
7. **Mutatiecontroles (door mij):** `THEN`-nummer weg, `ELSE`-tak verwisseld, `DATA`-hoofdletters omzetten, spaties of `\r` niet trimmen, `:` niet als einde, `TAB` zonder "al voorbij"-controle, `DEFINT` met omgekeerd bereik accepteren, `\x1A` niet negeren; elk moet minstens één AC rood maken.
8. **Handmatig in de browser** (AC-023.27): de echte `MICROGPT.BAS` uploaden en draaien, tijd per stap meten. Geen data van de gebruiker aanraken; opruimen via `localStorage`.
9. **README** (Bijlage A, waarschuwing `DEFINT`, import van MSX-DOS-bestanden), **code review** door een verse subagent met deze spec.

## Tests

Tests komen eerst en draaien eerst rood. Zij gebruiken de bestaande runtime (`createRuntime`) en hulpmiddelen.

- `tests/interpreter/runtime.us-023.then-line.spec.ts` — AC-023.1–.8
- `tests/interpreter/runtime.us-023.data-free.spec.ts` — AC-023.9–.18 (inclusief `LIST`-idempotentie via `SAVE`/`LOAD`)
- `tests/interpreter/runtime.us-023.def-types.spec.ts` — AC-023.19–.20
- `tests/interpreter/runtime.us-023.tab.spec.ts` — AC-023.21–.24 (kolommen uit `ScreenState` lezen; zie `runtime.print-tab-mode.spec.ts`)
- `tests/interpreter/tape-ops.us-023.import.spec.ts` — AC-023.25–.26 (CRLF en `\x1A` in code gebouwd)
- Aan te passen: `parser.program.spec.ts` en `parser.input-data.spec.ts` (AC-023.28).

## Done wanneer

- [x] Spec-review door een tweede agent op dit slice-doc, uitkomst hieronder vastgelegd.
- [x] Gebruikers-akkoord op dit document, de aannames en ADR-0017 (2026-12-22).
- [x] Alle tests groen en Biome schoon (995 tests).
- [x] Alle acceptance criteria hierboven afgevinkt (tests: zie *Tests*; AC-023.27 handmatig).
- [x] Handmatige check gedaan, vóór de slice groen gemeld wordt (met tijd per stap van de collega-listing).
- [x] Code review gedaan (spec in de hand); fixes eerst in de spec, dan in de code.
- [x] README en Bijlage A bijgewerkt.
- [x] Commits met slice-nummer en criteria.

## Spec-review (2026-12-22)

Fresh subagent, met de spec en de code in de hand, op het eerste concept. Zijn rapport is een claim; ik heb de blokkerende punten en een paar verrassende feiten zelf nagelopen (proef in de runtime en lezing van het bestand): het bestand eindigt op `0d 0a 1a`, heeft 91 CR's, `parseProgramLines('…\x1a')` geeft `noLineNumber`; de serializer voegt `DATA`-items samen met `,`; `THEN GOTO … ELSE GOTO …` geeft `J` én `N` bij doorvallen; `TAB(15)` geeft `Subscript out of range`; `RND(-TIME)` seedt niet.

| # | Bevinding | Ernst | Afhandeling |
|---|-----------|-------|-------------|
| B1 | Het bestand eindigt op `\x1A`; de upload faalt daar (`Regel 92`) | blokkerend | Bevestigd. Doel punt 5, BR-43, AC-023.25/.26, stap 2, aanname 7 |
| B2 | Een `\r` aan het eind van een `DATA`-item (CRLF) geeft stille foute data: 6 van de 64 namen eindigen op `\r`, `ASC(CR)-96` is een negatieve index (`Subscript out of range`) | blokkerend | BR-43 normaliseert regeleinden bij de import (dan komt `\r` nooit in `DATA` of `REM`); BR-40 trimt spaties én tabs; AC-023.25 |
| 1 | AC-023.22 noemt één bestaande test, het zijn er twee (plus slice 4, productkeuze 3 en vier plekken in slice 3, en uitspraken in slice 12/13/14) | belangrijk | Triage, stap 0, AC-023.28, "Opgemerkt" |
| 2 | AC-023.3 klopt niet: regel 100 valt door naar 200 (`J` én `N`) | belangrijk | Bevestigd met een proef; `100 PRINT "J" : END` |
| 3 | `LIST`-vorm van `DATA` in AC-023.15 (komma plus spatie) botst met de serializer en met AC-023.16 | belangrijk | De serializer gebruikt `,` zonder spatie; AC-023.17 vermeldt dat |
| 4 | Altijd quoten kan een regel boven 255 tekens duwen: `SAVE` slaagt, `LOAD` faalt | belangrijk | Aanname 4: `LIST` toont het item zoals getypt (vlag "gequote") |
| 5 | "Item is een getal" niet eenduidig; "al het andere is tekst" verandert `- 5` | belangrijk | BR-40: het `VAL`-patroon met spaties na het teken; AC-023.13 met `1.2.3`, `&H10`, `1 2`, `1E5`, `5.`, `- 5` |
| 6 | Niet-ASCII en stuurtekens in `DATA`; `"a"b`, `"a:b"` | belangrijk | BR-40 en Edge-cases; AC-023.14, .15 |
| 7 | AC's ontbreken voor sleutelwoorden als tekst, `DATA` midden in een regel, in een `IF`-tak, `RESTORE N`, tab | belangrijk | AC-023.10, .12, .16, .18 |
| 8 | Directe modus voor `THEN <nummer>` onduidelijk (`GOTO` geeft daar `Syntax error`) | belangrijk | AC-023.8 ⚓, aanname 2 |
| 9 | `THEN 100` en `THEN GOTO 100` moeten in `LIST` te onderscheiden blijven | belangrijk | Aanname 2, AC-023.6 |
| 10 | `ELSE <nummer>`-randgevallen (`ELSE 200 : PRINT 1`, `ELSE 200 ELSE 300`, `THEN 100 ELSE`) | belangrijk | BR-39, AC-023.5 |
| 11 | `ScreenApi` heeft geen regelbreedte | belangrijk | Aanname 6, stap 5, AC-023.22 |
| 12 | `TAB`-kolom bij lange uitvoer niet betrouwbaar; fout midden in `PRINT` gooit uitvoer weg | belangrijk | BR-42 sluit wrap uit; "Bewust níet" |
| 13 | `RND(-TIME)` seedt niet (BR-38: `-0` is 0); elke run verschilt | belangrijk | Bevestigd (twee runs, twee andere getallen). "Bewust níet" gecorrigeerd; AC-023.27 is een steekproef |
| 14 | Esc werkt niet zoals de listing belooft (BR-28) | belangrijk | "Bewust níet" |
| K1 | Veel AC's zijn al groen (`Syntax error` blijft) | klein | ⚓ gemerkt |
| K2 | AC-nummering en verwijzingen; stap 0 noemt BR-3, BR-11, BR-17, Edge-cases niet | klein | Herschikt; stap 0 aangevuld |
| K3 | Ook `WHILE`, `WEND`, `SPC`, `USING` staan niet in de lexer | klein | "Opgemerkt" |
| K4 | `DEFINT` als no-op is verdedigbaar maar een zichtbare afwijking; de lexer-modus verdient een ADR | klein | Waarschuwing in README en BR-41; ADR-0017 |
| K5 | `TAB`: `TAB(2.7)`, `TAB("a")`, `PRINT TAB(3)+1`, `SCREEN 2`, splitsen van AC-023.20 | klein | BR-42, AC-023.21–.24 |
| K6 | `DEFINT`: `I-I`, afsluitende komma, `A$`, `AB`, kleine letters | klein | BR-41, AC-023.19–.20 |
| K7 | Absoluut pad en doc-link in het doc; "eigen testdata" klopt niet voor een bestand van een collega | klein | Pad en link weg; "geen data van de gebruiker aanraken" |

De feiten uit de opdracht klopten: 11 afgewezen regels (30, 110, 340, 480, 490, 9010–9060); de bewering dat geen enkele gehele-getalvariabele (I–N) in de collega-listing een gebroken waarde krijgt klopt (alle toekenningen nagelopen); de listing draait na omzeilen van de vier gaten (2 stapregels en 20 namen in ca. 0,6 s).

## Werkwijze

Volgorde van bouwen: spec (commit `d2bfe39`), tests rood (25 nieuwe tests rood, de rest van de 966 groen; de ⚓-tests waren al groen), import, `THEN`/`ELSE`, `DEF…`, `TAB`, `DATA`. Daarna 15 mutatiecontroles (`THEN`-nummer +1, `ELSE` na nummer verboden, rest van regel na nummer toegestaan, `short`-vlag weg, `DATA`-tekst in hoofdletters, niet trimmen, `:` geen einde, ruimer getalpatroon, altijd quoten, `TAB` zonder voorbij-controle en zonder bereik, omgekeerd `DEF`-bereik, `DEFSTR` toegestaan, `\x1A` niet genegeerd, CR niet genormaliseerd): elke mutatie maakte minstens één test rood.

Wat ik anders deed dan het concept, of verduidelijkte:

- **`LIST` van `PRINT` met `TAB`:** `10 PRINT "A";TAB(5);"B"` (zonder spaties); het concept noemde spaties na `;`. De serializer schrijft die al nooit; AC-023.21 in doc en spec gecorrigeerd.
- **`THEN <nr>` in de AST:** een `Goto` met vlag `short`; de planner en de runtime merken er niets van. `ELSE` na een `THEN`-nummer, of na een `ELSE`-nummer, wordt overgelaten aan een omsluitende `IF` (`IF 1 THEN IF 0 THEN 100 ELSE 200 ELSE 300` kiest de dichtstbijzijnde `ELSE`); op het hoogste niveau geeft een tweede `ELSE` `Syntax error`.
- **`DATA`-items:** de lexer geeft na `DATA` één token `DATA_TEXT` (ADR-0017); de parser splitst (`parseDataItems`). De AST krijgt `bare[]` (alleen aanwezig als een tekst zonder aanhalingstekens is getypt), zodat `LIST` het item teruggeeft zoals getypt.
- **`DEFSTR`** is een eigen sleutelwoord dat `Syntax error` geeft (BR-41).
- **`TAB`** zonder gekoppeld scherm is een no-op (aanname 6); `ScreenApi.columns` is nieuw (`ScreenState.cols`).
- **Getalitems:** `Number()` van het getrimde item zonder spaties; een niet-eindig resultaat (`1E999`) is `Syntax error`.

## Handmatige check

Gedaan op 2026-12-22 in de ingebouwde browser, tegen de dev server (`npm run dev`, daarna gestopt):

- De `MICROGPT.BAS` van de collega (bestand buiten de repo; CRLF en afsluitend `\x1A`) geüpload via "Upload .BAS" in het datarecorderpaneel: geladen zonder foutmelding. `LIST 9000-9020` toont de losse `DATA`-regels (`9000 DATA 64`, `9010 DATA emma,julia,mila,…`).
- `RUN`, 100 trainstappen: eindigt na 19,7 s (0,2 s per stap in de browser) met "Gegenereerde namen:" en 20 regels (na 100 stappen vooral onzin, zoals verwacht); regel 330 (`TAB(15)`) crasht niet meer.
- Zonder scherm in een Node-run met dezelfde listing: 100 stappen in 0,7 s; gemiddelde loss van de eerste 10 stappen 3,27, van de laatste 10 stappen 2,52 (AC-023.27, steekproef; zonder vaste seed).
- Data van de gebruiker niet aangeraakt: `localStorage` bevat na afloop alleen `DEMO`, `FRESH` en de voorkeur voor de laatste programmanaam; de upload bewaart niets op de recorder.

## Code review

Verse subagent (geen fork), met CLAUDE.md, het slice-doc, ADR-0017 en de spec in de hand; `npx vitest run` (991), `tsc` en Biome schoon. Zijn rapport is een claim; punten 2, 3 en 4 heb ik zelf nagelopen (oude en nieuwe code naast elkaar) en klopten. Geen blokkerende bevindingen.

| # | Bevinding | Ernst | Afhandeling |
|---|-----------|-------|-------------|
| 1 | `TAB` en een open regel: de testhelper koppelde de uitvoer niet aan het scherm (mutatie `column = 0` bleef groen) | belangrijk | Helper schrijft naar `ScreenState` zoals `terminal.ts`; AC-023.31 (open regel, `LOCATE`, komma, `IF`-tak, `;`, zonder scherm). Mutatie nu rood |
| 2 | Regressie: `IF 0 THEN DATA 5 ELSE PRINT "x"` was geldig, nu `Syntax error` (`ELSE` valt in de DATA-tekst) | belangrijk | Bevestigd. Spec eerst: BR-40 zegt dat `ELSE` bij de DATA-tekst hoort (zoals op een MSX); AC-023.29 |
| 3 | Een `\r` aan het eind van een DATA-regel was `Syntax error` (oud: genegeerd) | klein | Bevestigd. BR-40, AC-023.30; de lexer negeert een afsluitende `\r` |
| 4 | Stuurtekens: quoted en bare verschillend | klein | BR-40 preciseert: alleen zonder aanhalingstekens; AC-023.30 |
| 5 | `1E999` stond alleen in het slice-doc | klein | BR-40 aangevuld; AC-023.30 |
| 6 | "Nooit langer" klopt niet voor getallen (`1E5` wordt `100000`; bestaand) | klein | BR-40 beperkt tot tekst; getal-schrijfwijze benoemd |
| 7 | Getalpatroon op drie plekken | klein | De parser hergebruikt `NUMERIC_REGEX` (na wegnemen van spaties na het teken); mutatie rood |
| 8 | Docblock van `parseProgramLines` stond boven `normalizeImport` | klein | Verplaatst |
| 9 | AC-023.26 testte alleen `ok === false` | klein | Test controleert regelnummer en reden; BR-43 en AC noemen de melding "ontbreekt regelnummer" |
| 10 | Meerdere `\x1A` geven een fout | klein | Bewust; nu expliciet in BR-43 en AC-023.26 (met test) |
| 11 | `TAB`-testlacunes; komma-opvulling dubbel in `formatPrint`; zonder scherm geen komma-opvulling | klein | Tests (AC-023.31); `formatPrint` heeft één opvulling; zonder scherm geldt de 14 |
| 12 | Buitenste `ELSE` van een geneste `IF` niet getest | klein | Toegevoegd aan AC-023.3 |
| 13 | Round-trip van `1.2.3` en `"5"` niet getest | klein | Toegevoegd aan AC-023.17 |
| 14 | README en spec noemen de nieuwe gereserveerde woorden niet | klein | README-regel en Bijlage A-verwijzing aangevuld; dateringsnotitie bij "doorschuiven" in de spec |
| 15 | `DATA 12` / `READ A$` geeft `Type mismatch` (MSX: `"12"`) | buiten slice | Onder "Opgemerkt" |

Controleerde en schone gebieden volgens de review: de lexer rond `DATA` (strings, `REM`, namen als `DATAX`, kleine letters), getalpatroon en round-trip van `LIST`, geneste `IF`s, `TAB`-randen en `SCREEN 2`, `DEF`-lijsten, de import (`\r\n`, los `\r`, `\x1A`, 255-grens, uploadpad), conventies (geen `innerHTML`) en de README-uitspraken. Alle 15 mutaties blijven rood na de fixes.
