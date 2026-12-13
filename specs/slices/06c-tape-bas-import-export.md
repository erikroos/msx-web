# Slice 6c — .BAS-import/export (stub)

> **Status: stub** (2026-12-13). Niet in actieve bouw. Wordt eerste helft gewerkt na 6b (US-008 + bibliotheekpaneel). Hier staan alleen de scope-grenzen en open vragen; concept-r1 wordt bij start-6c geschreven mét een nieuwe spec-review.

## Scope

- **US-009 volledig** — Import/export .BAS (AC-009.1 t/m AC-009.4).
- **Consument van `lastProgramName`** (uit 6b): download-filename `<lastProgramName || 'UNTITLED'>.BAS` (fase-2 D4).

## Niet in scope

- Zoek-/filter-balk, drag-and-drop upload, mobile-responsive, cross-tab live-sync, confirmation-modal met eigen styling.

## Open punten (uit 6b-spec-review om 6c vast te leggen)

- **B6 — Parse-helper extractie**: upload en `doLoad` moeten beide via één helper `parseProgramFromSource(source): {line, stmts}[]` lopen, met error-vertaling (MsxError vs. UI-string) **buiten** de helper. Voorkomt dubbele afdwinging.
- **B8 — AC-009.2 herformuleren**: "exact LIST-output + trailing `\n`" → concreet "`programToSource(program) + '\n'` (LF-separated, met trailing LF)".
- **B11 — Download-test**: `URL.createObjectURL`-spy vangt de Blob-arg op; test `await blob.text()` tegen verwachte string.
- **Edge US-009c (leeg programma)**: beter download-knop disablen + hover-tooltip dan een `\n`-only file.

## Wat 6b al geleverd heeft voor 6c

- `LastProgramNameStore`-adapter (6b).
- CRLF-normalisatie in de lexer (6b-bijvangst).
- `TapeStore.subscribe()` + `list()` met corruptie-tolerant pad (6b).

## Volgende stappen

- Bij start van 6c-bouw: schrijf concept-r1 met deze punten als uitgangspunt + een nieuwe spec-review.
