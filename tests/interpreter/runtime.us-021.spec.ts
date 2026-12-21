import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

/** Directe regels uitvoeren en de uitvoer teruggeven. */
function direct(...lines: string[]): string[] {
  const rt = createRuntime({
    tapeStore: new InMemoryTapeStore(),
    lastProgramNameStore: new InMemoryLastProgramNameStore(),
  });
  const log: string[] = [];
  rt.onOutput((text) => log.push(text));
  for (const l of lines) {
    const r = rt.run(l);
    if (r !== null && r.kind !== 'async') log.push(r.text);
  }
  return log;
}

const TRUE = ['-1 '];

describe('US-021 — Wiskundefuncties (BR-37)', () => {
  it('AC-021.1: EXP en LOG', () => {
    expect(direct('PRINT EXP(0)')).toEqual([' 1 ']);
    expect(direct('PRINT LOG(1)')).toEqual([' 0 ']);
    expect(direct('PRINT ABS(EXP(1) - 2.718281828459045) < 1E-12')).toEqual(TRUE);
    expect(direct('PRINT ABS(LOG(EXP(2)) - 2) < 1E-12')).toEqual(TRUE);
  });

  it('AC-021.2: EXP: Overflow, onderloop, grens', () => {
    expect(direct('PRINT EXP(710)')).toEqual(['Overflow']);
    expect(direct('PRINT EXP(-1000)')).toEqual([' 0 ']);
    expect(direct('PRINT EXP(709) > 1E300')).toEqual(TRUE);
  });

  it('AC-021.3: LOG van nul of negatief', () => {
    expect(direct('PRINT LOG(0)')).toEqual(['Illegal function call']);
    expect(direct('PRINT LOG(-1)')).toEqual(['Illegal function call']);
  });

  it('AC-021.4: SIN, COS, TAN en ATN', () => {
    expect(direct('PRINT SIN(0)')).toEqual([' 0 ']);
    expect(direct('PRINT COS(0)')).toEqual([' 1 ']);
    expect(direct('PRINT ABS(SIN(1.5707963267948966) - 1) < 1E-12')).toEqual(TRUE);
    expect(direct('PRINT ABS(ATN(1) * 4 - 3.141592653589793) < 1E-12')).toEqual(TRUE);
    expect(direct('PRINT ABS(TAN(0.7853981633974483) - 1) < 1E-12')).toEqual(TRUE);
  });

  it('AC-021.5: type en aantal argumenten', () => {
    expect(direct('PRINT EXP("A")')).toEqual(['Type mismatch']);
    expect(direct('PRINT EXP(1, 2)')).toEqual(['Illegal function call']);
  });

  it('AC-021.6: gereserveerde woorden', () => {
    for (const w of ['EXP', 'LOG', 'SIN', 'COS', 'TAN', 'ATN']) {
      expect(direct(`${w} = 3`), w).toEqual(['Syntax error']);
    }
  });

  it('de zes namen zijn functies, geen rij-verwijzingen', () => {
    for (const f of ['EXP', 'LOG', 'SIN', 'COS', 'TAN', 'ATN']) {
      const r = parse(tokenize(`PRINT ${f}(1)`));
      const stmt = r.kind === 'DirectStmts' ? r.stmts[0] : undefined;
      expect(stmt?.kind === 'Print' ? stmt.items[0]?.expr.kind : null, f).toBe('Call');
    }
  });

  it('AC-021.7: LIST', () => {
    expect(direct('10 print exp(log(2)) + sin(1) * cos(1) - tan(1) / atn(1)', 'LIST')).toEqual([
      '10 PRINT EXP(LOG(2)) + SIN(1) * COS(1) - TAN(1) / ATN(1)',
    ]);
  });

  it('AC-021.8: een argument dat niet eindig is', () => {
    for (const f of ['SIN', 'COS', 'TAN', 'ATN', 'LOG', 'EXP']) {
      expect(direct(`PRINT ${f}(1E999)`), f).toEqual(['Illegal function call']);
    }
  });
});
