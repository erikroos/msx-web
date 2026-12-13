import { describe, expect, it } from 'vitest';
import { tokenize } from '../../src/interpreter/lexer';
import { parse } from '../../src/interpreter/parser';

function parseDirect(src: string) {
  const r = parse(tokenize(src));
  if (r.kind !== 'DirectStmts') throw new Error(`expected DirectStmts, got ${r.kind}`);
  return r.stmts;
}

describe('parser — SAVE/LOAD/CSAVE/CLOAD (slice 6a)', () => {
  it('SAVE "CAS:X" → Save node met string-expr en alias=null', () => {
    const [s] = parseDirect('SAVE "CAS:X"');
    expect(s).toMatchObject({ kind: 'Save', alias: null });
    expect((s as { name: { kind: string; value: string } }).name).toMatchObject({
      kind: 'StringLit',
      value: 'CAS:X',
    });
  });

  it('LOAD "CAS:X" → Load node met alias=null', () => {
    const [s] = parseDirect('LOAD "CAS:X"');
    expect(s).toMatchObject({ kind: 'Load', alias: null });
  });

  it('CSAVE "X" → Save node met alias="csave"', () => {
    const [s] = parseDirect('CSAVE "X"');
    expect(s).toMatchObject({ kind: 'Save', alias: 'csave' });
  });

  it('CLOAD "X" → Load node met alias="cload"', () => {
    const [s] = parseDirect('CLOAD "X"');
    expect(s).toMatchObject({ kind: 'Load', alias: 'cload' });
  });

  it('SAVE A$ → string-variabele als argument (runtime checkt type)', () => {
    const [s] = parseDirect('SAVE A$');
    expect(s).toMatchObject({ kind: 'Save' });
  });

  it('SAVE zonder argument → Syntax error', () => {
    expect(() => parseDirect('SAVE')).toThrow(/Syntax error/);
  });

  it('LOAD zonder argument → Syntax error', () => {
    expect(() => parseDirect('LOAD')).toThrow(/Syntax error/);
  });

  it('case-insensitief: save "X" + load "X" worden gelijk geparsed', () => {
    const [s] = parseDirect('save "X"');
    expect(s).toMatchObject({ kind: 'Save' });
    const [l] = parseDirect('load "X"');
    expect(l).toMatchObject({ kind: 'Load' });
  });
});
