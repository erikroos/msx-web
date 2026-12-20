import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

async function runProg(
  lines: string[],
  afterLines: string[] = [],
): Promise<{ out: string[]; errs: string[] }> {
  const rt = createRuntime();
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => {
    if (kind === 'err') errs.push(text);
    else out.push(text);
  });
  for (const l of lines) rt.run(l);
  // RUN
  const r = rt.run('RUN');
  if (r?.kind === 'async') {
    await rt.runProgram(new AbortController().signal);
  }
  for (const l of afterLines) rt.run(l);
  return { out, errs };
}

describe('US-002 — programma invoeren, lijsten, draaien, wissen', () => {
  it('AC-002.1: 10 PRINT "HI" / 20 PRINT 2+2 / RUN', async () => {
    const { out } = await runProg(['10 PRINT "HI"', '20 PRINT 2+2']);
    expect(out).toEqual(['HI', ' 4 ']);
  });

  it('AC-002.2: regel vervangen', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('10 PRINT "A"');
    rt.run('10 PRINT "B"');
    rt.run('LIST');
    expect(out).toEqual(['10 PRINT "B"']);
  });

  it('AC-002.3: regel verwijderen', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('10 PRINT "A"');
    rt.run('10');
    rt.run('LIST');
    expect(out).toEqual([]);
  });

  it('AC-002.4: NEW wist programma', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('10 PRINT "A"');
    rt.run('20 PRINT "B"');
    rt.run('NEW');
    rt.run('LIST');
    expect(out).toEqual([]);
  });

  it('AC-002.5: regels 30,10,20 invoer → LIST sorteert 10,20,30', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('30 PRINT "C"');
    rt.run('10 PRINT "A"');
    rt.run('20 PRINT "B"');
    rt.run('LIST');
    expect(out).toEqual(['10 PRINT "A"', '20 PRINT "B"', '30 PRINT "C"']);
  });

  it('AC-002.6: NEW wist ook variabelen (BR-15)', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('10 A = 5');
    const r = rt.run('RUN');
    if (r?.kind === 'async') await rt.runProgram(new AbortController().signal);
    rt.run('NEW');
    const r2 = rt.run('PRINT A');
    expect(r2).toEqual({ kind: 'out', text: ' 0 ' });
  });

  it('AC-002.7: RUN resette variabelen bij elke draai (BR-16)', async () => {
    const rt = createRuntime();
    rt.onOutput(() => {
      /* geen output */
    });
    rt.run('10 A = 1');
    rt.run('20 A = A + 1');
    const r1 = rt.run('RUN');
    if (r1?.kind === 'async') await rt.runProgram(new AbortController().signal);
    const r2 = rt.run('RUN');
    if (r2?.kind === 'async') await rt.runProgram(new AbortController().signal);
    const printR = rt.run('PRINT A');
    expect(printR).toEqual({ kind: 'out', text: ' 2 ' });
  });

  it('edge: regelnummer 0 geldig', () => {
    const rt = createRuntime();
    rt.onOutput(() => {
      /* geen output */
    });
    const r = rt.run('0 PRINT "A"');
    expect(r).toBeNull();
    expect(rt.program.sortedLines()).toEqual([0]);
  });

  it('edge: regelnummer 65530 → Syntax error, regel niet toegevoegd', () => {
    const rt = createRuntime();
    const r = rt.run('65530 PRINT "A"');
    expect(r).toEqual({ kind: 'err', text: 'Syntax error' });
    expect(rt.program.sortedLines()).toEqual([]);
  });

  it('edge: bronregel > 255 tekens → String too long', () => {
    const rt = createRuntime();
    const longLine = `10 PRINT "${'A'.repeat(260)}"`;
    const r = rt.run(longLine);
    expect(r).toEqual({ kind: 'err', text: 'String too long' });
    expect(rt.program.sortedLines()).toEqual([]);
  });

  it('edge: RUN met leeg programma → geen fout', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    const errs: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
      else out.push(text);
    });
    const r = rt.run('RUN');
    if (r?.kind === 'async') await rt.runProgram(new AbortController().signal);
    expect(out).toEqual([]);
    expect(errs).toEqual([]);
  });
});

describe('US-002 — herstel slice 12', () => {
  it('AC-002.8: RUN wist de variabelen (BR-16)', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('10 PRINT A');
    rt.run('20 A = 5');
    await rt.runProgram(new AbortController().signal);
    await rt.runProgram(new AbortController().signal);
    expect(out).toEqual([' 0 ', ' 0 ']);
  });

  it('AC-002.9: PRINT met ; aan het eind houdt de regel open', async () => {
    const rt = createRuntime();
    let screen = '';
    rt.onOutput((text, _kind, continuation) => {
      screen += continuation ? text : `${text}\n`;
    });
    rt.run('10 PRINT "A";');
    rt.run('20 PRINT "B"');
    await rt.runProgram(new AbortController().signal);
    expect(screen).toBe('AB\n');
  });

  it('AC-002.9: hetzelfde in directe modus', () => {
    const rt = createRuntime();
    let screen = '';
    rt.onOutput((text, _kind, continuation) => {
      screen += continuation ? text : `${text}\n`;
    });
    rt.run('PRINT "A"; : PRINT "B"');
    expect(screen).toBe('AB\n');
  });
});
