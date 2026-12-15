import { beforeEach, describe, expect, it } from 'vitest';
import { ScreenState } from '../../src/screen/screen';

describe('ScreenState (slice 5a)', () => {
  let s: ScreenState;
  beforeEach(() => {
    s = new ScreenState();
  });

  describe('initialisatie (BR-21 + ADR-0002)', () => {
    it('start in SCREEN 0 (40×24)', () => {
      expect(s.mode).toBe(0);
      expect(s.cols).toBe(40);
      expect(s.rows).toBe(24);
    });
    it('cursor start op (1, 1)', () => {
      expect(s.cursor).toEqual({ col: 1, row: 1 });
    });
    it('defaults COLOR 15, 4, 4', () => {
      expect(s.fg).toBe(15);
      expect(s.bg).toBe(4);
      expect(s.borderColor).toBe(4);
    });
    it('tabWidth = 14 in SCREEN 0', () => {
      expect(s.tabWidth).toBe(14);
    });
    it('grid is 24×40, elke cel = space met defaults', () => {
      expect(s.grid.length).toBe(24);
      for (const row of s.grid) {
        expect(row.length).toBe(40);
        for (const cell of row) {
          expect(cell).toEqual({ char: 32, fg: 15, bg: 4 });
        }
      }
    });
  });

  describe('writeChar: printbare characters (BR-22)', () => {
    it('schrijft char op cursor-positie en advance col', () => {
      s.writeChar(65); // 'A'
      expect(s.grid[0]?.[0]).toEqual({ char: 65, fg: 15, bg: 4 });
      expect(s.cursor).toEqual({ col: 2, row: 1 });
    });
    it('wrap bij col > 40: col = 1, row + 1', () => {
      s.locate(40, 1);
      s.writeChar(66);
      expect(s.cursor).toEqual({ col: 1, row: 2 });
      expect(s.grid[0]?.[39]?.char).toBe(66);
    });
    it('schrijft met effectieve kleuren na COLOR', () => {
      s.setColor(1, 15);
      s.writeChar(67);
      expect(s.grid[0]?.[0]).toEqual({ char: 67, fg: 1, bg: 15 });
    });
  });

  describe('scroll (BR-22)', () => {
    it('rij 25 triggert scroll: rij 1 valt weg, cursor op (1, 24)', () => {
      s.locate(1, 24);
      s.writeChar(88); // vul (1, 24)
      // cursor is nu (2, 24). Trigger new row via LF.
      s.writeChar(10);
      expect(s.cursor).toEqual({ col: 2, row: 24 });
      // Rij die nu 23 is, was vorige rij 24: cel (1, 24) had 'X'. Dus grid[22][0].char === 88
      expect(s.grid[22]?.[0]?.char).toBe(88);
      // Nieuwe rij 24 is leeg met effectieve bg
      for (const cell of s.grid[23] ?? []) {
        expect(cell).toEqual({ char: 32, fg: 15, bg: 4 });
      }
    });
    it('wrap op (40, 24) + char triggert scroll met cursor op (2, 24)', () => {
      s.locate(40, 24);
      s.writeChar(65); // schrijft op (40,24); cursor → (1, 25) → scroll → (1, 24)
      s.writeChar(66); // schrijft op (1,24)
      expect(s.cursor).toEqual({ col: 2, row: 24 });
      expect(s.grid[22]?.[39]?.char).toBe(65); // 'A' is weg-gescroll naar rij 23
      expect(s.grid[23]?.[0]?.char).toBe(66);
    });
  });

  describe('control chars CR/LF/FF (BR-22)', () => {
    it('CR (13): col=1, row blijft', () => {
      s.locate(10, 5);
      s.writeChar(13);
      expect(s.cursor).toEqual({ col: 1, row: 5 });
    });
    it('LF (10): row+=1, col blijft', () => {
      s.locate(10, 5);
      s.writeChar(10);
      expect(s.cursor).toEqual({ col: 10, row: 6 });
    });
    it('LF op rij 24 triggert scroll, row blijft 24', () => {
      s.locate(5, 24);
      s.writeChar(10);
      expect(s.cursor).toEqual({ col: 5, row: 24 });
    });
    it('FF (12) is CLS-alias', () => {
      s.writeChar(65);
      s.writeChar(12);
      expect(s.cursor).toEqual({ col: 1, row: 1 });
      expect(s.grid[0]?.[0]?.char).toBe(32);
    });
  });

  describe('writeString', () => {
    it('schrijft chars een-voor-een', () => {
      s.writeString('AB');
      expect(s.grid[0]?.[0]?.char).toBe(65);
      expect(s.grid[0]?.[1]?.char).toBe(66);
      expect(s.cursor).toEqual({ col: 3, row: 1 });
    });
    it('verwerkt \\r\\n', () => {
      s.writeString('A\r\n');
      expect(s.cursor).toEqual({ col: 1, row: 2 });
    });
  });

  describe('cls (AC-006.1)', () => {
    it('wist grid naar space + default bg, cursor (1, 1)', () => {
      s.writeString('HELLO');
      s.locate(10, 5);
      s.cls();
      expect(s.cursor).toEqual({ col: 1, row: 1 });
      for (const row of s.grid) {
        for (const cell of row) {
          expect(cell.char).toBe(32);
        }
      }
    });
    it('gebruikt huidige bg bij clear, niet default', () => {
      s.setColor(15, 2); // green bg
      s.cls();
      expect(s.grid[0]?.[0]?.bg).toBe(2);
    });
  });

  describe('locate (BR-23 + AC-006.5/.6/.7)', () => {
    it('geldige locate zet cursor', () => {
      s.locate(10, 5);
      expect(s.cursor).toEqual({ col: 10, row: 5 });
    });
    it('col > 40 in SCREEN 0 → Illegal function call', () => {
      expect(() => s.locate(41, 1)).toThrow('Illegal function call');
    });
    it('row > 24 → Illegal function call', () => {
      expect(() => s.locate(1, 25)).toThrow('Illegal function call');
    });
    it('col/row 0 → Illegal function call (1-based)', () => {
      expect(() => s.locate(0, 1)).toThrow('Illegal function call');
      expect(() => s.locate(1, 0)).toThrow('Illegal function call');
    });
    it('negatief → Illegal function call', () => {
      expect(() => s.locate(-1, 1)).toThrow('Illegal function call');
    });
  });

  describe('setColor (BR-24 + AC-006.8)', () => {
    it('zet alle drie', () => {
      s.setColor(1, 2, 3);
      expect(s.fg).toBe(1);
      expect(s.bg).toBe(2);
      expect(s.borderColor).toBe(3);
    });
    it('weggelaten args (undefined) behouden huidige', () => {
      s.setColor(1, 2, 3);
      s.setColor(undefined, undefined, 6);
      expect(s.fg).toBe(1);
      expect(s.bg).toBe(2);
      expect(s.borderColor).toBe(6);
    });
    it('alles weggelaten = no-op', () => {
      s.setColor();
      expect(s.fg).toBe(15);
      expect(s.bg).toBe(4);
    });
    it('kleur 16 → Illegal function call', () => {
      expect(() => s.setColor(16)).toThrow('Illegal function call');
    });
    it('negatief → Illegal function call', () => {
      expect(() => s.setColor(-1)).toThrow('Illegal function call');
    });
    it('kleur 0 is geldig voor alle drie (Transparent)', () => {
      s.setColor(0, 0, 0);
      expect(s.fg).toBe(0);
      expect(s.bg).toBe(0);
      expect(s.borderColor).toBe(0);
    });
  });

  describe('setScreen (BR-21 + AC-006.4/.9)', () => {
    it('SCREEN 1 → 32 kolommen, grid gewist, cursor (1, 1), kleuren reset', () => {
      s.setColor(1, 2, 3);
      s.writeString('HI');
      s.setScreen(1);
      expect(s.mode).toBe(1);
      expect(s.cols).toBe(32);
      expect(s.rows).toBe(24);
      expect(s.cursor).toEqual({ col: 1, row: 1 });
      expect(s.fg).toBe(15);
      expect(s.bg).toBe(4);
      expect(s.borderColor).toBe(4);
      expect(s.grid[0]?.length).toBe(32);
      expect(s.grid[0]?.[0]?.char).toBe(32);
    });
    it('SCREEN 0 vanuit 1 → 40 kolommen', () => {
      s.setScreen(1);
      s.setScreen(0);
      expect(s.cols).toBe(40);
    });
    it('SCREEN 3 → Illegal function call, grid blijft', () => {
      // Sinds slice 8 is SCREEN 2 geldig (bitmap); SCREEN 3 niet (AC-006.9 bijgewerkt).
      s.writeString('HI');
      expect(() => s.setScreen(3)).toThrow('Illegal function call');
      expect(s.grid[0]?.[0]?.char).toBe(72); // 'H' blijft
    });
    it('SCREEN -1 → Illegal function call', () => {
      expect(() => s.setScreen(-1)).toThrow('Illegal function call');
    });
  });

  describe('tabWidth', () => {
    it('SCREEN 0 = 14', () => {
      expect(s.tabWidth).toBe(14);
    });
    it('SCREEN 1 = 8', () => {
      s.setScreen(1);
      expect(s.tabWidth).toBe(8);
    });
  });

  describe('subscribe', () => {
    it('listener wordt aangeroepen bij writeChar', () => {
      let count = 0;
      s.subscribe(() => count++);
      s.writeChar(65);
      expect(count).toBeGreaterThanOrEqual(1);
    });
    it('unsubscribe stopt notificaties', () => {
      let count = 0;
      const unsub = s.subscribe(() => count++);
      s.writeChar(65);
      const before = count;
      unsub();
      s.writeChar(66);
      expect(count).toBe(before);
    });
  });
});
