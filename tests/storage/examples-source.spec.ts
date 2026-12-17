import { describe, expect, it } from 'vitest';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';

describe('BuiltinExamplesSource', () => {
  const src = new BuiltinExamplesSource();

  it('AC-011.1: bevat minstens 3 entries', () => {
    expect(src.list().length).toBeGreaterThanOrEqual(3);
  });

  it('bevat HELLO, COUNT, GUESS, RACE, BOUNCE, CAVIA', () => {
    const names = src.list().map((e) => e.name);
    expect(names).toContain('HELLO');
    expect(names).toContain('COUNT');
    expect(names).toContain('GUESS');
    expect(names).toContain('RACE'); // AC-014.1 (slice 8)
    expect(names).toContain('BOUNCE'); // US-015 demo (slice 9)
    expect(names).toContain('CAVIA'); // slice 11 Caviarace-licht
  });

  it('slice 11: CAVIA is eigen werk / public domain', () => {
    const cavia = src.get('CAVIA');
    expect(cavia).not.toBeNull();
    expect(cavia?.bron).toBe('eigen werk');
    expect(cavia?.licentie).toBe('public domain');
  });

  it('AC-011.5: elke entry heeft bron + licentie', () => {
    for (const e of src.list()) {
      expect(e.bron).toBeTruthy();
      expect(e.licentie).toBeTruthy();
    }
  });

  it('get("HELLO") werkt + case-insensitief', () => {
    expect(src.get('HELLO')?.name).toBe('HELLO');
    expect(src.get('hello')?.name).toBe('HELLO');
  });

  it('get("ONBEKEND") → null', () => {
    expect(src.get('ONBEKEND')).toBeNull();
  });

  it('list() is een kopie (mutatie lekt niet)', () => {
    const l = src.list();
    l.pop();
    expect(src.list().length).toBeGreaterThanOrEqual(3);
  });

  it('elke voorbeeld-source parset zonder fout (regressie-fix 2026-12-14)', async () => {
    const { parseProgramLines } = await import('../../src/interpreter/tape-ops');
    for (const e of src.list()) {
      const r = parseProgramLines(e.source);
      if (!r.ok) {
        throw new Error(
          `Voorbeeld ${e.name} parset niet: regel ${r.lineNumber}, reden ${r.reason}`,
        );
      }
    }
  });
});
