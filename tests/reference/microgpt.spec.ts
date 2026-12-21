// AC-S14.4 — de referentie klopt met eindige differenties (slice 14).
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/interpreter/rng';
import {
  NPARAM,
  adamStep,
  lossAndGrad,
  lossOnly,
  randomParams,
  sample,
  tokensOf,
} from './microgpt';

describe('referentie (AC-S14.4)', () => {
  it('heeft 792 parameters', () => {
    expect(NPARAM).toBe(792);
  });

  it('tokens: begin, letters, eind', () => {
    expect(tokensOf('EMMA')).toEqual([0, 5, 13, 13, 1, 0]);
  });

  it('de gradiënt komt overeen met centrale differenties (1E-7)', () => {
    const p = randomParams(1);
    for (const name of ['EMMA', 'MAARTEN', 'ZOE']) {
      const { grad } = lossAndGrad(p, name);
      let worst = 0;
      for (let i = 0; i < NPARAM; i++) {
        const e = 1e-5;
        const keep = p[i] as number;
        p[i] = keep + e;
        const up = lossOnly(p, name);
        p[i] = keep - e;
        const down = lossOnly(p, name);
        p[i] = keep;
        worst = Math.max(worst, Math.abs((up - down) / (2 * e) - (grad[i] as number)));
      }
      expect(worst, name).toBeLessThan(1e-7);
    }
  });

  it('de loss van niet-getrainde parameters ligt rond ln 27', () => {
    const l = lossOnly(randomParams(2), 'EMMA');
    expect(l).toBeGreaterThan(3.0);
    expect(l).toBeLessThan(3.6);
  });

  it('een Adam-stap volgt de formules met bias-correctie en dalende leersnelheid', () => {
    const p = new Float64Array(NPARAM).fill(1);
    const m = new Float64Array(NPARAM);
    const v = new Float64Array(NPARAM);
    const g = new Float64Array(NPARAM).fill(0.5);
    adamStep(p, m, v, g, 1, 10, 0.02);
    // stap 1: m = 0,075 → m̂ = 0,5; v = 0,0025 → v̂ = 0,25; update = 0,02 · 0,5 / (0,5 + 1E-8)
    expect(p[0]).toBeCloseTo(1 - (0.02 * 0.5) / (0.5 + 1e-8), 12);
    adamStep(p, m, v, g, 2, 10, 0.02);
    expect(m[0]).toBeCloseTo(0.85 * 0.075 + 0.15 * 0.5, 12);
    expect(v[0]).toBeCloseTo(0.99 * 0.0025 + 0.01 * 0.25, 12);
  });

  it('sample: 1 tot 8 letters en herhaalbaar met dezelfde seed', () => {
    const p = randomParams(3);
    const a = createRng(7);
    const b = createRng(7);
    const namesA = Array.from({ length: 20 }, () => sample(p, () => a.next(), 0.5));
    const namesB = Array.from({ length: 20 }, () => sample(p, () => b.next(), 0.5));
    expect(namesA).toEqual(namesB);
    for (const n of namesA) expect(n).toMatch(/^[A-Z]{1,8}$/);
  });
});
