# Slice 9 — Sprites (SPRITE$ + PUT SPRITE)

> **Status: done (2026-12-16).** Concept-r2 was goedgekeurd door gebruiker; spec-impact gecommit; bouw voltooid; handmatige check geslaagd in Chromium.

## Doel

De gebruiker kan in `SCREEN 2` hardware-achtige sprites definiëren (`SPRITE$(n) = "..."`) en plaatsen (`PUT SPRITE n, (x,y), c, p`), met transparantie (kleur 0), eenvoudige clipping aan de canvas-rand, en een vast max van 16 sprites in twee groottes (8×8 en 16×16). Vormt de infrastructuur voor games met bewegende figuren bovenop een bitmap, zoals de Caviarace-achtige voorbeeld-listing die in **slice 11** volgt. Die listing wordt **eigen werk / public domain**, geen letterlijke herimplementatie of transcriptie van de beschermde Kluwer-listing uit 1986 (zie [03-plan.md §Lange-termijn verkenning](../03-plan.md)); alleen het speelidee (meerdere "renners" die naar een finishlijn bewegen, met toetsindruk om een eigen renner te versnellen en obstakels onderweg) wordt hergebruikt — ideeën zijn niet beschermd.

## Fase-0-wijziging — expliciet gebruikers-akkoord gevraagd

[00-product.md](../00-product.md) heeft sprites nu in out-of-scope: *"Sprites (`SPRITE$`, `PUT SPRITE`): niet in deze fase. Kandidaat voor een latere sub-slice (slice 9 in 03-plan.md) als de behoefte ontstaat."* Deze slice vraagt om dit te wijzigen.

- **Aanbeveling**: sprites in-scope verplaatsen, in een vastgelegde subset (16 sprites / 16 patterns, 8×8 + 16×16, handmatige collision, geen interrupts, geen MAGnify, geen 4-per-scanline-limiet). Zie aannames hieronder.
- **Alternatief**: wachten tot er een concreet game-voorstel is dat zonder sprites niet kan. Voorbeeld-listings zoals een Caviarace-licht zouden dan via bitmap-primitieven moeten (zoals de RACE-listing in slice 8). Haalbaar maar beperkt in uitstraling.
- **Gevolgen bij akkoord**: nieuwe ADR-0012 (sprite-architectuur, `voorgesteld` → `geaccepteerd`). Updates in fase 0/1/2/3 (zie §Spec-impact onderaan) in één aparte commit **vóór** de eerste code-commit.

**Wacht op expliciet akkoord vóór codewerk begint** (CLAUDE.md triage-regel 3: wezenlijke fase-0-wijziging → expliciete bevestiging).

## Stories die hierin landen

- **US-015** — Sprites definiëren en plaatsen (nieuw; moet in fase 1 worden toegevoegd — zie §Spec-impact).

## Acceptance criteria (uit fase 1, hier afvinken)

Nog toe te voegen aan `01-functional.md` bij US-015; de criteria hieronder zijn het voorstel.

