import { describe, expect, it } from 'vitest';
import { displayChar, msxChar, msxCode } from '../../src/interpreter/charset';

const ALL = Array.from({ length: 256 }, (_, n) => n);

describe('MSX-tekenset (BR-35, ADR-0014)', () => {
  it('elke code hoort bij precies één UTF-16-teken, heen en terug', () => {
    const chars = ALL.map(msxChar);
    expect(chars.every((c) => c.length === 1)).toBe(true);
    expect(new Set(chars).size).toBe(256);
    expect(chars.map(msxCode)).toEqual(ALL);
  });

  it('0–127 blijven ASCII', () => {
    for (let n = 0; n < 128; n++) expect(msxChar(n)).toBe(String.fromCharCode(n));
  });

  it.each([
    [0x80, 'Ç'],
    [0x9f, 'ƒ'],
    [0xb6, 'Ũ'],
    [0xbc, '◇'],
    [0xdb, '█'],
    [0xe9, 'Θ'],
    [0xed, '∅'],
    [0xfe, '■'],
  ])('code %i', (code, char) => expect(msxChar(code)).toBe(char));

  it('tekens zonder gangbaar lettertype tonen een teken uit U+2500–U+25FF', () => {
    const privateCodes = ALL.filter((n) => msxChar(n).charCodeAt(0) === 0xe000 + n);
    expect(privateCodes).toEqual([
      0xc3, 0xc5, 0xc9, 0xca, 0xcb, 0xcc, 0xcd, 0xce, 0xcf, 0xd0, 0xd1, 0xd2, 0xd7, 0xff,
    ]);
    const shown = privateCodes.map((n) => displayChar(msxChar(n).charCodeAt(0)));
    for (const ch of shown) {
      expect(ch.charCodeAt(0)).toBeGreaterThanOrEqual(0x2500);
      expect(ch.charCodeAt(0)).toBeLessThanOrEqual(0x25ff);
    }
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('gewone tekens toont displayChar ongewijzigd', () => {
    expect(displayChar(65)).toBe('A');
    expect(displayChar('é'.charCodeAt(0))).toBe('é');
  });
});
