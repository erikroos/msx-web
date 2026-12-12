// Interface die runtime/scheduler van het scherm nodig heeft.
// Gevulde implementatie leeft in src/screen/screen.ts (ScreenState).
// Een tussenlaag in src/interpreter/ voorkomt dat de interpreter rechtstreeks
// naar src/screen/ importeert (fase-2 §Projectstructuur vuistregel 2).

export interface ScreenApi {
  cls(): void;
  locate(col: number, row: number): void;
  setColor(fg?: number, bg?: number, border?: number): void;
  setScreen(mode: number): void;
  readonly tabWidth: number;
}