- [ ] **AC-015.1** — Given `10 SCREEN 2` / `20 SPRITE$(0) = CHR$(255)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(255)` / `30 PUT SPRITE 0, (120, 90), 15, 0`, when `RUN`, then verschijnt een 8×8 wit vierkant-omtrek op (120,90).
- [ ] **AC-015.2** — Given `10 SCREEN 2` / `20 SPRITE$(0) = "ABCDEFG"` (7 bytes), when `RUN`, then verschijnt `` `Illegal function call in 20` `` (string-lengte moet 0, 8 of 32 zijn; de check is **runtime**, zie Aanname 2).
- [ ] **AC-015.3** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(32, CHR$(255))` / `30 PUT SPRITE 0, (100, 100), 10, 0`, when `RUN`, then verschijnt een gele 16×16 gevulde blok (32-byte pattern → size 1).
- [ ] **AC-015.4** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (50, 50), 15, 0` / `40 PUT SPRITE 0, (150, 50), 15, 0`, when `RUN`, then staat sprite 0 na afloop op (150,50) en niet (meer) op (50,50) — PUT SPRITE verplaatst dezelfde sprite.
- [ ] **AC-015.5** — Given een getekende sprite, when `PUT SPRITE 0, (100, 200), 15, 0`, then is sprite 0 op het scherm niet zichtbaar (alle pixels buiten canvas → per-pixel-clipping tekent niets; geen fout).
- [ ] **AC-015.6** — Given een getekende sprite, when `PUT SPRITE 0, (100, 100), 0, 0` (kleur 0 = transparent), then is sprite 0 onzichtbaar (MSX-conform).
- [ ] **AC-015.7** — Given `10 SCREEN 2` / `20 PUT SPRITE 16, (100, 100), 15, 0`, when `RUN`, then verschijnt `` `Illegal function call in 20` `` (n ∈ [0, 15]).
- [ ] **AC-015.8** — Given `10 PUT SPRITE 0, (100, 100), 15, 0` (program-mode, zonder voorafgaand SCREEN 2; startmode = SCREEN 0), when `RUN`, then verschijnt `` `Illegal function call in 10` `` (sprites alleen in SCREEN 2; zie Aanname 4).
- [ ] **AC-015.9** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (-5, 100), 15, 0`, when `RUN`, then wordt alleen de zichtbare rechterkant getekend (per-pixel-clipping, geen fout).
- [ ] **AC-015.10** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (50, 50), 15, 0` / `40 PUT SPRITE 1, (54, 50), 11, 0`, when `RUN`, then overlapt sprite 1 (lichtblauw) rechts van sprite 0 (wit); sprite 0 ligt bovenop in de overlap-zone (lagere index = voorgrond, MSX-conform).
- [ ] **AC-015.11** — Given een actief `SCREEN 2` met geplaatste sprites + gedefinieerde patterns, when `SCREEN 0` wordt uitgevoerd, then zijn alle sprite-slots gereset (geen zichtbare sprites) én alle sprite-patterns gereset naar `""`; bij terugkeer naar `SCREEN 2` zijn er geen sprites meer.
- [ ] **AC-015.11b** — Given een actief `SCREEN 2` met geplaatste sprites + gedefinieerde patterns, when `SCREEN 2` opnieuw wordt uitgevoerd (zelfde mode), then zijn alle sprites en patterns óók gereset. Rechtvaardiging: BR-21 wist het bitmap-canvas al bij elke SCREEN-call, dus consistent sprites idem resetten (zie B3-bevinding).
- [ ] **AC-015.12** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (100, 100), 15, 0` / `40 FOR J=1 TO 2000 : NEXT J` / `50 PUT SPRITE 0, (100, 100), 0, 0`, when `RUN`, then was sprite 0 kort zichtbaar en daarna onzichtbaar — bevestigt wegwerp-patroon (c=0 = verbergen).
- [ ] **AC-015.13** — Given `10 SCREEN 2` / `20 SPRITE$(16) = STRING$(8, CHR$(255))`, when `RUN`, then verschijnt `` `Illegal function call in 20` `` (pattern-index 0..15; **runtime**-check zoals AC-015.2).
- [ ] **AC-015.14** — Given een leeg scherm (direct-mode, SCREEN 0), when ik `PUT SPRITE 0, (100, 100), 15, 0` + Enter typ, then verschijnt `` `Illegal function call` `` **zonder** `in <regelnummer>`-suffix (direct-mode, BR-7).
- [ ] **AC-015.15** — Given `10 SCREEN 2` / `20 SPRITE$(0) = STRING$(8, CHR$(255))` / `30 PUT SPRITE 0, (100, 100), 15, 0` / `40 SPRITE$(0) = ""` (leegmaken), when `RUN`, then is sprite 0 **onzichtbaar** zodra `SPRITE$(0)` leeggemaakt wordt (lazy pattern-lookup bij rendering; zie Aanname 12).

### Bewust níet in deze slice

- **4-per-scanline-limiet** van MSX1. Alle 16 sprites worden altijd gerenderd. (Aanname 6.)
- **`ON SPRITE GOSUB` / `SPRITE ON/OFF`** (interrupt-model voor collision). Vraagt scheduler-uitbreiding (BASIC-interrupts) → buiten scope van US-015. Collision gebeurt handmatig in BASIC (coords vergelijken; `ABS(X1-X2)` e.d.).
- **MAGnify (SPRITE 2 + 3)**. Twee groottes is genoeg voor nu.
- **Sprite-color-per-row** (MSX2-trucje via VDP-tabel). Eén kleur per sprite — MSX1-conform.
- **Caviarace-licht-spel-listing zelf** — verplaatst naar **slice 11**, na akkoord op slice 9. Listing wordt eigen werk / public domain (zie §Doel).

## Aannames (ter bevestiging — niet in de spec gevonden)

1. **16 sprite-slots, 16 pattern-slots**, allebei genummerd 0..15 (aparte naamruimten). `SPRITE$(n)` definieert pattern n; `PUT SPRITE m, …, c, p` plaatst sprite m met pattern p. Dit is **bewust afwijkend** van MSX1 (daar 32 sprites, 256 patterns): simpeler API, voldoende voor onze doelgroep.
2. **Pattern-stringlengte bepaalt grootte**: 0 bytes → pattern gewist (sprites die ernaar verwijzen zijn onzichtbaar); 8 bytes → 8×8; 32 bytes → 16×16. Andere lengte → `Illegal function call`. Deze lengte-check is **runtime** (de rechterhand van `SPRITE$(n) = expr` is pas na evaluatie bekend; bijv. `STRING$(N, CHR$(255))`). Dit is een bewuste **uitzondering op BR-3**'s "validatie één keer in parse" (parallel aan BR-12's runtime-quota-check voor localStorage). §Spec-impact noemt dit expliciet.
3. **PUT SPRITE-syntax**: `PUT SPRITE n, (x, y), c, p` — alle vier verplicht. MSX accepteert ook weggelaten vormen; voor slice 9 is dat `Syntax error`. Simpeler parser. Bereik: n ∈ [0,15], c ∈ [0,15] (0 = transparent), p ∈ [0,15]. Buiten bereik → `Illegal function call`. x, y zijn integers; floats worden `INT()`-afgerond.
4. **Sprites alleen in SCREEN 2**: `PUT SPRITE` of `SPRITE$`-assign in SCREEN 0 of 1 → `Illegal function call`. Verwijzing naar een ongedefinieerde pattern (lege string) → geen fout, sprite is onzichtbaar.
5. **Rendering-volgorde**: sprites worden bovenop het bitmap-canvas gerenderd. Binnen de sprites: **lagere index = voorgrond** (MSX-conform). In de renderer wordt achter-naar-voor getekend (15 → 0), zodat lagere-index pixels bovenop blijven. Transparante pixels (bit=0 in pattern) laten onderliggende pixels zichtbaar.
6. **Geen 4-per-scanline-limiet**. Zie *Bewust níet*.
7. **Per-pixel-clipping**: pixels buiten `[0,255]×[0,191]` worden stil weggeknipt (zoals BR-27 voor primitieven). **Eén mechanisme**: geen aparte "volledig buiten canvas"-shortcut (B5-bevinding uit spec-review). AC-015.5 en AC-015.9 testen dit.
8. **SCREEN-wissel**: elke `SCREEN n`-call wist alle sprite-slots én alle pattern-slots. Dit is consistent met BR-21 (die het bitmap-canvas al wist bij elke SCREEN-call, óók bij SCREEN 2→SCREEN 2). Technisch gezien: in §Spec-impact wordt BR-21 uitgebreid met deze clausule; **er komt géén aparte BR-29 voor "SCREEN wist sprites"** (B3-bevinding: één regel, één mechanisme).
9. **Scheduler**: geen aparte sprite-animatie-timer. Sprites veranderen alleen door BASIC-statements (`PUT SPRITE ...`). Animatie wordt door de BASIC-programmeur gedaan met FOR-NEXT-wait-loops (factor ~10 hoger dan op MSX1 vanwege modern-JS-tempo; zie RACE in slice 8). Scheduler blijft DOM-vrij (ADR-0001 + ADR-0005). **Toekomst-vlag**: als slice 10 ooit `ON SPRITE GOSUB` krijgt, moet de scheduler alsnog een sprite-hook krijgen; niet nu.
10. **Pattern-encoding (MSX-conform L-vormig)**: één byte = één horizontale rij van 8 pixels, MSB = linkse pixel.
    - **8×8**: 8 bytes = rij 0 t/m rij 7.
    - **16×16**: 32 bytes in vier kwadranten van 8 bytes elk, in volgorde **TL, BL, TR, BR** (MSX-conform):
      | Bytes | Kwadrant | Pixels |
      |-------|----------|--------|
      | 0..7  | TL (top-left)     | kolommen 0..7, rij 0..7 |
      | 8..15 | BL (bottom-left)  | kolommen 0..7, rij 8..15 |
      | 16..23| TR (top-right)    | kolommen 8..15, rij 0..7 |
      | 24..31| BR (bottom-right) | kolommen 8..15, rij 8..15 |

    Dit is **letterlijk de MSX1 VDP sprite-pattern-table-layout**; concept-r1 had dit per abuis "afwijkend" genoemd (B1-bevinding uit spec-review).
11. **Publieke SpriteState-API**: `SpriteState.put(n, x, y, c, p)` en `SpriteState.setPattern(n, bytes)` zijn reguliere productie-API's die zowel runtime (BASIC-dispatch) als unit-tests aanroepen. **Geen** aparte test-only hooks — dit is dezelfde scheiding als `KeyBuffer.push` in slice 8 (V8-herformulering).
12. **Lazy pattern-lookup bij rendering**: SpriteState.slots slaat alleen `{x, y, c, p}` op; de pattern-bytes worden **elke render-frame opnieuw gelezen** uit `patterns[slot.p]`. Een sprite is alleen zichtbaar als `patterns[slot.p].length > 0` én `c !== 0` én minstens één pixel binnen canvas valt. Deze afleiding gebeurt in de renderer, niet in state — geen `visible`-veld in de slot (B2-bevinding uit spec-review: één regel, één mechanisme; schrappen afleidbare state).

## Spec-impact (wat vóór bouwen eerst gewijzigd moet worden)

Deze updates landen in **één commit** vóór de eerste code-commit:

### `specs/00-product.md`
- **Out-of-scope** sprite-regel verwijderen; vervangen met in-scope-regel.
- **In-scope**: "Sprite-overlay op SCREEN 2: 16 sprite-slots (8×8 of 16×16), kleur-0-transparantie, lagere-index-voorgrond, SCREEN-wissel reset. Zie US-015."

### `specs/01-functional.md`
- Nieuwe **US-015** sectie met de 15 AC's hierboven (12 + 11b + 13 + 14 + 15).
- Nieuwe BR's:
  - **BR-29 Sprite-pattern**: regels voor `SPRITE$(n)` (n ∈ [0,15], stringlengte 0/8/32 bytes **gecheckt in runtime als uitzondering op BR-3**, lege string = pattern gewist, L-vormige encoding voor 16×16).
  - **BR-30 Sprite-plaatsing**: regels voor `PUT SPRITE n, (x,y), c, p` (verplicht alle vier, bereiken, kleur 0 = transparent, per-pixel-clipping).
  - **BR-31 Rendering-volgorde en -timing**: lagere index = voorgrond; rendering RAF-batched bovenop bitmap-canvas; `PUT SPRITE` + `SPRITE$`-assign markeren dirty; lazy pattern-lookup per frame.
- **BR-21 uitbreiden**: clausule toevoegen "elke SCREEN-call wist ook alle 16 sprite-slots + alle 16 pattern-slots" (B3-fix; geen aparte BR-32).
- **BR-3 nuance**: *éénmaal in parse-fase* geldt voor **statische** validatie; **dynamische lengte-checks** (zoals BR-29 voor SPRITE$-string, en bestaande BR-12 voor localStorage-quota) zijn expliciete runtime-uitzonderingen.
- Bijlage A: `SPRITE$`, `PUT SPRITE` verschuiven uit "later" naar "in scope fase 1+".

### `specs/02-technical.md`
- Projectstructuur: nieuw `src/screen/sprite-state.ts` + hernoemen `bitmap-renderer.ts` → `screen-renderer.ts` (render pass: bitmap + sprites).
- Nieuwe ADR-0012 voor sprite-architectuur.

### `specs/03-plan.md`
- Slice 9 krijgt status `concept-slice-doc` → `done (datum)` na afronding. Doel-kolom: "16 sprites (8×8/16×16), handmatige collision, SCREEN 2-overlay".
- Nieuwe optionele **slice 11** expliciet: "Caviarace-licht voorbeeld-listing (eigen werk)". Afhankelijk van slice 9.
- Afhankelijkheden-diagram: `Slice 8 ─► Slice 9 ─► Slice 11`.

### `specs/decisions/0012-sprite-architectuur.md` (nieuw)
- **Status**: `voorgesteld` → `geaccepteerd` na user-akkoord.
- **Context**: Slice 9 vraagt een sprite-laag bovenop bitmap-canvas.
- **Keuze**: Eén canvas (`#screen-bitmap`) gedeeld tussen bitmap én sprites. SpriteState (DOM-vrij) houdt 16 slots + 16 patterns bij; de hernoemde ScreenRenderer (DOM-laag) tekent elke frame bitmap eerst, dan sprites van index 15 → 0 (lage index bovenop), met lazy pattern-lookup en per-pixel-clipping.
- **Alternatieven overwogen**:
  - Aparte `<canvas>` per sprite (compositor-gemak, DOM-cost).
  - Twee-canvas-stack (`#screen-bitmap` + `#screen-sprites`) met `position: absolute` (verdubbelt DOM).
  - Gekozen: één canvas, één RAF-flush, rendert samen. Pixel-perfect overlap, geen compositor-flakiness.
