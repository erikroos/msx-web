import { afterEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { CompositeTapeStore } from '../../src/storage/composite-tape-store';
import {
  BuiltinExamplesSource,
  type ExampleProgram,
  type ExampleProgramsSource,
} from '../../src/storage/examples-source';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { mountLibraryPanel } from '../../src/ui/library-panel';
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

function makeHarness(exampleEntries?: ExampleProgram[]) {
  setupDOM();
  const inner = new InMemoryTapeStore();
  const examples: ExampleProgramsSource =
    exampleEntries !== undefined
      ? {
          list: () => [...exampleEntries],
          get: (n) => exampleEntries.find((e) => e.name === n.toUpperCase()) ?? null,
        }
      : new BuiltinExamplesSource();
  const tapeStore = new CompositeTapeStore(inner, examples);
  const lastProgramNameStore = new InMemoryLastProgramNameStore();
  const screen = new ScreenState();
  const runtime = createRuntime({ tapeStore, clock: () => new Date(ISO), lastProgramNameStore });
  runtime.onOutput((text, _kind, continuation) => {
    screen.writeString(text);
    if (!continuation) screen.writeString('\r\n');
  });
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
  return { panel, runtime, inner, lastProgramNameStore };
}

describe('library-panel voorbeeld-listings (slice 7 / US-011)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('AC-011.1: rendert 3 voorbeelden onder "Voorbeelden"-kopje', () => {
    const { panel } = makeHarness();
    const sections = panel.el.querySelectorAll('.library-section-example h3');
    expect(sections).toHaveLength(1);
    expect(sections[0]?.textContent).toBe('Voorbeelden');
    const items = panel.el.querySelectorAll('.library-section-example .library-item');
    expect(items.length).toBeGreaterThanOrEqual(3);
    const names = Array.from(items).map((li) => (li as HTMLElement).dataset.name);
    expect(names).toContain('HELLO');
    expect(names).toContain('COUNT');
    expect(names).toContain('GUESS');
  });

  it('AC-011.5: metadata altijd zichtbaar als subregel', () => {
    const { panel } = makeHarness();
    const hello = panel.el.querySelector(
      '.library-section-example .library-item[data-name="HELLO"]',
    );
    const meta = hello?.querySelector('.library-example-meta');
    expect(meta?.textContent).toBe('eigen werk · public domain');
  });

  it('AC-011.2: klik op voorbeeld-HELLO → runtime.program bevat HELLO-inhoud + lastProgramName="HELLO" + feedback-regel', () => {
    const { panel, runtime, lastProgramNameStore } = makeHarness();
    const btn = panel.el.querySelector(
      '.library-section-example .library-item[data-name="HELLO"] .library-load',
    ) as HTMLButtonElement;
    btn.click();
    expect(runtime.program.sortedLines()).toEqual([10]);
    expect(lastProgramNameStore.get()).toBe('HELLO');
    const feedback = panel.el.querySelector('.library-upload-feedback');
    expect(feedback?.textContent).toBe('HELLO geladen.');
  });

  it('AC-011.4: delete-knop op voorbeeld → feedback-regel, voorbeeld blijft', () => {
    const { panel } = makeHarness();
    const delBtn = panel.el.querySelector(
      '.library-section-example .library-item[data-name="HELLO"] .library-delete',
    ) as HTMLButtonElement;
    delBtn.click();
    const feedback = panel.el.querySelector('.library-upload-feedback');
    expect(feedback?.textContent).toBe('Voorbeeld-listings kun je niet verwijderen.');
    // Voorbeeld nog aanwezig
    expect(
      panel.el.querySelector('.library-section-example .library-item[data-name="HELLO"]'),
    ).not.toBeNull();
  });

  it('AC-011-edge-c: zonder voorbeelden-entries → geen "Voorbeelden"-sectie', () => {
    const { panel } = makeHarness([]);
    expect(panel.el.querySelector('.library-section-example')).toBeNull();
  });
});

describe('library-panel name-conflict HELLO (B1+B2 / AC-011-edge-a / B6 end-to-end)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function makeConflictHarness() {
    const h = makeHarness();
    // Bewaarde HELLO met andere inhoud
    h.inner.save('HELLO', { source: '10 PRINT "FROM MINE"\n20 PRINT 42', savedAt: ISO });
    h.panel.refresh();
    return h;
  }

  it('toont beide rijen (voorbeeld + bewaarde) voor HELLO', () => {
    const { panel } = makeConflictHarness();
    const helloRows = panel.el.querySelectorAll('.library-item[data-name="HELLO"]');
    expect(helloRows).toHaveLength(2);
    const kinds = Array.from(helloRows)
      .map((r) => (r as HTMLElement).dataset.kind)
      .sort();
    expect(kinds).toEqual(['example', 'mine']);
  });

  it('klik op bewaarde-HELLO → runtime.program krijgt BEWAARDE inhoud (2 regels)', () => {
    const { panel, runtime } = makeConflictHarness();
    const btn = panel.el.querySelector(
      '.library-item[data-name="HELLO"][data-kind="mine"] .library-load',
    ) as HTMLButtonElement;
    btn.click();
    expect(runtime.program.sortedLines()).toEqual([10, 20]);
  });

  it('klik op voorbeeld-HELLO → runtime.program krijgt VOORBEELD inhoud (1 regel), bypassing composite', () => {
    const { panel, runtime } = makeConflictHarness();
    const btn = panel.el.querySelector(
      '.library-item[data-name="HELLO"][data-kind="example"] .library-load',
    ) as HTMLButtonElement;
    btn.click();
    expect(runtime.program.sortedLines()).toEqual([10]);
  });

  it('delete op bewaarde-HELLO → bewaarde weg; voorbeeld-HELLO blijft', () => {
    const { panel, inner } = makeConflictHarness();
    const delBtn = panel.el.querySelector(
      '.library-item[data-name="HELLO"][data-kind="mine"] .library-delete',
    ) as HTMLButtonElement;
    delBtn.click();
    expect(() => inner.load('HELLO')).toThrow();
    // Voorbeeld blijft via composite.list()
    expect(
      panel.el.querySelector('.library-item[data-name="HELLO"][data-kind="example"]'),
    ).not.toBeNull();
  });

  it('delete op voorbeeld-HELLO → feedback-weigering; bewaarde blijft intact', () => {
    const { panel, inner } = makeConflictHarness();
    const delBtn = panel.el.querySelector(
      '.library-item[data-name="HELLO"][data-kind="example"] .library-delete',
    ) as HTMLButtonElement;
    delBtn.click();
    const feedback = panel.el.querySelector('.library-upload-feedback');
    expect(feedback?.textContent).toBe('Voorbeeld-listings kun je niet verwijderen.');
    expect(inner.load('HELLO').source).toContain('FROM MINE');
  });
});
