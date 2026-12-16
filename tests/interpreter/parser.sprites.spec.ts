import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseFirstStmt(src: string): { kind: string } {
  const result = parse(tokenize(src));
  if (result.kind === 'DirectStmts') return result.stmts[0] as { kind: string };
  if (result.kind === 'ProgramLine') return result.stmts[0] as { kind: string };
  throw new Error(`unexpected parse result: ${result.kind}`);
}

describe('parser — slice 9 sprites', () => {
  describe('PUT SPRITE', () => {
    it('parset `PUT SPRITE 0, (10, 20), 15, 0`', () => {
      expect(parseFirstStmt('PUT SPRITE 0, (10, 20), 15, 0').kind).toBe('PutSprite');
    });

    it('weigert `PUT SPRITE 0, (10, 20), 15` (missing pattern)', () => {
      expect(() => parseFirstStmt('PUT SPRITE 0, (10, 20), 15')).toThrow(/Syntax error/);
    });

    it('weigert `PUT 0, (10, 20), 15, 0` (missing SPRITE)', () => {
      expect(() => parseFirstStmt('PUT 0, (10, 20), 15, 0')).toThrow(/Syntax error/);
    });
  });

  describe('SPRITE$ assignment', () => {
    it('parset `SPRITE$(0) = "ABCDEFGH"`', () => {
      expect(parseFirstStmt('SPRITE$(0) = "ABCDEFGH"').kind).toBe('SpriteString');
    });

    it('parset `SPRITE$(3) = CHR$(255)`', () => {
      expect(parseFirstStmt('SPRITE$(3) = CHR$(255)').kind).toBe('SpriteString');
    });

    it('weigert `SPRITE$ = "A"` (missing index)', () => {
      expect(() => parseFirstStmt('SPRITE$ = "A"')).toThrow(/Syntax error/);
    });
  });
});
