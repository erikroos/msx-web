// Slice 12-0: reparaties die alleen via de echte toets-bedrading zichtbaar zijn.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeyBuffer } from '../../src/interpreter/key-buffer';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';
import { SpriteState } from '../../src/screen/sprite-state';
import { CompositeTapeStore } from '../../src/storage/composite-tape-store';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { mountLibraryPanel } from '../../src/ui/library-panel';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';
import { trackReader } from '../helpers/input-reader-track';
import { key, rowText, runLines, screenText, typeString } from '../helpers/terminal-keys';

let keyBuffer: KeyBuffer;
let term: Terminal;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `
    <div id="screen" data-mode="0" data-run="0"></div>
    <input id="zoek" />
  `;
  keyBuffer = new KeyBuffer();
  const screen = new ScreenState(new BitmapState(), new SpriteState());
  term = mountTerminal(document, { screen, keyBuffer });
  trackReader(term.reader);
});

const running = (): boolean => document.getElementById('screen')?.dataset.run === '1';

describe('INKEY$ via de toetslistener (AC-013.4/5)', () => {
  it('AC-013.4: Enter geeft 13; de Enter van RUN telt niet', async () => {
    runLines(['10 A$ = INKEY$', '20 IF A$ = "" THEN GOTO 10', '30 PRINT ASC(A$)']);
    await new Promise((r) => setTimeout(r, 20));
    expect(running()).toBe(true);
    key('Enter');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain(' 13'));
  });

  it('AC-013.4: een ongelezen toets van een vorige RUN telt niet', async () => {
    keyBuffer.push('z');
    runLines(['10 PRINT "[" + INKEY$ + "]"']);
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('[]'));
  });

  it('AC-013.5: toetsen die aan INPUT zijn besteed komen niet in de buffer', async () => {
    runLines(['10 INPUT A$', '20 PRINT "[" + INKEY$ + "]"']);
    await vi.waitFor(() => expect(term.reader.getMode()).toBe('input'));
    typeString('ab');
    key('Enter');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('[]'));
  });

  it('BR-28: typen in een formulierveld tijdens RUN vult de buffer niet', async () => {
    runLines(['10 A$ = INKEY$', '20 IF A$ = "" THEN GOTO 10', '30 PRINT "GOT " + A$']);
    const zoek = document.getElementById('zoek') as HTMLElement;
    zoek.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
    expect(running()).toBe(true);
    key('w');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('GOT w'));
  });
});

describe('REPL na SCREEN 2 (AC-012.9, BR-21)', () => {
  it('het beeld blijft staan tot een toets; daarna SCREEN 0 met Ok', async () => {
    runLines(['10 SCREEN 2', '20 PSET (10, 10), 15']);
    await vi.waitFor(() => expect(running()).toBe(false));
    expect(term.screen.mode).toBe(2);
    key('Shift', { shiftKey: true });
    expect(term.screen.mode).toBe(2);
    key('R');
    expect(term.screen.mode).toBe(0);
    expect(rowText(term.screen, 0)).toBe('Ok');
    expect(rowText(term.screen, 1)).toBe('R');
  });

  it('ook na SCREEN 2 in directe modus; Enter geeft alleen Ok', () => {
    typeString('SCREEN 2');
    key('Enter');
    expect(term.screen.mode).toBe(2);
    key('Enter');
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toBe('Ok');
  });

  it('plakken schakelt ook terug', () => {
    typeString('SCREEN 2');
    key('Enter');
    const ev = new Event('paste', { cancelable: true }) as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: { getData: () => 'LIST' } });
    window.dispatchEvent(ev);
    expect(term.screen.mode).toBe(0);
    expect(rowText(term.screen, 1)).toBe('LIST');
  });

  it('een paneelklik (runReplLine) schakelt ook terug', () => {
    typeString('SCREEN 2');
    key('Enter');
    term.reader.runReplLine('PRINT 1');
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toContain('PRINT 1\n 1\nOk');
  });
});

