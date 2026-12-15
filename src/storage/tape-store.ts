// TapeStore — persistency-adapter voor de virtuele cassette (ADR-0008).
// Interface houdt interpreter DOM-vrij; LocalStorageTapeStore wrapt
// window.localStorage; InMemoryTapeStore is voor tests.

export interface TapeEntry {
  /** BASIC-source: regels gescheiden door `\n`, geen trailing `\n` */
  source: string;
  /** ISO 8601 UTC-tijdstempel */
  savedAt: string;
}

/**
 * Lichtgewicht meta-info per entry, voor het datarecorderpaneel.
 * `size` is UTF-8-bytes van `source`; bij corrupte entries 0.
 */
export interface TapeEntryMeta {
  name: string;
  savedAt: string;
  size: number;
  corrupt: boolean;
  /**
   * Slice 7 / ADR-0010: markeert een read-only voorbeeld-listing afkomstig uit
   * een ExampleProgramsSource (via CompositeTapeStore). Oude consumers mogen
   * dit veld negeren (optioneel). Default false.
   */
  isExample?: boolean;
}

export interface TapeStore {
  save(name: string, entry: TapeEntry): void;
  load(name: string): TapeEntry;
  remove(name: string): void;
  list(): TapeEntryMeta[];
  subscribe(listener: () => void): () => void;
}

export function getSize(entry: TapeEntry): number {
  return new Blob([entry.source]).size;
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
  private listeners = new Set<() => void>();

  constructor(storage: Storage = window.localStorage) {
    this.storage = storage;
  }

  save(name: string, entry: TapeEntry): void {
    const key = KEY_PREFIX + name;
    const json = JSON.stringify(entry);
    try {
      this.storage.setItem(key, json);
    } catch (_e) {
      throw new TapeQuotaError();
    }
    this.notify();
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
    this.notify();
  }

  list(): TapeEntryMeta[] {
    const metas: TapeEntryMeta[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (key === null || !key.startsWith(KEY_PREFIX)) continue;
      const name = key.slice(KEY_PREFIX.length);
      const raw = this.storage.getItem(key);
      // Tolerant pad: niet via load(), zodat corrupte entries wél in de lijst komen.
      if (raw === null) continue;
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!validEntryShape(parsed)) {
          metas.push({ name, savedAt: '', size: 0, corrupt: true });
        } else {
          metas.push({
            name,
            savedAt: parsed.savedAt,
            size: getSize(parsed),
            corrupt: false,
          });
        }
      } catch {
        metas.push({ name, savedAt: '', size: 0, corrupt: true });
      }
    }
    metas.sort((a, b) => a.name.localeCompare(b.name));
    return metas;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }
}

/** In-memory stub voor tests; kan opt-in errors throwen. */
export class InMemoryTapeStore implements TapeStore {
  private entries = new Map<string, TapeEntry>();
  /** Keys van entries die bij list() als corrupt moeten verschijnen. */
  readonly corruptEntries = new Set<string>();
  private listeners = new Set<() => void>();
  /** Zet op 'quota' om elke save te laten throwen. */
  throwOnSave: 'quota' | null = null;

  save(name: string, entry: TapeEntry): void {
    if (this.throwOnSave === 'quota') throw new TapeQuotaError();
    this.entries.set(name, entry);
    this.notify();
  }

  load(name: string): TapeEntry {
    if (this.corruptEntries.has(name)) throw new TapeCorruptError(`corrupt: ${name}`);
    const e = this.entries.get(name);
    if (!e) throw new TapeMissingError(name);
    return e;
  }

  remove(name: string): void {
    const had = this.entries.delete(name);
    this.corruptEntries.delete(name);
    if (had) this.notify();
  }

  list(): TapeEntryMeta[] {
    const metas: TapeEntryMeta[] = [];
    const seen = new Set<string>();
    for (const [name, entry] of this.entries) {
      if (this.corruptEntries.has(name)) {
        metas.push({ name, savedAt: '', size: 0, corrupt: true });
      } else {
        metas.push({ name, savedAt: entry.savedAt, size: getSize(entry), corrupt: false });
      }
      seen.add(name);
    }
    // Corrupte entries die GEEN echte entry hebben (test-seed) komen ook in de lijst.
    for (const name of this.corruptEntries) {
      if (seen.has(name)) continue;
      metas.push({ name, savedAt: '', size: 0, corrupt: true });
    }
    metas.sort((a, b) => a.name.localeCompare(b.name));
    return metas;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }
}
