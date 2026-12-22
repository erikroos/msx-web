import { describe, expect, it } from 'vitest';
import { setup } from './us-023-helpers';

async function out(screenMode: 0 | 1 | 2, ...lines: string[]): Promise<string> {
  const t = setup({ screen: true });
  if (screenMode !== 0) t.rt.run(`SCREEN ${screenMode}`);
  t.load(...lines);
  return (await t.run()).join('');
}

describe('US-023 — TAB(n) in PRINT (BR-42)', () => {
  it('AC-023.21: kolom n, 0 is de rand, al voorbij is niets, afronden', async () => {
    expect(await out(0, '10 PRINT "A";TAB(5);"B"')).toBe('A    B');
    expect(await out(0, '10 PRINT 7;TAB(6);"X";TAB(15);"Y"')).toBe(
      ` 7 ${' '.repeat(3)}X${' '.repeat(8)}Y`,
    );
    expect(await out(0, '10 PRINT "ABCDEFGH";TAB(3);"Z"')).toBe('ABCDEFGHZ');
    expect(await out(0, '10 PRINT TAB(0);"A"')).toBe('A');
    expect(await out(0, '10 PRINT TAB(2.7);"A"')).toBe('   A');
    expect(await out(0, '10 PRINT TAB(5)')).toBe('     ');
  });

  it('AC-023.21: LIST van een PRINT met TAB', () => {
    const t = setup({ screen: true });
    t.load('10 PRINT "A";TAB(5);"B"');
    expect(t.list()).toContain('10 PRINT "A";TAB(5);"B"');
  });

  it('AC-023.22: buiten 0 … breedte-1 is Illegal function call; tekst is Type mismatch', async () => {
    expect(await out(0, '10 PRINT TAB(40)')).toMatch(/Illegal function call in 10/);
    expect(await out(0, '10 PRINT TAB(39);"x"')).toBe(`${' '.repeat(39)}x`);
    expect(await out(1, '10 PRINT TAB(32)')).toMatch(/Illegal function call in 10/);
    expect(await out(1, '10 PRINT TAB(31);"x"')).toBe(`${' '.repeat(31)}x`);
    expect(await out(0, '10 PRINT TAB(-1)')).toMatch(/Illegal function call in 10/);
    expect(await out(0, '10 PRINT TAB(256)')).toMatch(/Illegal function call in 10/);
    expect(await out(0, '10 PRINT TAB("a")')).toMatch(/Type mismatch in 10/);
  });

  it('AC-023.23: TAB alleen als PRINT-item; TAB is geen variabelenaam', () => {
    for (const body of [
      'A=TAB(3)',
      'PRINT 1+TAB(3)',
      'PRINT "A" TAB(3)',
      'PRINT TAB(3)+1',
      'TAB=5',
    ]) {
      const t = setup({ screen: true });
      expect(t.type(`10 ${body}`), body).toMatch(/Syntax error/);
    }
  });

  it('AC-023.24 ⚓: SCREEN 2 geeft Illegal function call (AC-012.8)', async () => {
    expect(await out(2, '10 PRINT TAB(5)')).toMatch(/Illegal function call in 10/);
  });
  it('AC-023.31: rekent vanaf de cursor aan het begin van de PRINT (open regel), komma, IF-tak, puntkomma', async () => {
    // Open regel van een eerdere PRINT: de cursor staat op kolom 3.
    const a = setup({ screen: true });
    a.load('10 PRINT "abc";', '20 PRINT TAB(6);"x"');
    expect(await a.run()).toEqual(['abc', '   x']);
    // Al voorbij: niets erbij.
    const b = setup({ screen: true });
    b.load('10 PRINT "abcdefgh";', '20 PRINT TAB(6);"x"');
    expect(await b.run()).toEqual(['abcdefgh', 'x']);
    // Na een LOCATE staat de cursor ergens anders.
    const c = setup({ screen: true });
    c.load('10 LOCATE 10,3 : PRINT TAB(12);"z"');
    expect((await c.run()).join('')).toBe('   z');
    // TAB met komma loopt na de TAB door naar de volgende tabzone (14 breed).
    expect(await out(0, '10 PRINT "A";TAB(5),"B"')).toBe(`A    ${' '.repeat(9)}B`);
    // In een IF-tak, en met een afsluitende puntkomma blijft de cursor staan.
    expect(await out(0, '10 IF 1 THEN PRINT TAB(3);"x"')).toBe('   x');
    const d = setup({ screen: true });
    d.load('10 PRINT TAB(3);', '20 PRINT "y"');
    expect(await d.run()).toEqual(['   ', 'y']);
    // Zonder scherm is TAB een no-op, maar de komma-opvulling (14) blijft.
    const e = setup();
    e.load('10 PRINT TAB(3),"B"');
    expect((await e.run()).join('')).toBe(`${' '.repeat(14)}B`);
  });
});
