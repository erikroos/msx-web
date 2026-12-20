// Geluid achter een interface, zodat de interpreter DOM-vrij blijft
// (ADR-0001, ADR-0013). De WebAudio-implementatie staat in `src/ui/beeper.ts`.

export interface SoundApi {
  /** Lost op als de toon klaar is; verworpen met `AbortError` bij een break. */
  beep(signal?: AbortSignal): Promise<void>;
}
