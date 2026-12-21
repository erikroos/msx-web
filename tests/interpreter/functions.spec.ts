import { describe, expect, it } from 'vitest';
import { MsxError } from '../../src/interpreter/errors';
import { callFunction } from '../../src/interpreter/functions';

function call(name: string, args: (number | string)[]): number | string {
  return callFunction(name, args);
}

describe('functions (BR-18 + strings)', () => {
  // Numerieke
  it('ABS(-7) -> 7', () => expect(call('ABS', [-7])).toBe(7));
  it('ABS(0) -> 0', () => expect(call('ABS', [0])).toBe(0));

  it('INT(-3.5) -> -4 (floor)', () => expect(call('INT', [-3.5])).toBe(-4));
  it('INT(-3) -> -3', () => expect(call('INT', [-3])).toBe(-3));
  it('INT(3.999) -> 3', () => expect(call('INT', [3.999])).toBe(3));

  it('SGN(-2) -> -1', () => expect(call('SGN', [-2])).toBe(-1));
  it('SGN(0) -> 0', () => expect(call('SGN', [0])).toBe(0));
  it('SGN(5) -> 1', () => expect(call('SGN', [5])).toBe(1));

  it('SQR(9) -> 3', () => expect(call('SQR', [9])).toBe(3));
  it('SQR(0) -> 0', () => expect(call('SQR', [0])).toBe(0));
  it('SQR(-1) -> Illegal function call', () => {
    expect(() => call('SQR', [-1])).toThrow(MsxError);
    expect(() => call('SQR', [-1])).toThrow(/Illegal function call/);
  });

  it('RND(1) -> getal in [0, 1)', () => {
    for (let i = 0; i < 20; i++) {
      const v = call('RND', [1]) as number;
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('RND(1) heeft distinctness over 10 trekkingen', () => {
    const vals = new Set();
    for (let i = 0; i < 10; i++) vals.add(call('RND', [1]));
    expect(vals.size).toBeGreaterThanOrEqual(2);
  });

  // Wiskundefuncties (BR-37)
  it('EXP, LOG, SIN, COS, TAN, ATN: waarden', () => {
    expect(call('EXP', [0])).toBe(1);
    expect(call('LOG', [1])).toBe(0);
    expect(call('SIN', [0])).toBe(0);
    expect(call('COS', [0])).toBe(1);
    expect(call('TAN', [0])).toBe(0);
    expect(call('ATN', [0])).toBe(0);
    expect(call('ATN', [1]) as number).toBeCloseTo(Math.PI / 4, 12);
  });
  it('EXP(710) -> Overflow; EXP(-1000) -> 0', () => {
    expect(() => call('EXP', [710])).toThrow(/Overflow/);
    expect(call('EXP', [-1000])).toBe(0);
  });
  it('LOG(0) en LOG(-1) -> Illegal function call', () => {
    expect(() => call('LOG', [0])).toThrow(/Illegal function call/);
    expect(() => call('LOG', [-1])).toThrow(/Illegal function call/);
  });
  it('niet-eindig argument -> Illegal function call', () => {
    for (const f of ['EXP', 'LOG', 'SIN', 'COS', 'TAN', 'ATN']) {
      expect(() => call(f, [Number.POSITIVE_INFINITY]), f).toThrow(/Illegal function call/);
      expect(() => call(f, [Number.NaN]), f).toThrow(/Illegal function call/);
    }
  });

  // String-functies
  it('LEN("") -> 0', () => expect(call('LEN', [''])).toBe(0));
  it('LEN("A") -> 1', () => expect(call('LEN', ['A'])).toBe(1));
  it('LEN("MSX") -> 3', () => expect(call('LEN', ['MSX'])).toBe(3));

  it('LEFT$("HELLO", 2) -> "HE"', () => expect(call('LEFT$', ['HELLO', 2])).toBe('HE'));
  it('LEFT$("HELLO", 10) -> "HELLO"', () => expect(call('LEFT$', ['HELLO', 10])).toBe('HELLO'));
  it('LEFT$("HELLO", 0) -> ""', () => expect(call('LEFT$', ['HELLO', 0])).toBe(''));
  it('LEFT$("HELLO", -1) -> Illegal function call', () => {
    expect(() => call('LEFT$', ['HELLO', -1])).toThrow(/Illegal function call/);
  });

  it('RIGHT$("HELLO", 2) -> "LO"', () => expect(call('RIGHT$', ['HELLO', 2])).toBe('LO'));
  it('RIGHT$("HELLO", 10) -> "HELLO"', () => expect(call('RIGHT$', ['HELLO', 10])).toBe('HELLO'));
  it('RIGHT$("HELLO", 0) -> ""', () => expect(call('RIGHT$', ['HELLO', 0])).toBe(''));
  it('RIGHT$("HELLO", -1) -> Illegal function call', () => {
    expect(() => call('RIGHT$', ['HELLO', -1])).toThrow(/Illegal function call/);
  });

  it('MID$("HELLO", 2, 3) -> "ELL"', () => expect(call('MID$', ['HELLO', 2, 3])).toBe('ELL'));
  it('MID$("HELLO", 2) -> "ELLO" (2-arg)', () => expect(call('MID$', ['HELLO', 2])).toBe('ELLO'));
  it('MID$("HELLO", 0, 1) -> Illegal function call (start < 1)', () => {
    expect(() => call('MID$', ['HELLO', 0, 1])).toThrow(/Illegal function call/);
  });
  it('MID$("HELLO", 10, 1) -> "" (start > LEN)', () => {
    expect(call('MID$', ['HELLO', 10, 1])).toBe('');
  });
  it('MID$("HELLO", 2, 0) -> ""', () => expect(call('MID$', ['HELLO', 2, 0])).toBe(''));
  it('MID$("HELLO", 1, -1) -> Illegal function call', () => {
    expect(() => call('MID$', ['HELLO', 1, -1])).toThrow(/Illegal function call/);
  });

  it('STR$(42) -> " 42" (lead-space, geen trail)', () => expect(call('STR$', [42])).toBe(' 42'));
  it('STR$(-3) -> "-3"', () => expect(call('STR$', [-3])).toBe('-3'));
  it('STR$(3.14) -> " 3.14"', () => expect(call('STR$', [3.14])).toBe(' 3.14'));
  it('STR$(-0.5) -> "-.5"', () => expect(call('STR$', [-0.5])).toBe('-.5'));
  it('STR$(1E20) -> " 1E+20"', () => expect(call('STR$', [1e20])).toBe(' 1E+20'));
  it('STR$(0) -> " 0"', () => expect(call('STR$', [0])).toBe(' 0'));

  it('VAL("3.14") -> 3.14', () => expect(call('VAL', ['3.14'])).toBe(3.14));
  it('VAL("3abc") -> 3', () => expect(call('VAL', ['3abc'])).toBe(3));
  it('VAL("abc") -> 0', () => expect(call('VAL', ['abc'])).toBe(0));
  it('VAL("  5") -> 5 (leading whitespace)', () => expect(call('VAL', ['  5'])).toBe(5));
  it('VAL("1E3") -> 1000', () => expect(call('VAL', ['1E3'])).toBe(1000));
  it('VAL("") -> 0', () => expect(call('VAL', [''])).toBe(0));

  it('CHR$(65) -> "A"', () => expect(call('CHR$', [65])).toBe('A'));
  it('CHR$(0) -> "\\0"', () => expect(call('CHR$', [0])).toBe('\0'));
  it('CHR$(152) -> "ÿ" (MSX-tekenset, BR-35)', () => expect(call('CHR$', [152])).toBe('ÿ'));
  it('CHR$(-1) -> Illegal function call', () => {
    expect(() => call('CHR$', [-1])).toThrow(/Illegal function call/);
  });
  it('CHR$(256) -> Illegal function call', () => {
    expect(() => call('CHR$', [256])).toThrow(/Illegal function call/);
  });

  it('ASC("A") -> 65', () => expect(call('ASC', ['A'])).toBe(65));
  it('ASC("a") -> 97', () => expect(call('ASC', ['a'])).toBe(97));
  it('ASC("AB") -> 65 (eerste karakter)', () => expect(call('ASC', ['AB'])).toBe(65));
  it('ASC("") -> Illegal function call', () => {
    expect(() => call('ASC', [''])).toThrow(/Illegal function call/);
  });
});
