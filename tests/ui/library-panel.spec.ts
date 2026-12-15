import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { type LibraryPanel, mountLibraryPanel } from '../../src/ui/library-panel';
import { trackReader } from '../helpers/input-reader-track';

const ISO1 = '2026-12-13T12:00:00.000Z';
const ISO2 = '2026-12-13T13:00:00.000Z';

function setupDOM(): void {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="application" aria-label="MSX-scherm" data-mode="0" data-run="0"></div>
    </main>
    <aside id="library-panel" aria-label="Datarecorder"></aside>
  `;
}

function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

function screenText(screen: ScreenState, n = 15): string {
  return Array.from({ length: n }, (_, i) => rowText(screen, i)).join('\n');
}

function makeHarness(opts?: { confirmFn?: (msg: string) => boolean }): {
  tapeStore: InMemoryTapeStore;
  panel: LibraryPanel;
  screen: ScreenState;
  runtime: ReturnType<typeof createRuntime>;
} {
  setupDOM();
  const tapeStore = new InMemoryTapeStore();
  const lastProgramNameStore = new InMemoryLastProgramNameStore();
  const screen = new ScreenState();
  const runtime = createRuntime({ tapeStore, clock: () => new Date(ISO1), lastProgramNameStore });
  runtime.onOutput((text, _kind, continuation) => {
    screen.writeString(text);
    if (!continuation) screen.writeString('\r\n');
  });
  const reader = makeInputReader({ screen, runtime, emitBootLine: true });
  trackReader(reader);
  reader.start();
  const panel = mountLibraryPanel(document, {
    tapeStore,
    reader,
    program: runtime.program,
    lastProgramNameStore,
    ...(opts?.confirmFn ? { confirmFn: opts.confirmFn } : {}),
  });
  return { tapeStore, panel, screen, runtime };
}

describe('LibraryPanel — basis rendering', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('lege store → "Datarecorder leeg"', () => {
    const { panel } = makeHarness();
    expect(panel.el.textContent).toContain('Datarecorder');
    expect(panel.el.textContent).toContain('Datarecorder leeg');
  });

  it('één entry → naam + datum + grootte (AC-008.1)', () => {
    const { tapeStore, panel } = makeHarness();
    tapeStore.save('DEMO', { source: '10 PRINT "A"', savedAt: ISO1 });
    // save triggert subscribe → auto-refresh
    expect(panel.el.querySelector('.library-name')?.textContent).toBe('DEMO');
    expect(panel.el.querySelector('.library-size')?.textContent).toBe('12 B');
    const date = panel.el.querySelector('.library-date')?.textContent ?? '';
    expect(date).toMatch(/\d{2}-\d{2}-\d{4}/);
  });

  it('meerdere entries → alfabetische volgorde', () => {
    const { tapeStore, panel } = makeHarness();
    tapeStore.save('ZZZ', { source: 'a', savedAt: ISO1 });
    tapeStore.save('AAA', { source: 'b', savedAt: ISO2 });
    tapeStore.save('MMM', { source: 'c', savedAt: ISO1 });
    const names = Array.from(panel.el.querySelectorAll('.library-name')).map(
      (el) => el.textContent,
    );
    expect(names).toEqual(['AAA', 'MMM', 'ZZZ']);
  });
});

describe('LibraryPanel — subscribe/refresh (AC-subscribe-save)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('SAVE via runtime triggert refresh zonder user-actie', () => {
    const { runtime, panel } = makeHarness();
    expect(panel.el.textContent).toContain('Datarecorder leeg');
    runtime.run('10 PRINT "A"');
    runtime.run('SAVE "CAS:DEMO"');
    expect(panel.el.querySelector('.library-name')?.textContent).toBe('DEMO');
  });

  it('REMOVE via tapeStore triggert refresh', () => {
    const { tapeStore, panel } = makeHarness();
    tapeStore.save('X', { source: 'a', savedAt: ISO1 });
    expect(panel.el.querySelector('.library-item')).not.toBeNull();
    tapeStore.remove('X');
    expect(panel.el.querySelector('.library-item')).toBeNull();
  });
});

describe('LibraryPanel — AC-008.2 klik laadt', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('klik op entry laadt programma én echoed LOAD + Ok op scherm', () => {
    const { tapeStore, panel, runtime, screen } = makeHarness();
    tapeStore.save('DEMO', { source: '10 PRINT "A"', savedAt: ISO1 });
    (panel.el.querySelector('.library-load') as HTMLButtonElement).click();
    expect(runtime.program.sortedLines()).toEqual([10]);
    const text = screenText(screen);
    expect(text).toContain('LOAD "CAS:DEMO"');
    expect(text).toContain('Ok');
  });

  it('klik op entry die net is verwijderd (race) → Device I/O error', () => {
    const { tapeStore, panel, screen, runtime } = makeHarness();
    tapeStore.save('DEMO', { source: '10 PRINT "A"', savedAt: ISO1 });
    // Simulate: entry verdwijnt uit store tussen render en klik (we doen 't zelf)
    tapeStore.corruptEntries.add('DEMO'); // laat load throwen
    (panel.el.querySelector('.library-load') as HTMLButtonElement).click();
    const text = screenText(screen);
    expect(text).toContain('Device I/O error');
    expect(runtime.program.sortedLines()).toEqual([]);
  });
});

describe('LibraryPanel — AC-008.3 delete', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('delete + confirm=true → entry weg uit store én paneel', () => {
    const confirmFn = vi.fn().mockReturnValue(true);
    const { tapeStore, panel } = makeHarness({ confirmFn });
    tapeStore.save('DEMO', { source: 'a', savedAt: ISO1 });
    (panel.el.querySelector('.library-delete') as HTMLButtonElement).click();
    expect(confirmFn).toHaveBeenCalledWith(expect.stringContaining('DEMO'));
    expect(tapeStore.list()).toEqual([]);
    expect(panel.el.textContent).toContain('Datarecorder leeg');
  });

  it('delete + confirm=false → niks gebeurt', () => {
    const confirmFn = vi.fn().mockReturnValue(false);
    const { tapeStore, panel } = makeHarness({ confirmFn });
    tapeStore.save('DEMO', { source: 'a', savedAt: ISO1 });
    (panel.el.querySelector('.library-delete') as HTMLButtonElement).click();
    expect(tapeStore.list()).toHaveLength(1);
    expect(panel.el.querySelector('.library-name')?.textContent).toBe('DEMO');
  });
});

describe('LibraryPanel — AC-list-corrupt', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('corrupte entry → paneel toont warn + grootte "?"; klik → Device I/O error', () => {
    const { tapeStore, panel, screen } = makeHarness();
    tapeStore.corruptEntries.add('BAD');
    panel.refresh();
    const item = panel.el.querySelector('.library-item-corrupt');
    expect(item).not.toBeNull();
    expect(item?.querySelector('.library-size')?.textContent).toBe('?');
    expect(item?.querySelector('.library-warn')).not.toBeNull();
    (item?.querySelector('.library-load') as HTMLButtonElement).click();
    expect(screenText(screen)).toContain('Device I/O error');
  });
});
