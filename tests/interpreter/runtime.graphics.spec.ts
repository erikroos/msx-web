// Runtime — slice 8 graphics-statements (US-012) + PRINT in SCREEN 2 (AC-012.8).

import { beforeEach, describe, expect, it } from 'vitest';
import { KeyBuffer } from '../../src/interpreter/key-buffer';
import { createRuntime } from '../../src/interpreter/runtime';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';

function mkRuntime() {
  const bm = new BitmapState();
  const screen = new ScreenState(bm);
  const rt = createRuntime();
  rt.setScreenApi(screen);
  return { rt, screen, bm };
}

describe('runtime — US-012 graphics', () => {
  let ctx: ReturnType<typeof mkRuntime>;
  beforeEach(() => {
    ctx = mkRuntime();
  });

  describe('AC-012 (primitieven in SCREEN 2)', () => {
    beforeEach(() => {
      ctx.rt.run('SCREEN 2');
    });

    it('AC-012.1 — PSET (128, 96), 15 → pixel wit', () => {
      ctx.rt.run('PSET (128, 96), 15');
      expect(ctx.bm.pget(128, 96)).toBe(15);
    });

    it('AC-012.2 — LINE (0,0)-(255,191), 5 → diagonaal lichtblauw', () => {
      ctx.rt.run('LINE (0, 0)-(255, 191), 5');
      expect(ctx.bm.pget(0, 0)).toBe(5);
      expect(ctx.bm.pget(255, 191)).toBe(5);
    });

    it('AC-012.3 — CIRCLE (128, 96), 50, 8 → "poolpunten" rood', () => {
      ctx.rt.run('CIRCLE (128, 96), 50, 8');
      expect(ctx.bm.pget(178, 96)).toBe(8); // x+r
      expect(ctx.bm.pget(78, 96)).toBe(8); // x-r
      expect(ctx.bm.pget(128, 46)).toBe(8); // y-r
      expect(ctx.bm.pget(128, 146)).toBe(8); // y+r
    });

    it('AC-012.4 — LINE B + PAINT → gevuld rechthoek', () => {
      ctx.rt.run('LINE (0, 0)-(5, 5), 8, B');
      ctx.rt.run('PAINT (2, 2), 8');
      expect(ctx.bm.pget(2, 2)).toBe(8);
      expect(ctx.bm.pget(0, 0)).toBe(8);
      expect(ctx.bm.pget(5, 5)).toBe(8);
    });

    it('AC-012.5 — PSET + PRESET → pixel weg (naar bg)', () => {
      ctx.rt.run('PSET (100, 100), 15');
      ctx.rt.run('PRESET (100, 100)');
      expect(ctx.bm.pget(100, 100)).toBe(4);
    });

    it('AC-012.7 — PSET (300, 100), 15 → clipping (geen fout)', () => {
      const r = ctx.rt.run('PSET (300, 100), 15');
      expect(r).toBeNull();
    });

    it('AC-012.8 — PRINT "A" in SCREEN 2 → Illegal function call', () => {
      const r = ctx.rt.run('PRINT "A"');
      expect(r?.kind).toBe('err');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });

    it('LINE BF → gevulde rechthoek (Edge 012b)', () => {
      ctx.rt.run('LINE (10, 10)-(15, 15), 8, BF');
      for (let y = 10; y <= 15; y++)
        for (let x = 10; x <= 15; x++) expect(ctx.bm.pget(x, y)).toBe(8);
    });

    it('CIRCLE zonder kleur → huidige fg (Edge 012d)', () => {
      ctx.rt.run('CIRCLE (50, 50), 5');
      expect(ctx.bm.pget(55, 50)).toBe(15); // fg default = 15
    });

    it('CIRCLE r=-1 → Illegal function call', () => {
      const r = ctx.rt.run('CIRCLE (50, 50), -1, 8');
      expect(r?.kind).toBe('err');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });

    it('PSET met kleur 16 → Illegal function call', () => {
      const r = ctx.rt.run('PSET (10, 10), 16');
      expect(r?.kind).toBe('err');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
  });

  describe('graphics in andere modes', () => {
    it('PSET in SCREEN 0 → Illegal function call', () => {
      const r = ctx.rt.run('PSET (10, 10), 15');
      expect(r?.kind).toBe('err');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
  });

  describe('AC-012.6 — SCREEN 2 → SCREEN 0 wist bitmap-residu', () => {
    it('SCREEN 0 na SCREEN 2 toont text-mode terug (mode-verandering)', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('PSET (10, 10), 15');
      ctx.rt.run('SCREEN 0');
      expect(ctx.screen.mode).toBe(0);
    });
  });
});

describe('runtime — US-013 INKEY$', () => {
  it('AC-013.1 — INKEY$ zonder buffer → ""', () => {
    const rt = createRuntime();
    rt.run('A$ = INKEY$');
    expect(rt.variables.get('A$')).toBe('');
  });

  it('AC-013.3 — push + pop; tweede push overschrijft eerste', () => {
    const kb = new KeyBuffer();
    const rt = createRuntime();
    rt.setKeyBuffer(kb);
    kb.push('X');
    kb.push('Y');
    rt.run('A$ = INKEY$');
    expect(rt.variables.get('A$')).toBe('Y');
    rt.run('B$ = INKEY$');
    expect(rt.variables.get('B$')).toBe('');
  });
});
