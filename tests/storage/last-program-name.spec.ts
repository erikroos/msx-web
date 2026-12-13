import { beforeEach, describe, expect, it } from 'vitest';
import {
  InMemoryLastProgramNameStore,
  LocalStorageLastProgramNameStore,
} from '../../src/storage/last-program-name';

describe('LastProgramNameStore', () => {
  describe.each([
    ['InMemory', () => new InMemoryLastProgramNameStore()],
    [
      'LocalStorage',
      () => {
        window.localStorage.clear();
        return new LocalStorageLastProgramNameStore();
      },
    ],
  ] as const)('%s', (_name, make) => {
    let store: ReturnType<typeof make>;
    beforeEach(() => {
      store = make();
    });

    it('lege initiële staat → ""', () => {
      expect(store.get()).toBe('');
    });

    it('round-trip: set + get', () => {
      store.set('FOO');
      expect(store.get()).toBe('FOO');
    });

    it('set("") wist de waarde', () => {
      store.set('FOO');
      store.set('');
      expect(store.get()).toBe('');
    });

    it('ongeldige naam (>6 chars) wordt stilzwijgend afgewezen', () => {
      store.set('FOO');
      store.set('TOOLONG');
      expect(store.get()).toBe('FOO');
    });

    it('ongeldige naam (lowercase) wordt stilzwijgend afgewezen', () => {
      store.set('FOO');
      store.set('bar');
      expect(store.get()).toBe('FOO');
    });

    it('ongeldige naam (special chars) wordt afgewezen', () => {
      store.set('FOO');
      store.set('A@B');
      expect(store.get()).toBe('FOO');
    });
  });

  it('LocalStorage: handmatig geknoei (ongeldige waarde) → get levert ""', () => {
    window.localStorage.clear();
    window.localStorage.setItem('msx-web:prefs:lastProgramName', 'garbage!');
    const store = new LocalStorageLastProgramNameStore();
    expect(store.get()).toBe('');
  });
});
