import { afterEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { CompositeTapeStore } from '../../src/storage/composite-tape-store';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { type LibraryPanel, mountLibraryPanel } from '../../src/ui/library-panel';
import { trackReader } from '../helpers/input-reader-track';

const ISO = '2026-12-14T12:00:00.000Z';

function setupDOM(): void {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="application" aria-label="MSX-scherm" data-mode="0" data-run="0"></div>
    </main>
    <aside id="library-panel" aria-label="Datarecorder"></aside>
  `;
}

function makeHarness() {
  setupDOM();
  const inner = new InMemoryTapeStore();
  const examples = new BuiltinExamplesSource();
  const tapeStore = new CompositeTapeStore(inner, examples);
  const lastProgramNameStore = new InMemoryLastProgramNameStore();
  const screen = new ScreenState();
  const runtime = createRuntime({ tapeStore, clock: () => new Date(ISO), lastProgramNameStore });
  const reader = makeInputReader({ screen, runtime, emitBootLine: false });
  trackReader(reader);
  reader.start();
  const panel = mountLibraryPanel(document, {
    tapeStore,
    reader,
    program: runtime.program,
    lastProgramNameStore,
    examples,
    confirmFn: () => true,
  });
  return { panel, inner, tapeStore };
}

function typeInSearch(panel: LibraryPanel, text: string): void {
  const input = panel.el.querySelector('.library-search') as HTMLInputElement;
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function visibleNames(panel: LibraryPanel): string[] {
  return Array.from(panel.el.querySelectorAll('.library-item')).map(
    (li) => (li as HTMLElement).dataset.name as string,
  );
}

describe('library-panel zoekveld (slice 7 / US-011)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('AC-011.3: "he" filtert case-insensitief → alleen HELLO zichtbaar', () => {
    const { panel } = makeHarness();
    typeInSearch(panel, 'he');
    expect(visibleNames(panel)).toEqual(['HELLO']);
  });

  it('AC-011.3: HOOFDLETTERS in query → nog steeds HELLO (BR-17)', () => {
    const { panel } = makeHarness();
    typeInSearch(panel, 'HE');
    expect(visibleNames(panel)).toEqual(['HELLO']);
  });

  it('AC-011-edge-b: leeg zoekveld → alles zichtbaar', () => {
    const { panel } = makeHarness();
    typeInSearch(panel, 'count');
    typeInSearch(panel, '');
    expect(visibleNames(panel).sort()).toEqual([
      'BOUNCE',
      'CAVIA',
      'COUNT',
      'GUESS',
      'HELLO',
      'MSXGPT',
      'RACE',
    ]);
  });

  it('Edge US-011d: query matcht alleen mine → "Voorbeelden"-sectie weg', () => {
    const { panel, inner } = makeHarness();
    inner.save('MYPROG', { source: '10 PRINT 1', savedAt: ISO });
    panel.refresh();
    typeInSearch(panel, 'myprog');
    expect(panel.el.querySelector('.library-section-example')).toBeNull();
    expect(panel.el.querySelector('.library-section-mine')).not.toBeNull();
  });

  it('Edge US-011e: query matcht niets → "Geen listings gevonden."', () => {
    const { panel } = makeHarness();
    typeInSearch(panel, 'xyzzy');
    expect(panel.el.querySelector('.library-empty')?.textContent).toBe('Geen listings gevonden.');
  });

  it('Wis-knop: standaard verborgen; na typen zichtbaar; klik wist + focust', () => {
    const { panel } = makeHarness();
    const clearBtn = panel.el.querySelector('.library-search-clear') as HTMLButtonElement;
    expect(clearBtn.hidden).toBe(true);
    typeInSearch(panel, 'he');
    expect(clearBtn.hidden).toBe(false);
    clearBtn.click();
    const input = panel.el.querySelector('.library-search') as HTMLInputElement;
    expect(input.value).toBe('');
    expect(clearBtn.hidden).toBe(true);
    expect(visibleNames(panel).sort()).toEqual([
      'BOUNCE',
      'CAVIA',
      'COUNT',
      'GUESS',
      'HELLO',
      'MSXGPT',
      'RACE',
    ]);
    expect(document.activeElement).toBe(input);
  });

  it('B4: zoekterm overleeft refresh (na save) + lijst nog gefilterd', () => {
    const { panel, inner } = makeHarness();
    typeInSearch(panel, 'he');
    expect(visibleNames(panel)).toEqual(['HELLO']);
    // Trigger refresh via save (subscribe)
    inner.save('UNRELATED', { source: '10 PRINT 1', savedAt: ISO });
    // Zoekveld-value nog steeds 'he'
    const input = panel.el.querySelector('.library-search') as HTMLInputElement;
    expect(input.value).toBe('he');
    // Lijst nog gefilterd: alleen HELLO (UNRELATED matcht niet)
    expect(visibleNames(panel)).toEqual(['HELLO']);
  });
});
