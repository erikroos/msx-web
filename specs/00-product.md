# Product-spec — msx-web

> **Fase 0.** Gate = scope en out-of-scope zijn expliciet.
> **Status:** geaccepteerd (2026-12-07). Uitbreiding voor slice 12 (2026-12-20): geaccepteerd (2026-12-20).

## Probleem

Oude MSX-thuiscomputers (met MSX-BASIC) zijn offline nauwelijks nog terug te
vinden; emulators bestaan wel, maar vragen installatie, ROM-bestanden of
cassette-images. Dit project maakt MSX-BASIC meteen bruikbaar in de browser:
typen en zien lopen, en listings uitwisselen via een virtuele datarecorder,
zonder installatie.

Secundair (en voor dit project net zo belangrijk): het dient opnieuw als
oefen-app om **spec-driven development** mee te leren, inclusief samenwerken
met AI-agents, in dezelfde stijl als `recepten-app`.

## Doelgroep

- **Primair:** Erik (jezelf), uit nostalgie en als leerproject.
- **Secundair:** iedereen die via de link langskomt om MSX-BASIC te proberen.
- Geen rollen, geen accounts, geen deel-functionaliteit per gebruiker.

## Succes-criteria

- [ ] Ik kan in de browser een MSX-BASIC-regel typen (bijv. `PRINT 2+2`) en de
      uitkomst op het scherm zien verschijnen.
- [ ] Ik kan een programma met regelnummers invoeren, `LIST`-en, `RUN`-nen en
      wissen (`NEW`); besturing (`GOTO`, `IF…THEN`, `FOR…NEXT`, `GOSUB/RETURN`)
      werkt.
- [ ] Ik kan een programma via de virtuele datarecorder als `.BAS`-tekstbestand
      exporteren en het later weer importeren en uitvoeren.
- [ ] De emulator draait volledig client-side (geen backend) en is hostbaar als
      statische site.
- [ ] Het spec-driven proces is doorlopen: product → functioneel → technisch →
      plan → slices, met werkende quality gates (zoals in `recepten-app`).

## In scope

- **MSX-BASIC-interpreter** in TypeScript, model-agnostische kernsubset
  (direct mode én programmamodus met regelnummers). Welke statements precies
  erbij horen, wordt in fase 1 vastgelegd.
- **Virtuele datarecorder** voor `.BAS` platte tekst: `SAVE`/`LOAD` (met
  `CSAVE`/`CLOAD` als aliassen), plus up- en downloaden van `.BAS`-bestanden
  en opslag in `localStorage`.
- **MSX-achtige schermschil:** tekstmodus met herkenbare MSX-kleuren
  (`CLS`, `LOCATE`, `COLOR`); **grafiekmode SCREEN 2 op canvas**
  (256×192 bitmap, TMS9918-palet) met primitieven `PSET`, `PRESET`,
  `LINE`, `CIRCLE`, `PAINT`; **non-blocking toets-polling met
  `INKEY$`** voor games tijdens `RUN`; **sprite-overlay op SCREEN 2**:
  16 sprite-slots in 8×8 of 16×16, kleur-0-transparantie,
  lagere-index = voorgrond, handmatige collision via BASIC-math
  (zie US-015). *(Uitbreiding 2026-12-15 voor graphics + input;
  uitbreiding 2026-12-16 voor sprites.)*
- **Spelen en debuggen als op een MSX** *(uitbreiding slice 12)*: cursortoetsen
  en spatie als joystick (`STICK(0)`, `STRIG(0)`), een pieptoon (`BEEP`),
  onderbreken en hervatten (`STOP`, `CONT`) en de MSX-tekens 128–255.
- **Kleine datarecorder met voorbeeld-listings**, eigen werk of expliciet vrij
  gelicentieerd; doorzoekbaar via het datarecorder-paneel.
- **Statische hosting** (geen server-side), build-output deploybaar naar bijv.
  GitHub Pages.

## Out of scope

- **Echte MSX-hardware-emulatie:** geen Z80-CPU, geen VDP, geen PSG,
  geen cartridges, geen diskette, geen printer. (Later eventueel via
  WebMSX of blueMSX-wasm onder dezelfde schil; dat is géén onderdeel
  van dit project. Een niet-bindende verkenning van wat een VDP-/PSG-
  uitbreiding zou kosten — gemotiveerd door een concreet voorbeeld
  uit 1986 — staat in [`03-plan.md § Lange-termijn verkenning — Cavia
  Race`](03-plan.md).)
- **MSX1-sprite-eigenaardigheden**: geen 4-sprites-per-scanline-limiet,
  geen `ON SPRITE GOSUB`-interrupts, geen MAGnify (SPRITE 2 + 3), geen
  sprite-color-per-row. Subset van MSX1-sprites volstaat (zie US-015).
- **`.CAS` tape-images** en **getokeniseerde (binary) `.BAS`-bestanden** —
  alleen ASCII `.BAS`.
