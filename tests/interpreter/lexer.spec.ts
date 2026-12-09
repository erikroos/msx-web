import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';

describe('tokenize', () => {
  it('tokeniseert PRINT 2+2 (slice 2: NUM ipv INT)', () => {
    expect(tokenize('PRINT 2+2')).toEqual([
      { kind: 'KW', name: 'PRINT' },
      { kind: 'NUM', value: 2 },
      { kind: 'OP', op: '+' },
      { kind: 'NUM', value: 2 },
      { kind: 'EOL' },
    ]);
  });

  it('is whitespace-tolerant', () => {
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

  it('tokeniseert een lege string-literal', () => {
    expect(tokenize('PRINT ""')).toEqual([
      { kind: 'KW', name: 'PRINT' },
      { kind: 'STRING', value: '' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert een onbekend woord als IDENT (slice 2: reserved-list, B6)', () => {
    expect(tokenize('PRRINT 2')).toEqual([
      { kind: 'IDENT', name: 'PRRINT' },
      { kind: 'NUM', value: 2 },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert float-literal 3.14', () => {
    expect(tokenize('3.14')).toEqual([{ kind: 'NUM', value: 3.14 }, { kind: 'EOL' }]);
  });

  it('tokeniseert float zonder integer-deel .5', () => {
    expect(tokenize('.5')).toEqual([{ kind: 'NUM', value: 0.5 }, { kind: 'EOL' }]);
  });

  it('tokeniseert E-notatie 1E10', () => {
    expect(tokenize('1E10')).toEqual([{ kind: 'NUM', value: 1e10 }, { kind: 'EOL' }]);
  });

  it('tokeniseert E-notatie met teken 1.5E-5', () => {
    expect(tokenize('1.5E-5')).toEqual([{ kind: 'NUM', value: 1.5e-5 }, { kind: 'EOL' }]);
  });

  it('tokeniseert alle arithmetische operatoren', () => {
    expect(tokenize('* / \\ ^')).toEqual([
      { kind: 'OP', op: '*' },
      { kind: 'OP', op: '/' },
      { kind: 'OP', op: '\\' },
      { kind: 'OP', op: '^' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert vergelijkingsoperatoren', () => {
    expect(tokenize('= <> < > <= >=')).toEqual([
      { kind: 'OP', op: '=' },
      { kind: 'OP', op: '<>' },
      { kind: 'OP', op: '<' },
      { kind: 'OP', op: '>' },
      { kind: 'OP', op: '<=' },
      { kind: 'OP', op: '>=' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert haakjes en komma', () => {
    expect(tokenize('(1,2)')).toEqual([
      { kind: 'OP', op: '(' },
      { kind: 'NUM', value: 1 },
      { kind: 'OP', op: ',' },
      { kind: 'NUM', value: 2 },
      { kind: 'OP', op: ')' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert slice-3 keywords (worden in slice 2 Syntax error in parser)', () => {
    expect(tokenize('IF THEN ELSE GOTO')).toEqual([
      { kind: 'KW', name: 'IF' },
      { kind: 'KW', name: 'THEN' },
      { kind: 'KW', name: 'ELSE' },
      { kind: 'KW', name: 'GOTO' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert MOD, AND, OR, NOT, XOR als KW', () => {
    expect(tokenize('MOD AND OR NOT XOR')).toEqual([
      { kind: 'KW', name: 'MOD' },
      { kind: 'KW', name: 'AND' },
      { kind: 'KW', name: 'OR' },
      { kind: 'KW', name: 'NOT' },
      { kind: 'KW', name: 'XOR' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert string-functies als KW inclusief $-suffix', () => {
    expect(tokenize('LEFT$ RIGHT$ MID$ STR$ CHR$')).toEqual([
      { kind: 'KW', name: 'LEFT$' },
      { kind: 'KW', name: 'RIGHT$' },
      { kind: 'KW', name: 'MID$' },
      { kind: 'KW', name: 'STR$' },
      { kind: 'KW', name: 'CHR$' },
      { kind: 'EOL' },
    ]);
  });

  it('tokeniseert variabele-namen met suffix', () => {
    expect(tokenize('A A% A! A# A$')).toEqual([
      { kind: 'IDENT', name: 'A' },
      { kind: 'IDENT', name: 'A%' },
      { kind: 'IDENT', name: 'A!' },
      { kind: 'IDENT', name: 'A#' },
      { kind: 'IDENT', name: 'A$' },
      { kind: 'EOL' },
    ]);
  });
});