describe('melding na PRINT ; begint op een nieuwe regel (BR-7)', () => {
  it('AC-002.9: runtime-fout na PRINT "A";', async () => {
    runLines(['10 PRINT "A";', '20 PRINT 1/0']);
    await vi.waitFor(() => expect(running()).toBe(false));
    expect(screenText(term.screen)).toContain('\nA\nDivision by 0 in 20\nOk');
  });

  it('AC-002.9: fout in directe modus na PRINT "A";', () => {
    typeString('PRINT "A"; : PRINT 1/0');
    key('Enter');
    expect(screenText(term.screen)).toContain('\nA\nDivision by 0\nOk');
  });
});

describe('na INPUT draait het programma gewoon door (AC-004.8)', () => {
  const answer = async (): Promise<void> => {
    await vi.waitFor(() => expect(term.reader.getMode()).toBe('input'));
    typeString('1');
    key('Enter');
    await new Promise((r) => setTimeout(r, 20));
  };

  it('getypte toetsen verschijnen niet en Enter voert niets uit', async () => {
    runLines(['10 INPUT A', '20 GOTO 20']);
    await answer();
    const before = screenText(term.screen);
    typeString('NEW');
    key('Enter');
    expect(screenText(term.screen)).toBe(before);
    expect(term.runtime.program.sortedLines()).toEqual([10, 20]);
    expect(running()).toBe(true);
    key('Escape');
    await vi.waitFor(() => expect(running()).toBe(false));
  });

  it('een toets in SCREEN 2 laat het beeld staan', async () => {
    runLines(['10 INPUT A', '20 SCREEN 2', '30 GOTO 30']);
    await answer();
    key(' ');
    expect(term.screen.mode).toBe(2);
    key('Escape');
    await vi.waitFor(() => expect(running()).toBe(false));
  });
});

describe('na de code review', () => {
  it('AC-002.10: tab-kolom volgt de cursor na PRINT ;', async () => {
    runLines(['10 PRINT "ABCDEF";', '20 PRINT "X","Y"']);
    await vi.waitFor(() => expect(running()).toBe(false));
    expect(screenText(term.screen)).toContain('\nABCDEFX       Y\nOk');
  });

  it('AC-002.10: hetzelfde in directe modus', () => {
    typeString('PRINT "ABCDEF"; : PRINT "X","Y"');
    key('Enter');
    expect(screenText(term.screen)).toContain('\nABCDEFX       Y\nOk');
  });

  it('AC-012.10: een voorbeeld laden uit het paneel haalt SCREEN 0 terug', () => {
    document.body.insertAdjacentHTML('beforeend', '<aside id="library-panel"></aside>');
    const examples = new BuiltinExamplesSource();
    const panel = mountLibraryPanel(document, {
      tapeStore: new CompositeTapeStore(new InMemoryTapeStore(), examples),
      reader: term.reader,
      program: term.runtime.program,
      lastProgramNameStore: new InMemoryLastProgramNameStore(),
      examples,
      confirmFn: () => true,
    });
    typeString('SCREEN 2');
    key('Enter');
    (
      panel.el.querySelector(
        '.library-item[data-name="HELLO"][data-kind="example"] .library-load',
      ) as HTMLButtonElement
    ).click();
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toBe('Ok');
  });

  it('AC-012.11: een herhalende toets laat het beeld staan', async () => {
    runLines(['10 SCREEN 2']);
    await vi.waitFor(() => expect(running()).toBe(false));
    key(' ', { repeat: true });
    key('Enter', { repeat: true });
    expect(term.screen.mode).toBe(2);
    key(' ');
    expect(term.screen.mode).toBe(0);
  });

  it('plakken in een formulierveld komt niet op het BASIC-scherm', () => {
    const before = screenText(term.screen);
    const ev = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(ev, 'clipboardData', { value: { getData: () => 'RACE' } });
    (document.getElementById('zoek') as HTMLElement).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(screenText(term.screen)).toBe(before);
  });
});
