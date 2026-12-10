import { describe, expect, it } from 'vitest';
import { DataTable } from '../../src/interpreter/data';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';
import { Program } from '../../src/interpreter/program';

function programFrom(lines: string[]): Program {
  const p = new Program();
  for (const src of lines) {
    const r = parse(tokenize(src));
    if (r.kind !== 'ProgramLine') throw new Error(`not a program line: ${src}`);
    p.set(r.lineNumber, r.stmts);
  }
  return p;
}

describe('DataTable', () => {
  it('scant DATA uit opeenvolgende regels, in regelvolgorde', () => {
    const p = programFrom(['10 DATA 1,2', '20 DATA 3,4']);
    const dt = new DataTable(p);
    expect(dt.next()).toBe(1);
    expect(dt.next()).toBe(2);
    expect(dt.next()).toBe(3);
    expect(dt.next()).toBe(4);
    expect(dt.next()).toBeNull();
  });

  it('zonder DATA → eerste next() is null', () => {
    const p = programFrom(['10 PRINT "A"']);
    const dt = new DataTable(p);
    expect(dt.next()).toBeNull();
  });

  it('string- en numerieke items gemixt', () => {
    const p = programFrom(['10 DATA 1,"X",2']);
    const dt = new DataTable(p);
    expect(dt.next()).toBe(1);
    expect(dt.next()).toBe('X');
    expect(dt.next()).toBe(2);
  });

  it('restore() zet pointer op begin', () => {
    const p = programFrom(['10 DATA 1,2,3']);
    const dt = new DataTable(p);
    dt.next();
    dt.restore();
    expect(dt.next()).toBe(1);
  });

  it('restore(N) zet pointer op eerste DATA ≥ regel N', () => {
    const p = programFrom(['10 DATA 1,2', '20 DATA 3,4', '30 DATA 5,6']);
    const dt = new DataTable(p);
    dt.restore(20);
    expect(dt.next()).toBe(3);
  });

  it('restore(N) waar geen DATA ≥ N → pointer na einde, volgende next() is null', () => {
    const p = programFrom(['10 DATA 1,2']);
    const dt = new DataTable(p);
    dt.restore(999);
    expect(dt.next()).toBeNull();
  });

  it('currentLineForNext() geeft regelnummer van eerstvolgende item (voor error-context)', () => {
    const p = programFrom(['10 DATA 1', '20 DATA 2']);
    const dt = new DataTable(p);
    expect(dt.currentLineForNext()).toBe(10);
    dt.next();
    expect(dt.currentLineForNext()).toBe(20);
    dt.next();
    expect(dt.currentLineForNext()).toBeNull();
  });

  it('data-regels mogen tussen andere statements staan', () => {
    const p = programFrom(['10 PRINT "A"', '20 DATA 1,2', '30 PRINT "B" : DATA 3,4']);
    const dt = new DataTable(p);
    expect(dt.next()).toBe(1);
    expect(dt.next()).toBe(2);
    expect(dt.next()).toBe(3);
    expect(dt.next()).toBe(4);
    expect(dt.next()).toBeNull();
  });
});
