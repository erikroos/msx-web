import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

function typeString(s: string): void {
  for (const c of s) {
    const ev = new KeyboardEvent('keydown', { key: c, bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
  }
}

function enter(): void {
  window.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
}

function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

describe('terminal — SAVE/NEW/LOAD/LIST round-trip (integratie)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setupDOM();
  });
  afterEach(() => {
    window.localStorage.clear();
  });

  it('typ programma + SAVE + NEW + LOAD + LIST → regel terug op scherm', () => {
    const t = mount(document);
    // 10 PRINT "A"
    typeString('10 PRINT "A"');
    enter();
    // SAVE "CAS:DEMO"
    typeString('SAVE "CAS:DEMO"');
    enter();
    // NEW
    typeString('NEW');
    enter();
    // LOAD "CAS:DEMO"
    typeString('LOAD "CAS:DEMO"');
    enter();
    // LIST
    typeString('LIST');
    enter();

    // Zoek '10 PRINT "A"' op het scherm.
    const allRows: string[] = [];
    for (let r = 0; r < 24; r++) allRows.push(rowText(t.screen, r));
    const found = allRows.some((row) => row.includes('10 PRINT "A"'));
    expect(found, `allRows=${JSON.stringify(allRows)}`).toBe(true);
    // localStorage bevat de entry.
    expect(window.localStorage.getItem('msx-web:tape:DEMO')).not.toBeNull();
  });
});
