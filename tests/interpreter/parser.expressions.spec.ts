import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, type Stmt, parse } from '../../src/interpreter/parser';
import { createRuntime } from '../../src/interpreter/runtime';

function parsePrint(src: string): Stmt {
  const r = parse(tokenize(`PRINT ${src}`)) as ParseResult;
  if (r.kind !== 'DirectStmts') throw new Error(`expected DirectStmts, got ${r.kind}`);
  return r.stmts[0] as Stmt;
}

function evalExpr(src: string): string {
  const rt = createRuntime();
  const r = rt.run(`PRINT ${src}`);
  if (r === null || r.kind !== 'out') throw new Error(`Unexpected: ${JSON.stringify(r)}`);
  return r.text;
}

describe('parser - expressions (BR-5 prioriteit + associativiteit)', () => {
  it('2+3*4 -> BinOp(+, 2, BinOp(*, 3, 4))', () => {
    const ast = parsePrint('2+3*4');
    expect(ast).toEqual({
      kind: 'Print',
      items: [
        {
          expr: {
            kind: 'BinOp',
            op: '+',
            left: { kind: 'NumLit', value: 2 },
            right: {
              kind: 'BinOp',
              op: '*',
              left: { kind: 'NumLit', value: 3 },
              right: { kind: 'NumLit', value: 4 },
            },
          },
          sep: 'end',
        },
      ],
    });
  });

  it('(2+3)*4 = 20 (haakjes)', () => {
    expect(evalExpr('(2+3)*4')).toBe(' 20 ');
  });

  it('2+(3*4) = 14', () => {
    expect(evalExpr('2+(3*4)')).toBe(' 14 ');
  });

  it('2^3^2 = 512 (rechts-associatief)', () => {
    expect(evalExpr('2^3^2')).toBe(' 512 ');
  });

  it('-3^2 = -9 (unair bindt losser dan ^)', () => {
    expect(evalExpr('-3^2')).toBe('-9 ');
  });

  it('(-3)^2 = 9 (met haakjes)', () => {
    expect(evalExpr('(-3)^2')).toBe(' 9 ');
  });

  it('10-3-2 = 5 (links-associatief)', () => {
    expect(evalExpr('10-3-2')).toBe(' 5 ');
  });

  it('20/4/5 = 1 (links-associatief)', () => {
    expect(evalExpr('20/4/5')).toBe(' 1 ');
  });

  it('NOT 0 = -1', () => {
    expect(evalExpr('NOT 0')).toBe('-1 ');
  });

  it('NOT -1 = 0', () => {
    expect(evalExpr('NOT -1')).toBe(' 0 ');
  });

  it('1<2 AND 3>2 = -1 (vergelijkingen beneden AND)', () => {
    expect(evalExpr('1<2 AND 3>2')).toBe('-1 ');
  });

  it('5 AND 3 = 1 (bitwise 101 AND 011)', () => {
    expect(evalExpr('5 AND 3')).toBe(' 1 ');
  });

  it('5 OR 2 = 7 (bitwise)', () => {
    expect(evalExpr('5 OR 2')).toBe(' 7 ');
  });

  it('5 XOR 3 = 6 (bitwise)', () => {
    expect(evalExpr('5 XOR 3')).toBe(' 6 ');
  });

  it('1 + 2 * 3 = 7', () => expect(evalExpr('1+2*3')).toBe(' 7 '));
  it('(1+2) * 3 = 9', () => expect(evalExpr('(1+2)*3')).toBe(' 9 '));
});
