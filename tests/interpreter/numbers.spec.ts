import { describe, expect, it } from 'vitest';
import { formatNumber } from '../../src/interpreter/numbers';

describe('formatNumber (BR-11 — slice 2 compleet)', () => {
  // Plain integers
  it('0 -> " 0 "', () => expect(formatNumber(0)).toBe(' 0 '));
  it('1 -> " 1 "', () => expect(formatNumber(1)).toBe(' 1 '));
  it('12345 -> " 12345 "', () => expect(formatNumber(12345)).toBe(' 12345 '));

  // Negatieven (geen lead-space, wel trail)
  it('-1 -> "-1 "', () => expect(formatNumber(-1)).toBe('-1 '));
  it('-3 -> "-3 "', () => expect(formatNumber(-3)).toBe('-3 '));

  // Floats
  it('3.14 -> " 3.14 "', () => expect(formatNumber(3.14)).toBe(' 3.14 '));
  it('-3.14 -> "-3.14 "', () => expect(formatNumber(-3.14)).toBe('-3.14 '));

  // Leading dot stripping (|x|<1)
  it('0.5 -> " .5 "', () => expect(formatNumber(0.5)).toBe(' .5 '));
  it('-0.5 -> "-.5 "', () => expect(formatNumber(-0.5)).toBe('-.5 '));

  // -0 normalisatie
  it('-0 -> " 0 " (normalisatie)', () => expect(formatNumber(-0)).toBe(' 0 '));

  // E-notatie bovendrempel: >= 1E+15
  it('999999999999999 -> " 999999999999999 " (net onder drempel)', () => {
    expect(formatNumber(999999999999999)).toBe(' 999999999999999 ');
  });
  it('1E+15 -> " 1E+15 "', () => {
    expect(formatNumber(1e15)).toBe(' 1E+15 ');
  });
  it('1E20 -> " 1E+20 "', () => {
    expect(formatNumber(1e20)).toBe(' 1E+20 ');
  });

  // E-notatie onderdrempel: < 1E-04
  it('0.0001 -> " .0001 " (op drempel)', () => {
    expect(formatNumber(0.0001)).toBe(' .0001 ');
  });
  it('0.00009 -> " 9E-05 " (onder drempel)', () => {
    expect(formatNumber(0.00009)).toBe(' 9E-05 ');
  });

  // Gewoon bereik (geen E-notatie)
  it('1E10 (10 miljard) -> " 10000000000 "', () => {
    expect(formatNumber(1e10)).toBe(' 10000000000 ');
  });
  it('-2E8 -> "-200000000 "', () => {
    expect(formatNumber(-2e8)).toBe('-200000000 ');
  });

  // Modern IEEE 754 (aanname 3): precisie-artefact zichtbaar
  it('0.1 + 0.2 -> " .30000000000000004 " (modern)', () => {
    expect(formatNumber(0.1 + 0.2)).toBe(' .30000000000000004 ');
  });

  // Infinity / NaN passthrough
  it('Infinity -> " Infinity "', () => {
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe(' Infinity ');
  });
  it('-Infinity -> "-Infinity "', () => {
    expect(formatNumber(Number.NEGATIVE_INFINITY)).toBe('-Infinity ');
  });
  it('NaN -> " NaN "', () => {
    expect(formatNumber(Number.NaN)).toBe(' NaN ');
  });

  // Negatief in E-notatie
  it('-1.5E-5 -> "-1.5E-05 "', () => {
    expect(formatNumber(-1.5e-5)).toBe('-1.5E-05 ');
  });
  it('-2E8 blijft plain (binnen drempel)', () => {
    expect(formatNumber(-2e8)).toBe('-200000000 ');
  });
});
