// LastProgramNameStore — persistent cassette-'laatste naam'-tracker.
// Gebruikt door SAVE/LOAD (slice 6b) en door de .BAS-download-filename (6c).
// Interface + 2 implementaties zodat tests niet op window.localStorage leunen.

const KEY = 'msx-web:prefs:lastProgramName';
const NAME_RE = /^[A-Z0-9_]{1,6}$/;

export interface LastProgramNameStore {
  /** Leest de laatste naam; lege string als er geen geldige is. */
  get(): string;
  /**
   * Zet de laatste naam. Lege string wist 'm (voor NEW).
   * Ongeldige waarden worden stilzwijgend afgewezen (fase-2 D4: V-afdwinging).
   */
  set(name: string): void;
}

function isValid(name: string): boolean {
  return name === '' || NAME_RE.test(name);
}

export class LocalStorageLastProgramNameStore implements LastProgramNameStore {
  private storage: Storage;

  constructor(storage: Storage = window.localStorage) {
    this.storage = storage;
  }

  get(): string {
    const raw = this.storage.getItem(KEY);
    if (raw === null) return '';
    return NAME_RE.test(raw) ? raw : '';
  }

  set(name: string): void {
    if (!isValid(name)) return;
    if (name === '') {
      this.storage.removeItem(KEY);
      return;
    }
    try {
      this.storage.setItem(KEY, name);
    } catch {
      // Quota is bij deze mini-string onwaarschijnlijk; stilzwijgend tolereren.
    }
  }
}

export class InMemoryLastProgramNameStore implements LastProgramNameStore {
  private value = '';
  get(): string {
    return this.value;
  }
  set(name: string): void {
    if (!isValid(name)) return;
    this.value = name;
  }
}
