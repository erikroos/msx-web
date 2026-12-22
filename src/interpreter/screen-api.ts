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
  /** Kolom van de cursor, vanaf 0; PRINT rekent daar de tabstops vanaf. */
  readonly cursorColumn: number;
  /** Aantal kolommen van de regel in de huidige mode (40 in SCREEN 0, 32 in SCREEN 1); voor `TAB` (BR-42). */
  readonly columns: number;
  // Slice 8 — graphics (SCREEN 2). pset/preset/line/circle/paint
  // opereren rechtstreeks op de bitmap; clipping gebeurt daar (BR-27).
  // De runtime leest `mode`/`fg`/`bg` om kleur-defaults te bepalen.
  readonly mode: 0 | 1 | 2;
  readonly fg: number;
  readonly bg: number;
  pset(x: number, y: number, color: number): void;
  preset(x: number, y: number): void;
  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    shape: 'line' | 'box' | 'boxfill',
  ): void;
  circle(x: number, y: number, r: number, color: number): void;
  paint(x: number, y: number, color: number): void;
  // Slice 9 — sprites (SCREEN 2). Delegeren naar SpriteState via ScreenState;
  // mode-check gebeurt daar (BR-29/30). Bytes afgeleid uit string-value (BR-29).
  spriteSetPattern(n: number, bytes: Uint8Array): void;
  spritePut(n: number, x: number, y: number, c: number, p: number): void;
}
