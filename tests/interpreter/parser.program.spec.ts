import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, parse } from '../../src/interpreter/parser';

function parseSrc(src: string): ParseResult {
  return parse(tokenize(src));
}

describe('parser - programmamodus (slice 3)', () => {
  it('regelnummer + statement → ProgramLine', () => {
    const r = parseSrc('10 PRINT "A"');
    expect(r.kind).toBe('ProgramLine');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    expect(r.lineNumber).toBe(10);
    expect(r.stmts).toHaveLength(1);
  });

  it('alleen regelnummer → DeleteLine', () => {
    const r = parseSrc('10');
    expect(r.kind).toBe('DeleteLine');
    if (r.kind !== 'DeleteLine') throw new Error('x');
    expect(r.lineNumber).toBe(10);
  });

  it('regelnummer 0 geldig', () => {
    const r = parseSrc('0 PRINT "A"');
    expect(r.kind).toBe('ProgramLine');
    if (r.kind === 'ProgramLine') expect(r.lineNumber).toBe(0);
  });

  it('regelnummer 65530 → Syntax error (BR-1)', () => {
    expect(() => parseSrc('65530 PRINT "A"')).toThrow(/Syntax error/);
  });

  it('multi-statement met `:`', () => {
    const r = parseSrc('10 PRINT "A" : PRINT "B"');
    expect(r.kind).toBe('ProgramLine');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    expect(r.stmts).toHaveLength(2);
  });

  it('IF THEN met multi-statement in THEN-tak', () => {
    const r = parseSrc('10 IF 1 THEN PRINT "A" : PRINT "B"');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    expect(r.stmts[0]?.kind).toBe('If');
    const ifStmt = r.stmts[0];
    if (ifStmt?.kind !== 'If') throw new Error('x');
    expect(ifStmt.thenStmts).toHaveLength(2);
    expect(ifStmt.elseStmts).toBeNull();
  });

  it('IF THEN <regelnr> / ELSE <regelnr> → Goto-knoop met short (BR-39, slice 15)', () => {
    const r = parseSrc('10 IF 1 THEN 100 ELSE 200');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const s = r.stmts[0];
    if (s?.kind !== 'If') throw new Error('x');
    expect(s.thenStmts).toEqual([{ kind: 'Goto', target: 100, short: true }]);
    expect(s.elseStmts).toEqual([{ kind: 'Goto', target: 200, short: true }]);
    // THEN GOTO blijft een gewone Goto (zonder short).
    const g = parseSrc('10 IF 1 THEN GOTO 100');
    if (g.kind !== 'ProgramLine') throw new Error('x');
    const gi = g.stmts[0];
    if (gi?.kind !== 'If') throw new Error('x');
    expect(gi.thenStmts).toEqual([{ kind: 'Goto', target: 100 }]);
  });

  it('IF THEN : ELSE → Syntax error (BR-19 strict)', () => {
    expect(() => parseSrc('10 IF 1 THEN PRINT "A" : ELSE PRINT "B"')).toThrow(/Syntax error/);
  });

  it('IF THEN ELSE → legaal', () => {
    const r = parseSrc('10 IF 1 THEN PRINT "A" ELSE PRINT "B"');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const ifStmt = r.stmts[0];
    if (ifStmt?.kind !== 'If') throw new Error('x');
    expect(ifStmt.elseStmts).toHaveLength(1);
  });

  it('nested IF binnen multi-statement', () => {
    const r = parseSrc('10 IF 1 THEN IF 1 THEN PRINT "C"');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const outer = r.stmts[0];
    if (outer?.kind !== 'If') throw new Error('x');
    expect(outer.thenStmts[0]?.kind).toBe('If');
  });

  it('FOR + STEP + NEXT', () => {
    const r = parseSrc('10 FOR I = 1 TO 10 STEP 2');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const f = r.stmts[0];
    if (f?.kind !== 'For') throw new Error('x');
    expect(f.varName).toBe('I');
    expect(f.step).not.toBeNull();
  });

  it('NEXT zonder variabele', () => {
    const r = parseSrc('10 NEXT');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const n = r.stmts[0];
    if (n?.kind !== 'Next') throw new Error('x');
    expect(n.varName).toBeNull();
  });

  it('NEXT I', () => {
    const r = parseSrc('10 NEXT I');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const n = r.stmts[0];
    if (n?.kind !== 'Next') throw new Error('x');
    expect(n.varName).toBe('I');
  });

  it('LIST modi', () => {
    const list = (src: string) => {
      const r = parseSrc(src) as ParseResult;
      if (r.kind !== 'DirectStmts') throw new Error(`expected DirectStmts for ${src}`);
      const s = r.stmts[0];
      if (s?.kind !== 'List') throw new Error(`expected List for ${src}`);
      return s;
    };
    expect(list('LIST').mode).toBe('all');
    expect(list('LIST 10')).toMatchObject({ mode: 'single', from: 10, to: 10 });
    expect(list('LIST 10-')).toMatchObject({ mode: 'from', from: 10, to: null });
    expect(list('LIST -50')).toMatchObject({ mode: 'to', from: null, to: 50 });
    expect(list('LIST 10-50')).toMatchObject({ mode: 'range', from: 10, to: 50 });
  });

  it('LIST 50-10 → Syntax error (from > to)', () => {
    expect(() => parseSrc('LIST 50-10')).toThrow(/Syntax error/);
  });

  it('DIM A(10), B$(2, N) → Dim met twee rijen (BR-36)', () => {
    const r = parseSrc('10 DIM A(10), B$(2, N)');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const s = r.stmts[0];
    if (s?.kind !== 'Dim') throw new Error('geen Dim');
    expect(s.decls.map((d) => [d.name, d.key, d.bounds.length])).toEqual([
      ['A', 'A', 1],
      ['B$', 'B$', 2],
    ]);
  });

  it('A%(1) en A(1) delen een sleutel; de naam blijft zoals getypt', () => {
    const r = parseSrc('10 PRINT A%(1)');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const s = r.stmts[0];
    if (s?.kind !== 'Print') throw new Error('geen Print');
    expect(s.items[0]?.expr).toMatchObject({
      kind: 'ArrayRef',
      name: 'A%',
      key: 'A',
    });
  });

  it('A(0) als expressie → ArrayRef (BR-36)', () => {
    const r = parseSrc('10 PRINT A(0)');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const s = r.stmts[0];
    if (s?.kind !== 'Print') throw new Error('geen Print');
    expect(s.items[0]?.expr.kind).toBe('ArrayRef');
  });

  it('A(1) = 2 en LET A(1) = 2 → AssignElem', () => {
    for (const src of ['10 A(1) = 2', '10 LET A(1) = 2']) {
      const r = parseSrc(src);
      if (r.kind !== 'ProgramLine') throw new Error('x');
      expect(r.stmts[0]?.kind).toBe('AssignElem');
    }
  });

  it('READ A(1), B → eerste doel heeft indices', () => {
    const r = parseSrc('10 READ A(1), B');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    const s = r.stmts[0];
    if (s?.kind !== 'Read') throw new Error('geen Read');
    expect(s.vars.map((v) => v.indices?.length ?? 0)).toEqual([1, 0]);
  });

  it('DIM A, DIM A(), FOR A(1) en INPUT A(1) → Syntax error', () => {
    for (const src of ['10 DIM A', '10 DIM A()', '10 FOR A(1) = 1 TO 2', '10 INPUT A(1)']) {
      expect(() => parseSrc(src), src).toThrow(/Syntax error/);
    }
  });

  it('compact-notatie `10 A = 1 : 20 A = A + 1` → Syntax error', () => {
    // Na `:` moet een statement komen, niet een regelnummer; dit is dus géén
    // geldige BASIC-regel onder BR-19 (zie AC-002.7 slice-doc-noot).
    expect(() => parseSrc('10 A = 1 : 20 A = A + 1')).toThrow(/Syntax error/);
  });

  it('STOP en CONT zijn statements (slice 12)', () => {
    expect(() => parseSrc('10 STOP')).not.toThrow();
    expect(() => parseSrc('10 CONT')).not.toThrow();
    expect(() => parseSrc('10 STOP 1')).toThrow(/Syntax error/);
  });

  it('REM slurpt tot EOL, inclusief `:`', () => {
    const r = parseSrc('10 REM foo : bar');
    if (r.kind !== 'ProgramLine') throw new Error('x');
    expect(r.stmts).toHaveLength(1);
    const rem = r.stmts[0];
    if (rem?.kind !== 'Rem') throw new Error('x');
    expect(rem.text).toBe(' foo : bar');
  });

  it('GOTO en GOSUB met regelnummer', () => {
    const r1 = parseSrc('10 GOTO 100');
    if (r1.kind !== 'ProgramLine') throw new Error('x');
    const g = r1.stmts[0];
    if (g?.kind !== 'Goto') throw new Error('x');
    expect(g.target).toBe(100);
    const r2 = parseSrc('10 GOSUB 200');
    if (r2.kind !== 'ProgramLine') throw new Error('x');
    const gs = r2.stmts[0];
    if (gs?.kind !== 'Gosub') throw new Error('x');
    expect(gs.target).toBe(200);
  });
});
