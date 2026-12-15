// Parser — slice 8 graphics-statements + INKEY$.

import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, type Stmt, parse } from '../../src/interpreter/parser';

function parseStmt(src: string): Stmt | undefined {
  const r = parse(tokenize(src)) as ParseResult;
  if (r.kind !== 'DirectStmts') throw new Error('expected DirectStmts');
  return r.stmts[0];
}

describe('parser — slice 8 graphics', () => {
  it('PSET (10, 20) → Pset met color=null', () => {
    const s = parseStmt('PSET (10, 20)');
    expect(s?.kind).toBe('Pset');
  });

  it('PSET (10, 20), 15 → Pset met color=NumLit 15', () => {
    const s = parseStmt('PSET (10, 20), 15');
    expect(s?.kind).toBe('Pset');
    if (s?.kind === 'Pset') expect(s.color?.kind).toBe('NumLit');
  });

  it('PRESET (10, 20)', () => {
    const s = parseStmt('PRESET (10, 20)');
    expect(s?.kind).toBe('Preset');
  });

  it('LINE (0, 0)-(5, 5) → shape=line', () => {
    const s = parseStmt('LINE (0, 0)-(5, 5)');
    expect(s?.kind).toBe('Line');
    if (s?.kind === 'Line') expect(s.shape).toBe('line');
  });

  it('LINE (0, 0)-(5, 5), 8, B → shape=box', () => {
    const s = parseStmt('LINE (0, 0)-(5, 5), 8, B');
    expect(s?.kind).toBe('Line');
    if (s?.kind === 'Line') expect(s.shape).toBe('box');
  });

  it('LINE (0, 0)-(5, 5), 8, BF → shape=boxfill', () => {
    const s = parseStmt('LINE (0, 0)-(5, 5), 8, BF');
    expect(s?.kind).toBe('Line');
    if (s?.kind === 'Line') expect(s.shape).toBe('boxfill');
  });

  it('CIRCLE (128, 96), 50, 10', () => {
    const s = parseStmt('CIRCLE (128, 96), 50, 10');
    expect(s?.kind).toBe('Circle');
  });

  it('PAINT (25, 25), 8', () => {
    const s = parseStmt('PAINT (25, 25), 8');
    expect(s?.kind).toBe('Paint');
  });

  it('A$ = INKEY$ → Assign met Inkey-expr', () => {
    const s = parseStmt('A$ = INKEY$');
    expect(s?.kind).toBe('Assign');
    if (s?.kind === 'Assign') expect(s.expr.kind).toBe('Inkey');
  });

  it('syntax error: PSET zonder haakjes', () => {
    expect(() => parseStmt('PSET 10, 20')).toThrow();
  });

  it('syntax error: LINE zonder tweede punt', () => {
    expect(() => parseStmt('LINE (0, 0)')).toThrow();
  });
});
