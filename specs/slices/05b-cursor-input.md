# Slice 5b — Cursor-based input in het grid

> **Status: concept-schets** (2026-12-12). Hoort bij spec-review-1 slice 5 (B5 splitste scope in 5a+5b). Wordt pas uitgewerkt na afronding van slice 5a.

## Doel (voorlopig)

Vervang het `<input>`-element onder het grid door een MSX-authentieke, cursor-gebaseerde invoer: de cursor knippert op zijn huidige (col, row) in het grid; printbare toetsen worden direct in de cel geschreven; Enter commit de regel (vanaf `inputStart` tot de cursor-positie) aan `runtime.runWithTrace`; Backspace wist tot `inputStart`. INPUT-mode (slice 4) gebruikt dezelfde cursor met een `? `-prompt die als characters in het grid staat.

## Scope (voorlopig)

- **BR-20 wordt in fase 1 geschrapt** (losse spec-commit vóór 5b-bouw). BR-26 vervangt het.
- **Nieuwe BR-26 in fase 1**: Cursor-input-model. Printbare → write+advance. Backspace → terug tot `inputStart` (over row-grenzen heen volgens leesvolgorde, K8). Enter → regel lezen van `inputStart` tot cursor → runWithTrace → cursor naar begin volgende rij. Pijltjes/Home/End in 5b `preventDefault`en + negeren (K9). Esc tijdens `RUN` behoudt Break-protocol.
- **Nieuwe ADR-0007** (voorgesteld → geaccepteerd bij user-akkoord): keydown-listener op `window` + eigen cursor-sprite (niet `<input>`, niet `contenteditable`). Rationale en gevolgen uitwerken in het ADR.
- **Boot-regel**: `MSX-web BASIC` + lege regel + `Ok` + `> ` + cursor (K14, met edge-test).
- **Cursor-sprite + knippering**: CSS-animatie 500 ms, uit tijdens `RUN` (K11 slice-5a-draft, slice 5b-definitief).
- **Input-reader**: twee modes (`repl` / `input`), INPUT-controller schakelt actief; terminal.ts luistert niet op printbare toetsen tijdens `input`-mode (K19). `inputStart` wordt gezet door elke prompt-write (K15).
- **a11y bij grid-UI zonder `<input>`**: expliciet contract, event. ARIA-pattern `role="application"` of custom; onderzoek vóór bouw.

## Afhankelijkheden

- Slice 5a moet done zijn (grid + screen-statements + character-stream werken).
- INPUT uit slice 4 wordt in 5b opnieuw bekeken (slice-4-aannames 2 en 11–18 die op `<input>` leunen vervallen).

## Status

Nog geen AC's, geen aannames-lijst, geen spec-review. Wordt een eigen slice-doc + spec-review + akkoord zodra 5a done is.
