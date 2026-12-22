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

function parseLine(src: string): Stmt[] {
  const r = parse(tokenize(src));
  if (r.kind !== 'ProgramLine') throw new Error('expected ProgramLine');
  return r.stmts;
}

describe('parser — INPUT', () => {
  it('INPUT A → één numerieke var, geen prompt', () => {
    const s = parseDirect('INPUT A');
    expect(s).toEqual({
      kind: 'Input',
      promptString: null,
      promptSeparator: null,
      vars: [{ name: 'A', isString: false }],
    });
  });

  it('INPUT N$ → één string-var', () => {
    const s = parseDirect('INPUT N$');
    expect(s).toEqual({
      kind: 'Input',
      promptString: null,
      promptSeparator: null,
      vars: [{ name: 'N$', isString: true }],
    });
  });

  it('INPUT "NAAM? ", N$ → prompt + string-var (komma-variant)', () => {
    const s = parseDirect('INPUT "NAAM? ", N$');
    expect(s).toEqual({
      kind: 'Input',
      promptString: 'NAAM? ',
      promptSeparator: ',',
      vars: [{ name: 'N$', isString: true }],
    });
  });

  it('INPUT "NAAM";N$ → prompt + string-var (puntkomma-variant, slice 6d)', () => {
    const s = parseDirect('INPUT "NAAM";N$');
    expect(s).toEqual({
      kind: 'Input',
      promptString: 'NAAM',
      promptSeparator: ';',
      vars: [{ name: 'N$', isString: true }],
    });
  });

  it('INPUT A, B → twee numerieke vars', () => {
    const s = parseDirect('INPUT A, B');
    expect(s).toEqual({
      kind: 'Input',
      promptString: null,
      promptSeparator: null,
      vars: [
        { name: 'A', isString: false },
        { name: 'B', isString: false },
      ],
    });
  });

  it('INPUT zonder vars → Syntax error (Edge US-004g)', () => {
    expect(() => parseDirect('INPUT')).toThrowError(/Syntax error/);
  });

  it('INPUT A, → trailing komma → Syntax error (Edge US-004h)', () => {
    expect(() => parseDirect('INPUT A,')).toThrowError(/Syntax error/);
  });

  it('INPUT "p"N$ zonder scheider → Syntax error (Edge US-004d)', () => {
    expect(() => parseDirect('INPUT "p"N$')).toThrowError(/Syntax error/);
  });
});

describe('parser — DATA', () => {
  it('DATA 1,2,3 → 3 numerieke items', () => {
    const s = parseDirect('DATA 1,2,3');
    expect(s).toEqual({ kind: 'Data', items: [1, 2, 3] });
  });

  it('DATA "HELLO" → 1 string-item', () => {
    const s = parseDirect('DATA "HELLO"');
    expect(s).toEqual({ kind: 'Data', items: ['HELLO'] });
  });

  it('DATA "A, B" (quoted met komma) → 1 item', () => {
    const s = parseDirect('DATA "A, B"');
    expect(s).toEqual({ kind: 'Data', items: ['A, B'] });
  });

  it('DATA 1,"X",2 → gemixte items', () => {
    const s = parseDirect('DATA 1,"X",2');
    expect(s).toEqual({ kind: 'Data', items: [1, 'X', 2] });
  });

  it('DATA zonder items → Syntax error (Edge US-005b)', () => {
    expect(() => parseDirect('DATA')).toThrowError(/Syntax error/);
  });

  it('DATA 1,2, → trailing komma → Syntax error (Edge US-005a)', () => {
    expect(() => parseDirect('DATA 1,2,')).toThrowError(/Syntax error/);
  });

  it('DATA HELLO (zonder aanhalingstekens) → tekst-item, bare (BR-40, slice 15)', () => {
    // Keert slice 4, productkeuze 3 om (gebruikers-akkoord 2026-12-22).
    expect(parseDirect('DATA HELLO')).toEqual({ kind: 'Data', items: ['HELLO'], bare: [true] });
    expect(parseDirect('DATA "A",b')).toEqual({
      kind: 'Data',
      items: ['A', 'b'],
      bare: [false, true],
    });
  });

  it('DATA -5 → negatief numeriek item', () => {
    const s = parseDirect('DATA -5');
    expect(s).toEqual({ kind: 'Data', items: [-5] });
  });

  it('DATA .5 → fractional item', () => {
    const s = parseDirect('DATA .5');
    expect(s).toEqual({ kind: 'Data', items: [0.5] });
  });
});

describe('parser — READ', () => {
  it('READ A → één var', () => {
    const s = parseDirect('READ A');
    expect(s).toEqual({
      kind: 'Read',
      vars: [{ name: 'A', isString: false }],
    });
  });

  it('READ A,B,C → drie vars', () => {
    const s = parseDirect('READ A,B,C');
    expect(s).toEqual({
      kind: 'Read',
      vars: [
        { name: 'A', isString: false },
        { name: 'B', isString: false },
        { name: 'C', isString: false },
      ],
    });
  });

  it('READ zonder vars → Syntax error', () => {
    expect(() => parseDirect('READ')).toThrowError(/Syntax error/);
  });

  it('READ A, → trailing komma → Syntax error', () => {
    expect(() => parseDirect('READ A,')).toThrowError(/Syntax error/);
  });
});

describe('parser — RESTORE', () => {
  it('RESTORE → geen regelnummer', () => {
    const s = parseDirect('RESTORE');
    expect(s).toEqual({ kind: 'Restore', lineNumber: null });
  });

  it('RESTORE 20 → met regelnummer', () => {
    const s = parseDirect('RESTORE 20');
    expect(s).toEqual({ kind: 'Restore', lineNumber: 20 });
  });

  it('RESTORE 65530 → Syntax error (buiten MAX_LINE_NUMBER)', () => {
    expect(() => parseDirect('RESTORE 65530')).toThrowError(/Syntax error/);
  });
});

describe('parser — INPUT/DATA/READ/RESTORE in multi-statement regels', () => {
  it('10 DATA 1,2,3 : DATA 4,5', () => {
    const stmts = parseLine('10 DATA 1,2,3 : DATA 4,5');
    expect(stmts).toEqual([
      { kind: 'Data', items: [1, 2, 3] },
      { kind: 'Data', items: [4, 5] },
    ]);
  });
});
