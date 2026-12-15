// BitmapState — unit-tests voor slice 8 (BR-27).
// Dekt: setPixel/pget, clear, clipping voor alle primitieven,
// line/box/boxfill, circle, paint flood-fill.

import { describe, expect, it } from 'vitest';
import { BitmapState } from '../../src/screen/bitmap-state';

describe('BitmapState', () => {
  describe('basis', () => {
    it('clear(4) vult alle pixels met bg=4', () => {
      const bm = new BitmapState();
      bm.clear(4);
      expect(bm.pget(0, 0)).toBe(4);
      expect(bm.pget(128, 96)).toBe(4);
      expect(bm.pget(255, 191)).toBe(4);
    });

    it('setPixel + pget binnen canvas', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.setPixel(128, 96, 15);
      expect(bm.pget(128, 96)).toBe(15);
      expect(bm.pget(127, 96)).toBe(4);
    });
  });

  describe('clipping (BR-27) — buiten [0,255]×[0,191] is no-op', () => {
    it.each([
      [-1, 0],
      [256, 0],
      [0, -1],
      [0, 192],
      [-5, -5],
      [300, 300],
    ])('setPixel(%i, %i) → no-op', (x, y) => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.setPixel(x, y, 15);
      // Niets mag veranderd zijn; controleer een paar punten.
      expect(bm.pget(0, 0)).toBe(4);
      expect(bm.pget(255, 191)).toBe(4);
    });

    it('line van (−10, 50) tot (300, 50) tekent alleen in [0,255]×{50}', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.line(-10, 50, 300, 50, 15);
      expect(bm.pget(0, 50)).toBe(15);
      expect(bm.pget(128, 50)).toBe(15);
      expect(bm.pget(255, 50)).toBe(15);
      expect(bm.pget(0, 49)).toBe(4);
      expect(bm.pget(0, 51)).toBe(4);
    });

    it('circle (0, 0, 50) wordt links/boven afgeknipt', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.circle(0, 0, 50, 15);
      // (50, 0) en (0, 50) moeten op cirkel liggen; verder (-50, 0) en (0, -50) zijn buiten.
      expect(bm.pget(50, 0)).toBe(15);
      expect(bm.pget(0, 50)).toBe(15);
      // Geen fout; geen out-of-bounds write.
    });

    it('paint-start buiten canvas is no-op', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.paint(300, 300, 8);
      expect(bm.pget(0, 0)).toBe(4);
    });
  });

  describe('line (Bresenham)', () => {
    it('horizontale lijn', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.line(10, 50, 20, 50, 15);
      for (let x = 10; x <= 20; x++) expect(bm.pget(x, 50)).toBe(15);
      expect(bm.pget(9, 50)).toBe(4);
      expect(bm.pget(21, 50)).toBe(4);
    });

    it('verticale lijn', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.line(50, 10, 50, 20, 15);
      for (let y = 10; y <= 20; y++) expect(bm.pget(50, y)).toBe(15);
    });

    it('diagonaal (0,0)-(5,5)', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.line(0, 0, 5, 5, 15);
      for (let i = 0; i <= 5; i++) expect(bm.pget(i, i)).toBe(15);
    });

    it('box (rechthoek-omtrek)', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.box(0, 0, 5, 5, 15);
      // Rand gevuld:
      expect(bm.pget(0, 0)).toBe(15);
      expect(bm.pget(5, 0)).toBe(15);
      expect(bm.pget(0, 5)).toBe(15);
      expect(bm.pget(5, 5)).toBe(15);
      expect(bm.pget(3, 0)).toBe(15);
      expect(bm.pget(3, 5)).toBe(15);
      expect(bm.pget(0, 3)).toBe(15);
      expect(bm.pget(5, 3)).toBe(15);
      // Binnen NIET gevuld:
      expect(bm.pget(3, 3)).toBe(4);
    });

    it('boxfill (gevulde rechthoek)', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.boxFill(0, 0, 5, 5, 15);
      for (let y = 0; y <= 5; y++) for (let x = 0; x <= 5; x++) expect(bm.pget(x, y)).toBe(15);
    });
  });

  describe('circle', () => {
    it('r=0 → één pixel', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.circle(128, 96, 0, 15);
      expect(bm.pget(128, 96)).toBe(15);
    });

    it('r=5 rond (128,96): 4 "poolpunten" zijn 15', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.circle(128, 96, 5, 15);
      expect(bm.pget(128 + 5, 96)).toBe(15);
      expect(bm.pget(128 - 5, 96)).toBe(15);
      expect(bm.pget(128, 96 + 5)).toBe(15);
      expect(bm.pget(128, 96 - 5)).toBe(15);
      // Binnen cirkel niet gevuld (alleen omtrek):
      expect(bm.pget(128, 96)).toBe(4);
    });
  });

  describe('paint (flood-fill)', () => {
    it('vult omsloten gebied', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.box(10, 10, 20, 20, 15);
      bm.paint(15, 15, 8);
      expect(bm.pget(15, 15)).toBe(8);
      expect(bm.pget(11, 11)).toBe(8);
      expect(bm.pget(19, 19)).toBe(8);
      // Rand blijft 15 (ongelijk aan startkleur bg=4):
      expect(bm.pget(10, 10)).toBe(15);
      // Buiten rand onveranderd:
      expect(bm.pget(5, 5)).toBe(4);
    });

    it('zonder omsluitende omtrek → vult tot canvas-rand', () => {
      const bm = new BitmapState();
      bm.clear(4);
      bm.paint(128, 96, 8);
      expect(bm.pget(0, 0)).toBe(8);
      expect(bm.pget(255, 191)).toBe(8);
    });
  });

  describe('observable (dirty-flag)', () => {
    it('subscribe wordt gecalled na setPixel', () => {
      const bm = new BitmapState();
      let hits = 0;
      const unsub = bm.subscribe(() => {
        hits++;
      });
      bm.setPixel(10, 10, 15);
      expect(hits).toBeGreaterThanOrEqual(1);
      unsub();
    });
  });
});
