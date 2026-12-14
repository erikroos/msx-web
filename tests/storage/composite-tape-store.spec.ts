import { describe, expect, it, vi } from 'vitest';
import { CompositeTapeStore } from '../../src/storage/composite-tape-store';
import type { ExampleProgram, ExampleProgramsSource } from '../../src/storage/examples-source';
import { InMemoryTapeStore, TapeMissingError } from '../../src/storage/tape-store';

const ISO = '2026-12-14T12:00:00.000Z';

function makeExamples(entries: ExampleProgram[]): ExampleProgramsSource {
  return {
    list: () => [...entries],
    get: (name) => entries.find((e) => e.name === name.toUpperCase()) ?? null,
  };
}

const HELLO_EX: ExampleProgram = {
  name: 'HELLO',
  source: '10 PRINT "FROM EXAMPLE"',
  bron: 'eigen werk',
  licentie: 'public domain',
};

describe('CompositeTapeStore', () => {
  it('load: alleen in R/W → levert bewaarde', () => {
    const inner = new InMemoryTapeStore();
    inner.save('FOO', { source: '10 PRINT "mine"', savedAt: ISO });
    const c = new CompositeTapeStore(inner, makeExamples([]));
    expect(c.load('FOO').source).toBe('10 PRINT "mine"');
  });

  it('load: alleen in examples → levert voorbeeld', () => {
    const c = new CompositeTapeStore(new InMemoryTapeStore(), makeExamples([HELLO_EX]));
    expect(c.load('HELLO').source).toBe('10 PRINT "FROM EXAMPLE"');
  });

  it('load: in beide → bewaarde wint (ADR-0010 regel)', () => {
    const inner = new InMemoryTapeStore();
    inner.save('HELLO', { source: '10 PRINT "FROM MINE"', savedAt: ISO });
    const c = new CompositeTapeStore(inner, makeExamples([HELLO_EX]));
    expect(c.load('HELLO').source).toBe('10 PRINT "FROM MINE"');
  });

  it('load: in geen van beide → TapeMissingError', () => {
    const c = new CompositeTapeStore(new InMemoryTapeStore(), makeExamples([HELLO_EX]));
    expect(() => c.load('NOPE')).toThrow(TapeMissingError);
  });

  it('save: delegeert naar R/W-store', () => {
    const inner = new InMemoryTapeStore();
    const c = new CompositeTapeStore(inner, makeExamples([]));
    c.save('FOO', { source: '10 PRINT 1', savedAt: ISO });
    expect(inner.load('FOO').source).toBe('10 PRINT 1');
  });

  it('remove: delegeert naar R/W-store; voorbeeld blijft via load vindbaar', () => {
    const inner = new InMemoryTapeStore();
    inner.save('HELLO', { source: 'mine', savedAt: ISO });
    const c = new CompositeTapeStore(inner, makeExamples([HELLO_EX]));
    c.remove('HELLO');
    // Nu valt load door naar voorbeeld:
    expect(c.load('HELLO').source).toBe('10 PRINT "FROM EXAMPLE"');
  });

  it('remove: voorbeeld-only naam → silent no-op (inner.remove is tolerant); voorbeeld blijft via load', () => {
    const c = new CompositeTapeStore(new InMemoryTapeStore(), makeExamples([HELLO_EX]));
    expect(() => c.remove('HELLO')).not.toThrow();
    expect(c.load('HELLO').source).toBe('10 PRINT "FROM EXAMPLE"');
  });

  it('list: concat mine + examples, examples krijgen isExample=true', () => {
    const inner = new InMemoryTapeStore();
    inner.save('MINE1', { source: 'a', savedAt: ISO });
    const c = new CompositeTapeStore(inner, makeExamples([HELLO_EX]));
    const items = c.list();
    expect(items).toHaveLength(2);
    const mine = items.find((m) => m.name === 'MINE1');
    const ex = items.find((m) => m.name === 'HELLO');
    expect(mine?.isExample).toBeFalsy();
    expect(ex?.isExample).toBe(true);
  });

  it('list: bij name-conflict verschijnen BEIDE items', () => {
    const inner = new InMemoryTapeStore();
    inner.save('HELLO', { source: 'mine', savedAt: ISO });
    const c = new CompositeTapeStore(inner, makeExamples([HELLO_EX]));
    const items = c.list();
    expect(items.filter((m) => m.name === 'HELLO')).toHaveLength(2);
  });

  it('subscribe: propageert vanuit inner save/remove', () => {
    const inner = new InMemoryTapeStore();
    const c = new CompositeTapeStore(inner, makeExamples([HELLO_EX]));
    const listener = vi.fn();
    c.subscribe(listener);
    c.save('FOO', { source: 'x', savedAt: ISO });
    expect(listener).toHaveBeenCalled();
  });
});
