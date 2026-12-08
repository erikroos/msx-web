import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseSource(src: string) {
  return parse(tokenize(src));
}

describe('parser - happy paths', () => {
  it('parset PRINT 2+2', () => {
    expect(parseSource('PRINT 2+2')).toEqual({
      kind: 'Print',
      expr: {
        kind: 'Add',
        operands: [
          { kind: 'IntLit', value: 2 },
          { kind: 'IntLit', value: 2 },
        ],
      },
    });
  });

  it('parset PRINT "HELLO"', () => {
    expect(parseSource('PRINT "HELLO"')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: 'HELLO' },
    });
  });

  it('parset PRINT "" (lege string, K7)', () => {
    expect(parseSource('PRINT ""')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: '' },
    });
  });
});

describe('parser - errors (AC-001.11)', () => {
  it('weigert PRRINT als onbekend keyword', () => {
    expect(() => parseSource('PRRINT 2+2')).toThrow(SyntaxError);
  });

  it('weigert mengtypen PRINT 2+"X" in slice 1 (aanname 6, slice-2 verlaagt naar Type mismatch)', () => {
    expect(() => parseSource('PRINT 2+"X"')).toThrow(SyntaxError);
  });

  it('weigert negatieve getallen in slice 1 (slice-2-grens)', () => {
    expect(() => parseSource('PRINT -3')).toThrow(SyntaxError);
  });
});
