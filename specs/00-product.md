# Product-spec — msx-web

> **Fase 0.** Gate = scope en out-of-scope zijn expliciet.
> **Status:** concept (2026-12-07). Op akkoord van de gebruiker → `geaccepteerd`.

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
  (`CLS`, `LOCATE`, `COLOR`); eenvoudige grafiek (`PSET`, `LINE`) op canvas
  komt in een latere slice.
- **Kleine bibliotheek met voorbeeld-listings**, eigen werk of expliciet vrij
  gelicentieerd; doorzoekbaar via het datarecorder-paneel.
- **Statische hosting** (geen server-side), build-output deploybaar naar bijv.
  GitHub Pages.

## Out of scope

- **Echte MSX-hardware-emulatie:** geen Z80-CPU, geen VDP, geen PSG, geen
  sprites, geen cartridges, geen diskette, geen printer. (Later eventueel via
  WebMSX of blueMSX-wasm onder dezelfde schil; dat is géén onderdeel van dit
  project.)
- **`.CAS` tape-images** en **getokeniseerde (binary) `.BAS`-bestanden** —
  alleen ASCII `.BAS`.
- **Model-specifieke BASIC-uitbreidingen** (MSX2/2+/TurboR): screen-modes
  hoger dan wat in de MSX1-set zit, V9938-features, etc.
- **Geluid.**
- **Accounts, login, delen, multi-user, cloud-opslag.**
- **Importeren van auteursrechtelijk beschermde listings** uit boeken of
  magazines zonder expliciete licentie. Listings in de bibliotheek zijn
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
- Alle listings in de meegeleverde bibliotheek zijn **eigen werk** of expliciet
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
- **Leukdoel vs. doorbouwen.** Project is "klaar" zodra listings uit een
  typisch MSX-basiscursusboek lopen. Niet jagen op 100% compatibiliteit;
  slices zijn de rem.
- **Te vroeg beginnen met grafiek/canvas.** Risico dat canvas-werk de REPL en
  interpreter-kern overschaduwt. *Beheersing:* grafiek pas vanaf een latere
  slice, na de walking skeleton.

## Open vragen (voor fase 1 of later)

- Welke concrete statements en functies horen tot de "kernsubset"? Minstens:
  `PRINT`, `LET`, `INPUT`, `IF…THEN(…ELSE)`, `FOR…NEXT`, `GOTO`,
  `GOSUB/RETURN`, `END`, `REM`, `DIM`, `DATA/READ/RESTORE`, numerieke en
  string-expressies, vergelijkingen, basisfuncties (`ABS`, `INT`, `RND`,
  `LEFT$`, `RIGHT$`, `MID$`, `LEN`, `STR$`, `VAL`, `CHR$`, `ASC`). Scherp
  maken in fase 1.
- Welke types ondersteunen we — alleen "number + string", of ook `%` (integer),
  `!` (single), `#` (double), `$` (string) zoals MSX-BASIC zelf? Fase 1.
- Hoe gedraagt de datarecorder zich bij onbekende commando's, kapotte
  invoerbestanden, te lange listings? Fase 1.
- Welke MSX-kleur-palet-definitie nemen we als referentie (originele TMS9918
  waarden)? Fase 2 of ADR.
- Wordt de geschiedenis van `localStorage` doorzoekbaar in de UI, of alleen
  per naam adresseerbaar via `LOAD`? Fase 1.

## Verwijzingen

- Voorbeeld-project in dezelfde stijl: [`../recepten-app/`](../recepten-app/).
- Template: [`../spec-driven-template/`](../spec-driven-template/).
