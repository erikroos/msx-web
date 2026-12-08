import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';

describe('tokenize', () => {
  it('tokeniseert PRINT 2+2', () => {
    expect(tokenize('PRINT 2+2')).toEqual([
      { kind: 'KW', name: 'PRINT' },
      { kind: 'INT', value: 2 },
      { kind: 'OP', op: '+' },
      { kind: 'INT', value: 2 },
      { kind: 'EOL' },
    ]);
  });

  it('is whitespace-tolerant (aanname 5)', () => {
    expect(tokenize('  PRINT   2+2  ')).toEqual(tokenize('PRINT 2+2'));
  });

  it('is case-insensitief op keywords (BR-17)', () => {
    expect(tokenize('print 2+2')).toEqual(tokenize('PRINT 2+2'));
  });

  it('tokeniseert een string-literal', () => {
    expect(tokenize('PRINT "HELLO"')).toEqual([
      { kind: 'KW', name: 'PRINT' },
      { kind: 'STRING', value: 'HELLO' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert een lege string-literal (K7)', () => {
    expect(tokenize('PRINT ""')).toEqual([
      { kind: 'KW', name: 'PRINT' },
      { kind: 'STRING', value: '' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert een onbekend keyword als KW (parser bepaalt Syntax error)', () => {
    expect(tokenize('PRRINT 2')).toEqual([
      { kind: 'KW', name: 'PRRINT' },
      { kind: 'INT', value: 2 },
      { kind: 'EOL' },
    ]);
  });
});
