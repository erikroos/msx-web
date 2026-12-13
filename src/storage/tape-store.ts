// TapeStore — persistency-adapter voor de virtuele cassette (ADR-0008).
// Interface houdt interpreter DOM-vrij; LocalStorageTapeStore wrapt
// window.localStorage; InMemoryTapeStore is voor tests.

export interface TapeEntry {
  /** BASIC-source: regels gescheiden door `\n`, geen trailing `\n` */
  source: string;
  /** ISO 8601 UTC-tijdstempel */
  savedAt: string;
}

export interface TapeStore {
  save(name: string, entry: TapeEntry): void;
  load(name: string): TapeEntry;
  remove(name: string): void;
}

/** Adapter-eigen errors; runtime vertaalt ze naar MSX-errors. */
export class TapeQuotaError extends Error {
  constructor() {
    super('quota');
    this.name = 'TapeQuotaError';
  }
}

export class TapeCorruptError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'TapeCorruptError';
  }
}

export class TapeMissingError extends Error {
  constructor(name: string) {
    super(`missing: ${name}`);
    this.name = 'TapeMissingError';
  }
}

const KEY_PREFIX = 'msx-web:tape:';

function validEntryShape(obj: unknown): obj is TapeEntry {
  if (typeof obj !== 'object' || obj === null) return false;
  const rec = obj as Record<string, unknown>;
  return typeof rec.source === 'string' && typeof rec.savedAt === 'string';
}

export class LocalStorageTapeStore implements TapeStore {
  private storage: Storage;

  constructor(storage: Storage = window.localStorage) {
    this.storage = storage;
  }

  save(name: string, entry: TapeEntry): void {
    const key = KEY_PREFIX + name;
    const json = JSON.stringify(entry);
    try {
      this.storage.setItem(key, json);
    } catch (e) {
      // Elk setItem-falen wordt behandeld als quota-vol (meestal is dat ook zo).
      throw new TapeQuotaError();
    }
  }

  load(name: string): TapeEntry {
    const key = KEY_PREFIX + name;
    const raw = this.storage.getItem(key);
    if (raw === null) throw new TapeMissingError(name);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new TapeCorruptError(`invalid JSON for ${name}`);
    }
    if (!validEntryShape(parsed)) {
      throw new TapeCorruptError(`invalid shape for ${name}`);
    }
    return parsed;
  }

  remove(name: string): void {
    this.storage.removeItem(KEY_PREFIX + name);
  }
}

/** In-memory stub voor tests; kan opt-in errors throwen. */
export class InMemoryTapeStore implements TapeStore {
  private entries = new Map<string, TapeEntry>();
  /** Zet op 'quota' om elke save te laten throwen. */
  throwOnSave: 'quota' | null = null;

  save(name: string, entry: TapeEntry): void {
    if (this.throwOnSave === 'quota') throw new TapeQuotaError();
    this.entries.set(name, entry);
  }

  load(name: string): TapeEntry {
    const e = this.entries.get(name);
    if (!e) throw new TapeMissingError(name);
    return e;
  }

  remove(name: string): void {
    this.entries.delete(name);
  }
}
