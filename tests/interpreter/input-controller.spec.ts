import { describe, expect, it } from 'vitest';
import {
  NUMERIC_REGEX,
  isAbortError,
  makeTestInputController,
  parseInputLine,
} from '../../src/interpreter/input-controller';

describe('InputController — NUMERIC_REGEX', () => {
  it.each(['1', '-1', '+1', '3.14', '.5', '-.5', '1E3', '1e-3', '1.5E+10'])(
    'accepteert %s',
    (s) => {
      expect(NUMERIC_REGEX.test(s)).toBe(true);
    },
  );

  it.each(['abc', '1a', '', '1.2.3', 'E5', '1E'])('verwerpt %s', (s) => {
    expect(NUMERIC_REGEX.test(s)).toBe(false);
  });
});

describe('InputController — parseInputLine', () => {
  it('één numerieke var, geldige input', () => {
    const r = parseInputLine('42', [{ name: 'A', isString: false }]);
    expect(r).toEqual({ A: 42 });
  });

  it('één numerieke var, ongeldige input → null', () => {
    const r = parseInputLine('abc', [{ name: 'A', isString: false }]);
    expect(r).toBeNull();
  });

  it('één string var, raw behouden (geen trim, aanname 4)', () => {
    const r = parseInputLine(' HI ', [{ name: 'N$', isString: true }]);
    expect(r).toEqual({ N$: ' HI ' });
  });

  it('twee vars, komma-gescheiden met spaties getrimd', () => {
    const r = parseInputLine('3, 5', [
      { name: 'A', isString: false },
      { name: 'B', isString: false },
    ]);
    expect(r).toEqual({ A: 3, B: 5 });
  });

  it('te weinig waarden → null', () => {
    const r = parseInputLine('3', [
      { name: 'A', isString: false },
      { name: 'B', isString: false },
    ]);
    expect(r).toBeNull();
  });

  it('te veel waarden → null (aanname 6)', () => {
    const r = parseInputLine('3, 5', [{ name: 'A', isString: false }]);
    expect(r).toBeNull();
  });
});

describe('InputController — makeTestInputController', () => {
  it('resolve met geparseerde waarden', async () => {
    const ctrl = new AbortController();
    const ic = makeTestInputController(['42']);
    const r = await ic.request({
      prompt: '? ',
      vars: [{ name: 'A', isString: false }],
      signal: ctrl.signal,
    });
    expect(r).toEqual({ kind: 'ok', values: { A: 42 } });
  });

  it('resolve met redo bij ongeldige input', async () => {
    const ctrl = new AbortController();
    const ic = makeTestInputController(['abc']);
    const r = await ic.request({
      prompt: '? ',
      vars: [{ name: 'A', isString: false }],
      signal: ctrl.signal,
    });
    expect(r).toEqual({ kind: 'redo' });
  });

  it('abort vóór resolve → AbortError', async () => {
    const ctrl = new AbortController();
    const ic = makeTestInputController([]);
    ctrl.abort();
    await expect(
      ic.request({
        prompt: '? ',
        vars: [{ name: 'A', isString: false }],
        signal: ctrl.signal,
      }),
    ).rejects.toSatisfy(isAbortError);
  });
});
