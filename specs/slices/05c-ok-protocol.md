# Slice 5c — Authentiek MSX Ok-protocol (geen prompt-prefix)

> **Status: opgeleverd** (2026-12-12). Alle AC-013.1..8 + edges US-013a..c afgevinkt via 509/509 tests groen; typecheck + lint schoon. Chrome-handmatig: boot-regel `MSX-web BASIC` / `Ok` / cursor op (1,3); `PRINT 2+2` → `PRINT 2+2` / ` 4` / `Ok`; `PRRINT 2+2` → `PRRINT 2+2` / `Syntax error` / `Ok`. Spec-review door subagent (concept-r1 → r2): 5 blockers verwerkt. Firefox-check: openstaand bij gebruiker.
>
> Mini-slice bovenop slice 5b: vervangt het BBC-/Applesoft-achtige `> `-prompt-prefix door het echte MSX-protocol waarin **na elke commando-afronding `Ok` op een eigen regel** staat, en **de cursor op een nieuwe lege regel zonder prompt** wacht. Ook na een error (`Syntax error`, `Illegal function call`, enz.) komt `Ok` op de volgende regel — zowel in direct-mode als na een `RUN` of Break.

## Aanleiding

Gebruiker signaleert (2026-12-12) dat `> ` als prompt-prefix niet MSX-authentiek is: MSX-BASIC 1.0 / 2.0 heeft **geen zichtbare prompt**. Het patroon is: regel met `Ok`, lege regel waarop de cursor wacht, user typt, Enter, output komt eronder, dan `Ok` weer. Dat geldt óók na errors — "Ok" is MSX's "klaar, ik wacht op je volgende commando", niet een bevestiging-van-succes.

Correcte MSX-sessie:

```
MSX-web BASIC
Ok
PRINT 2+2
 4
Ok
PRRINT 2+2
Syntax error
Ok
_
```

(waar `_` de cursor is, knipperend blok, op kolom 1).

## Triage (per CLAUDE.md)

- **Fase 0** — niet geraakt (scope en doelgroep ongewijzigd).
- **Fase 1** — **BR-26 aangepast** (zie concrete vervangingstekst in §Spec-wijziging BR-26 onderaan). Drie passages vervallen of herschreven: Enter-commit-prompt-regel, inputStart-regel, boot-regel. Boot-regel krijgt nieuwe layout.
- **Fase 2** — niet geraakt (geen datamodel-, dependency- of runtime-wijziging).
- **Fase 3** — geen nieuwe slice-ordening nodig: 5c sluit direct op 5b aan.
- **ADR-0007** — kleine correctie van de "Boot-regel"-sectie; geen alternatieven-heroverweging (keuze blijft "eigen cursor-sprite + window-keydown").

## Stories

- **US-013** (nieuw): Authentieke Ok-respons in de REPL.

### US-013 — Ok-protocol

**Als** gebruiker **wil ik** dat na elke commando-afronding `Ok` op een eigen regel staat en de cursor wacht op een lege regel zonder prompt-prefix, **zodat** de REPL voelt als een echte MSX.

**Acceptance criteria**

- [x] **AC-013.1** — Boot: `MSX-web BASIC` / `Ok` / cursor (1,3). ✓ `input-reader.spec.ts` + Chrome
- [x] **AC-013.2** — PRINT 2+2 → ingetypte regel + ` 4` + Ok + lege regel, cursor (1,6). ✓
- [x] **AC-013.3** — PRRINT 2+2 → Syntax error + Ok. ✓ (Ok ook na error)
- [x] **AC-013.4** — 10 REM hallo → geen output, direct Ok. ✓
- [x] **AC-013.5** — 10 PRINT "HI" + RUN → HI + Ok. ✓ (via onReplCommit async-pad)
- [x] **AC-013.6** — 10 GOTO 10 + RUN + Esc → Break in 10 + Ok + lege regel. ✓ `input-reader.spec.ts`
- [x] **AC-013.7** — Enter op lege regel → Ok + nieuwe lege regel. ✓
- [x] **AC-013.8** — INPUT-prompt ongewijzigd (`? `/`NAME? `-prefix); na runProgram-END volgt Ok. ✓ (alle slice-5b-INPUT-tests blijven groen)

