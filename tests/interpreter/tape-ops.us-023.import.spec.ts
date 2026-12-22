import { describe, expect, it } from 'vitest';
import { stringifyStmts } from '../../src/interpreter/serializer';
import { parseProgramLines } from '../../src/interpreter/tape-ops';
import { setup } from './us-023-helpers';

const textOf = (src: string): string[] => {
  const r = parseProgramLines(src);
  if (!r.ok) throw new Error(`niet ok: ${JSON.stringify(r)}`);
  return r.lines.map((l) => `${l.line} ${stringifyStmts(l.stmts)}`);
};

describe('US-023 — import van MSX-DOS-bestanden (BR-43)', () => {
  it('AC-023.25: CRLF en afsluitende \\x1A', () => {
    expect(textOf('10 REM abc\r\n20 DATA noor\r\n\x1a')).toEqual(['10 REM abc', '20 DATA noor']);
    expect(textOf('10 REM abc\r\n20 DATA noor\r\n\x1a\r\n\r\n')).toEqual([
      '10 REM abc',
      '20 DATA noor',
    ]);
    expect(textOf('10 REM abc\r20 DATA noor\r\x1a')).toEqual(['10 REM abc', '20 DATA noor']);
    expect(textOf('10 PRINT 1\n20 PRINT 2\x1a')).toEqual(['10 PRINT 1', '20 PRINT 2']);
  });

  it('AC-023.25: een los \\r als regeleinde', () => {
    expect(textOf('10 PRINT 1\r20 PRINT 2')).toEqual(['10 PRINT 1', '20 PRINT 2']);
  });

  it('AC-023.25: geen \\r in DATA-tekst na het laden', async () => {
    const lines = textOf(
      '10 DATA noor,sanne\r\n20 READ A$ : READ B$ : PRINT LEN(A$);LEN(B$)\r\n\x1a',
    );
    expect(lines.join('')).not.toContain('\r');
    const t = setup();
    t.load(...lines);
    expect((await t.run()).join('')).toBe(' 4  5 ');
  });

  it('AC-023.26 ⚓: \\x1A midden in het bestand blijft een fout; gewone bestanden laden', () => {
    expect(parseProgramLines('10 PRINT 1\n\x1a\n20 PRINT 2')).toEqual({
      ok: false,
      lineNumber: 2,
      reason: 'noLineNumber',
    });
    // Meer dan één afsluitende \x1A is ook een fout (BR-43).
    expect(parseProgramLines('10 PRINT 1\r\n\x1a\x1a')).toEqual({
      ok: false,
      lineNumber: 2,
      reason: 'noLineNumber',
    });
    expect(textOf('10 PRINT "A"\n20 PRINT "B"')).toEqual(['10 PRINT "A"', '20 PRINT "B"']);
  });
});