- **Model-specifieke BASIC-uitbreidingen** (MSX2/2+/TurboR): screen-modes
  hoger dan wat in de MSX1-set zit, V9938-features, etc.
- **Geluid**, behalve `BEEP` (ADR-0013): geen `PLAY`, `SOUND` of andere
  klanken.
- **Echte joysticks en gamepads**: alleen het toetsenbord.
- **Accounts, login, delen, multi-user, cloud-opslag.**
- **Importeren van auteursrechtelijk beschermde listings** uit boeken of
  magazines zonder expliciete licentie. Listings in de datarecorder zijn
  eigen werk of staan aantoonbaar onder een vrije licentie.
- **Volledige MSX-BASIC-compatibiliteit.** Dit is een subset, niet een exacte
  her-implementatie.
- **Mobiele toetsenbord-optimalisatie:** als het werkt, mooi, maar geen eis;
  primair desktop-browser.
- **Internationalisatie:** UI is Nederlands/Engels mengsel zoals handig is;
  BASIC zelf is per definitie Engels.

## Aannames

- "MSX-BASIC" in dit project = een **subset** die genoeg is om de meest
  voorkomende leerboek- en magazine-listings uit de MSX1-tijd te laten lopen.
  Welke statements precies onder "kernsubset" vallen, wordt in fase 1 (
  functionele spec) opgeschreven; voorlopige richting staat in het
  slice-overzicht hieronder.
- Alle listings in de meegeleverde datarecorder zijn **eigen werk** of expliciet
  vrij gelicentieerd (bijv. Creative Commons, publiek domein, of met
  toestemming van de auteur). Bij elke listing hoort een bron-/licentieregel.
- **Browser-targets:** recente Chrome, Firefox en Safari. Geen Internet
  Explorer, geen oude mobielbrowsers, geen polyfill-jacht.
- **Toekomst-optie "echte MSX-core"** (WebMSX/blueMSX) deelt later hooguit de
  UI-schil en datarecorder-UX; de eigen interpreter is daar geen voorbereiding
  op maar een doel op zich.

## Risico's

- **MSX-BASIC is groter dan hij lijkt.** Verleiding om elke `SCREEN`-mode,
  elke functie en elke edge-case te willen dekken. *Beheersing:* subset
  expliciet in fase 1 benoemen; alles erbuiten geeft een nette "Syntax error"
  of "Unknown function", niet een hack-implementatie.
- **Auteursrecht op listings.** Scope creep richting het inladen van gescande
  boekenlistings zonder licentie. *Beheersing:* expliciet uit scope (zie
  boven); een bijdrage die een listing toevoegt, documenteert de licentie in
  dezelfde commit.
- **Leuk doel vs. doorbouwen.** Project is "klaar" zodra listings uit een
  typisch MSX-basiscursusboek lopen. Niet jagen op 100% compatibiliteit;
  slices zijn de rem.
- **Te vroeg beginnen met grafiek/canvas.** Risico dat canvas-werk de REPL en
  interpreter-kern overschaduwt. *Beheersing:* grafiek pas vanaf een latere
  slice, na de walking skeleton.

## Gesloten vragen (verwerkt in fase 1)

Op 2026-12-07 beantwoord in dialoog en verwerkt in
[`01-functional.md`](01-functional.md), sectie *Gesloten vragen*:

- **Kernsubset-breedte in fase 1:** minimale set + scherm/kleur-commando's
  (`CLS`, `LOCATE`, `COLOR`, `SCREEN 0/1`). Grafiek en `PRINT USING` schuiven
  door naar latere slices.
- **Variabele-types:** alleen number + string; numerieke suffixen `%`, `!`,
  `#` worden geaccepteerd maar geven geen apart gedrag; `$` maakt een
  string-variabele.
- **Datarecorder-foutgedrag en -UI:** `SAVE`/`LOAD` met `CAS:`-prefix +
  `CSAVE`/`CLOAD`; zichtbaar datarecorderpaneel; foutmeldingen in MSX-stijl
  (`Device I/O error`, `Illegal function call`); overschrijven zonder
  waarschuwing.
- **localStorage-adresseerbaarheid:** zowel per naam (`LOAD "CAS:NAAM"`) als
  via een bladerbaar paneel.

## Gesloten vragen (verwerkt in fase 2)

- **MSX-kleur-palet-definitie** (RGB-waarden per kleurnummer 0–15) →
  beantwoord in **ADR-0002** (TMS9918-tabel + SCREEN 0/1 defaults
  `COLOR 15, 4, 4`).

## Open vragen (voor latere slices)

Alle fase-0-niveau-vragen zijn beantwoord. Fase-1-niveau-vragen staan in
[`01-functional.md`](01-functional.md) onder *Open vragen*; fase-2-niveau
in [`02-technical.md`](02-technical.md).

## Verwijzingen

- Voorbeeld-project in dezelfde stijl: [`../recepten-app/`](../recepten-app/).
- Template: [`../spec-driven-template/`](../spec-driven-template/).
