import { describe, expect, it } from 'vitest';
import { setup } from './us-023-helpers';

describe('US-023 — DEFINT/DEFSNG/DEFDBL (BR-41)', () => {
  it('AC-023.19: geaccepteerd en doet niets; LIST normaliseert', async () => {
    for (const d of ['DEFINT I-N', 'DEFSNG A-H,O-Z', 'DEFDBL X', 'DEFINT I-I', 'defint a-c']) {
      const t = setup();
      t.load(`10 ${d} : K=2.7 : PRINT K`);
      expect((await t.run()).join(''), d).toBe(' 2.7 ');
    }
    const t = setup();
    t.load('10 DEFINT I-N : K = 2.7 : PRINT K', '20 DEFSNG A-H,O-Z');
    const l = t.list();
    expect(l).toContain('10 DEFINT I-N : K = 2.7 : PRINT K');
    expect(l).toContain('20 DEFSNG A-H, O-Z');
    // Direct mode
    const u = setup();
    expect(u.type('DEFINT A-Z') ?? '').toBe('');
  });

  it('AC-023.20 ⚓: foute lijsten en DEFSTR geven Syntax error', () => {
    for (const d of [
      'DEFINT N-I',
      'DEFINT',
      'DEFINT 5',
      'DEFINT A,',
      'DEFINT A$',
      'DEFINT AB',
      'DEFSTR A',
    ]) {
      const t = setup();
      expect(t.type(`10 ${d}`), d).toMatch(/Syntax error/);
    }
  });

  it('DEFINT is geen variabelenaam meer (BR-3)', () => {
    const t = setup();
    expect(t.type('10 DEFINT=5')).toMatch(/Syntax error/);
  });
});
