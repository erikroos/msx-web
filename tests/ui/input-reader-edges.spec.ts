import { beforeEach, describe, expect, it } from 'vitest';
import { type Runtime, createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { makeInputReader } from '../../src/ui/input-reader';
import { trackReader } from '../helpers/input-reader-track';

function key(k: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
}
function typeString(s: string): void {
  for (const c of s) key(c);
}

// jsdom 25 heeft geen DataTransfer. We construeren een plain event en
// zetten een stub-clipboardData erop (aanname 9 + B7).
function makePasteEvent(text: string): Event {
  const ev = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
    },
    writable: false,
  });
  return ev;
}

describe('input-reader — edges US-012a..c (slice 5b)', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    trackReader(makeInputReader({ screen, runtime })).start();
  });

  it('US-012a: typen voorbij kolom 40 → wrap naar volgende rij (vanaf 1,3)', () => {
    // Boot (slice 5c) zet cursor op (1, 3). Typ 40 chars → cursor (1, 4).
    const long = 'A'.repeat(40);
    typeString(long);
    expect(screen.cursor).toEqual({ col: 1, row: 4 });
    typeString('B');
    expect(screen.grid[3]?.[0]?.char).toBe(66);
    expect(screen.cursor).toEqual({ col: 2, row: 4 });
  });

  it('US-012c: paste van PRINT 2+2 tekst sequentieel in grid, geen auto-Enter', () => {
    const ev = makePasteEvent('PRINT 2+2');
    window.dispatchEvent(ev);
    // Verwacht: 9 tekens vanaf (1, 3) (geen prompt-prefix meer in slice 5c).
    const row = screen.grid[2];
    const typed = row
      ?.slice(0, 9)
      .map((c) => String.fromCharCode(c.char))
      .join('');
    expect(typed).toBe('PRINT 2+2');
    // Geen Enter → geen output-regel, rij 4 nog leeg.
    const row4 = screen.grid[3]
      ?.map((c) => String.fromCharCode(c.char))
      .join('')
      .trim();
    expect(row4).toBe('');
  });

  it('US-012c: paste strip CR/LF/FF → A en B naast elkaar op dezelfde regel (code-review fix)', () => {
    // Na code-review (finding 4) worden CR/LF/FF in paste gestript. `A\nB`
    // paste → "AB" vanaf (1,3) (slice 5c, geen prompt-prefix).
    const ev = makePasteEvent('A\nB');
    window.dispatchEvent(ev);
    expect(screen.grid[2]?.[0]?.char).toBe(65); // 'A' op (1,3)
    expect(screen.grid[2]?.[1]?.char).toBe(66); // 'B' op (2,3) — LF gestript
  });

  it('US-012c: paste CR tussen tekens → "AB" op aaneengesloten cellen, lineEnd klopt', () => {
    const ev = makePasteEvent('A\rB');
    window.dispatchEvent(ev);
    expect(screen.grid[2]?.[0]?.char).toBe(65);
    expect(screen.grid[2]?.[1]?.char).toBe(66);
  });

  it('US-012b (deels): typen in rij 23/24 triggert scroll; cursor blijft werken', () => {
    // Boot zette cursor op (3,4). Loop door tot bij rij 24.
    for (let i = 0; i < 25; i++) key('Enter');
    // Nu zou cursor na scroll altijd op bodem staan.
    expect(screen.cursor.row).toBeLessThanOrEqual(24);
    // Typen moet nog werken.
    typeString('X');
    const lastCol = screen.cursor.col - 1;
    const lastRow = screen.cursor.row - 1;
    const prevCol = lastCol - 1;
    const prevRow = prevCol < 0 ? lastRow - 1 : lastRow;
    const prevColAdj = prevCol < 0 ? screen.cols - 1 : prevCol;
    expect(screen.grid[prevRow]?.[prevColAdj]?.char).toBe(88);
  });
});
