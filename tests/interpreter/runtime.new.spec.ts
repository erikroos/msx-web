import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

describe('runtime NEW (BR-15 + AC-NEW-tape)', () => {
  it('NEW wist programma én variabelen (BR-15-basis)', () => {
    const store = new InMemoryTapeStore();
    const rt = createRuntime({ tapeStore: store });
    rt.run('10 PRINT "A"');
    rt.run('A = 42');
    rt.run('NEW');
    expect(rt.program.size()).toBe(0);
    expect(rt.variables.get('A')).toBe(0);
  });

  it('AC-NEW-tape: bewaarde band-entries overleven NEW', () => {
    const store = new InMemoryTapeStore();
    const rt = createRuntime({ tapeStore: store });
    rt.run('10 PRINT "A"');
    rt.run('SAVE "CAS:DEMO"');
    rt.run('NEW');
    expect(rt.program.size()).toBe(0);
    // Band ongemoeid: LOAD haalt entry terug.
    rt.run('LOAD "CAS:DEMO"');
    expect(rt.program.sortedLines()).toEqual([10]);
  });
});
