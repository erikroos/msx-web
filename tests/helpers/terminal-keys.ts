// Gedeelde helpers voor terminal-tests: echte window-keydown-events en
// het tekst-grid als string.
import type { ScreenState } from '../../src/screen/screen';

export function key(k: string, extra: KeyboardEventInit = {}): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
  window.dispatchEvent(ev);
  return ev;
}

export function keyUp(k: string, extra: KeyboardEventInit = {}): KeyboardEvent {
  const ev = new KeyboardEvent('keyup', { key: k, bubbles: true, cancelable: true, ...extra });
  window.dispatchEvent(ev);
  return ev;
}

export function typeString(s: string): void {
  for (const c of s) key(c);
}

/** Typ programmaregels en daarna RUN, elk gevolgd door Enter. */
export function runLines(lines: string[]): void {
  for (const line of [...lines, 'RUN']) {
    typeString(line);
    key('Enter');
  }
}

export function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

export function screenText(screen: ScreenState): string {
  return Array.from({ length: screen.grid.length }, (_, i) => rowText(screen, i))
    .join('\n')
    .replace(/\n+$/, '');
}
