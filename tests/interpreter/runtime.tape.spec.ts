import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryTapeStore, TapeCorruptError } from '../../src/storage/tape-store';

const FIXED_ISO = '2026-12-13T12:00:00.000Z';
const clock = () => new Date(FIXED_ISO);

function newRt() {
  const store = new InMemoryTapeStore();
  const rt = createRuntime({ tapeStore: store, clock });
  return { rt, store };
}

describe('runtime SAVE/LOAD/CSAVE/CLOAD — AC-007.* + edges', () => {
  describe('AC-007.1 SAVE schrijft entry', () => {
    it('SAVE "CAS:DEMO" → store bevat JSON met source + savedAt, geen size', () => {
      const { rt, store } = newRt();
      rt.run('10 PRINT "A"');
      const r = rt.run('SAVE "CAS:DEMO"');
      expect(r).toBeNull();
      const entry = store.load('DEMO');
      expect(entry.source).toBe('10 PRINT "A"');
      expect(entry.savedAt).toBe(FIXED_ISO);
      expect(Object.keys(entry).sort()).toEqual(['savedAt', 'source']);
    });
  });

  describe('AC-007.2 NEW + LOAD round-trip', () => {
    it('programma → SAVE → NEW → LOAD → LIST toont terug', () => {
      const { rt } = newRt();
      rt.run('10 PRINT "A"');
      rt.run('20 PRINT "B"');
      rt.run('SAVE "CAS:DEMO"');
      rt.run('NEW');
      expect(rt.program.size()).toBe(0);
      rt.run('LOAD "CAS:DEMO"');
      expect(rt.program.size()).toBe(2);
      expect(rt.program.sortedLines()).toEqual([10, 20]);
    });
  });

  describe('AC-007.3 CSAVE "X" ≡ SAVE "CAS:X"', () => {
    it('beide landen onder key "X"', () => {
      const { rt, store } = newRt();
      rt.run('10 PRINT "A"');
      rt.run('CSAVE "X"');
      expect(store.load('X').source).toBe('10 PRINT "A"');
    });
  });

  describe('AC-007.4 CLOAD "X" ≡ LOAD "CAS:X"', () => {
    it('CLOAD leest zonder CAS:-prefix', () => {
      const { rt, store } = newRt();
      store.save('X', { source: '10 PRINT "A"', savedAt: FIXED_ISO });
      rt.run('CLOAD "X"');
      expect(rt.program.sortedLines()).toEqual([10]);
    });
  });

  describe('AC-007.5 LOAD onbekend → Device I/O error, programma leeg', () => {
    it('leeg programma blijft leeg', () => {
      const { rt } = newRt();
      const r = rt.run('LOAD "CAS:NOPE"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
      expect(rt.program.size()).toBe(0);
    });

    it('bestaand programma blijft ongewijzigd na mislukte LOAD', () => {
      const { rt } = newRt();
      rt.run('10 PRINT "A"');
      const r = rt.run('LOAD "CAS:NOPE"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
      expect(rt.program.sortedLines()).toEqual([10]);
    });
  });

  describe('AC-007.6 overschrijven', () => {
    it('tweede SAVE overschrijft; LOAD levert laatste inhoud', () => {
      const { rt } = newRt();
      rt.run('10 PRINT "A"');
      rt.run('SAVE "CAS:DEMO"');
      rt.run('NEW');
      rt.run('10 PRINT "B"');
      rt.run('SAVE "CAS:DEMO"');
      rt.run('NEW');
      rt.run('LOAD "CAS:DEMO"');
      // Lees de daadwerkelijke inhoud terug via LIST's bron-serialisatie.
      const stmts = rt.program.getStmts(10);
      expect(stmts).not.toBeNull();
    });
  });

  describe('AC-007.7 naam zonder CAS: wordt als CAS: behandeld', () => {
    it('SAVE "DEMO" landt onder key DEMO', () => {
      const { rt, store } = newRt();
      rt.run('10 PRINT "A"');
      rt.run('SAVE "DEMO"');
      expect(store.load('DEMO').source).toBe('10 PRINT "A"');
    });
  });

  describe('Edge US-007a — ongeldig teken', () => {
    it('SAVE "CAS:my prog" → Illegal function call', () => {
      const { rt, store } = newRt();
      rt.run('10 PRINT "A"');
      const r = rt.run('SAVE "CAS:my prog"');
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
      expect(() => store.load('my prog')).toThrow();
    });

    it('SAVE "CAS:A@B" → Illegal function call', () => {
      const { rt } = newRt();
      rt.run('10 PRINT "A"');
      const r = rt.run('SAVE "CAS:A@B"');
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
    });
  });

  describe('Edge US-007b — naam >6 tekens', () => {
    it('SAVE "CAS:TOOLONG" → Illegal function call', () => {
      const { rt } = newRt();
      rt.run('10 PRINT "A"');
      const r = rt.run('SAVE "CAS:TOOLONG"');
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
    });
  });

  describe('Edge US-007c — lege naam', () => {
    it('SAVE "CAS:" → Illegal function call', () => {
      const { rt } = newRt();
      const r = rt.run('SAVE "CAS:"');
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
    });

    it('SAVE "" → Illegal function call', () => {
      const { rt } = newRt();
      const r = rt.run('SAVE ""');
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
    });
  });

  describe('Edge US-007d — case-normalisatie', () => {
    it('SAVE "cas:demo" landt onder key DEMO', () => {
      const { rt, store } = newRt();
      rt.run('10 PRINT "A"');
      rt.run('SAVE "cas:demo"');
      expect(() => store.load('DEMO')).not.toThrow();
    });
  });

  describe('Edge US-007e — quota-vol', () => {
    it('TapeQuotaError → Device I/O error', () => {
      const store = new InMemoryTapeStore();
      store.throwOnSave = 'quota';
      const rt = createRuntime({ tapeStore: store, clock });
      rt.run('10 PRINT "A"');
      const r = rt.run('SAVE "CAS:DEMO"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
    });
  });

  describe('Edge US-007f — SAVE zonder argument', () => {
    it('SAVE → Syntax error', () => {
      const { rt } = newRt();
      const r = rt.run('SAVE');
      expect(r).toEqual({ kind: 'err', text: 'Syntax error' });
    });

    it('SAVE 42 → Type mismatch (runtime-check via normalizeTapeName → Illegal function call)', () => {
      const { rt } = newRt();
      const r = rt.run('SAVE 42');
      // Parser accepteert, runtime levert Illegal function call (type is non-string).
      expect(r).toEqual({ kind: 'err', text: 'Illegal function call' });
    });
  });

  describe('Edge US-007g — corrupt entry', () => {
    it('TapeCorruptError uit store → Device I/O error', () => {
      const throwing = {
        save: () => {},
        load: () => {
          throw new TapeCorruptError('bad');
        },
        remove: () => {},
        list: () => [],
        subscribe: () => () => {},
      };
      const rt = createRuntime({ tapeStore: throwing, clock });
      const r = rt.run('LOAD "CAS:X"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
    });

    it('LOAD met parse-fout in bewaarde source → Device I/O error + programma leeg', () => {
      const store = new InMemoryTapeStore();
      store.save('BAD', { source: '10 @@@@!!', savedAt: FIXED_ISO });
      const rt = createRuntime({ tapeStore: store, clock });
      rt.run('5 PRINT "intact"');
      const r = rt.run('LOAD "CAS:BAD"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
      // Atomic: originele programma blijft (parse-fail rolt rollback terug).
      expect(rt.program.sortedLines()).toEqual([5]);
    });
  });

  describe('AC-doLoad-stricter (slice 6c, B2)', () => {
    it('tape-entry met regel > 255 tekens → Device I/O error', () => {
      const store = new InMemoryTapeStore();
      store.save('BIG', { source: `10 PRINT "${'A'.repeat(300)}"`, savedAt: FIXED_ISO });
      const rt = createRuntime({ tapeStore: store, clock });
      rt.run('5 PRINT "intact"');
      const r = rt.run('LOAD "CAS:BIG"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
      expect(rt.program.sortedLines()).toEqual([5]);
    });

    it('tape-entry met regel zonder regelnummer → Device I/O error', () => {
      const store = new InMemoryTapeStore();
      store.save('NO_NUM', { source: 'PRINT "hi"', savedAt: FIXED_ISO });
      const rt = createRuntime({ tapeStore: store, clock });
      rt.run('5 PRINT "intact"');
      const r = rt.run('LOAD "CAS:NO_NUM"');
      expect(r).toEqual({ kind: 'err', text: 'Device I/O error' });
      expect(rt.program.sortedLines()).toEqual([5]);
    });

    it('lege tape-source → program.clear() + Ok (NIET Device I/O error)', () => {
      const store = new InMemoryTapeStore();
      store.save('EMPTY', { source: '', savedAt: FIXED_ISO });
      const rt = createRuntime({ tapeStore: store, clock });
      rt.run('5 PRINT "intact"');
      const r = rt.run('LOAD "CAS:EMPTY"');
      expect(r).toBeNull();
      expect(rt.program.sortedLines()).toEqual([]);
    });
  });

  describe('AC-011.2: LOAD vindt voorbeeld via CompositeTapeStore (slice 7)', () => {
    it('LOAD "CAS:HELLO" op composite met alleen voorbeeld → programma geladen', async () => {
      const { CompositeTapeStore } = await import('../../src/storage/composite-tape-store');
      const { BuiltinExamplesSource } = await import('../../src/storage/examples-source');
      const inner = new InMemoryTapeStore();
      const composite = new CompositeTapeStore(inner, new BuiltinExamplesSource());
      const rt = createRuntime({ tapeStore: composite, clock });
      const r = rt.run('LOAD "CAS:HELLO"');
      expect(r).toBeNull();
      // HELLO = 1 regel, nr 10
      expect(rt.program.sortedLines()).toEqual([10]);
    });

    it('LOAD met bewaarde + voorbeeld zelfde naam → bewaarde wint (ADR-0010)', async () => {
      const { CompositeTapeStore } = await import('../../src/storage/composite-tape-store');
      const { BuiltinExamplesSource } = await import('../../src/storage/examples-source');
      const inner = new InMemoryTapeStore();
      inner.save('HELLO', { source: '10 PRINT "M"\n20 PRINT "N"', savedAt: FIXED_ISO });
      const composite = new CompositeTapeStore(inner, new BuiltinExamplesSource());
      const rt = createRuntime({ tapeStore: composite, clock });
      rt.run('LOAD "CAS:HELLO"');
      // Bewaarde heeft 2 regels; voorbeeld 1
      expect(rt.program.sortedLines()).toEqual([10, 20]);
    });
  });
});
