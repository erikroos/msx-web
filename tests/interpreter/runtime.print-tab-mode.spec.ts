import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';

describe('runtime — PRINT tab-breedte mode-afhankelijk (BR-11 slice 5a)', () => {
  let rt: ReturnType<typeof createRuntime>;
  let screen: ScreenState;

  beforeEach(() => {
    rt = createRuntime();
    screen = new ScreenState();
    rt.setScreenApi(screen);
  });

  it('SCREEN 0: PRINT 1,2 → " 1 " (col 3) + 11 pads tot col 14 + " 2 " = 17 chars', () => {
    const r = rt.run('PRINT 1,2');
    expect(r?.kind).toBe('out');
    if (r?.kind !== 'out') throw 0;
    expect(r.text.length).toBe(17);
    // ' 1 ' (3 chars, trailing space v. getal) + 11 pad = col 14, dan ' 2 ' (3 chars).
    expect(r.text).toBe(` 1 ${' '.repeat(11)} 2 `);
  });

  it('SCREEN 1: PRINT 1,2 → " 1 " (col 3) + 5 pads tot col 8 + " 2 " = 11 chars', () => {
    rt.run('SCREEN 1');
    const r = rt.run('PRINT 1,2');
    expect(r?.kind).toBe('out');
    if (r?.kind !== 'out') throw 0;
    expect(r.text.length).toBe(11);
    expect(r.text).toBe(` 1 ${' '.repeat(5)} 2 `);
  });

  it('fallback 14 als geen screen gekoppeld', () => {
    const rt2 = createRuntime();
    const r = rt2.run('PRINT 1,2');
    expect(r?.kind).toBe('out');
    if (r?.kind !== 'out') throw 0;
    expect(r.text.length).toBe(17);
  });
});
