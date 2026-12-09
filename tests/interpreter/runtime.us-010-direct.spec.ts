import { describe, expect, it } from 'vitest';
import { createRuntime, run } from '../../src/interpreter/runtime';

describe('run - US-010 directe modus (slice 2)', () => {
  it('AC-010.2: PRINT A + B$ -> Type mismatch', () => {
    expect(run('PRINT A + B$')).toEqual({ kind: 'err', text: 'Type mismatch' });
  });

  it('AC-010.5: PRINT 1 <> 2 -> "-1 " (TRUE)', () => {
    expect(run('PRINT 1 <> 2')).toEqual({ kind: 'out', text: '-1 ' });
  });

  it('AC-010.6: PRINT 1 = 2 -> " 0 " (FALSE)', () => {
    expect(run('PRINT 1 = 2')).toEqual({ kind: 'out', text: ' 0 ' });
  });

  it('AC-010.7: PRINT LEN("MSX") -> " 3 "', () => {
    expect(run('PRINT LEN("MSX")')).toEqual({ kind: 'out', text: ' 3 ' });
  });

  it('AC-010.8: PRINT LEFT$("HELLO", 2) -> "HE"', () => {
    expect(run('PRINT LEFT$("HELLO", 2)')).toEqual({ kind: 'out', text: 'HE' });
  });

  it('AC-010.9: PRINT RIGHT$("HELLO", 2) -> "LO"', () => {
    expect(run('PRINT RIGHT$("HELLO", 2)')).toEqual({ kind: 'out', text: 'LO' });
  });

  it('AC-010.10: PRINT MID$("HELLO", 2, 3) -> "ELL"', () => {
    expect(run('PRINT MID$("HELLO", 2, 3)')).toEqual({ kind: 'out', text: 'ELL' });
  });

  it('AC-010.11: PRINT CHR$(65) -> "A"', () => {
    expect(run('PRINT CHR$(65)')).toEqual({ kind: 'out', text: 'A' });
  });

  it('AC-010.12: PRINT ASC("A") -> " 65 "', () => {
    expect(run('PRINT ASC("A")')).toEqual({ kind: 'out', text: ' 65 ' });
  });

  it('AC-010.13: PRINT STR$(42) -> " 42"', () => {
    expect(run('PRINT STR$(42)')).toEqual({ kind: 'out', text: ' 42' });
  });

  it('AC-010.14: PRINT VAL("3.14") -> " 3.14 "', () => {
    expect(run('PRINT VAL("3.14")')).toEqual({ kind: 'out', text: ' 3.14 ' });
  });

  it('AC-010.15: PRINT ABS(-7) -> " 7 "', () => {
    expect(run('PRINT ABS(-7)')).toEqual({ kind: 'out', text: ' 7 ' });
  });

  it('AC-010.16: PRINT SGN(-2) -> "-1 "', () => {
    expect(run('PRINT SGN(-2)')).toEqual({ kind: 'out', text: '-1 ' });
  });

  it('AC-010.17: PRINT SQR(9) -> " 3 "', () => {
    expect(run('PRINT SQR(9)')).toEqual({ kind: 'out', text: ' 3 ' });
  });

  it('AC-010.18: PRINT SQR(-1) -> Illegal function call', () => {
    expect(run('PRINT SQR(-1)')).toEqual({ kind: 'err', text: 'Illegal function call' });
  });

  it('AC-010.19: drie keer PRINT RND(1) levert waardes in [0,1), minstens 2 verschillen', () => {
    const vals: number[] = [];
    for (let i = 0; i < 3; i++) {
      const r = run('PRINT RND(1)');
      if (r === null || r.kind !== 'out') throw new Error('unexpected');
      const text = r.text.trim();
      const n = Number(text.startsWith('.') ? `0${text}` : text);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      vals.push(n);
    }
    const uniq = new Set(vals);
    expect(uniq.size).toBeGreaterThanOrEqual(2);
  });

  // Extra runtime-checks
  it('assignment aan string-var met number -> Type mismatch', () => {
    const rt = createRuntime();
    expect(rt.run('A$ = 42')).toEqual({ kind: 'err', text: 'Type mismatch' });
  });

  it('PRINT 10 MOD 0 -> Division by 0', () => {
    expect(run('PRINT 10 MOD 0')).toEqual({ kind: 'err', text: 'Division by 0' });
  });

  it('PRINT 10 \\ 0 -> Division by 0', () => {
    expect(run('PRINT 10 \\ 0')).toEqual({ kind: 'err', text: 'Division by 0' });
  });

  // BR-5 regel 5: \ moet INT(a/b) = floor zijn, niet truncate.
  // Code-review F1 (2026-12-09).
  it('BR-5: PRINT -10 \\ 3 -> "-4 " (floor, niet trunc)', () => {
    expect(run('PRINT -10 \\ 3')).toEqual({ kind: 'out', text: '-4 ' });
  });

  it('BR-5: PRINT -10 MOD 3 -> " 2 " (floor-gebaseerd)', () => {
    expect(run('PRINT -10 MOD 3')).toEqual({ kind: 'out', text: ' 2 ' });
  });

  it('BR-5: PRINT -7 \\ 2 -> "-4 " (floor edge)', () => {
    expect(run('PRINT -7 \\ 2')).toEqual({ kind: 'out', text: '-4 ' });
  });

  it('BR-5: PRINT -7 MOD 2 -> " 1 "', () => {
    expect(run('PRINT -7 MOD 2')).toEqual({ kind: 'out', text: ' 1 ' });
  });
});
