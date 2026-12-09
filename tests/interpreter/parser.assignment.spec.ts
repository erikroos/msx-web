import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseSource(src: string) {
  return parse(tokenize(src));
}

describe('parser - assignment (BR-3a)', () => {
  it('A = 10 -> Assign', () => {
    expect(parseSource('A = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('LET A = 10 -> Assign (LET optioneel)', () => {
    expect(parseSource('LET A = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('A$ = "HI" -> Assign met isString', () => {
    expect(parseSource('A$ = "HI"')).toEqual({
      kind: 'Assign',
      name: 'A$',
      isString: true,
      expr: { kind: 'StringLit', value: 'HI' },
    });
  });

  it("variabele-naam case-insens (a = 10 parse't)", () => {
    expect(parseSource('a = 10')).toEqual({
      kind: 'Assign',
      name: 'A',
      isString: false,
      expr: { kind: 'NumLit', value: 10 },
    });
  });

  it('reserved word als variabele (PRINT = 10) -> Syntax error', () => {
    expect(() => parseSource('PRINT = 10')).toThrow(/Syntax error/);
  });

  it('hangende = (A = ) -> Syntax error', () => {
    expect(() => parseSource('A =')).toThrow(/Syntax error/);
  });
});
