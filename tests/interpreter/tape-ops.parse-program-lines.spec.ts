import { describe, expect, it } from 'vitest';
import { parseProgramLines } from '../../src/interpreter/tape-ops';

describe('parseProgramLines', () => {
  it('happy path: meerdere regels → ok=true', () => {
    const r = parseProgramLines('10 PRINT "A"\n20 PRINT "B"');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.lines).toHaveLength(2);
      expect(r.lines[0]?.line).toBe(10);
      expect(r.lines[1]?.line).toBe(20);
    }
  });

  it('lege source → empty', () => {
    expect(parseProgramLines('')).toEqual({ ok: false, lineNumber: 0, reason: 'empty' });
  });

  it('alleen whitespace/lege regels → empty', () => {
    expect(parseProgramLines('\n\n   \n\t\n')).toEqual({
      ok: false,
      lineNumber: 0,
      reason: 'empty',
    });
  });

  it('regel > 255 tekens → tooLong + juiste 1-based bestandsregelnummer', () => {
    const long = `10 PRINT "${'A'.repeat(260)}"`;
    const r = parseProgramLines(`\n\n${long}`);
    // Regel 3 in het bestand (lege regels meegeteld)
    expect(r).toEqual({ ok: false, lineNumber: 3, reason: 'tooLong' });
  });

  it('regel zonder regelnummer (begint met letter) → noLineNumber', () => {
    const r = parseProgramLines('PRINT "hi"');
    expect(r).toEqual({ ok: false, lineNumber: 1, reason: 'noLineNumber' });
  });

  it('regel begint met digit maar is syntactisch kaduuk → syntaxError', () => {
    const r = parseProgramLines('10 @@@@');
    expect(r).toEqual({ ok: false, lineNumber: 1, reason: 'syntaxError' });
  });

  it('regel zonder digit-start, direct-mode-expression → noLineNumber', () => {
    // GOTO is geldig direct-mode, parse levert DirectStmts, geen ProgramLine.
    const r = parseProgramLines('GOTO 10');
    expect(r).toEqual({ ok: false, lineNumber: 1, reason: 'noLineNumber' });
  });

  it('whitespace-regels tussen non-lege → stilzwijgend overgeslagen', () => {
    const r = parseProgramLines('10 PRINT "A"\n\n   \n20 PRINT "B"');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lines).toHaveLength(2);
  });

  it('CRLF-bestand → zelfde resultaat als LF (bijvangst 6b: lexer skipt \\r)', () => {
    const crlf = '10 PRINT "A"\r\n20 PRINT "B"\r\n';
    const lf = '10 PRINT "A"\n20 PRINT "B"\n';
    const rCrlf = parseProgramLines(crlf);
    const rLf = parseProgramLines(lf);
    expect(rCrlf.ok).toBe(true);
    expect(rLf.ok).toBe(true);
    if (rCrlf.ok && rLf.ok) {
      expect(rCrlf.lines.map((p) => p.line)).toEqual(rLf.lines.map((p) => p.line));
    }
  });

  it('N telt lege regels mee: tooLong op regel 5 na 4 lege', () => {
    const long = `10 PRINT "${'B'.repeat(260)}"`;
    const r = parseProgramLines(`\n\n\n\n${long}`);
    expect(r).toEqual({ ok: false, lineNumber: 5, reason: 'tooLong' });
  });
});
