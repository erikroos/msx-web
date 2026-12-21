import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { type ParseResult, parse } from '../../src/interpreter/parser';
import { stringifyStmts } from '../../src/interpreter/serializer';

function canonical(src: string): string {
  const r = parse(tokenize(src)) as ParseResult;
  const stmts = r.kind === 'ProgramLine' ? r.stmts : r.kind === 'DirectStmts' ? r.stmts : [];
  return stringifyStmts(stmts);
}

describe('serializer — BR-17 canonical form', () => {
  it('PRINT met expressie', () => {
    expect(canonical('PRINT 2+2')).toBe('PRINT 2 + 2');
  });

  it('INPUT roundtrip komma-variant (slice 6d)', () => {
    expect(canonical('INPUT "NAAM? ",N$')).toBe('INPUT "NAAM? ",N$');
  });

  it('INPUT roundtrip puntkomma-variant (slice 6d)', () => {
    expect(canonical('INPUT "NAAM";N$')).toBe('INPUT "NAAM";N$');
  });

  it('INPUT zonder prompt-string', () => {
    expect(canonical('INPUT A,B')).toBe('INPUT A,B');
  });

  it('PRINT zonder expressie', () => {
    expect(canonical('PRINT')).toBe('PRINT');
  });

  it('Assign normaliseert variabelenaam', () => {
    expect(canonical('a = 10')).toBe('A = 10');
    expect(canonical('let a = 10')).toBe('A = 10');
  });

  it('Assign met string', () => {
    expect(canonical('a$ = "hi"')).toBe('A$ = "hi"');
  });

  it('GOTO + GOSUB + RETURN + END', () => {
    expect(canonical('goto 10')).toBe('GOTO 10');
    expect(canonical('gosub 100')).toBe('GOSUB 100');
    expect(canonical('return')).toBe('RETURN');
    expect(canonical('end')).toBe('END');
  });

  it('IF met THEN-tak', () => {
    expect(canonical('if 1 then print "a"')).toBe('IF 1 THEN PRINT "a"');
  });

  it('IF met THEN + ELSE', () => {
    expect(canonical('if 1 then print "a" else print "b"')).toBe(
      'IF 1 THEN PRINT "a" ELSE PRINT "b"',
    );
  });

  it('FOR + NEXT', () => {
    expect(canonical('for i = 1 to 10')).toBe('FOR I = 1 TO 10');
    expect(canonical('for i = 1 to 10 step 2')).toBe('FOR I = 1 TO 10 STEP 2');
    expect(canonical('next')).toBe('NEXT');
    expect(canonical('next i')).toBe('NEXT I');
  });

  it('LIST alle modi', () => {
    expect(canonical('list')).toBe('LIST');
    expect(canonical('list 10')).toBe('LIST 10');
    expect(canonical('list 10-')).toBe('LIST 10-');
    expect(canonical('list -50')).toBe('LIST -50');
    expect(canonical('list 10-50')).toBe('LIST 10-50');
  });

  it('REM-tekst letterlijk', () => {
    expect(canonical('rem foo : bar')).toBe('REM foo : bar');
  });

  it('Multi-statement met `:`', () => {
    expect(canonical('print "a" : print "b"')).toBe('PRINT "a" : PRINT "b"');
  });

  it('Keywords uppercase; stringliterals letterlijk', () => {
    expect(canonical('print "Hello World"')).toBe('PRINT "Hello World"');
  });

  it('BinOp met woord-ops', () => {
    expect(canonical('print 5 and 3')).toBe('PRINT 5 AND 3');
    expect(canonical('print 10 mod 3')).toBe('PRINT 10 MOD 3');
  });

  it('Call', () => {
    expect(canonical('print abs(-7)')).toBe('PRINT ABS(-7)');
    expect(canonical('print left$("hi", 2)')).toBe('PRINT LEFT$("hi", 2)');
  });

  it('DIM en elementen volledig (BR-36, AC-020.17)', () => {
    expect(canonical('dim a(10)')).toBe('DIM A(10)');
    expect(canonical('dim a(3,n),b$(2),c%(1)')).toBe('DIM A(3, N), B$(2), C%(1)');
    expect(canonical('a%(i+1,2)=b(1)')).toBe('A%(I + 1, 2) = B(1)');
    expect(canonical('let n$(0)="x"')).toBe('N$(0) = "x"');
    expect(canonical('read a(0),b(1,2)')).toBe('READ A(0),B(1, 2)');
    expect(canonical('print a(a(1))')).toBe('PRINT A(A(1))');
  });
});
