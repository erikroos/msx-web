import { describe, expect, it } from 'vitest';
import { createRuntime, run } from '../../src/interpreter/runtime';

describe('run - US-001 (direct mode compleet, slice 2)', () => {
  // Slice-1 retained
  it('AC-001.1: PRINT 2+2 -> " 4 "', () => {
    expect(run('PRINT 2+2')).toEqual({ kind: 'out', text: ' 4 ' });
  });
  it('AC-001.3: PRINT "HELLO" -> "HELLO"', () => {
    expect(run('PRINT "HELLO"')).toEqual({ kind: 'out', text: 'HELLO' });
  });
  it('AC-001.11: PRRINT 2+2 -> Syntax error', () => {
    expect(run('PRRINT 2+2')).toEqual({ kind: 'err', text: 'Syntax error' });
  });
  it('K7: PRINT "" -> ""', () => {
    expect(run('PRINT ""')).toEqual({ kind: 'out', text: '' });
  });
  it('lege invoer -> null', () => expect(run('')).toBeNull());
  it('whitespace-only -> null', () => expect(run('   ')).toBeNull());
  it('BR-17: print 2+2 -> " 4 "', () => {
    expect(run('print 2+2')).toEqual({ kind: 'out', text: ' 4 ' });
  });

  // Slice-2 nieuwe AC's
  it('AC-001.2: A = 10 dan PRINT A*3 -> " 30 "', () => {
    const rt = createRuntime();
    expect(rt.run('A = 10')).toBeNull();
    expect(rt.run('PRINT A*3')).toEqual({ kind: 'out', text: ' 30 ' });
  });

  it('AC-001.4: PRINT "A" + "B" -> "AB"', () => {
    expect(run('PRINT "A" + "B"')).toEqual({ kind: 'out', text: 'AB' });
  });

  it('AC-001.5: PRINT 10 \\ 3 -> " 3 "', () => {
    expect(run('PRINT 10 \\ 3')).toEqual({ kind: 'out', text: ' 3 ' });
  });

  it('AC-001.6: PRINT 10 MOD 3 -> " 1 "', () => {
    expect(run('PRINT 10 MOD 3')).toEqual({ kind: 'out', text: ' 1 ' });
  });

  it('AC-001.7: PRINT -3 -> "-3 "', () => {
    expect(run('PRINT -3')).toEqual({ kind: 'out', text: '-3 ' });
  });

  it('AC-001.8: PRINT 3.14 -> " 3.14 "', () => {
    expect(run('PRINT 3.14')).toEqual({ kind: 'out', text: ' 3.14 ' });
  });

  it('AC-001.10: PRINT INT(-3.5) -> "-4 "', () => {
    expect(run('PRINT INT(-3.5)')).toEqual({ kind: 'out', text: '-4 ' });
  });

  // Edge cases uit US-001
  it('Edge: PRINT 1/0 -> Division by 0', () => {
    expect(run('PRINT 1/0')).toEqual({ kind: 'err', text: 'Division by 0' });
  });

  it('Edge: PRINT A$ zonder toewijzing -> ""', () => {
    const rt = createRuntime();
    expect(rt.run('PRINT A$')).toEqual({ kind: 'out', text: '' });
  });

  it('Edge: PRINT (zonder expressie) -> ""', () => {
    expect(run('PRINT')).toEqual({ kind: 'out', text: '' });
  });

  it('Edge: LET A = 10 dan PRINT A -> " 10 "', () => {
    const rt = createRuntime();
    expect(rt.run('LET A = 10')).toBeNull();
    expect(rt.run('PRINT A')).toEqual({ kind: 'out', text: ' 10 ' });
  });
});
