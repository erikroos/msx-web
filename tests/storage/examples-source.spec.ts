import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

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

  describe('MSXGPT (slice 14)', () => {
    const entry = src.get('MSXGPT');

    it('AC-S14.1: staat in de lijst, eigen werk, public domain', () => {
      expect(src.list().map((e) => e.name)).toContain('MSXGPT');
      expect(entry?.bron).toBe('eigen werk');
      expect(entry?.licentie).toBe('public domain');
    });

    it('AC-S14.1: de bron is gelijk aan wat LIST teruggeeft', () => {
      const rt = createRuntime({
        tapeStore: new InMemoryTapeStore(),
        lastProgramNameStore: new InMemoryLastProgramNameStore(),
      });
      const log: string[] = [];
      rt.onOutput((text) => log.push(text));
      for (const l of (entry?.source ?? '').split('\n')) rt.run(l);
      expect(log).toEqual([]);
      rt.run('LIST');
      expect(log.join('\n')).toBe(entry?.source);
    });

    it('AC-S14.1: elke regel is hoogstens 255 tekens en het bestand hoogstens 64 KB', () => {
      const source = entry?.source ?? '';
      for (const l of source.split('\n')) expect(l.length).toBeLessThanOrEqual(255);
      expect(new TextEncoder().encode(source).length).toBeLessThanOrEqual(64 * 1024);
      expect(source.split('\n').length).toBeGreaterThan(20);
    });

    it('AC-S14.2: 64 verschillende namen van 2 tot 7 hoofdletters, tussen aanhalingstekens', () => {
      const dataLines = (entry?.source ?? '').split('\n').filter((l) => /^\d+ DATA /.test(l));
      const names = dataLines.flatMap((l) => l.replace(/^\d+ DATA /, '').split(','));
      expect(names).toHaveLength(64);
      for (const n of names) expect(n, n).toMatch(/^"[A-Z]{2,7}"$/);
      expect(new Set(names).size).toBe(64);
    });
  });
});
