import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Runtime, createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { makeInputReader } from '../../src/ui/input-reader';
import { trackReader } from '../helpers/input-reader-track';

/**
 * Regressie-fix 2026-12-14 (slice 7-FF-check):
 * Toetsen met focus op een form-element (zoekveld, file-input, etc.) gaan NIET
 * naar het MSX-scherm. Zonder deze guard doet typen in de bibliotheek-zoekbalk
 * niets, en verschijnen de karakters in plaats daarvan op het MSX-scherm.
 */
describe('input-reader form-focus guard (regressie)', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    document.body.innerHTML = '';
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    const reader = makeInputReader({ screen, runtime, emitBootLine: false });
    trackReader(reader);
    reader.start();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  function keyFrom(target: HTMLElement, k: string): void {
    const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
  }

  function rowText(): string {
    const row = screen.grid[screen.cursor.row - 1];
    return row ? row.map((c) => String.fromCharCode(c.char)).join('') : '';
  }

  it('toets op <input> wordt niet doorgestuurd naar screen', () => {
    const input = document.createElement('input');
    input.type = 'search';
    document.body.appendChild(input);
    input.focus();
    const before = rowText();
    keyFrom(input, 'a');
    expect(rowText()).toBe(before);
  });

  it('toets op <textarea> wordt niet doorgestuurd', () => {
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    ta.focus();
    const before = rowText();
    keyFrom(ta, 'x');
    expect(rowText()).toBe(before);
  });

  it('Esc op <input> wordt niet opgevangen door reader (zoekveld eigen clear-gedrag)', () => {
    const input = document.createElement('input');
    input.type = 'search';
    input.value = 'he';
    document.body.appendChild(input);
    input.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    input.dispatchEvent(ev);
    // Als de reader 'm had gevangen zou preventDefault() = true zijn.
    expect(ev.defaultPrevented).toBe(false);
  });

});
