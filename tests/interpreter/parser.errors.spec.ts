import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, type Stmt, parse } from '../../src/interpreter/parser';

function parseDirect(src: string): Stmt {
  const r = parse(tokenize(src)) as ParseResult;
  if (r.kind !== 'DirectStmts') throw new Error(`expected DirectStmts, got ${r.kind}`);
  if (r.stmts.length !== 1) throw new Error(`expected 1 stmt, got ${r.stmts.length}`);
  return r.stmts[0] as Stmt;
}

describe('parser - happy paths (slice 2 AST)', () => {
  it('parset PRINT 2+2 als BinOp met NumLit', () => {
    expect(parseDirect('PRINT 2+2')).toEqual({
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
    expect(parseDirect('PRINT "HELLO"')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: 'HELLO' },
    });
  });

  it('parset PRINT "" (lege string)', () => {
    expect(parseDirect('PRINT ""')).toEqual({
      kind: 'Print',
      expr: { kind: 'StringLit', value: '' },
    });
  });

  it('parset PRINT zonder expressie (BR-11 lege PRINT)', () => {
    expect(parseDirect('PRINT')).toEqual({
      kind: 'Print',
      expr: null,
    });
  });
});

describe('parser - errors (nog-niet-geïmplementeerde keywords)', () => {
  it('weigert PRRINT (onbekend IDENT als statement-start)', () => {
    expect(() => parseDirect('PRRINT 2+2')).toThrow(/Syntax error/);
  });

  it('weigert PRINT 2+ (hangende operator)', () => {
    expect(() => parseDirect('PRINT 2+')).toThrow(/Syntax error/);
  });

  it('weigert PRINT ) (onbalans)', () => {
    expect(() => parseDirect('PRINT )')).toThrow(/Syntax error/);
  });

  it('weigert slice-4-keywords als statement (INPUT, DATA, READ, RESTORE)', () => {
    expect(() => parseDirect('INPUT A')).toThrow(/Syntax error/);
    expect(() => parseDirect('DATA 1, 2')).toThrow(/Syntax error/);
    expect(() => parseDirect('READ A')).toThrow(/Syntax error/);
    expect(() => parseDirect('RESTORE')).toThrow(/Syntax error/);
  });
});
