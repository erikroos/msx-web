import { describe, expect, it } from 'vitest';
import { ArrayStore } from '../../src/interpreter/arrays';

const msg = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return (e as { msxMessage?: string }).msxMessage ?? String(e);
  }
  return 'geen fout';
};

describe('ArrayStore (BR-36, ADR-0016)', () => {
  it('elke index van 1 dimensie is een eigen plaats', () => {
    const s = new ArrayStore();
    s.dim('A', [3]);
    const a = s.access('A', 1);
    for (let i = 0; i <= 3; i++) a.set(a.offset([i]), i * 10);
    expect([0, 1, 2, 3].map((i) => a.get(a.offset([i])))).toEqual([0, 10, 20, 30]);
  });

  it('2 en 3 dimensies: alle plaatsen zijn verschillend', () => {
    const s = new ArrayStore();
    s.dim('M', [2, 3, 1]);
    const a = s.access('M', 3);
    const seen = new Set<number>();
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 3; j++) for (let k = 0; k <= 1; k++) seen.add(a.offset([i, j, k]));
    expect(seen.size).toBe(3 * 4 * 2);
    expect(Math.max(...seen)).toBe(3 * 4 * 2 - 1);
  });

  it('beginwaarde 0 of lege tekst', () => {
    const s = new ArrayStore();
    s.dim('A', [1]);
    s.dim('A$', [1]);
    expect(s.access('A', 1).get(0)).toBe(0);
    expect(s.access('A$', 1).get(0)).toBe('');
  });

  it('afronden naar het dichtstbijzijnde gehele getal, x,5 omhoog', () => {
    const s = new ArrayStore();
    s.dim('A', [3]);
    const a = s.access('A', 1);
    expect(a.offset([1.5])).toBe(2);
    expect(a.offset([1.4])).toBe(1);
    expect(a.offset([(1 - 0.9) * 10])).toBe(1);
  });

  it('fouten: buiten bereik, niet eindig, ander aantal indices', () => {
    const s = new ArrayStore();
    s.dim('A', [3]);
    const a = s.access('A', 1);
    expect(msg(() => a.offset([4]))).toBe('Subscript out of range');
    expect(msg(() => a.offset([-1]))).toBe('Subscript out of range');
    expect(msg(() => a.offset([Number.NaN]))).toBe('Subscript out of range');
    expect(msg(() => a.offset([Number.POSITIVE_INFINITY]))).toBe('Subscript out of range');
    expect(msg(() => a.offset([1, 1]))).toBe('Subscript out of range');
    expect(msg(() => s.access('A', 2))).toBe('Subscript out of range');
  });

  it('DIM op een bestaande rij → Redimensioned array', () => {
    const s = new ArrayStore();
    s.dim('A', [3]);
    expect(msg(() => s.dim('A', [5]))).toBe('Redimensioned array');
  });

  it('automatisch aanmaken: grens 10 in elke dimensie', () => {
    const s = new ArrayStore();
    const a = s.access('B', 2);
    expect(a.offset([10, 10])).toBe(11 * 11 - 1);
    expect(msg(() => a.offset([11, 0]))).toBe('Subscript out of range');
    expect(msg(() => s.dim('B', [5, 5]))).toBe('Redimensioned array');
  });

  it('DIM-grenzen: negatief of niet eindig → Illegal function call; plafonds → Out of memory', () => {
    const s = new ArrayStore();
    expect(msg(() => s.dim('A', [-1]))).toBe('Illegal function call');
    expect(msg(() => s.dim('A', [Number.POSITIVE_INFINITY]))).toBe('Illegal function call');
    expect(msg(() => s.dim('A', [Number.NaN]))).toBe('Illegal function call');
    expect(msg(() => s.dim('A', [999999]))).toBe('geen fout');
    expect(msg(() => s.dim('B', [1000000]))).toBe('Out of memory');
    expect(msg(() => s.dim('C', [999999, 1]))).toBe('Out of memory');
  });

  it('samen maximaal 4.000.000 elementen; clear() geeft ruimte terug', () => {
    const s = new ArrayStore();
    for (const n of ['A', 'B', 'C', 'D']) s.dim(n, [999999]);
    expect(msg(() => s.dim('E', [0]))).toBe('Out of memory');
    s.clear();
    expect(msg(() => s.dim('E', [0]))).toBe('geen fout');
  });

  it('type: tekst in een getallenrij en andersom → Type mismatch', () => {
    const s = new ArrayStore();
    s.dim('A', [1]);
    s.dim('A$', [1]);
    expect(msg(() => s.access('A', 1).set(0, 'x'))).toBe('Type mismatch');
    expect(msg(() => s.access('A$', 1).set(0, 1))).toBe('Type mismatch');
  });
});
