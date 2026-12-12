## ADR-0007 — Grid-cursor als inputmechanisme (geen `<input>`, geen `contenteditable`)

- **Status:** geaccepteerd (2026-12-12, gebruikers-akkoord op slice-doc 5b concept-r2)
- **Datum:** 2026-12-12
- **Correctie 2026-12-12 (slice 5c):** Boot-regel en commit-protocol herzien naar MSX-authentiek Ok-protocol zonder `> `-prompt-prefix. Zie `specs/slices/05c-ok-protocol.md` en BR-26 in `specs/01-functional.md`.

## Context

Slice 5a leverde een MSX-authentiek tekst-grid, maar liet de bestaande `<input>`-REPL-balk eronder staan. Slice 5b maakt de input grid-native: tekens die de gebruiker typt verschijnen in de grid-cellen op de cursor-positie, Enter commit de regel, Backspace wist. Vraag: welk DOM/HTML-mechanisme vangt het typen op?

Drie realistische kandidaten:

1. **Verborgen `<input>` die focus houdt.** Een niet-zichtbare `<input>` (bijv. `opacity:0; width:1px`) vangt `keydown` en `input` events; eigen cursor-sprite erboven in het grid. De `<input>` zorgt automatisch voor IME-input (Aziatische talen), autofill, mobile keyboards en browser-copy-paste.
2. **`contenteditable="true"` op `#screen`.** De browser beheert zelf de caret en editing. Teksten gaan via het selectie-model.
3. **`keydown`-listener op `window` (of `document`) + eigen cursor-sprite.** Alle toets-logica in eigen hand; geen browser-caret; cel-schrijfacties direct naar `ScreenState`.

## Overwogen opties

### Optie 1 — Verborgen `<input>` + eigen cursor-sprite

**Voordelen:**
- IME-input werkt vanzelf (dead keys, composition events, Chinees/Japans/Koreaans).
- Mobiel toetsenbord verschijnt vanzelf bij focus.
- Clipboard-paste via `paste`-event.
- Autofill blokkeren is gemakkelijk (`autocomplete="off"`).

**Nadelen:**
- Focus-management is broos: elke klik ergens anders op de pagina verliest focus; browser-UI-elementen (devtools, extensies) kunnen focus stelen. Workaround: na elke `blur` opnieuw `focus()` — verwarrend als de gebruiker een link wil bezoeken.
- Dubbele waarheid: `<input>.value` en `ScreenState` moeten synchroon blijven; bij browsers die `input` niet voor alle toetsen (bijv. Dead keys op Linux) vuren, kan dat uit sync lopen.
- Minder MSX: er zit alsnog een `<input>`-element in de DOM, met alle quirks eromheen.

### Optie 2 — `contenteditable="true"` op `#screen`

**Voordelen:**
- Caret-rendering en pijltjes gedrag worden door browser gedaan.
- Clipboard, undo/redo, IME werken standaard.
- Mobiel-toetsenbord verschijnt bij focus.

**Nadelen:**
- Browser-caret en -selectie-gedrag gaan compleet door elkaar heen met het MSX-cursor-model (1-based (col, row)). We krijgen twee cursor-begrippen, en moeten één van beide onderdrukken.
- `contenteditable` vervangt de DOM-structuur bij typing: tekens worden ingevoegd als text-nodes, niet als cel-spans. Dat breekt de grid-reconciliatie uit slice 5a (renderer.ts rekent met cel-spans met data-attrs).
- Browser-verschillen zijn berucht (Firefox vs. Chrome vs. Safari rondom `contenteditable` events, cursor-positie, enter-behaviour).
- Het grid-model is niet "tekst die geëditeerd wordt" maar "state-driven cellen". `contenteditable` presumeert het eerste.

### Optie 3 — `keydown`-listener op `window` + eigen cursor-sprite (**voorkeur**)

**Voordelen:**
- Geen conflict tussen browser-caret en MSX-cursor; één bron van waarheid (`ScreenState._cursor`).
- Volledige controle over toets-reactie (printbare toets, Backspace, Enter, pijltjes, Home/End, Esc). MSX-gedrag precies implementeren.
- `#screen` kan gewoon rendered worden als niet-editbare DOM; renderer.ts uit slice 5a verandert niet aan reconciliatie.
- Focus is impliciet "op de pagina" — geen zichtbaar focus-element, geen focus-steal-problemen bij klikken op het grid.

