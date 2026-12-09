import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, type Stmt, parse } from '../../src/interpreter/parser';

function parseDirect(src: string): Stmt {
  const r = parse(tokenize(src)) as ParseResult;
  if (r.kind !== 'DirectStmts') throw new Error(`expected DirectStmts, got ${r.kind}`);
  if (r.stmts.length !== 1) throw new Error(`expected 1 stmt, got ${r.stmts.length}`);
  return r.stmts[0] as Stmt;
}

describe('parser - assignment (BR-3a)', () => {
  it('A = 10 -> Assign', () => {
    expect(parseDirect('A = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('LET A = 10 -> Assign (LET optioneel)', () => {
    expect(parseDirect('LET A = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('A$ = "HI" -> Assign met isString', () => {
    expect(parseDirect('A$ = "HI"')).toEqual({
      kind: 'Assign',
      name: 'A$',
      isString: true,
      expr: { kind: 'StringLit', value: 'HI' },
    });
  });

  it("variabele-naam case-insens (a = 10 parse't)", () => {
    expect(parseDirect('a = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('reserved word als variabele (PRINT = 10) -> Syntax error', () => {
    expect(() => parseDirect('PRINT = 10')).toThrow(/Syntax error/);
  });

  it('hangende = (A = ) -> Syntax error', () => {
    expect(() => parseDirect('A =')).toThrow(/Syntax error/);
  });
});
