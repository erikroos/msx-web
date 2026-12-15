// ScreenState — mode 2 (bitmap) integratie met BitmapState.
// Slice 8: SCREEN 2 wist bitmap, zet activeMode, blijft binnen ADR-0002-defaults.

import { beforeEach, describe, expect, it } from 'vitest';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';

describe('ScreenState mode 2 (SCREEN 2 bitmap)', () => {
  let bm: BitmapState;
  let s: ScreenState;

  beforeEach(() => {
    bm = new BitmapState();
    s = new ScreenState(bm);
  });

  it('SCREEN 2 is geldig; mode wordt 2 en defaults 15/4/4', () => {
    s.setScreen(2);
    expect(s.mode).toBe(2);
    expect(s.fg).toBe(15);
    expect(s.bg).toBe(4);
    expect(s.borderColor).toBe(4);
  });

  it('SCREEN 2 wist bitmap met huidige bg', () => {
    // Zet eerst een pixel ≠ bg:
    bm.setPixel(10, 10, 15);
    expect(bm.pget(10, 10)).toBe(15);
    s.setScreen(2);
    expect(bm.pget(10, 10)).toBe(4);
    expect(bm.pget(128, 96)).toBe(4);
  });

  it('SCREEN 0 na SCREEN 2 schakelt terug naar text-mode', () => {
    s.setScreen(2);
    s.setScreen(0);
    expect(s.mode).toBe(0);
  });

  it('SCREEN 3 → Illegal function call', () => {
    expect(() => s.setScreen(3)).toThrow();
    expect(s.mode).toBe(0);
  });

  it('zonder BitmapState: SCREEN 2 werkt maar doet geen clear', () => {
    const s2 = new ScreenState();
    s2.setScreen(2);
    expect(s2.mode).toBe(2);
  });
});
