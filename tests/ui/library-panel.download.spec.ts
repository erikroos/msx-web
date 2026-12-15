import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { mountLibraryPanel } from '../../src/ui/library-panel';
import { trackReader } from '../helpers/input-reader-track';

const ISO = '2026-12-13T12:00:00.000Z';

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
  const tapeStore = new InMemoryTapeStore();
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
  });
  return { tapeStore, lastProgramNameStore, panel, runtime };
}

describe('library-panel download .BAS (slice 6c)', () => {
  // vi.spyOn generics zijn vervelend over Storage/Blob-signaturen; `any` houdt 't simpel.
  // biome-ignore lint/suspicious/noExplicitAny: test-harness
  let createSpy: any;
  // biome-ignore lint/suspicious/noExplicitAny: test-harness
  let revokeSpy: any;
  // biome-ignore lint/suspicious/noExplicitAny: test-harness
  let clickSpy: any;
  /** Vangt de content die aan `new Blob(parts, ...)` werd meegegeven. */
  const capturedBlobContents: string[] = [];
  let originalBlob: typeof Blob;

  beforeEach(() => {
    capturedBlobContents.length = 0;
    originalBlob = globalThis.Blob;
    // Blob-replacement die de source-string bewaart (jsdom's Blob mist .text()/.arrayBuffer()).
    class CapturingBlob {
      content: string;
      type: string;
      constructor(parts: Array<string | ArrayBuffer>, options?: { type?: string }) {
        this.content = parts
          .map((p) => (typeof p === 'string' ? p : new TextDecoder().decode(p)))
          .join('');
        this.type = options?.type ?? '';
        capturedBlobContents.push(this.content);
      }
    }
    (globalThis as unknown as { Blob: unknown }).Blob = CapturingBlob;

    const u = URL as unknown as {
      createObjectURL?: (b: Blob) => string;
      revokeObjectURL?: (url: string) => void;
    };
    if (typeof u.createObjectURL !== 'function') u.createObjectURL = () => 'blob:mock';
    if (typeof u.revokeObjectURL !== 'function') u.revokeObjectURL = () => {};
    createSpy = vi.spyOn(URL, 'createObjectURL');
    revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    createSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();
    globalThis.Blob = originalBlob;
    document.body.innerHTML = '';
  });

  it('AC-009.2: Blob-inhoud = programToSource + "\\n"; filename = <naam>.BAS', async () => {
    const { panel, runtime, lastProgramNameStore } = makeHarness();
    runtime.run('10 PRINT "A"');
    runtime.run('20 PRINT "B"');
    lastProgramNameStore.set('FOO');
    const btn = panel.el.querySelector('.library-download-btn') as HTMLButtonElement;
    btn.click();

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(capturedBlobContents[0]).toBe('10 PRINT "A"\n20 PRINT "B"\n');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('FOO.BAS');
  });

  it('AC-download-filename-untitled: zonder lastProgramName → UNTITLED.BAS', () => {
    const { panel, runtime } = makeHarness();
    runtime.run('10 PRINT "X"');
    const btn = panel.el.querySelector('.library-download-btn') as HTMLButtonElement;
    btn.click();
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('UNTITLED.BAS');
  });

  it('AC-download-empty-click: leeg programma → feedback + geen download', () => {
    const { panel } = makeHarness();
    const btn = panel.el.querySelector('.library-download-btn') as HTMLButtonElement;
    btn.click();
    expect(createSpy).not.toHaveBeenCalled();
    expect(clickSpy).not.toHaveBeenCalled();
    const feedback = panel.el.querySelector('.library-upload-feedback');
    expect(feedback?.textContent).toBe('Programma is leeg, niks te downloaden.');
    expect(feedback?.classList.contains('library-upload-feedback-error')).toBe(false);
  });
});
