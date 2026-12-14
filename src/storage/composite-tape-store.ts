// Composite tape-store (slice 7 / ADR-0010). Combineert een R/W TapeStore
// (bewaarde listings) met een R/O ExampleProgramsSource (voorbeeld-listings).
//
// Regels:
// - load(name): bewaarde wint over voorbeeld (gebruiker-voorkeur).
// - save/remove: alleen naar R/W-store.
// - list(): concat, voorbeelden gemarkeerd met isExample=true. Als een naam
//   zowel in R/W als examples zit, verschijnen beide items — het panel toont
//   ze in aparte secties.
// - subscribe(): doorgegeven aan R/W-store (examples muteren niet).

import type { ExampleProgramsSource } from './examples-source';
import { type TapeEntry, type TapeEntryMeta, TapeMissingError, type TapeStore } from './tape-store';

const EXAMPLE_SAVED_AT = '';

function metaFromExampleName(name: string, source: string): TapeEntryMeta {
  return {
    name,
    savedAt: EXAMPLE_SAVED_AT,
    size: new Blob([source]).size,
    corrupt: false,
    isExample: true,
  };
}

export class CompositeTapeStore implements TapeStore {
  constructor(
    private readonly inner: TapeStore,
    private readonly examples: ExampleProgramsSource,
  ) {}

  save(name: string, entry: TapeEntry): void {
    this.inner.save(name, entry);
  }

  load(name: string): TapeEntry {
    try {
      return this.inner.load(name);
    } catch (e) {
      if (!(e instanceof TapeMissingError)) throw e;
      const ex = this.examples.get(name);
      if (ex === null) throw e;
      return { source: ex.source, savedAt: EXAMPLE_SAVED_AT };
    }
  }

  remove(name: string): void {
    this.inner.remove(name);
  }

  list(): TapeEntryMeta[] {
    const mine = this.inner.list();
    const examples = this.examples.list().map((e) => metaFromExampleName(e.name, e.source));
    return [...mine, ...examples];
  }

  subscribe(listener: () => void): () => void {
    return this.inner.subscribe(listener);
  }
}
