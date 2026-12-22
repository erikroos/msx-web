import { describe, expect, it } from 'vitest';
import { setup } from './us-023-helpers';

// ⚓ = al groen vóór de bouw: een regressiewaarborg, geen nieuw gedrag.
describe('US-023 — THEN/ELSE met regelnummer (BR-39)', () => {
  it('AC-023.1: THEN <regelnr> springt', async () => {
    const t = setup();
    t.load('10 IF 1 THEN 100', '20 PRINT "A"', '30 END', '100 PRINT "B"');
    expect((await t.run()).join('')).toBe('B');
  });

  it('AC-023.2: onwaar valt door', async () => {
    const t = setup();
    t.load('10 A=0', '20 IF A THEN 100', '30 PRINT "X"', '40 END', '100 PRINT "Y"');
    expect((await t.run()).join('')).toBe('X');
  });

  it('AC-023.3: THEN <nr> ELSE <nr>, gemengd en genest', async () => {
    const mk = async (a: number, l20: string) => {
      const t = setup();
      t.load(
        `10 A=${a}`,
        l20,
        '30 END',
        '100 PRINT "J" : END',
        '200 PRINT "N" : END',
        '300 PRINT "Z"',
      );
      return (await t.run()).join('');
    };
    expect(await mk(1, '20 IF A THEN 100 ELSE 200')).toBe('J');
    expect(await mk(0, '20 IF A THEN 100 ELSE 200')).toBe('N');
    expect(await mk(0, '20 IF A THEN 100 ELSE PRINT "N"')).toBe('N');
    expect(await mk(1, '20 IF A THEN PRINT "J" ELSE 200')).toBe('J');
    expect(await mk(1, '20 IF A THEN 100 ELSE PRINT "N"')).toBe('J');
    // Dichtstbijzijnde ELSE: binnen-IF onwaar → 200; buiten-ELSE (300) blijft ongebruikt.
    expect(await mk(1, '20 IF 1 THEN IF 0 THEN 100 ELSE 200 ELSE 300')).toBe('N');
    // De buitenste ELSE hoort bij de buitenste IF.
    expect(await mk(0, '20 IF 0 THEN IF 0 THEN 100 ELSE 200 ELSE 300')).toBe('Z');
    expect(await mk(0, '20 IF 0 THEN IF 1 THEN 100 ELSE 200 ELSE PRINT "Z" : END')).toBe('Z');
  });

  it('AC-023.4: onbestaande regel geeft Undefined line number; onwaar niet', async () => {
    const t = setup();
    t.load('10 IF 1 THEN 999');
    expect((await t.run()).join('')).toMatch(/Undefined line number in 10/);
    const u = setup();
    u.load('10 IF 0 THEN 999', '20 PRINT "OK"');
    expect((await u.run()).join('')).toBe('OK');
  });

  it('AC-023.5 ⚓: foute vormen blijven Syntax error en worden niet bewaard', () => {
    for (const body of [
      'IF 1 THEN 100 : PRINT 1',
      'IF 1 THEN 1.5',
      'IF 1 THEN 70000',
      'IF 1 THEN -5',
      'IF 1 THEN 100 ELSE',
      'IF 1 THEN 100 ELSE 200 : PRINT 1',
      'IF 1 THEN 100 ELSE 200 ELSE 300',
    ]) {
      const t = setup();
      expect(t.type(`10 ${body}`), body).toMatch(/Syntax error/);
      expect(t.type('LIST') ?? '', body).toBe('');
    }
  });

  it('AC-023.6: LIST toont THEN 100 en THEN GOTO 100 zoals getypt, ook na SAVE/LOAD', async () => {
    const t = setup();
    t.load('20 IF A THEN 100 ELSE 200', '30 IF A THEN GOTO 100', '100 END', '200 END');
    const listing = (): string => t.list();
    const before = listing();
    expect(before).toContain('20 IF A THEN 100 ELSE 200');
    expect(before).toContain('30 IF A THEN GOTO 100');
    t.type('SAVE "T23"');
    t.type('NEW');
    t.type('LOAD "T23"');
    expect(listing()).toBe(before);
  });

  it('AC-023.7: Break en CONT midden in een THEN-lus', async () => {
    const t = setup();
    t.load('10 A=A+1 : IF A<20000 THEN 10', '20 PRINT A');
    const ac = new AbortController();
    t.log.length = 0;
    const r = t.rt.run('RUN');
    expect(r?.kind).toBe('async');
    queueMicrotask(() => ac.abort());
    await t.rt.runProgram(ac.signal, { stepsPerYield: 50 });
    expect(t.log.join('')).toMatch(/Break in 10/);
    t.log.length = 0;
    const c = t.rt.run('CONT');
    expect(c?.kind).toBe('async');
    await t.rt.runProgram(new AbortController().signal, { resume: true });
    expect(t.log.join('')).toMatch(/20000/);
  });

  it('AC-023.8: in directe modus Syntax error bij genomen THEN <nr>; onwaar doet niets', () => {
    const t = setup();
    t.load('20 PRINT "X"');
    expect(t.type('IF 1 THEN 20')).toMatch(/Syntax error/);
    expect(t.type('IF 0 THEN 20') ?? '').toBe('');
    expect(t.type('IF 1 THEN GOTO 20')).toMatch(/Syntax error/);
  });
});
