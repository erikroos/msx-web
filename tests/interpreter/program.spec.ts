import { describe, expect, it } from 'vitest';
import type { Stmt } from '../../src/interpreter/parser';
import { Program } from '../../src/interpreter/program';

function p(name: string): Stmt {
  return { kind: 'Rem', text: ` ${name}` };
}

describe('Program-store', () => {
  it('set + sortedLines sorteert op regelnummer', () => {
    const prog = new Program();
    prog.set(30, [p('C')]);
    prog.set(10, [p('A')]);
    prog.set(20, [p('B')]);
    expect(prog.sortedLines()).toEqual([10, 20, 30]);
  });

  it('delete verwijdert regel', () => {
    const prog = new Program();
    prog.set(10, [p('A')]);
    prog.set(20, [p('B')]);
    prog.delete(10);
    expect(prog.sortedLines()).toEqual([20]);
    expect(prog.getStmts(10)).toBeNull();
  });

  it('delete op niet-bestaande regel is geen fout', () => {
    const prog = new Program();
    expect(() => prog.delete(999)).not.toThrow();
    expect(prog.sortedLines()).toEqual([]);
  });

  it('set op bestaande regel vervangt', () => {
    const prog = new Program();
    prog.set(10, [p('A')]);
    prog.set(10, [p('B')]);
    const stmts = prog.getStmts(10);
    expect(stmts).toHaveLength(1);
    expect(stmts?.[0]).toEqual({ kind: 'Rem', text: ' B' });
  });

  it('clear wist alles', () => {
    const prog = new Program();
    prog.set(10, [p('A')]);
    prog.set(20, [p('B')]);
    prog.clear();
    expect(prog.sortedLines()).toEqual([]);
    expect(prog.size()).toBe(0);
  });

  it('size telt regels', () => {
    const prog = new Program();
    expect(prog.size()).toBe(0);
    prog.set(10, [p('A')]);
    expect(prog.size()).toBe(1);
    prog.set(10, [p('B')]);
    expect(prog.size()).toBe(1);
    prog.set(20, [p('C')]);
    expect(prog.size()).toBe(2);
  });
});
