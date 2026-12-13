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

describe('terminal (slice 5c — Ok-protocol)', () => {
  let term: Terminal;
  beforeEach(() => {
    document.body.innerHTML = '';
    setupDOM();
  });

  it('mount emit boot-regel: MSX-web BASIC / Ok / (lege) met cursor (1,3)', () => {
    term = mount(document);
    expect(rowText(term.screen, 0)).toBe('MSX-web BASIC');
    expect(rowText(term.screen, 1)).toBe('Ok');
    expect(rowText(term.screen, 2)).toBe('');
    expect(term.screen.cursor).toEqual({ col: 1, row: 3 });
  });

  it('AC-001.1: PRINT 2+2 → ingetypte regel + " 4" + Ok', () => {
    term = mount(document);
    typeString('PRINT 2+2');
    key('Enter');
    expect(rowText(term.screen, 2)).toBe('PRINT 2+2');
    expect(rowText(term.screen, 3)).toBe(' 4');
    expect(rowText(term.screen, 4)).toBe('Ok');
  });

  it('AC-001.3: PRINT "HELLO" → HELLO output-regel + Ok', () => {
    term = mount(document);
    typeString('PRINT "HELLO"');
    key('Enter');
    expect(rowText(term.screen, 3)).toBe('HELLO');
    expect(rowText(term.screen, 4)).toBe('Ok');
  });

  it('AC-001.11: PRRINT 2+2 → Syntax error + Ok', () => {
    term = mount(document);
    typeString('PRRINT 2+2');
    key('Enter');
    expect(rowText(term.screen, 3)).toBe('Syntax error');
    expect(rowText(term.screen, 4)).toBe('Ok');
  });

  it('programma-regel (10 REM hallo) → geen output, direct Ok', () => {
    term = mount(document);
    typeString('10 REM hallo');
    key('Enter');
    expect(rowText(term.screen, 2)).toBe('10 REM hallo');
    expect(rowText(term.screen, 3)).toBe('Ok');
  });

  it('twee opeenvolgende Enters leveren Ok-regels op opvolgende rijen', () => {
    term = mount(document);
    typeString('PRINT 2+2');
    key('Enter');
    typeString('PRINT "HELLO"');
    key('Enter');
    // Rij 3: PRINT 2+2, rij 4: " 4", rij 5: Ok, rij 6: PRINT "HELLO",
    // rij 7: HELLO, rij 8: Ok, cursor (1, 9).
    expect(rowText(term.screen, 2)).toBe('PRINT 2+2');
    expect(rowText(term.screen, 3)).toBe(' 4');
    expect(rowText(term.screen, 4)).toBe('Ok');
    expect(rowText(term.screen, 5)).toBe('PRINT "HELLO"');
    expect(rowText(term.screen, 6)).toBe('HELLO');
    expect(rowText(term.screen, 7)).toBe('Ok');
  });
});