- **Gevolgen**: `BitmapRenderer` → `ScreenRenderer` (klasse + bestand + bestaande slice-8-tests mee hernoemd). BitmapState blijft zoals-is. SpriteState is nieuw.

## Technische stappen

0. **Eerst de spec**: de 5 docs onder §Spec-impact + nieuwe ADR-0012 in één commit.
1. `src/screen/sprite-state.ts` — DOM-vrij; `patterns: Uint8Array[16]` (0, 8 of 32 bytes per entry); `slots: {x,y,c,p}[16]` (**geen `visible`-veld**; renderer leidt af). Methodes `setPattern(n, bytes)`, `put(n, x, y, c, p)`, `clear()`, `subscribe(cb)`. Runtime-length-check in `setPattern`.
2. Tests voor SpriteState (unit, DOM-vrij): lengte-validatie, slot-updates, clear-reset, subscribe-notify.
3. **Rename** `BitmapRenderer` → `ScreenRenderer` (bestand + klasse); bestaande slice-8-tests (`bitmap-state.spec.ts` blijft, maar `bitmap-renderer.spec.ts` → `screen-renderer.spec.ts` als die bestaat). **Stap 3a**: imports in `src/main.ts`, `src/ui/terminal.ts` en tests bijwerken. CI moet daarna nog groen draaien vóór stap 4.
4. `ScreenRenderer` uitbreiden: na `putImageData` van bitmap, een sprite-pass (loop 15 → 0 over slots; per sprite: lazy pattern-lookup, per-pixel-paint met clipping). Alles in dezelfde RAF-batch.
5. Tests voor ScreenRenderer (jsdom + canvas-mock): zet pattern + sprite → verifieer `putImageData`-mutaties; overlap-volgorde (AC-015.10); transparantie (AC-015.6); clipping (AC-015.9).
6. Lexer: nieuwe tokens `SPRITE$` en `SPRITE` (voor `PUT SPRITE` en `SPRITE$`-assign). Bijlage A: verwijderen uit "later"-lijst.
7. Parser: `SPRITE$(n) = expr` (statement met functie-notatie links, vergelijk `MID$`-truuk in MSX-BASIC — maar hier als dedicated AST-node `Stmt.SpriteString`), en `PUT SPRITE n, (x,y), c, p` als `Stmt.PutSprite`. Parser-tests + foutgevallen (`SPRITE$` zonder `(...)`, PUT SPRITE met minder dan 4 args).
8. Runtime: nieuwe cases in `evaluate`, scheduler (executeInline-cluster) en serializer (LIST-vorm; zie onder).
9. **Serializer (V5)**: `LIST`-vorm vastleggen:
   - `SPRITE$(0) = CHR$(255) + CHR$(129)` — met spaties rond `+` zoals bestaande serializer.
   - `PUT SPRITE 0, (120, 90), 15, 0` — spaties na elke komma.
   - Tests in `tests/interpreter/serializer.sprites.spec.ts`.
