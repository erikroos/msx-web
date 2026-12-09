import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

describe('US-010 — foutmeldingen in programmamodus', () => {
  it('AC-010.1: fout op regel 20 → `<msg> in 20`', async () => {
    const rt = createRuntime();
    const errs: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
    });
    rt.run('10 PRINT "A"');
    rt.run('20 PRINT 1/0');
    const r = rt.run('RUN');
    if (r?.kind === 'async') await rt.runProgram(new AbortController().signal);
    expect(errs).toEqual(['Division by 0 in 20']);
  });

  it('AC-010.3: syntax-error bij regelinvoer → niet toegevoegd, bestaande regel 10 ongewijzigd', () => {
    const rt = createRuntime();
    rt.run('10 PRINT "OK"');
    const r = rt.run('10 PRRIN "X"');
    expect(r).toEqual({ kind: 'err', text: 'Syntax error' });
    expect(rt.program.sortedLines()).toEqual([10]);
    // Bestaande regel 10 niet overschreven.
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    rt.run('LIST');
    expect(out).toEqual(['10 PRINT "OK"']);
  });

  it('AC-010.4: Break tijdens RUN via AbortController', async () => {
    const rt = createRuntime();
    const errs: string[] = [];
    const out: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
      else out.push(text);
    });
    rt.run('10 GOTO 10');
    const ctrl = new AbortController();
    const promise = rt.runProgram(ctrl.signal, { stepsPerYield: 1 });
    queueMicrotask(() => ctrl.abort());
    await promise;
    expect(errs[0]).toMatch(/^Break in 10$/);
    // LIST toont nog alles
    const out2: string[] = [];
    rt.onOutput((text) => out2.push(text));
    rt.run('LIST');
    expect(out2).toContain('10 GOTO 10');
  });
});
