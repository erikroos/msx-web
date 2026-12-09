import { describe, expect, it } from 'vitest';
import { MsxError } from '../../src/interpreter/errors';
import { Variables } from '../../src/interpreter/variables';

describe('Variables (BR-3, BR-3a, BR-4)', () => {
  it('number-default is 0', () => {
    const v = new Variables();
    expect(v.get('A')).toBe(0);
  });

  it('string-default is ""', () => {
    const v = new Variables();
    expect(v.get('A$')).toBe('');
  });

  it('set + get roundtrip (number)', () => {
    const v = new Variables();
    v.set('X', 42);
    expect(v.get('X')).toBe(42);
  });

  it('set + get roundtrip (string)', () => {
    const v = new Variables();
    v.set('N$', 'MSX');
    expect(v.get('N$')).toBe('MSX');
  });

  it('is case-insensitief', () => {
    const v = new Variables();
    v.set('abc', 7);
    expect(v.get('ABC')).toBe(7);
    expect(v.get('Abc')).toBe(7);
  });

  it('suffix %, !, # worden genormaliseerd naar basis-naam', () => {
    const v = new Variables();
    v.set('A', 1);
    expect(v.get('A%')).toBe(1);
    expect(v.get('A!')).toBe(1);
    expect(v.get('A#')).toBe(1);
    v.set('B%', 2);
    expect(v.get('B')).toBe(2);
  });

  it('$-suffix is een andere variabele', () => {
    const v = new Variables();
    v.set('A', 1);
    v.set('A$', 'hi');
    expect(v.get('A')).toBe(1);
    expect(v.get('A$')).toBe('hi');
  });

  it('set van number aan string-variabele -> Type mismatch', () => {
    const v = new Variables();
    expect(() => v.set('A$', 42)).toThrow(MsxError);
    expect(() => v.set('A$', 42)).toThrow(/Type mismatch/);
  });

  it('set van string aan number-variabele -> Type mismatch', () => {
    const v = new Variables();
    expect(() => v.set('A', 'hi')).toThrow(/Type mismatch/);
  });

  it('snapshot geeft genormaliseerde keys', () => {
    const v = new Variables();
    v.set('x%', 5);
    v.set('N$', 'HI');
    const snap = v.snapshot();
    expect(snap).toEqual({ X: 5, N$: 'HI' });
  });
});
