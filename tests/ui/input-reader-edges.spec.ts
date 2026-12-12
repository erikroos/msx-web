import { beforeEach, describe, expect, it } from 'vitest';
import { type Runtime, createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { makeInputReader } from '../../src/ui/input-reader';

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
    makeInputReader({ screen, runtime }).start();
  });

  it('US-012a: typen voorbij kolom 40 → wrap naar volgende rij', () => {
    // Boot zet cursor op (3, 4). Typ 38 chars → cursor (41, 4) → wrap (1, 5).
    const long = 'A'.repeat(38);
    typeString(long);
    expect(screen.cursor).toEqual({ col: 1, row: 5 });
    typeString('B');
    expect(screen.grid[4]?.[0]?.char).toBe(66);
    expect(screen.cursor).toEqual({ col: 2, row: 5 });
  });

  it('US-012c: paste van PRINT 2+2 tekst sequentieel in grid, geen auto-Enter', () => {
    const ev = makePasteEvent('PRINT 2+2');
    window.dispatchEvent(ev);
    // Verwacht: 9 tekens vanaf (3, 4).
    const row = screen.grid[3];
    const typed = row
      ?.slice(2, 11)
      .map((c) => String.fromCharCode(c.char))
      .join('');
    expect(typed).toBe('PRINT 2+2');
    // Geen Enter → geen output-regel, rij 5 nog leeg (geen " 4").
    const row5 = screen.grid[4]
      ?.map((c) => String.fromCharCode(c.char))
      .join('')
      .trim();
    expect(row5).toBe('');
  });

  it('US-012c: paste strip CR/LF/FF → A en B naast elkaar op dezelfde regel (code-review fix)', () => {
    // Na code-review (finding 4) worden CR/LF/FF in paste gestript om
    // lineEnd-corruptie te voorkomen. `A\nB` paste → "AB" op prompt-positie.
    const ev = makePasteEvent('A\nB');
    window.dispatchEvent(ev);
    expect(screen.grid[3]?.[2]?.char).toBe(65); // 'A' op (3,4)
    expect(screen.grid[3]?.[3]?.char).toBe(66); // 'B' op (4,4) — LF gestript
  });

  it('US-012c: paste CR tussen tekens → "AB" op aaneengesloten cellen, lineEnd klopt', () => {
    const ev = makePasteEvent('A\rB');
    window.dispatchEvent(ev);
    expect(screen.grid[3]?.[2]?.char).toBe(65);
    expect(screen.grid[3]?.[3]?.char).toBe(66);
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
