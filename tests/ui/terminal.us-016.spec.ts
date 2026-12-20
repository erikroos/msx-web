// US-016: de bedrading van ingedrukte toetsen (keydown/keyup/blur).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';
import { trackReader } from '../helpers/input-reader-track';
import { key, keyUp, runLines, screenText, typeString } from '../helpers/terminal-keys';

let term: Terminal;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `
    <div id="screen" data-mode="0" data-run="0"></div>
    <input id="zoek" type="search" />
    <button id="knop" type="button">Laad</button>
  `;
  term = mountTerminal(document);
  trackReader(term.reader);
});

const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const running = (): boolean => el('screen').dataset.run === '1';

/** Lees STICK(0) en STRIG(0) zonder toetsen te sturen die de toestand raken. */
function read(): string {
  term.reader.runReplLine('PRINT STICK(0); STRIG(0)');
  const lines = screenText(term.screen).split('\n');
  return lines[lines.length - 2] ?? '';
}

describe('toetstoestand (AC-016.5)', () => {
  it('loslaten', () => {
    key('ArrowLeft');
    key(' ');
    expect(read()).toBe(' 7 -1');
    keyUp('ArrowLeft');
    keyUp(' ');
    expect(read()).toBe(' 0  0');
  });
  it('focusverlies van het venster wist alles', () => {
    key('ArrowLeft');
    window.dispatchEvent(new Event('blur'));
    expect(read()).toBe(' 0  0');
  });
  it('Meta loslaten wist alles', () => {
    key('ArrowLeft');
    keyUp('Meta');
    expect(read()).toBe(' 0  0');
  });
  it('formulierveld en Ctrl/Alt/Meta tellen niet; keyup altijd wel', () => {
    el('zoek').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    key('ArrowUp', { ctrlKey: true });
    key('ArrowUp', { metaKey: true });
    key(' ', { altKey: true });
    expect(read()).toBe(' 0  0');
    key('ArrowUp');
    el('zoek').dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true }));
    expect(read()).toBe(' 0  0');
  });
});

describe('tijdens RUN (AC-016.8)', () => {
  it('pijl-links stopt de wachtlus en de standaardactie is tegengehouden', async () => {
    runLines(['10 IF STICK(0) <> 7 THEN GOTO 10', '20 PRINT "LINKS"']);
    await new Promise((r) => setTimeout(r, 20));
    expect(running()).toBe(true);
    const down = key('ArrowLeft');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('\nLINKS\nOk'));
    expect(down.defaultPrevented).toBe(true);
  });

  it('preventDefault op keydown en keyup van pijl en spatie, niet buiten RUN of in een veld', () => {
    expect(keyUp(' ').defaultPrevented).toBe(false);
    runLines(['10 GOTO 10']);
    expect(running()).toBe(true);
    for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']) {
      expect(key(k).defaultPrevented, `down ${k}`).toBe(true);
      expect(keyUp(k).defaultPrevented, `up ${k}`).toBe(true);
    }
    expect(key('ArrowLeft', { metaKey: true }).defaultPrevented).toBe(false);
    const inField = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    el('zoek').dispatchEvent(inField);
    expect(inField.defaultPrevented).toBe(false);
  });

  it('een gefocuste knop verliest de focus bij de start van RUN', () => {
    typeString('10 GOTO 10');
    key('Enter');
    el('knop').focus();
    expect(document.activeElement).toBe(el('knop'));
    term.reader.runReplLine('REM');
    typeString('RUN');
    key('Enter');
    expect(document.activeElement).not.toBe(el('knop'));
  });
});