## Edges

- [x] **US-013a** — Scrolling na veel Ok-regels: `inputStart` schuift via scroll-event (5b-dekking blijft geldig). ✓
- [x] **US-013b** — Enter op lege regel = AC-013.7. ✓
- [x] **US-013c** — Commando met trailing-`;`-PRINT in zowel direct-mode (`PRINT "A";` + Enter) als RUN-mode (`10 PRINT "A";` + RUN): `A` wordt geschreven zonder trailing CRLF (onOutput honoreert `continuation=true`), cursor eindigt op kolom ≠ 1. emitOk's impliciete `\r\n` vangt beide gevallen af onafhankelijk van of het via de REPL- of RUN-weg komt, dan `Ok\r\n` + lege regel. ✓ `input-reader.spec.ts`

## Aannames

1. Boot-regel wordt: `MSX-web BASIC\r\nOk\r\n` (19 tekens; zonder extra lege regel tussen titel en Ok; cursor eindigt op (1, 3)). Nuance: een echte MSX toont ook `Copyright 1983 by Microsoft` + `NNNNN Bytes free` tussen titel en `Ok`; die worden bewust weggelaten — zie §Niet in scope.
2. Na elke REPL-commit:
   - als cursor niet op kolom 1 staat → `\r\n` schrijven (impliciete CR)
   - altijd `Ok\r\n` schrijven
   - dan `inputStart` = cursor-positie (één lege regel onder Ok).
