import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';

describe('runtime — US-006 edges (slice 5a)', () => {
  let rt: ReturnType<typeof createRuntime>;
  let screen: ScreenState;

  beforeEach(() => {
    rt = createRuntime();
    screen = new ScreenState();
    rt.setScreenApi(screen);
  });

  function runToScreen(line: string): void {
    const r = rt.run(line);
    if (r?.kind === 'out') {
      screen.writeString(r.text);
      if (!r.continuation) screen.writeString('\r\n');
    }
  }

  function rowText(r: number): string {
    const row = screen.grid[r];
    if (!row) return '';
    return row
      .map((c) => String.fromCharCode(c.char))
      .join('')
      .replace(/ +$/, '');
  }

  it('US-006e: 41× "A" in SCREEN 0 → rij 1 vol, rij 2 begint met "A"', () => {
    const a41 = 'A'.repeat(41);
    runToScreen(`PRINT "${a41}"`);
    // Rij 0 = eerste 40 tekens 'A', rij 1 = 1 teken 'A'.
    const row0 = screen.grid[0];
    expect(row0?.length).toBe(40);
    for (let i = 0; i < 40; i++) {
      expect(row0?.[i]?.char).toBe(65);
    }
    expect(screen.grid[1]?.[0]?.char).toBe(65);
    // Na PRINT + trailing CRLF: cursor op (1, 3) → row=3 (1-based).
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
  });

  it('US-006f: LOCATE 40, 24 + PRINT "X" + CRLF triggert scroll', () => {
    runToScreen('LOCATE 40, 24');
    // Vul rij 1 met een herkenning die weg-gescrolt moet worden.
    const col1row1Before = screen.grid[0]?.[0];
    expect(col1row1Before?.char).toBe(32); // nog spatie
    // Schrijf 'Z' in rij 1 kolom 1 vóór scroll, om te zien dat scroll werkt.
    runToScreen('LOCATE 1, 1');
    screen.writeChar(90);
    expect(screen.grid[0]?.[0]?.char).toBe(90); // 'Z'
    runToScreen('LOCATE 40, 24');
    // writeString("X") op (40, 24); dan PRINT-afsluitende CRLF triggert scroll.
    runToScreen('PRINT "X"');
    expect(screen.grid[0]?.[0]?.char).toBe(32); // 'Z' is weg-gescrolt
    expect(screen.cursor.row).toBe(24);
  });

  it('US-006g: 30× PRINT I (i=1..30) → oudste rijen weg-gescrolt', () => {
    // Direct-mode kent geen FOR/NEXT; emuleer 30 PRINTs.
    for (let i = 1; i <= 30; i++) {
      runToScreen(`PRINT ${i}`);
    }
    // Elke PRINT n schrijft " n " + CRLF. Bij row==24 triggert CRLF scroll.
    // Na 30 PRINTs: " 30 " op rij 23, rij 24 leeg (cursor-rij); " 8 " op rij 1.
    expect(rowText(22)).toBe(' 30');
    expect(rowText(23)).toBe('');
    expect(rowText(0)).toBe(' 8');
  });

  it('US-006j: PRINT CHR$(12) wist scherm (identiek aan CLS; trailing CRLF zet cursor 1 rij lager)', () => {
    runToScreen('PRINT "HELLO"');
    expect(rowText(0)).toBe('HELLO');
    runToScreen('PRINT CHR$(12)');
    // Scherm leeg na CHR$(12). De trailing CRLF van PRINT zet cursor op (1, 2).
    for (let r = 0; r < 24; r++) expect(rowText(r)).toBe('');
    expect(screen.cursor).toEqual({ col: 1, row: 2 });
  });

  it('US-006k: CHR$(13) → col=1 zelfde rij; CHR$(10) → row+1 zelfde col', () => {
    screen.writeString('ABC'); // col=4, row=1
    screen.writeChar(13); // CR
    expect(screen.cursor).toEqual({ col: 1, row: 1 });
    screen.writeString('XY'); // col=3, row=1 — overschrijft "AB"
    expect(screen.grid[0]?.[0]?.char).toBe(88); // 'X'
    expect(screen.grid[0]?.[1]?.char).toBe(89); // 'Y'
    expect(screen.grid[0]?.[2]?.char).toBe(67); // 'C' nog intact
    // LF zonder CR: row+1, col blijft.
    const colBefore = screen.cursor.col;
    screen.writeChar(10);
    expect(screen.cursor).toEqual({ col: colBefore, row: 2 });
  });
});
