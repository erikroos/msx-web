import { beforeEach, describe, expect, it } from 'vitest';
import type { ScreenState } from '../../src/screen/screen';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';
import { trackReader } from '../helpers/input-reader-track';

function mount(doc: Document): Terminal {
  const t = mountTerminal(doc);
  trackReader(t.reader);
  return t;
}

function setupDOM(): void {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="application" aria-label="MSX-scherm" data-mode="0" data-run="0"></div>
    </main>
  `;
}

function key(k: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
}
function typeString(s: string): void {
  for (const c of s) key(c);
}
function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

async function flushAsync(): Promise<void> {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
}

describe('UI — INPUT (slice 5b: grid-cursor-input)', () => {
  let term: Terminal;
  beforeEach(() => {
    document.body.innerHTML = '';
    setupDOM();
  });

  it('INPUT N$ → prompt "?" in grid, Enter commit, PRINT "HI "+N$ volgt', async () => {
    term = mount(document);
    typeString('10 INPUT N$');
    key('Enter');
    typeString('20 PRINT "HI "+N$');
    key('Enter');
    typeString('RUN');
    key('Enter');
    await flushAsync();
    const rows = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(rows.some((r) => r.startsWith('?'))).toBe(true);
    typeString('ANN');
    key('Enter');
    await flushAsync();
    const rowsAfter = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(rowsAfter).toContain('HI ANN');
  });

  // AC-013.8: na een INPUT-cyclus in RUN moet Ok op een eigen regel verschijnen
  // via emitOk in runProgram.finally (slice 5c).
  it('AC-013.8: INPUT + END → Ok op een eigen regel', async () => {
    term = mount(document);
    typeString('10 INPUT N$');
    key('Enter');
    typeString('20 PRINT N$');
    key('Enter');
    typeString('RUN');
    key('Enter');
    await flushAsync();
    typeString('HI');
    key('Enter');
    await flushAsync();
    const rows = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    const hiIdx = rows.findIndex((r) => r === 'HI');
    expect(hiIdx).toBeGreaterThanOrEqual(0);
    expect(rows[hiIdx + 1]).toBe('Ok');
    // Cursor moet op (1, hiIdx+3) staan (lege regel onder Ok).
    expect(term.screen.cursor.col).toBe(1);
  });

  it('INPUT A + user typt abc → ?Redo from start, dan 5 → " 10"', async () => {
    term = mount(document);
    typeString('10 INPUT A');
    key('Enter');
    typeString('20 PRINT A*2');
    key('Enter');
    typeString('RUN');
    key('Enter');
    await flushAsync();
    typeString('abc');
    key('Enter');
    await flushAsync();
    const rows1 = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(rows1.some((r) => r.includes('?Redo from start'))).toBe(true);
    typeString('5');
    key('Enter');
    await flushAsync();
    const rows2 = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(rows2).toContain(' 10');
  });
});
