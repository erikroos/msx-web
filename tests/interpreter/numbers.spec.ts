import { describe, expect, it } from 'vitest';
import { formatPositiveInteger } from '../../src/interpreter/numbers';

describe('formatPositiveInteger (BR-11)', () => {
  it('positief enkel cijfer krijgt lead- en trail-space', () => {
    expect(formatPositiveInteger(4)).toBe(' 4 ');
  });

  it('nul krijgt lead- en trail-space', () => {
    expect(formatPositiveInteger(0)).toBe(' 0 ');
  });

  it('meerdere cijfers krijgen lead- en trail-space', () => {
    expect(formatPositiveInteger(12345)).toBe(' 12345 ');
  });
});
