import { beforeEach, describe, expect, it } from 'vitest';
import type { ScreenState } from '../../src/screen/screen';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';

function setupDOM(): void {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="application" aria-label="MSX-scherm" data-mode="0" data-run="0"></div>
    </main>
  `;
}

function key(k: string, extra: KeyboardEventInit = {}): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
  window.dispatchEvent(ev);
  return ev;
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

describe('terminal (slice 5b — grid-cursor-input)', () => {
  let term: Terminal;
  beforeEach(() => {
    document.body.innerHTML = '';
    setupDOM();
  });

  it('mount emit boot-regel: MSX-web BASIC / (lege) / Ok / >', () => {
    term = mountTerminal(document);
    expect(rowText(term.screen, 0)).toBe('MSX-web BASIC');
    expect(rowText(term.screen, 1)).toBe('');
    expect(rowText(term.screen, 2)).toBe('Ok');
    expect(rowText(term.screen, 3)).toBe('>');
    expect(term.screen.cursor).toEqual({ col: 3, row: 4 });
  });

  it('AC-001.1: PRINT 2+2 → " 4" op nieuwe output-regel', () => {
    term = mountTerminal(document);
    typeString('PRINT 2+2');
    key('Enter');
    expect(rowText(term.screen, 4)).toBe(' 4');
    expect(rowText(term.screen, 5)).toBe('>');
  });

  it('AC-001.3: PRINT "HELLO" → HELLO output-regel', () => {
    term = mountTerminal(document);
    typeString('PRINT "HELLO"');
    key('Enter');
    expect(rowText(term.screen, 4)).toBe('HELLO');
  });

  it('AC-001.11: PRRINT 2+2 → Syntax error', () => {
    term = mountTerminal(document);
    typeString('PRRINT 2+2');
    key('Enter');
    expect(rowText(term.screen, 4)).toBe('Syntax error');
  });

  it('programma-regel (10 REM hallo) → geen output, nieuwe prompt', () => {
    term = mountTerminal(document);
    typeString('10 REM hallo');
    key('Enter');
    expect(rowText(term.screen, 4)).toBe('>');
  });

  it('twee opeenvolgende Enters leveren prompts op opvolgende rijen', () => {
    term = mountTerminal(document);
    typeString('PRINT 2+2');
    key('Enter');
    typeString('PRINT "HELLO"');
    key('Enter');
    expect(rowText(term.screen, 4)).toBe(' 4');
    expect(rowText(term.screen, 5)).toBe('> PRINT "HELLO"');
    expect(rowText(term.screen, 6)).toBe('HELLO');
    expect(rowText(term.screen, 7)).toBe('>');
  });
});