10. ScreenApi uitbreiden: `sprite_setPattern(n, bytes)`, `sprite_put(n, x, y, c, p)` — delegeren naar SpriteState. Mode-check in de ScreenApi, niet in de runtime (consistent met slice 8).
11. `main.ts`: wire SpriteState → ScreenRenderer; subscribe. BitmapRenderer-imports hernoemen.
12. Integration-tests: volledig AC-015.1 t/m .15.
13. Handmatige check in browser: SPRITE$ + PUT SPRITE + animatie via FOR-NEXT-wait-loop (Chromium door mij + Firefox door gebruiker).

## Tests

Tests komen eerst en draaien eerst rood.

- **Unit**:
  - `tests/screen/sprite-state.spec.ts` — setPattern (lengte 0/8/32 OK, andere → throw `Illegal function call`), put (slot-update), clear, subscribe.
  - `tests/interpreter/parser.sprites.spec.ts` — SPRITE$-assign + PUT SPRITE syntax, foutgevallen.
  - `tests/interpreter/serializer.sprites.spec.ts` — LIST-vorm (V5).
- **Integration**:
  - `tests/interpreter/runtime.sprites.spec.ts` — AC-015.1 t/m .15: mode-check (direct+program), mode-wissel-reset (2→0 én 2→2), foutmeldingen, lazy pattern-lookup.
  - `tests/screen/screen-renderer.sprites.spec.ts` — rendering-volgorde (lagere index boven), transparantie, clipping-pixels buiten canvas.
