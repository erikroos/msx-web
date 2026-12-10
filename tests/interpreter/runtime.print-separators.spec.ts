import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

function printDirect(src: string): string {
  const rt = createRuntime();
  const r = rt.run(src);
  if (r === null || r.kind !== 'out') throw new Error(`unexpected ${JSON.stringify(r)}`);
  return r.text;
}

describe('PRINT separators (BR-11, slice 4)', () => {
  it('Edge BR-11a: PRINT 1;2 → " 1  2 " (getallen met leading+trailing)', () => {
    expect(printDirect('PRINT 1;2')).toBe(' 1  2 ');
  });

  it('Edge BR-11b: PRINT "A";"B" → "AB" (strings zonder spaties)', () => {
    expect(printDirect('PRINT "A";"B"')).toBe('AB');
  });

  it('Edge BR-11c: PRINT 1,2 → " 1 " + padding tot kolom 14 + " 2 "', () => {
    // " 1 " = 3 chars, pad naar 14 = 11 spaties; dan " 2 "
    expect(printDirect('PRINT 1,2')).toBe(` 1 ${' '.repeat(11)} 2 `);
  });

  it('Edge BR-11d: PRINT 1; (trailing ";") → " 1 " met continuation', () => {
    const rt = createRuntime();
    const r = rt.run('PRINT 1;');
    if (r === null || r.kind !== 'out') throw new Error('unexpected');
    expect(r.text).toBe(' 1 ');
    expect(r.continuation).toBe(true);
  });

  it('Edge BR-11e: PRINT 1, (trailing ",") → " 1 " + padding + continuation', () => {
    const rt = createRuntime();
    const r = rt.run('PRINT 1,');
    if (r === null || r.kind !== 'out') throw new Error('unexpected');
    expect(r.text).toBe(` 1 ${' '.repeat(11)}`);
    expect(r.continuation).toBe(true);
  });

  it('PRINT "HI";" ";"THERE" → "HI THERE"', () => {
    expect(printDirect('PRINT "HI";" ";"THERE"')).toBe('HI THERE');
  });
});
