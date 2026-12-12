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
      items: [
        {
          expr: {
            kind: 'BinOp',
            op: '+',
            left: { kind: 'NumLit', value: 2 },
            right: { kind: 'NumLit', value: 2 },
          },
          sep: 'end',
        },
      ],
    });
  });

  it('parset PRINT "HELLO"', () => {
    expect(parseDirect('PRINT "HELLO"')).toEqual({
      kind: 'Print',
      items: [{ expr: { kind: 'StringLit', value: 'HELLO' }, sep: 'end' }],
    });
  });

  it('parset PRINT "" (lege string)', () => {
    expect(parseDirect('PRINT ""')).toEqual({
      kind: 'Print',
      items: [{ expr: { kind: 'StringLit', value: '' }, sep: 'end' }],
    });
  });

  it('parset PRINT zonder expressie (BR-11 lege PRINT)', () => {
    expect(parseDirect('PRINT')).toEqual({
      kind: 'Print',
      items: [],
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

  it('weigert slice-6+-keywords als statement (SAVE, LOAD, CSAVE, CLOAD)', () => {
    expect(() => parseDirect('SAVE "A"')).toThrow(/Syntax error/);
    expect(() => parseDirect('LOAD "A"')).toThrow(/Syntax error/);
    expect(() => parseDirect('CSAVE "A"')).toThrow(/Syntax error/);
    expect(() => parseDirect('CLOAD "A"')).toThrow(/Syntax error/);
  });
});