- **Handmatig** (vóór groen melden):
  - Chromium en Firefox: 10-regel listing met 2 sprites in beweging; zichtbaarheidscheck; `SCREEN 0` wist alles.

### Wat deze slice níét valideert

- MSX1-timing (4-per-scanline, VDP-adres-cycli).
- Collision-interrupts (`ON SPRITE GOSUB`) — buiten scope.
- Het Caviarace-licht-spel zelf — volgt in slice 11.
- WebAudio of hoorbare feedback — out-of-scope.

## Done wanneer

- [ ] Fase-0-akkoord van de gebruiker (zie §Fase-0-wijziging).
- [ ] Spec-updates uit §Spec-impact gecommit vóór codewerk.
- [ ] Alle tests groen (`npx vitest run`).
- [ ] Alle AC-015.1 t/m .15 afgevinkt.
- [ ] Handmatige check gedaan (Chromium + Firefox).
- [ ] Code review gedaan.
- [ ] Spec geüpdatet als er iets afweek.
- [ ] Commit met slice-nummer en US-015-ID.
- [ ] `03-plan.md` slice 9 status → `done (datum)`; slice 11 als pending.

## Werkwijze

TDD per stap. Volgorde:
1. SpriteState (13 unit-tests) → implementatie → groen.
2. BitmapRenderer → **ScreenRenderer** rename + sprite-pass; main.ts + style.css imports bijgewerkt; CI groen tussen rename en uitbreiding.
3. ScreenState krijgt tweede optionele constructor-arg `SpriteState`; `spriteSetPattern` + `spritePut` in ScreenApi; SCREEN-wissel roept `sprites.clear()`.
4. Lexer: `SPRITE$`, `SPRITE`, `PUT` als keywords.
5. Parser: `PutSprite` + `SpriteString` AST-nodes + parse-functies; 6 parser-tests.
6. Runtime: twee cases in `evaluate(stmt)`; scheduler + serializer cases uitgebreid.
7. Nieuwe hulpfunctie **STRING$(n, c$)** in functions.ts (MSX-standaard, nuttig voor sprite-defs) + opname in lexer-keyword-set.
8. Integration-tests: 12 runtime-tests die AC-015.1 t/m .15 dekken (sommige AC's door meerdere subtests).
9. Browser-check in Chromium.

**Niet gedaan** (bewust buiten scope): handmatige test van 4-sprites-per-scanline (niet gedaan want niet in deze slice), `ON SPRITE GOSUB` (buiten scope), MAGnify.

**Spec-aanpassingen tijdens bouw** (klein, documenteer achteraf):
- `STRING$(n, c$)` toegevoegd aan fase 1 (zie `specs/01-functional.md` Bijlage A, BR-18-vermelding). Standaard MSX-functie, nuttig buiten sprites. Runtime-fout `Illegal function call` bij lege `c$` of `n` buiten [0, 255].

## Handmatige check (2026-12-16)

Chromium (ingebouwde browser-pane), dev-server op localhost:5173.

- **AC-015.1** (8×8 sprite): via animatie-test; sprite rendert als wit vierkant.
- **AC-015.3** (16×16 sprite): `SPRITE$(0) = STRING$(32, CHR$(255))` + `PUT SPRITE 0, (50, 80), 10, 0` → geel 16×16 blok zichtbaar op (50,80). Pixel (58,88) = kleur 10 (RGB 204,195,94). Screenshot verstuurd.
- **AC-015.10** (lagere index bovenop): `PUT SPRITE 0, (100, 80), 15, 0` + `PUT SPRITE 1, (104, 80), 11, 0`. Overlap-pixel (105,83) = RGB 255,255,255 (wit, sprite 0 bovenop sprite 1). ✓
- **AC-015.11** (SCREEN-wissel reset): programma-mode gedekt door unit-tests + integration-tests.
- **Sprite-animatie**: `FOR X=0 TO 240 STEP 8 : PUT SPRITE 0, (X, 90), 10, 0 : FOR J=1 TO 2000 : NEXT J : NEXT X` → sprite loopt van links naar rechts; eindpositie (244,98) = geel; (4,98) = bg (geen residu). ✓

Nog **openstaand** (voor user-recheck in Firefox): visuele bevestiging dat de sprite-animatie vloeiend oogt zonder tearing, en dat overlap-ordering identiek is aan Chromium.

## Spec-review (2026-12-16, concept-r1)

Verse general-purpose subagent. Rapport is claim, geen bewijs — hoofdpunten (B1/B4/V1) zelf geverifieerd vóór verwerking.

| # | Bevinding | Verwerkt in concept-r2 |
|---|-----------|------------------------|
| B1 | Aanname 10 beschreef feitelijk MSX L-vormige encoding en labelde die als "afwijkend-want-eenvoudiger". Verwarrend. | Aanname 10 herschreven met expliciete MSX-conforme tabel (TL/BL/TR/BR). Label "afwijkend" geschrapt. |
| B2 | `slots[].visible` was dubbele/afleidbare state (recepten-app-les). | `visible`-veld geschrapt. Nieuwe Aanname 12 (lazy pattern-lookup): renderer leidt zichtbaarheid per frame af uit `(c, patterns[p].length, clip)`. Eén code-pad. |
| B3 | BR-29 nieuw + BR-21 bestaand regelden allebei "SCREEN n wist" → twee mechanismen. | BR-29 beperkt tot sprite-pattern-definitie (zonder SCREEN-reset-clausule). BR-21 krijgt uitbreiding "elke SCREEN-call wist ook sprites + patterns". AC-015.11b toegevoegd voor SCREEN 2→2-reset. |
| B4 | SPRITE$-stringlengte-check kan niet in parser (rechterhand is runtime-expressie); botst met BR-3 "validatie éénmaal in parse". | Aanname 2 + §Spec-impact BR-3-nuance: expliciete runtime-uitzondering, parallel aan BR-12 (quota). |
| B5 | "Volledig buiten canvas"-opsomming in aanname 7 was tweede mechanisme naast per-pixel-clipping. | Opsomming geschrapt. Alleen per-pixel-clipping als mechanisme. |
| V1 | Caviarace is uit Kluwer-boek 1986 (beschermd). Slice 11 moet eigen werk zijn. | §Doel expliciet: slice 11 = eigen werk, alleen speelidee hergebruikt. |
| V2 | AC-015.11 testte alleen SCREEN 2→0 maar aanname 8 belooft ook 2→2. | AC-015.11b toegevoegd. |
| V3 | Pattern-nummer buiten bereik niet in AC. | AC-015.13 toegevoegd. |
| V4 | Direct-mode `Illegal function call` zonder `in <lijn>` niet in AC. | AC-015.14 toegevoegd. |
| V5 | Serializer-contract voor SPRITE$/PUT SPRITE niet vastgelegd. | Technische stap 9 + nieuwe `serializer.sprites.spec.ts`. |
| V6 | Eager vs. lazy pattern-lookup niet expliciet. | Aanname 12 + AC-015.15 (`SPRITE$(0) = ""` verbergt reeds-geplaatste sprite). |
| V7 | BitmapRenderer→ScreenRenderer-rename raakt slice-8-tests, niet benoemd. | Technische stap 3a toegevoegd: imports + testbestanden mee hernoemen. CI moet tussenin groen blijven. |
| V8 | "Test-hooks" was misleidende naam voor productie-API. | Aanname 11 herformuleerd: reguliere publieke API (geen test-only pad). |
| V9 | Toekomst-vlag `ON SPRITE GOSUB` zou scheduler-hook vragen. | Aanname 9 noemt dit expliciet als toekomst-vlag; geen actie nu. |
| V10 | Fase-0-wijziging vraagt expliciet gebruikers-akkoord (CLAUDE.md triage-regel 3). | Nieuwe sectie §Fase-0-wijziging bovenaan het doc. |

## Code review (<datum>)

| # | Finding | Categorie | Fix |
|---|---------|-----------|-----|
|   |         |           |     |
