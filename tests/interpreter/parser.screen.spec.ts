import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseFirstStmt(src: string) {
  const r = parse(tokenize(src));
  if (r.kind !== 'DirectStmts') throw new Error(`niet-direct: ${r.kind}`);
  return r.stmts[0];
}

describe('parser — slice 5a (CLS/LOCATE/COLOR/SCREEN)', () => {
  describe('CLS', () => {
    it('CLS → {kind: "Cls"}', () => {
      expect(parseFirstStmt('CLS')).toEqual({ kind: 'Cls' });
    });
    it('kleine letters: cls', () => {
      expect(parseFirstStmt('cls')).toEqual({ kind: 'Cls' });
    });
  });

  describe('LOCATE', () => {
    it('LOCATE 10, 5 → col=10, row=5, cursorOn=null', () => {
      const s = parseFirstStmt('LOCATE 10, 5');
      expect(s?.kind).toBe('Locate');
      if (s?.kind !== 'Locate') throw 0;
      expect(s.cursorOn).toBeNull();
    });
    it('LOCATE 1, 1, 1 → cursorOn aanwezig (wordt in runtime genegeerd)', () => {
      const s = parseFirstStmt('LOCATE 1, 1, 1');
      expect(s?.kind).toBe('Locate');
      if (s?.kind !== 'Locate') throw 0;
      expect(s.cursorOn).not.toBeNull();
    });
    it('LOCATE zonder args → Syntax error', () => {
      expect(() => parseFirstStmt('LOCATE')).toThrow('Syntax error');
    });
    it('LOCATE 1 zonder tweede arg → Syntax error', () => {
      expect(() => parseFirstStmt('LOCATE 1')).toThrow('Syntax error');
    });
  });

  describe('COLOR', () => {
    it('COLOR zonder args → alle null (no-op)', () => {
      expect(parseFirstStmt('COLOR')).toEqual({
        kind: 'Color',
        fg: null,
        bg: null,
        border: null,
      });
    });
    it('COLOR 15 → fg aanwezig, bg/border null', () => {
      const s = parseFirstStmt('COLOR 15');
      expect(s?.kind).toBe('Color');
      if (s?.kind !== 'Color') throw 0;
      expect(s.fg).not.toBeNull();
      expect(s.bg).toBeNull();
      expect(s.border).toBeNull();
    });
    it('COLOR 15, 4 → fg + bg, border null', () => {
      const s = parseFirstStmt('COLOR 15, 4');
      expect(s?.kind).toBe('Color');
      if (s?.kind !== 'Color') throw 0;
      expect(s.fg).not.toBeNull();
      expect(s.bg).not.toBeNull();
      expect(s.border).toBeNull();
    });
    it('COLOR 15, 4, 6 → alle drie', () => {
      const s = parseFirstStmt('COLOR 15, 4, 6');
      expect(s?.kind).toBe('Color');
      if (s?.kind !== 'Color') throw 0;
      expect(s.fg).not.toBeNull();
      expect(s.bg).not.toBeNull();
      expect(s.border).not.toBeNull();
    });
    it('COLOR , , 6 → fg/bg null, border aanwezig', () => {
      const s = parseFirstStmt('COLOR , , 6');
      expect(s?.kind).toBe('Color');
      if (s?.kind !== 'Color') throw 0;
      expect(s.fg).toBeNull();
      expect(s.bg).toBeNull();
      expect(s.border).not.toBeNull();
    });
    it('COLOR , 4 → fg null, bg aanwezig', () => {
      const s = parseFirstStmt('COLOR , 4');
      expect(s?.kind).toBe('Color');
      if (s?.kind !== 'Color') throw 0;
      expect(s.fg).toBeNull();
      expect(s.bg).not.toBeNull();
    });

    // Code-review slice 5a — trailing comma mag niet stil geslikt worden.
    it('COLOR 15, → Syntax error (trailing comma)', () => {
      expect(() => parseFirstStmt('COLOR 15,')).toThrow(/Syntax error/i);
    });
    it('COLOR 15, 4, → Syntax error (trailing comma na bg)', () => {
      expect(() => parseFirstStmt('COLOR 15, 4,')).toThrow(/Syntax error/i);
    });
    it('COLOR , → Syntax error (trailing comma zonder args)', () => {
      expect(() => parseFirstStmt('COLOR ,')).toThrow(/Syntax error/i);
    });
  });

  describe('SCREEN', () => {
    it('SCREEN 0 → mode-expr aanwezig', () => {
      const s = parseFirstStmt('SCREEN 0');
      expect(s?.kind).toBe('Screen');
    });
    it('SCREEN zonder arg → Syntax error', () => {
      expect(() => parseFirstStmt('SCREEN')).toThrow('Syntax error');
    });
  });
});
