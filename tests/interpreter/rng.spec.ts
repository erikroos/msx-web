import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/interpreter/rng';

const take = (rng: { next(): number }, n: number): number[] =>
  Array.from({ length: n }, () => rng.next());

describe('rng (BR-38, ADR-0016)', () => {
  it('dezelfde seed geeft dezelfde reeks', () => {
    const a = createRng();
    const b = createRng();
    a.seed(7);
    b.seed(7);
    expect(take(a, 20)).toEqual(take(b, 20));
  });

  it('seed() zet de generator terug', () => {
    const r = createRng();
    r.seed(7);
    const first = take(r, 5);
    r.seed(7);
    expect(take(r, 5)).toEqual(first);
  });

  it('andere seeds geven andere reeksen', () => {
    for (const [x, y] of [
      [1, 2],
      [0, 1],
      [-3, -4],
      [1.5, 1.6],
    ] as const) {
      const a = createRng(x);
      const b = createRng(y);
      expect(take(a, 5), `${x} ${y}`).not.toEqual(take(b, 5));
    }
  });

  it('-0 is hetzelfde als 0', () => {
    expect(take(createRng(-0), 5)).toEqual(take(createRng(0), 5));
  });

  it('elk getal ligt strikt tussen 0 en 1', () => {
    const r = createRng(123);
    for (const v of take(r, 20000)) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('ook als het ruwe getal 0 is, blijft de uitkomst boven 0', () => {
    // De gevouwen toestand 2463401483 (hi = 0, lo = die waarde) geeft als eerste ruwe uitkomst 0.
    const seed = new Float64Array(new Uint32Array([2463401483, 0]).buffer)[0] as number;
    expect(Number.isFinite(seed)).toBe(true);
    const first = createRng(seed).next();
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(1e-9);
  });

  it('een generator zonder seed begint elke keer ergens anders', () => {
    const firsts = new Set(Array.from({ length: 10 }, () => createRng().next()));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('de getallen zijn redelijk verdeeld (gemiddelde rond 0,5)', () => {
    const r = createRng(99);
    const mean = take(r, 20000).reduce((s, v) => s + v, 0) / 20000;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });
});
