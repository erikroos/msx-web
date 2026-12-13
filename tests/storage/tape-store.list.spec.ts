import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  InMemoryTapeStore,
  LocalStorageTapeStore,
  type TapeEntry,
  getSize,
} from '../../src/storage/tape-store';

const entry = (source: string, iso: string): TapeEntry => ({ source, savedAt: iso });
const ISO1 = '2026-12-13T12:00:00.000Z';
const ISO2 = '2026-12-13T13:00:00.000Z';

describe('getSize', () => {
  it('berekent UTF-8-bytes', () => {
    expect(getSize(entry('ABC', ISO1))).toBe(3);
    expect(getSize(entry('€', ISO1))).toBe(3);
    expect(getSize(entry('', ISO1))).toBe(0);
  });
});

describe('TapeStore.list() + subscribe() — InMemoryTapeStore', () => {
  let store: InMemoryTapeStore;
  beforeEach(() => {
    store = new InMemoryTapeStore();
  });

  it('lege store → lege lijst', () => {
    expect(store.list()).toEqual([]);
  });

  it('geeft TapeEntryMeta met name, savedAt, size, corrupt=false', () => {
    store.save('DEMO', entry('10 PRINT "A"', ISO1));
    const [m] = store.list();
    expect(m).toEqual({ name: 'DEMO', savedAt: ISO1, size: 12, corrupt: false });
  });

  it('sorteert alfabetisch op naam', () => {
    store.save('ZZZ', entry('a', ISO1));
    store.save('AAA', entry('b', ISO2));
    store.save('MMM', entry('c', ISO1));
    expect(store.list().map((m) => m.name)).toEqual(['AAA', 'MMM', 'ZZZ']);
  });

  it('corruptEntries-set geeft corrupt-flag + nulls', () => {
    store.corruptEntries.add('BAD');
    const [m] = store.list();
    expect(m).toEqual({ name: 'BAD', savedAt: '', size: 0, corrupt: true });
  });

  it('subscribe: save roept listener', () => {
    const fn = vi.fn();
    store.subscribe(fn);
    store.save('X', entry('a', ISO1));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('subscribe: remove roept listener alleen bij bestaande entry', () => {
    const fn = vi.fn();
    store.subscribe(fn);
    store.remove('NOPE');
    expect(fn).toHaveBeenCalledTimes(0);
    store.save('X', entry('a', ISO1));
    store.remove('X');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('unsubscribe stopt updates', () => {
    const fn = vi.fn();
    const off = store.subscribe(fn);
    off();
    store.save('X', entry('a', ISO1));
    expect(fn).toHaveBeenCalledTimes(0);
  });
});

describe('TapeStore.list() + subscribe() — LocalStorageTapeStore', () => {
  let store: LocalStorageTapeStore;
  beforeEach(() => {
    window.localStorage.clear();
    store = new LocalStorageTapeStore();
  });

  it('list() leest alleen msx-web:tape:-keys', () => {
    window.localStorage.setItem('andere-key', 'x');
    store.save('DEMO', entry('10 PRINT "A"', ISO1));
    const names = store.list().map((m) => m.name);
    expect(names).toEqual(['DEMO']);
  });

  it('list() tolerant voor corrupte JSON (geknoei via devtools)', () => {
    window.localStorage.setItem('msx-web:tape:BAD', 'niet-json!');
    const [m] = store.list();
    expect(m).toEqual({ name: 'BAD', savedAt: '', size: 0, corrupt: true });
  });

  it('list() tolerant voor ongeldige shape', () => {
    window.localStorage.setItem('msx-web:tape:BAD2', JSON.stringify({ source: 42, savedAt: 'x' }));
    const [m] = store.list();
    expect(m?.corrupt).toBe(true);
  });

  it('subscribe: save en remove triggeren listener', () => {
    const fn = vi.fn();
    store.subscribe(fn);
    store.save('X', entry('a', ISO1));
    store.remove('X');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
