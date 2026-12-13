import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

const ISO = '2026-12-13T12:00:00.000Z';

function newRt() {
  const tapeStore = new InMemoryTapeStore();
  const lastProgramNameStore = new InMemoryLastProgramNameStore();
  const rt = createRuntime({ tapeStore, clock: () => new Date(ISO), lastProgramNameStore });
  return { rt, tapeStore, lastProgramNameStore };
}

describe('Runtime <-> LastProgramNameStore', () => {
  it('SAVE updateert store naar de genormaliseerde naam', () => {
    const { rt, lastProgramNameStore } = newRt();
    rt.run('10 PRINT 1');
    rt.run('SAVE "CAS:FOO"');
    expect(lastProgramNameStore.get()).toBe('FOO');
  });

  it('SAVE met lowercase CAS: → store krijgt uppercase', () => {
    const { rt, lastProgramNameStore } = newRt();
    rt.run('10 PRINT 1');
    rt.run('SAVE "cas:foo"');
    expect(lastProgramNameStore.get()).toBe('FOO');
  });

  it('SAVE met ongeldige naam → store blijft onveranderd', () => {
    const { rt, lastProgramNameStore } = newRt();
    lastProgramNameStore.set('PREV');
    rt.run('SAVE "CAS:TOOLONG"');
    expect(lastProgramNameStore.get()).toBe('PREV');
  });

  it('LOAD updateert store na succes', () => {
    const { rt, lastProgramNameStore, tapeStore } = newRt();
    tapeStore.save('FOO', { source: '10 PRINT 1', savedAt: ISO });
    rt.run('LOAD "CAS:FOO"');
    expect(lastProgramNameStore.get()).toBe('FOO');
  });

  it('LOAD van onbekende naam → store onveranderd', () => {
    const { rt, lastProgramNameStore } = newRt();
    lastProgramNameStore.set('PREV');
    rt.run('LOAD "CAS:NOPE"');
    expect(lastProgramNameStore.get()).toBe('PREV');
  });

  it('NEW reset store naar ""', () => {
    const { rt, lastProgramNameStore } = newRt();
    rt.run('10 PRINT 1');
    rt.run('SAVE "CAS:FOO"');
    expect(lastProgramNameStore.get()).toBe('FOO');
    rt.run('NEW');
    expect(lastProgramNameStore.get()).toBe('');
  });
});
