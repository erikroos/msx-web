import { describe, expect, it } from 'vitest';
import { setup } from './us-023-helpers';

async function out(...lines: string[]): Promise<string> {
  const t = setup();
  t.load(...lines);
  return (await t.run()).join('');
}

describe('US-023 — DATA zonder aanhalingstekens (BR-40, ADR-0017)', () => {
  it('AC-023.9: kleine letters blijven klein', async () => {
    expect(await out('10 DATA emma,julia', '20 READ A$,B$', '30 PRINT A$;B$')).toBe('emmajulia');
  });

  it('AC-023.10: spaties en tabs vooraan/achteraan weg, binnenin blijven', async () => {
    expect(
      await out('10 DATA   mooi weer  ,  a b ', '20 READ A$,B$', '30 PRINT "[";A$;"][";B$;"]"'),
    ).toBe('[mooi weer][a b]');
    expect(await out('10 DATA \tx\t,\ty ', '20 READ A$,B$', '30 PRINT "[";A$;"][";B$;"]"')).toBe(
      '[x][y]',
    );
  });

  it('AC-023.11: gemengd getallen, tekst en quoted tekst met komma', async () => {
    expect(
      await out('10 DATA 1,twee,"3,4",-5,.5', '20 READ A,B$,C$,D,E', '30 PRINT A;B$;C$;D;E'),
    ).toBe(' 1 twee3,4-5  .5 ');
  });

  it('AC-023.12: ":" beëindigt de DATA; binnen aanhalingstekens hoort hij bij de tekst', async () => {
    const t = setup();
    t.load('10 DATA a,b : PRINT "X"', '20 READ A$,B$', '30 PRINT A$;B$');
    expect((await t.run()).join('')).toBe('Xab');
    expect(await out('10 DATA "a:b",c', '20 READ A$,B$', '30 PRINT A$;"|";B$')).toBe('a:b|c');
    expect(await out('10 PRINT "X" : DATA a', '20 READ A$ : PRINT A$')).toBe('Xa');
  });

  it('AC-023.13: tekst in een getalvariabele geeft Type mismatch; het getalpatroon', async () => {
    for (const d of ['abc', '&H10', '1.2.3', '1 2']) {
      expect(await out(`10 DATA ${d}`, '20 READ A'), d).toMatch(/Type mismatch in 20/);
    }
    expect(await out('10 DATA 1E5,+5,5.,- 5', '20 FOR I=1 TO 4 : READ A : PRINT A; : NEXT')).toBe(
      ' 100000  5  5 -5 ',
    );
  });

  it('AC-023.14 ⚓: foute vormen geven Syntax error', () => {
    for (const d of ['a,', '1,,2', 'ab"c', '"a"b', '"abc', 'a\u0007b']) {
      const t = setup();
      expect(t.type(`10 DATA ${d}`), d).toMatch(/Syntax error/);
    }
  });

  it('AC-023.15: niet-ASCII mag in DATA, elders niet', async () => {
    expect(await out('10 DATA café,Zoë', '20 READ A$,B$ : PRINT A$;"|";B$')).toBe('café|Zoë');
    const t = setup();
    expect(t.type('10 PRINT é')).toMatch(/Syntax error/);
  });

  it('AC-023.16: sleutelwoorden zijn tekst', async () => {
    expect(await out('10 DATA rem,print,data', '20 READ A$,B$,C$ : PRINT A$;B$;C$')).toBe(
      'remprintdata',
    );
  });

  it('AC-023.17: LIST toont het item zoals getypt, getrimd; idempotent via SAVE/LOAD', () => {
    const t = setup();
    t.load('10 DATA emma,julia', '20 DATA "a b",c', '30 DATA   x  ,y', '40 DATA 1, 2 ,-3');
    const before = t.list();
    expect(before).toContain('10 DATA emma,julia');
    expect(before).toContain('20 DATA "a b",c');
    expect(before).toContain('30 DATA x,y');
    expect(before).toContain('40 DATA 1,2,-3');
    t.type('SAVE "T23D"');
    t.type('NEW');
    t.type('LOAD "T23D"');
    expect(t.list()).toBe(before);
    // Een regel met lange losse DATA-tekst wordt door LIST nooit langer.
    const long = `10 DATA ${'abcdefghij,'.repeat(21)}x`;
    expect(long.length).toBeLessThanOrEqual(255);
    const u = setup();
    u.load(long);
    expect(u.list().trim().length).toBeLessThanOrEqual(long.length);
  });

  it('AC-023.18 ⚓: bestaand gedrag blijft', async () => {
    expect(await out('10 DATA 1,2,3', '20 READ A,B,C : PRINT A+B+C')).toBe(' 6 ');
    expect(await out('10 DATA "HELLO"', '20 READ A$ : PRINT A$')).toBe('HELLO');
    expect(await out('10 DATA ""', '20 READ A$ : PRINT LEN(A$)')).toBe(' 0 ');
    expect(await out('10 DATA "HELLO"', '20 READ A')).toMatch(/Type mismatch in 20/);
    expect(await out('10 IF 1 THEN DATA 5', '20 READ A')).toMatch(/Out of DATA in 20/);
    expect(await out('10 DATA 5 : REM hi', '20 READ A : PRINT A')).toBe(' 5 ');
    expect(
      await out(
        '10 DATA "x","y"',
        '20 DATA "z"',
        '30 READ A$ : RESTORE 20 : READ B$ : PRINT A$;B$',
      ),
    ).toBe('xz');
  });

  it('AC-023.18: RESTORE <regel> naar een regel met losse DATA-tekst', async () => {
    expect(
      await out('10 DATA x,y', '20 DATA z', '30 READ A$ : RESTORE 20 : READ B$ : PRINT A$;B$'),
    ).toBe('xz');
  });
  it('AC-023.29: ELSE achter een DATA in een IF-tak hoort bij de DATA-tekst', async () => {
    const t = setup();
    expect(t.type('10 IF 0 THEN DATA 5 ELSE PRINT "x"')).toMatch(/Syntax error/);
    expect(await out('10 IF 0 THEN DATA 5 ELSE PRINT 1', '20 PRINT "Z"')).toBe('Z');
  });

  it('AC-023.30: \\r aan het eind, stuurtekens, niet-eindige getallen', () => {
    const t = setup();
    expect(t.type('10 DATA 1,2\r') ?? '').toBe('');
    expect(t.type('20 DATA "a"\r') ?? '').toBe('');
    expect(t.list()).not.toContain('\r');
    expect(t.type('30 DATA "a\x07b"') ?? '').toBe('');
    expect(t.type('40 DATA a\x07b')).toMatch(/Syntax error/);
    expect(t.type('50 DATA 1E999')).toMatch(/Syntax error/);
  });

  it('AC-023.17: 1.2.3 en "5" blijven bij LIST wat ze waren (tekst, bare resp. quoted)', async () => {
    const t = setup();
    t.load('10 DATA 1.2.3,"5",5', '20 READ A$,B$,C : PRINT A$;"|";B$;"|";C');
    expect(t.list()).toContain('10 DATA 1.2.3,"5",5');
    expect((await t.run()).join('')).toBe('1.2.3|5| 5 ');
  });
});
