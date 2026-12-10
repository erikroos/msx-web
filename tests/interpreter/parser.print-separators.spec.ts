import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type Stmt, parse } from '../../src/interpreter/parser';

function parseDirect(src: string): Stmt {
  const r = parse(tokenize(src));
  if (r.kind !== 'DirectStmts') throw new Error('expected DirectStmts');
  const s = r.stmts[0];
  if (!s) throw new Error('empty stmts');
  return s;
}

describe('parser — PRINT separators (BR-11)', () => {
  it('PRINT (geen args) → leeg Print', () => {
    const s = parseDirect('PRINT');
    expect(s).toEqual({ kind: 'Print', items: [] });
  });

  it('PRINT 1 → één item, sep "end"', () => {
    const s = parseDirect('PRINT 1');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: 'end' }],
    });
    // @ts-expect-error — items[0] bestaat
    expect(s.items[0].expr.value).toBe(1);
  });

  it('PRINT 1;2 → twee items, sep ";" + "end"', () => {
    const s = parseDirect('PRINT 1;2');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: ';' }, { sep: 'end' }],
    });
  });

  it('PRINT 1,2 → twee items, sep "," + "end"', () => {
    const s = parseDirect('PRINT 1,2');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: ',' }, { sep: 'end' }],
    });
  });

  it('PRINT 1; → trailing ";"', () => {
    const s = parseDirect('PRINT 1;');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: ';' }],
    });
  });

  it('PRINT 1, → trailing ","', () => {
    const s = parseDirect('PRINT 1,');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: ',' }],
    });
  });

  it('PRINT "A";"B";C → gemixte expressies met ";"', () => {
    const s = parseDirect('PRINT "A";"B";C');
    expect(s).toMatchObject({
      kind: 'Print',
      items: [{ sep: ';' }, { sep: ';' }, { sep: 'end' }],
    });
  });
});
