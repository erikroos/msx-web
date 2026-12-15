// TMS9918 16-kleur palet + SCREEN 0/1 defaults, per ADR-0002.
// Kleur 0 = "Transparent": heeft geen eigen RGB, erft bg/border over
// (zie ADR-0002 §Kleur 0 en slice-5a aanname 11).

export type Rgb = readonly [number, number, number];

export interface PaletteEntry {
  readonly name: string;
  readonly hex: string | null;
  readonly rgb: Rgb | null;
}

export const PALETTE: readonly PaletteEntry[] = [
  { name: 'Transparent', hex: null, rgb: null },
  { name: 'Black', hex: '#000000', rgb: [0, 0, 0] },
  { name: 'Medium Green', hex: '#3EB849', rgb: [62, 184, 73] },
  { name: 'Light Green', hex: '#74D07D', rgb: [116, 208, 125] },
  { name: 'Dark Blue', hex: '#5955E0', rgb: [89, 85, 224] },
  { name: 'Light Blue', hex: '#8076F1', rgb: [128, 118, 241] },
  { name: 'Dark Red', hex: '#B95E51', rgb: [185, 94, 81] },
  { name: 'Cyan', hex: '#65DBEF', rgb: [101, 219, 239] },
  { name: 'Medium Red', hex: '#DB6559', rgb: [219, 101, 89] },
  { name: 'Light Red', hex: '#FF897D', rgb: [255, 137, 125] },
  { name: 'Dark Yellow', hex: '#CCC35E', rgb: [204, 195, 94] },
  { name: 'Light Yellow', hex: '#DED087', rgb: [222, 208, 135] },
  { name: 'Dark Green', hex: '#3AA241', rgb: [58, 162, 65] },
  { name: 'Magenta', hex: '#B766B5', rgb: [183, 102, 181] },
  { name: 'Gray', hex: '#CCCCCC', rgb: [204, 204, 204] },
  { name: 'White', hex: '#FFFFFF', rgb: [255, 255, 255] },
];

export interface ScreenDefaults {
  readonly fg: number;
  readonly bg: number;
  readonly border: number;
}

export const SCREEN_DEFAULTS: Readonly<Record<0 | 1 | 2, ScreenDefaults>> = {
  0: { fg: 15, bg: 4, border: 4 },
  1: { fg: 15, bg: 4, border: 4 },
  2: { fg: 15, bg: 4, border: 4 },
};

function checkIndex(n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > 15) {
    throw new RangeError(`palette: kleurnummer ${n} buiten [0, 15]`);
  }
}

export function hexFor(n: number): string | null {
  checkIndex(n);
  return PALETTE[n]?.hex ?? null;
}

export function rgbFor(n: number): Rgb | null {
  checkIndex(n);
  return PALETTE[n]?.rgb ?? null;
}
