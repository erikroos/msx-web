import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { type LibraryPanel, mountLibraryPanel } from '../../src/ui/library-panel';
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
  return { panel, runtime };
}

/** Minimal File-stub met .size en .text(); jsdom's File mist .text(). */
function makeFile(name: string, content: string | Uint8Array): File {
  const bytes =
    typeof content === 'string' ? new TextEncoder().encode(content) : (content as Uint8Array);
  const text = typeof content === 'string' ? content : new TextDecoder().decode(bytes);
  return {
    name,
    size: bytes.byteLength,
    type: 'text/plain',
    text: async () => text,
  } as unknown as File;
}

/** Simuleer file-upload: zet files op input + dispatch change; wacht tot promise settled. */
async function uploadFile(panel: LibraryPanel, name: string, content: string | Uint8Array) {
  const input = panel.el.querySelector('.library-file-input') as HTMLInputElement;
  const file = makeFile(name, content);
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  // Wacht twee macrotask-cycles zodat `await file.text()` + state-update settlen.
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

function feedbackText(panel: LibraryPanel): string {
  return panel.el.querySelector('.library-upload-feedback')?.textContent ?? '';
}

function isFeedbackError(panel: LibraryPanel): boolean {
  return (
    panel.el
      .querySelector('.library-upload-feedback')
      ?.classList.contains('library-upload-feedback-error') ?? false
  );
}

describe('library-panel upload .BAS (slice 6c)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('AC-009.1: happy path → programma geladen, LIST toont beide regels', async () => {
    const { panel, runtime } = makeHarness();
    await uploadFile(panel, 'DEMO.BAS', '10 PRINT "A"\n20 PRINT "B"\n');
    expect(runtime.program.sortedLines()).toEqual([10, 20]);
    expect(feedbackText(panel)).toBe('');
  });

  it('AC-009.3: bestand > 64 KB → fout + programma ongewijzigd', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    const big = new Uint8Array(65_537); // 65537 bytes > 65536
    await uploadFile(panel, 'BIG.BAS', big);
    expect(feedbackText(panel)).toBe('Bestand te groot (maximaal 64 KB).');
    expect(isFeedbackError(panel)).toBe(true);
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('AC-009.4: regel > 255 tekens → fout met juiste N + programma ongewijzigd', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    const long = `10 PRINT "${'A'.repeat(260)}"`;
    // 2 lege regels vooraan → N=3
    await uploadFile(panel, 'BAD.BAS', `\n\n${long}\n`);
    expect(feedbackText(panel)).toBe('Regel 3: te lang (maximaal 255 tekens). Niets geladen.');
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('AC-009.5: leeg bestand → feedback + programma onaangeroerd', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    await uploadFile(panel, 'EMPTY.BAS', '');
    expect(feedbackText(panel)).toBe('Bestand bevat geen BASIC-regels.');
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('AC-009.5: whitespace-only bestand → feedback + programma onaangeroerd', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    await uploadFile(panel, 'WS.BAS', '\n\n   \n\t\n');
    expect(feedbackText(panel)).toBe('Bestand bevat geen BASIC-regels.');
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('AC-upload-no-line-number: regel zonder nummer → fout', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    await uploadFile(panel, 'X.BAS', 'PRINT "hi"\n');
    expect(feedbackText(panel)).toBe('Regel 1: ontbreekt regelnummer. Niets geladen.');
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('AC-upload-syntax-error: regel met digit-start maar kaduuk → syntax error', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    await uploadFile(panel, 'X.BAS', '10 @@@@\n');
    expect(feedbackText(panel)).toBe('Regel 1: syntax error. Niets geladen.');
    expect(runtime.program.sortedLines()).toEqual([5]);
  });

  it('Edge US-009e: dubbel regelnummer → laatste wint, ok', async () => {
    const { panel, runtime } = makeHarness();
    await uploadFile(panel, 'X.BAS', '10 PRINT "A"\n10 PRINT "B"\n');
    expect(runtime.program.sortedLines()).toEqual([10]);
    expect(feedbackText(panel)).toBe('');
  });

  it('Edge US-009h: feedback wist bij volgende upload-click', async () => {
    const { panel, runtime } = makeHarness();
    runtime.run('5 PRINT "intact"');
    await uploadFile(panel, 'X.BAS', 'PRINT "hi"\n');
    expect(feedbackText(panel)).toContain('ontbreekt regelnummer');
    // Nieuwe upload-knop-klik moet feedback wissen vóór de picker opengaat.
    (panel.el.querySelector('.library-upload-btn') as HTMLButtonElement).click();
    expect(feedbackText(panel)).toBe('');
  });

  it('Edge US-009i: input.value wordt gereset na verwerking', async () => {
    const { panel } = makeHarness();
    const input = panel.el.querySelector('.library-file-input') as HTMLInputElement;
    await uploadFile(panel, 'X.BAS', '10 PRINT "A"\n');
    expect(input.value).toBe('');
  });

  it('CRLF-bestand → zelfde als LF', async () => {
    const { panel, runtime } = makeHarness();
    await uploadFile(panel, 'X.BAS', '10 PRINT "A"\r\n20 PRINT "B"\r\n');
    expect(runtime.program.sortedLines()).toEqual([10, 20]);
  });
});
