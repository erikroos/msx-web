import { describe, expect, it } from 'vitest';
import { PALETTE, SCREEN_DEFAULTS, hexFor, rgbFor } from '../../src/screen/palette';

describe('screen palette (ADR-0002 TMS9918)', () => {
  it('bevat 16 kleur-entries (0..15)', () => {
    expect(PALETTE.length).toBe(16);
  });

  it('kleur 0 = Transparent (geen RGB)', () => {
    const c = PALETTE[0];
    expect(c?.name).toBe('Transparent');
    expect(c?.rgb).toBeNull();
    expect(c?.hex).toBeNull();
  });

  it.each([
    [1, 'Black', '#000000', [0, 0, 0]],
    [2, 'Medium Green', '#3EB849', [62, 184, 73]],
    [4, 'Dark Blue', '#5955E0', [89, 85, 224]],
    [15, 'White', '#FFFFFF', [255, 255, 255]],
  ])('kleur %i = %s (ADR-0002)', (n, name, hex, rgb) => {
    const c = PALETTE[n];
    expect(c?.name).toBe(name);
    expect(c?.hex).toBe(hex);
    expect(c?.rgb).toEqual(rgb);
  });

  it('SCREEN_DEFAULTS[0] = fg 15, bg 4, border 4 (COLOR 15,4,4)', () => {
    expect(SCREEN_DEFAULTS[0]).toEqual({ fg: 15, bg: 4, border: 4 });
  });

  it('SCREEN_DEFAULTS[1] = fg 15, bg 4, border 4 (ADR-0002)', () => {
    expect(SCREEN_DEFAULTS[1]).toEqual({ fg: 15, bg: 4, border: 4 });
  });

  it('hexFor(4) = "#5955E0"', () => {
    expect(hexFor(4)).toBe('#5955E0');
  });

  it('hexFor(0) = null (Transparent heeft geen eigen hex)', () => {
    expect(hexFor(0)).toBeNull();
  });

  it('rgbFor(15) = [255,255,255]', () => {
    expect(rgbFor(15)).toEqual([255, 255, 255]);
  });

  it('rgbFor(16) throws RangeError', () => {
    expect(() => rgbFor(16)).toThrow(RangeError);
  });

  it('rgbFor(-1) throws RangeError', () => {
    expect(() => rgbFor(-1)).toThrow(RangeError);
  });
});
