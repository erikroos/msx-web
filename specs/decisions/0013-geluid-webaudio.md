# ADR-0013 — `BEEP` via WebAudio achter een `SoundApi`

- **Status:** geaccepteerd (2026-12-20, gebruikers-akkoord op slice-doc 12)
- **Datum:** 2026-12-20

## Context

US-017 vraagt `BEEP`. Geluid stond out-of-scope; alleen deze ene toon komt erbij. De interpreter is DOM-vrij (ADR-0001) en jsdom heeft geen `AudioContext`.

## Overwogen opties

1. **Eigen `SoundApi`-interface met een WebAudio-oscillator erachter.**
2. Een meegeleverd geluidsbestand afspelen met `<audio>`.
3. PSG-emulatie (AY-3-8910), als voorschot op `SOUND` en `PLAY`.

## Beslissing

**Optie 1.** `SoundApi { beep(signal?): Promise<void> }` in `src/interpreter/`, zoals `ScreenApi`. De implementatie in `src/ui/` maakt een blokgolf van 1316 Hz. De belofte lost op na de toonduur; de scheduler wacht erop, en Esc breekt het wachten af.

## Gevolgen

- Geen bestanden en geen dependencies erbij; tests gebruiken een nep-implementatie.
- `BEEP` wordt een wachtend statement in de scheduler, naast `INPUT`.
- De `AudioContext` moet bij een gebruikershandeling worden gestart.
- `PLAY` en `SOUND` zijn hier niet mee voorbereid; die vragen een eigen ADR.
