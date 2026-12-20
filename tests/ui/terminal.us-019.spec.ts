// US-019 via de app: CHR$ en ASC, het schermgrid en het DOM.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';
import { SpriteState } from '../../src/screen/sprite-state';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';
import { trackReader } from '../helpers/input-reader-track';
import { key, rowText, runLines, screenText, typeString } from '../helpers/terminal-keys';

let term: Terminal;
let sprites: SpriteState;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="screen" data-mode="0" data-run="0"></div>';
  sprites = new SpriteState();
  term = mountTerminal(document, { screen: new ScreenState(new BitmapState(), sprites) });
  trackReader(term.reader);
});

const enterLine = (line: string): void => {
  typeString(line);
  key('Enter');
};

/** Uitvoer van een directe regel: na `Ok` van CLS en de echo, dus rij 2. */
function answer(line: string): string {
  term.reader.runReplLine('CLS');
  term.reader.runReplLine(line);
  return rowText(term.screen, 2);
}

describe('US-019 — MSX-tekens', () => {
  it('AC-019.1/2: CHR$ geeft de MSX-tekens', () => {
    expect(answer('PRINT CHR$(219)')).toBe('█');
    expect(answer('PRINT CHR$(130); CHR$(144)')).toBe('éÉ');
  });

  it('AC-019.3: ASC(CHR$(n)) = n en LEN = 1 voor alle 256 codes', () => {
    for (let n = 0; n < 256; n++) {
      const r = term.runtime.run(`PRINT ASC(CHR$(${n})); LEN(CHR$(${n}))`);
      expect(r, `code ${n}`).toEqual({ kind: 'out', text: ` ${n}  1 ` });
    }
  });

  it('AC-019.4: ASC van een getypt teken', () => {
    expect(answer('PRINT ASC("é")')).toBe(' 130');
    expect(answer('PRINT ASC("€")')).toBe(' 63');
  });

  it('AC-019.5: een listing met accenten overleeft SAVE en LOAD', async () => {
    for (const line of ['10 PRINT "café"', 'SAVE "CAS:CAFE"', 'NEW', 'LOAD "CAS:CAFE"']) {
      enterLine(line);
    }
    enterLine('RUN');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('RUN\ncafé\nOk'));
  });

  it('AC-019.6: SPRITE$-bytes zijn precies de CHR$-waarden', async () => {
    const bytes = [129, 195, 219, 255, 1, 128, 200, 0];
    const value = bytes.map((b) => `CHR$(${b})`).join(' + ');
    runLines(['10 SCREEN 2', `20 SPRITE$(0) = ${value}`]);
    await vi.waitFor(() => expect(document.getElementById('screen')?.dataset.run).toBe('0'));
    expect(Array.from(sprites.getPattern(0))).toEqual(bytes);
  });

  it('AC-019.7: code 195 staat als intern teken in de cel en toont een vervanger', () => {
    term.reader.runReplLine('CLS');
    term.reader.runReplLine('PRINT CHR$(195)');
    expect(term.screen.grid[2]?.[0]?.char).toBe(0xe0c3);
    expect(rowText(term.screen, 2).charCodeAt(0)).toBe(0xe0c3);
    term.flush();
    const shown = document.querySelectorAll('.row')[2]?.querySelector('.cell')?.textContent ?? '';
    expect(shown.charCodeAt(0)).toBeGreaterThanOrEqual(0x2500);
    expect(shown.charCodeAt(0)).toBeLessThanOrEqual(0x25ff);
  });
});
