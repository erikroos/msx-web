import { describe, expect, it } from 'vitest';
import { run } from '../../src/interpreter/runtime';

describe('run - US-001 slice 1 subset', () => {
  it('AC-001.1: PRINT 2+2 -> " 4 "', () => {
    expect(run('PRINT 2+2')).toEqual({ kind: 'out', text: ' 4 ' });
  });

  it('AC-001.3: PRINT "HELLO" -> "HELLO" (geen leading/trailing)', () => {
    expect(run('PRINT "HELLO"')).toEqual({ kind: 'out', text: 'HELLO' });
  });

  it('AC-001.11: PRRINT 2+2 -> Syntax error (zonder regelnr-suffix)', () => {
    expect(run('PRRINT 2+2')).toEqual({ kind: 'err', text: 'Syntax error' });
  });

  it('K7: lege string-literal PRINT "" -> ""', () => {
    expect(run('PRINT ""')).toEqual({ kind: 'out', text: '' });
  });

  it('US-001 Edge case: lege invoer -> null', () => {
    expect(run('')).toBeNull();
  });

  it('US-001 Edge case: whitespace-only invoer -> null', () => {
    expect(run('   ')).toBeNull();
  });

  it('BR-17: print 2+2 -> " 4 " (case-insens)', () => {
    expect(run('print 2+2')).toEqual({ kind: 'out', text: ' 4 ' });
  });
});
