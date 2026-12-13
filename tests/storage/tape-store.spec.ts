import { beforeEach, describe, expect, it } from 'vitest';
import {
  InMemoryTapeStore,
  LocalStorageTapeStore,
  TapeCorruptError,
  type TapeEntry,
  TapeMissingError,
  TapeQuotaError,
} from '../../src/storage/tape-store';

const ENTRY: TapeEntry = { source: '10 PRINT "A"', savedAt: '2026-12-13T12:00:00.000Z' };

describe('InMemoryTapeStore', () => {
  let store: InMemoryTapeStore;
  beforeEach(() => {
    store = new InMemoryTapeStore();
  });

  it('round-trip: save + load', () => {
    store.save('DEMO', ENTRY);
    expect(store.load('DEMO')).toEqual(ENTRY);
  });

  it('load op niet-bestaande naam → TapeMissingError', () => {
    expect(() => store.load('NOPE')).toThrow(TapeMissingError);
  });

  it('remove haalt entry weg', () => {
    store.save('DEMO', ENTRY);
    store.remove('DEMO');
    expect(() => store.load('DEMO')).toThrow(TapeMissingError);
  });

  it('overschrijven zonder waarschuwing', () => {
    store.save('X', ENTRY);
    const second = { source: '20 PRINT "B"', savedAt: '2026-12-13T13:00:00.000Z' };
    store.save('X', second);
    expect(store.load('X')).toEqual(second);
  });

  it('throwOnSave=quota → TapeQuotaError', () => {
    store.throwOnSave = 'quota';
    expect(() => store.save('X', ENTRY)).toThrow(TapeQuotaError);
  });
});

describe('LocalStorageTapeStore', () => {
  let store: LocalStorageTapeStore;
  beforeEach(() => {
    window.localStorage.clear();
    store = new LocalStorageTapeStore();
  });

  it('round-trip via jsdom-localStorage', () => {
    store.save('DEMO', ENTRY);
    expect(window.localStorage.getItem('msx-web:tape:DEMO')).toBe(JSON.stringify(ENTRY));
    expect(store.load('DEMO')).toEqual(ENTRY);
  });

  it('load op ontbrekende key → TapeMissingError', () => {
    expect(() => store.load('NOPE')).toThrow(TapeMissingError);
  });

  it('edge US-007g1: invalid JSON → TapeCorruptError', () => {
    window.localStorage.setItem('msx-web:tape:X', 'niet-json!');
    expect(() => store.load('X')).toThrow(TapeCorruptError);
  });

  it('edge US-007g2: valid JSON, verkeerde shape (source niet-string) → TapeCorruptError', () => {
    window.localStorage.setItem('msx-web:tape:X', JSON.stringify({ source: 42, savedAt: 'x' }));
    expect(() => store.load('X')).toThrow(TapeCorruptError);
  });

  it('edge US-007e: setItem throwt (quota) → TapeQuotaError', () => {
    const throwingStorage: Storage = {
      length: 0,
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };
    const s = new LocalStorageTapeStore(throwingStorage);
    expect(() => s.save('X', ENTRY)).toThrow(TapeQuotaError);
  });
});