3. Geen aparte "prompt"-functie meer in `input-reader.ts`: boot en commit roepen allebei `emitOk()` aan.
4. INPUT-mode blijft de `? ` / `NAME? `-prefix in het grid gebruiken (slice 4 + 5b). Na INPUT's eigen afronding gaat de REPL-stroom weer verder en komt na de programma-end Ok. Geen Ok ná de INPUT zelf.
5. `data-run="1"`-hiding van de cursor blijft werken (slice 5b).
6. Esc-abort (slice 5b code-review): na `currentCtrl.abort()` eindigt `runProgram.finally()` → mode 'repl' → emitOk() → cursor op nieuwe lege regel. Edge AC-013.6.
7. Er is **geen** prompt-prefix meer. Geen `> `, geen `? ` als REPL-marker. (INPUT's `? ` blijft wel.)
8. Perf-eis BR-11 blijft gelden (10000 PRINTs ≤ 2 s). Elke Ok-cyclus is 2 extra `writeString`-calls; marginale impact.

## Niet in scope

- Flashing van cursor tijdens INPUT (al in 5b).
- Andere MSX-authentieke elementen zoals `n Bytes free` of logo-regel (kan later in een eigen slice).
- INPUT's prompt-prefix veranderen (`? ` blijft).

## Test-plan

**Nieuwe tests** (minimaal):
- `tests/ui/input-reader.spec.ts` — nieuwe test: `commitRepl schrijft Ok na Syntax error` (AC-013.3).
- `tests/ui/input-reader.spec.ts` — nieuwe test: `Enter op lege regel → Ok + nieuwe lege regel` (AC-013.7).
- `tests/ui/input-reader.spec.ts` — nieuwe test: `direct-mode PRINT "A"; → impliciete CR + Ok op volgende regel` (US-013c).
- `tests/ui/input-reader.spec.ts` — nieuwe test: `10 GOTO 10 + RUN + Esc → Break in 10 + Ok + nieuwe lege regel` (AC-013.6).

**Bestaande tests die migreren** (file:regel → nieuwe verwachting):

| Bestand | Oude verwachting | Nieuwe verwachting |
| :--- | :--- | :--- |
| `tests/ui/input-reader.spec.ts:46-52` | boot-regel 4 rijen, cursor (3,4) | 3 rijen, cursor (1,3) |
| `tests/ui/input-reader.spec.ts:67-69` | `> HELLO` op rij 4, cursor (8,4) | `HELLO` op rij 3, cursor (6,3) |
| `tests/ui/input-reader.spec.ts:89` | REPL-commit-output op rij 5 met prompt rij 6 cursor (3,6) | commit-output + `Ok` op volgende rijen; cursor (1, r+1) na Ok |
| `tests/ui/input-reader.spec.ts:112` | `inputStart` na prompt-emit = (3, 4) | `inputStart` na boot = (1, 3) |
| `tests/ui/input-reader-edges.spec.ts:41-49` | US-012a wrap vanaf (3,4) | wrap vanaf (1,3) |
| `tests/ui/input-reader-edges.spec.ts:51-67` | paste PRINT 2+2 vanaf kolom 3 rij 4 | vanaf kolom 1 rij 3 |
| `tests/ui/input-reader-edges.spec.ts:69-83` | paste CR/LF-strippen-tests vanaf (3,4) | vanaf (1,3) |
| `tests/ui/terminal.spec.ts:AC-001.*` | boot 4 rijen + `> `-echo in rij 5 | boot 3 rijen + ingetypte regel op (1,3), output + `Ok` eronder |
| `tests/ui/input.spec.ts` | INPUT-flow in grid met `> `-prompt-context | zelfde flow maar zonder `> `-regels tussen RUN en output |
| `tests/index-html.spec.ts` | (geen `> ` referentie — ongewijzigd) | ongewijzigd |
| `tests/screen/renderer.spec.ts` | (geen boot-specifieke verwachting — ongewijzigd) | ongewijzigd |

Totale impact: ~20 test-asserties in 5 files bijwerken; ~4 nieuwe tests. Netto ±15 tests.

## Spec-wijziging BR-26

Na gebruikers-akkoord op dit slice-doc worden in `specs/01-functional.md` onder BR-26 de volgende drie passages vervangen:

**Vervalt:** `**Enter** → commit: lees de regel van inputStart tot cursor-positie (over row-grenzen heen volgens leesvolgorde), stuur naar runtime.runWithTrace. Na output: cursor op begin volgende rij, nieuwe prompt (> ) + inputStart = cursor na prompt.`

**Nieuw:** `**Enter** → commit: lees de regel van inputStart tot cursor-positie (over row-grenzen heen volgens leesvolgorde), stuur naar runtime.runWithTrace. Na output: emitOk (impliciete CR als cursor niet op kolom 1 staat, dan Ok+CRLF), inputStart = cursor-positie direct onder Ok. Geen prompt-prefix (BR-26 Ok-protocol, slice 5c).`

**Vervalt:** `**inputStart**: wordt gezet door de prompt-emitter (REPL-prompt > → inputStart = cursor na > ; INPUT-prompt ? of NAME? → idem).`

**Nieuw:** `**inputStart**: wordt gezet door emitOk (REPL, slice 5c) of door de INPUT-prompt-emitter (INPUT-mode: ? of NAME? wordt als tekens vóór de cursor geschreven, inputStart = cursor na prompt).`

**Vervalt:** `**Boot-regel** (eenmalig, bij page-load, vóór de eerste prompt): MSX-web BASIC + CRLF + CRLF + Ok + CRLF + > + cursor. Cursor-positie na boot = na > op rij 4.`

**Nieuw:** `**Boot-regel** (eenmalig, bij page-load): MSX-web BASIC + CRLF + Ok + CRLF. Cursor-positie na boot = (1, 3). Geen prompt-prefix (slice 5c Ok-protocol).`

Ook ADR-0007's §"Boot-regel" wordt bijgewerkt met de nieuwe layout en een verwijzing naar slice 5c.

## Review-ronde

- **Spec-review subagent** (fresh, 2026-12-12 — concept-r1 → r2): verwerkt.

| Blocker | Besluit | Verwerkt in |
| :--- | :--- | :--- |
| B1 — boot-regel-telling (18 vs 19 tekens) | Correctie | Aanname 1 |
| B2 — BR-26-vervangingstekst ontbreekt | Toegevoegd | §Spec-wijziging BR-26 |
| B3 — AC-013.6 mist `Break in <regel>` | Toegevoegd | AC-013.6 uitgebreid |
| B4 — US-013c ambigu (direct vs RUN) | Verduidelijkt | US-013c herschreven naar direct-mode |
| B5 — test-plan onvolledig | Migratie-tabel toegevoegd | §Test-plan |
| Nuance "Bytes free"-regel | Benoemd in aanname 1 + out-of-scope | Aanname 1 + §Niet in scope |
