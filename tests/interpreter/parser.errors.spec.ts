import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseSource(src: string) {
  return parse(tokenize(src));
}

describe('parser - happy paths (slice 2 AST)', () => {
  it('parset PRINT 2+2 als BinOp met NumLit', () => {
    expect(parseSource('PRINT 2+2')).toEqual({
      kind: 'Print',
      expr: {
        kind: 'BinOp',
        op: '+',
        left: { kind: 'NumLit', value: 2 },
        right: { kind: 'NumLit', value: 2 },
      },
    });
  });

  it('parset PRINT "HELLO"', () => {
    expect(parseSource('PRINT "HELLO"')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: 'HELLO' },
    });
  });

  it('parset PRINT "" (lege string)', () => {
    expect(parseSource('PRINT ""')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: '' },
    });
  });

  it('parset PRINT zonder expressie (BR-11 lege PRINT)', () => {
    expect(parseSource('PRINT')).toEqual({
      kind: 'Print',
      expr: null,
    });
  });
});

describe('parser - errors (slice 2)', () => {
  it('weigert PRRINT (onbekend IDENT als statement-start)', () => {
    expect(() => parseSource('PRRINT 2+2')).toThrow(/Syntax error/);
  });

  it('weigert PRINT 2+ (hangende operator)', () => {
    expect(() => parseSource('PRINT 2+')).toThrow(/Syntax error/);
  });

  it('weigert PRINT ) (onbalans)', () => {
    expect(() => parseSource('PRINT )')).toThrow(/Syntax error/);
  });

  it('weigert slice-3-keywords als statement (IF, FOR, GOTO, enz.)', () => {
    expect(() => parseSource('IF 1 THEN 2')).toThrow(/Syntax error/);
    expect(() => parseSource('GOTO 10')).toThrow(/Syntax error/);
    expect(() => parseSource('FOR I = 1 TO 10')).toThrow(/Syntax error/);
  });
});
