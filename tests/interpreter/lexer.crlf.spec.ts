import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';

describe('lexer — CRLF-tolerance (slice 6b bijvangst, B7)', () => {
  it('skipt een losse \\r in input zonder Syntax error', () => {
    // Zelfde statement als zonder \r: resultaten moeten token-equivalent zijn.
    const withCr = tokenize('PRINT\r 1');
    const withoutCr = tokenize('PRINT 1');
    expect(withCr).toEqual(withoutCr);
  });

  it('skipt \\r vóór een nieuwe regel binnen een statement-lijst', () => {
    // Regelnummers en separators blijven werken na \r.
    expect(() => tokenize('10 PRINT\r 1')).not.toThrow();
  });

  it('CRLF-regel gaat zonder error door de lexer', () => {
    expect(() => tokenize('LIST\r')).not.toThrow();
  });
});