**Nadelen:**
- **IME-input werkt niet out-of-the-box.** `keydown` ziet geen composition events. Voor MSX-BASIC is dit geen blocker: BASIC-source is ASCII, er zijn geen Aziatische BASIC-keywords. Documenteren als beperking.
- **Mobiel-toetsenbord komt niet vanzelf.** De gebruiker moet iets tappen dat virtueel toetsenbord oproept. Voorlopig geen mobiel-support (fase 1 noemt desktop + tablet-browser als targets; tablet-touch-input is out-of-scope). Mobile-triggers kunnen in een latere slice.
- **Clipboard-paste moeten we zelf afhandelen.** `paste`-event op `window` vangen en tekens een-voor-een naar `writeChar` sluizen. Doable.
- **Toetsen die page-shortcuts zijn** (Ctrl+R, Ctrl+T, Cmd+Shift+I, Esc in volledig-scherm, …) kunnen de gebruiker ongewild weglopen. Niet proberen te blokkeren — gebruiker verwacht dat browser-shortcuts werken. Alleen de toetsen die MSX nodig heeft worden door de handler verwerkt; de rest zet `preventDefault` niet.

## Beslissing

**Optie 3** — `keydown`-listener op `window` + eigen cursor-sprite in het grid. Rationale:

- Past bij de state-driven architectuur van slice 5a (grid is reconciliatie van `ScreenState`).
- Geeft ons de MSX-authentieke invoerervaring zonder DOM-caret-conflicten.
- IME- en mobile-input is voor fase 1 een geaccepteerde beperking (geen MSX-BASIC-gebruik in Aziatische scripts; mobile-use is latere scope).
- Clipboard-paste wordt expliciet afgehandeld via een `paste`-event-handler die karakter-voor-karakter in het grid plakt.

## Gevolgen

### Code-impact
- `src/ui/input-reader.ts` (nieuw): `window.addEventListener('keydown', …)` + `window.addEventListener('paste', …)`; state-machine met twee modes (`repl` / `input`); kent `inputStart` en de huidige regel-grenzen.
- `src/ui/cursor.ts` (nieuw) of in renderer.ts: cursor-sprite als absolute-positioned `div` boven de cel; CSS-animation 500 ms voor blink; `data-run="1"` op `#screen` verbergt hem tijdens `RUN`.
- `src/ui/terminal.ts`: `<form id="prompt">` + `<input id="cmd">` worden verwijderd uit `index.html` en de mount-code. Submit-handler verdwijnt; Enter in de input-reader neemt die rol over. Vanaf slice 5c (Ok-protocol): geen `> `-prompt-prefix meer; na elke commit volgt `Ok` op een eigen regel en staat de cursor op een lege regel eronder.
- `src/ui/input.ts` (DomInputController) wordt vervangen door een grid-based InputController: wacht op Enter, lees regel van `inputStart` tot cursor, parse + return value of redo.
- `src/main.ts` roept de nieuwe input-reader aan; boot-regel wordt eenmalig ingetypt bij mount.

### Test-impact
- Nieuwe tests `tests/ui/input-reader.spec.ts`: keydown-events simuleren, grid-state inspecteren.
- `tests/ui/terminal.spec.ts` + `tests/ui/input.spec.ts` worden herschreven: geen `<input>`-element meer, interactie via `window.dispatchEvent(new KeyboardEvent(…))`.
- Bestaande grid-tests uit slice 5a (palette, screen, renderer) blijven onveranderd.

### Beperkingen (expliciet geaccepteerd)
- Geen IME-input in fase 1.
- Geen mobile-touch-input in fase 1 (desktop + tablet-browser-targets blijven gelden voor fysiek toetsenbord).
- Browser-shortcuts (Ctrl+R, Cmd+Shift+I) blijven werken — gebruiker verwacht dat.
- Autocomplete, spellcheck, autocorrect en dergelijke browser-features zijn automatisch niet in scope (geen `<input>`-veld).

### Terugkerende risico's
- `window`-keylistener kan botsen met andere widgets (debug-panel, stop-button). Mitigatie: input-reader is pauzeerbaar via mode-flag, en widgets met eigen focus (bijv. een future tekst-veld) kunnen `stopPropagation` doen.
- Als iemand later toch mobile wil: voeg een verborgen `<input>` toe die alleen op mobiel geactiveerd wordt. ADR dan herzien.
