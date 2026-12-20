// US-018 via de app: INPUT, het paneel en SCREEN 2.
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
import { key, runLines, screenText, typeString } from '../helpers/terminal-keys';

let term: Terminal;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `
    <div id="screen" data-mode="0" data-run="0"></div>
    <aside id="library-panel"></aside>
  `;
  const screen = new ScreenState(new BitmapState(), new SpriteState());
  term = mountTerminal(document, { screen });
  trackReader(term.reader);
});

const running = (): boolean => document.getElementById('screen')?.dataset.run === '1';
const stopped = () => vi.waitFor(() => expect(running()).toBe(false));
const waitingForInput = () => vi.waitFor(() => expect(term.reader.getMode()).toBe('input'));
const enterLine = (line: string): void => {
  typeString(line);
  key('Enter');
};

describe('INPUT onderbreken', () => {
  it('AC-018.6: Break op een nieuwe regel; CONT vraagt opnieuw', async () => {
    runLines(['10 INPUT A', '20 PRINT A']);
    await waitingForInput();
    key('Escape');
    await stopped();
    expect(screenText(term.screen)).toContain('RUN\n?\nBreak in 10\nOk');
    enterLine('CONT');
    await waitingForInput();
    enterLine('7');
    await stopped();
    expect(screenText(term.screen)).toContain('CONT\n? 7\n 7\nOk');
  });

  it('AC-018.17: INPUT in een IF-tak', async () => {
    runLines(['10 IF 1 = 1 THEN INPUT A : PRINT A']);
    await waitingForInput();
    key('Escape');
    await stopped();
    enterLine('CONT');
    await waitingForInput();
    enterLine('7');
    await stopped();
    expect(screenText(term.screen)).toContain('CONT\n? 7\n 7\nOk');
  });

  it('AC-018.15: laden uit het paneel tijdens INPUT → CONT kan niet', async () => {
    const examples = new BuiltinExamplesSource();
    const panel = mountLibraryPanel(document, {
      tapeStore: new CompositeTapeStore(new InMemoryTapeStore(), examples),
      reader: term.reader,
      program: term.runtime.program,
      lastProgramNameStore: new InMemoryLastProgramNameStore(),
      examples,
      confirmFn: () => true,
    });
    runLines(['10 INPUT A']);
    await waitingForInput();
    const load = panel.el.querySelector(
      '.library-item[data-name="HELLO"][data-kind="example"] .library-load',
    ) as HTMLButtonElement;
    const versionBefore = term.runtime.program.version;
    load.click();
    expect(term.runtime.program.version).toBeGreaterThan(versionBefore);
    key('Escape');
    await stopped();
    enterLine('CONT');
    expect(screenText(term.screen)).toContain("CONT\nCan't continue\nOk");
  });
});

describe('melding vanuit SCREEN 2 (BR-13, AC-018.13)', () => {
  it.each([
    ['STOP', '20 STOP', 'Break in 20'],
    ['runtime-fout', '20 A = 1/0', 'Division by 0 in 20'],
  ])('%s: terug naar SCREEN 0, melding zichtbaar', async (_naam, line, message) => {
    runLines(['10 SCREEN 2', line]);
    await stopped();
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toContain(`${message}\nOk`);
  });

  it('Esc in een grafische lus', async () => {
    runLines(['10 SCREEN 2', '20 GOTO 20']);
    await new Promise((r) => setTimeout(r, 20));
    expect(term.screen.mode).toBe(2);
    key('Escape');
    await stopped();
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toContain('Break in 20\nOk');
  });

  it('runtime-fout op een directe regel die SCREEN 2 aanzet', () => {
    enterLine('SCREEN 2 : A = 1/0');
    expect(term.screen.mode).toBe(0);
    expect(screenText(term.screen)).toContain('Division by 0\nOk');
  });
});
