import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { makeInputReader } from '../../src/ui/input-reader';
import { trackReader } from '../helpers/input-reader-track';

const ISO = '2026-12-13T12:00:00.000Z';

function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

function screenText(screen: ScreenState, nRows = 15): string {
  return Array.from({ length: nRows }, (_, i) => rowText(screen, i))
    .join('\n')
    .replace(/\n+$/, '');
}

describe('input-reader.runReplLine (ADR-0009 optie B helper)', () => {
  let screen: ScreenState;
  let tapeStore: InMemoryTapeStore;

  beforeEach(() => {
    screen = new ScreenState();
    tapeStore = new InMemoryTapeStore();
  });
  afterEach(() => {
    // trackReader-afterEach sluit alle gestarte readers.
  });

  function newReader() {
    const lastProgramNameStore = new InMemoryLastProgramNameStore();
    const runtime = createRuntime({ tapeStore, clock: () => new Date(ISO), lastProgramNameStore });
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    const reader = makeInputReader({ screen, runtime, emitBootLine: true });
    trackReader(reader);
    reader.start();
    return { reader, runtime, lastProgramNameStore };
  }

  it('runReplLine echoed LOAD-regel + Ok bij succes', () => {
    tapeStore.save('DEMO', { source: '10 PRINT "A"', savedAt: ISO });
    const { reader, runtime } = newReader();
    reader.runReplLine('LOAD "CAS:DEMO"');
    const text = screenText(screen);
    expect(text).toContain('LOAD "CAS:DEMO"');
    // Ok verschijnt op aparte regel ná de LOAD-regel.
    expect(text).toMatch(/LOAD "CAS:DEMO"[\r\n]+Ok/);
    expect(runtime.program.sortedLines()).toEqual([10]);
  });

  it('runReplLine echoed err-regel + Ok bij Device I/O error', () => {
    const { reader } = newReader();
    reader.runReplLine('LOAD "CAS:NOPE"');
    const text = screenText(screen);
    expect(text).toContain('LOAD "CAS:NOPE"');
    expect(text).toContain('Device I/O error');
    // volgorde: LOAD → Device I/O error → Ok
    expect(text).toMatch(/LOAD "CAS:NOPE"[\s\S]*Device I\/O error[\s\S]*Ok/);
  });

  it('runReplLine werkt niet in run-mode', () => {
    const { reader } = newReader();
    reader.setMode('run');
    reader.runReplLine('LOAD "CAS:X"');
    // Niets extra op scherm: alleen de boot-regel.
    const text = screenText(screen);
    expect(text).not.toContain('LOAD');
  });
});
