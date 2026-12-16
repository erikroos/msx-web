// Runtime — slice 9 sprites (US-015, BR-29/30/31, BR-21-uitbreiding).

import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';
import { SpriteState } from '../../src/screen/sprite-state';

function mkRuntime() {
  const bm = new BitmapState();
  const sprites = new SpriteState();
  const screen = new ScreenState(bm, sprites);
  const rt = createRuntime();
  rt.setScreenApi(screen);
  return { rt, screen, bm, sprites };
}

async function runProgram(ctx: ReturnType<typeof mkRuntime>): Promise<string> {
  const outputs: string[] = [];
  const unsub = ctx.rt.onOutput((t) => outputs.push(t));
  try {
    await ctx.rt.runProgram(new AbortController().signal);
  } finally {
    unsub();
  }
  return outputs.join('');
}

describe('runtime — US-015 sprites', () => {
  let ctx: ReturnType<typeof mkRuntime>;
  beforeEach(() => {
    ctx = mkRuntime();
  });

  describe('AC-015.1 (8×8 sprite plaatsen)', () => {
    it('zet pattern en plaatst sprite', async () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run(
        'SPRITE$(0) = CHR$(255)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(129)+CHR$(255)',
      );
      ctx.rt.run('PUT SPRITE 0, (120, 90), 15, 0');
      expect(ctx.sprites.getPattern(0).length).toBe(8);
      expect(ctx.sprites.getSlot(0)).toEqual({ x: 120, y: 90, c: 15, p: 0 });
    });
  });

  describe('AC-015.2 (7-byte string → Illegal in programma-mode)', () => {
    it('output eindigt op `Illegal function call in 20`', async () => {
      ctx.rt.run('10 SCREEN 2');
      ctx.rt.run('20 SPRITE$(0) = "ABCDEFG"');
      const out = await runProgram(ctx);
      expect(out).toMatch(/Illegal function call in 20/);
    });
  });

  describe('AC-015.3 (32-byte → 16×16)', () => {
    it('accepteert 32-byte string', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(32, CHR$(255))');
      expect(ctx.sprites.getPattern(0).length).toBe(32);
    });
  });

  describe('AC-015.4 (PUT SPRITE verplaatst dezelfde sprite)', () => {
    it('tweede put overschrijft slot', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(8, CHR$(255))');
      ctx.rt.run('PUT SPRITE 0, (50, 50), 15, 0');
      ctx.rt.run('PUT SPRITE 0, (150, 50), 15, 0');
      expect(ctx.sprites.getSlot(0)).toEqual({ x: 150, y: 50, c: 15, p: 0 });
    });
  });

  describe('AC-015.6 (kleur 0 = transparent)', () => {
    it('slot.c = 0 → onzichtbaar maar geen fout', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(8, CHR$(255))');
      ctx.rt.run('PUT SPRITE 0, (100, 100), 0, 0');
      expect(ctx.sprites.getSlot(0).c).toBe(0);
    });
  });

  describe('AC-015.7 (slot-index 16 → Illegal in programma-mode)', () => {
    it('output eindigt op `Illegal function call in 20`', async () => {
      ctx.rt.run('10 SCREEN 2');
      ctx.rt.run('20 PUT SPRITE 16, (100, 100), 15, 0');
      const out = await runProgram(ctx);
      expect(out).toMatch(/Illegal function call in 20/);
    });
  });

  describe('AC-015.8 (PUT SPRITE in SCREEN 0 → Illegal in programma)', () => {
    it('output eindigt op `Illegal function call in 10`', async () => {
      ctx.rt.run('10 PUT SPRITE 0, (100, 100), 15, 0');
      const out = await runProgram(ctx);
      expect(out).toMatch(/Illegal function call in 10/);
    });
  });

  describe('AC-015.11 (SCREEN 0 wist sprites + patterns)', () => {
    it('clear bij elke SCREEN-call', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(8, CHR$(255))');
      ctx.rt.run('PUT SPRITE 0, (100, 100), 15, 0');
      ctx.rt.run('SCREEN 0');
      expect(ctx.sprites.getPattern(0).length).toBe(0);
      expect(ctx.sprites.getSlot(0)).toEqual({ x: 0, y: 0, c: 0, p: 0 });
    });
  });

  describe('AC-015.11b (SCREEN 2 opnieuw wist ook)', () => {
    it('SCREEN 2 → SCREEN 2 reset', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(8, CHR$(255))');
      ctx.rt.run('PUT SPRITE 0, (100, 100), 15, 0');
      ctx.rt.run('SCREEN 2');
      expect(ctx.sprites.getPattern(0).length).toBe(0);
      expect(ctx.sprites.getSlot(0).c).toBe(0);
    });
  });

  describe('AC-015.13 (pattern-index 16 → Illegal in programma)', () => {
    it('output eindigt op `Illegal function call in 20`', async () => {
      ctx.rt.run('10 SCREEN 2');
      ctx.rt.run('20 SPRITE$(16) = STRING$(8, CHR$(255))');
      const out = await runProgram(ctx);
      expect(out).toMatch(/Illegal function call in 20/);
    });
  });

  describe('AC-015.14 (direct-mode → zonder `in <lijn>`)', () => {
    it('PUT SPRITE in SCREEN 0 direct-mode → `Illegal function call`', () => {
      const result = ctx.rt.run('PUT SPRITE 0, (100, 100), 15, 0');
      expect(result?.kind).toBe('err');
      if (result?.kind === 'err') {
        expect(result.text).toBe('Illegal function call');
      }
    });
  });

  describe('AC-015.15 (lazy pattern-lookup)', () => {
    it('SPRITE$(0) = "" na PUT → sprite onzichtbaar via lazy lookup', () => {
      ctx.rt.run('SCREEN 2');
      ctx.rt.run('SPRITE$(0) = STRING$(8, CHR$(255))');
      ctx.rt.run('PUT SPRITE 0, (100, 100), 15, 0');
      // Slot blijft bestaan (x,y,c,p), maar pattern is gewist:
      ctx.rt.run('SPRITE$(0) = ""');
      expect(ctx.sprites.getSlot(0)).toEqual({ x: 100, y: 100, c: 15, p: 0 });
      expect(ctx.sprites.getPattern(0).length).toBe(0);
    });
  });
});
