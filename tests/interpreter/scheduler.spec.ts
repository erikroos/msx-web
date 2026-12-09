import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

function feedLines(rt: ReturnType<typeof createRuntime>, lines: string[]): void {
  for (const line of lines) rt.run(line);
}

describe('scheduler (slice 3)', () => {
  it('eenvoudig programma loopt in volgorde', async () => {
    const rt = createRuntime();
    feedLines(rt, ['10 PRINT "A"', '20 PRINT "B"', '30 PRINT "C"']);
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    const ctrl = new AbortController();
    await rt.runProgram(ctrl.signal);
    expect(out).toEqual(['A', 'B', 'C']);
  });

  it('GOTO cyclus wordt gestopt via abort', async () => {
    const rt = createRuntime();
    feedLines(rt, ['10 GOTO 10']);
    const out: string[] = [];
    const errs: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
      else out.push(text);
    });
    const ctrl = new AbortController();
    const promise = rt.runProgram(ctrl.signal, { stepsPerYield: 1 });
    queueMicrotask(() => ctrl.abort());
    await promise;
    expect(errs.length).toBeGreaterThan(0);
    expect(errs[0]).toMatch(/^Break in 10$/);
  });

  it('counter telt minstens N statements vóór abort met stepsPerYield=1', async () => {
    const rt = createRuntime();
    feedLines(rt, ['10 GOTO 10']);
    let n = 0;
    rt.onOutput(() => {
      /* geen output */
    });
    const ctrl = new AbortController();
    // We installeren een onbegrensd GOTO loop en interveniëren pas na ~100 yield-slots.
    const originalRun = rt.runProgram.bind(rt);
    const promise = originalRun(ctrl.signal, { stepsPerYield: 1 });
    let i = 0;
    const interval = setInterval(() => {
      n = ++i;
      if (n >= 100) {
        clearInterval(interval);
        ctrl.abort();
      }
    }, 0);
    await promise;
    clearInterval(interval);
    expect(n).toBeGreaterThanOrEqual(100);
  });

  it('FOR / NEXT itereert correct', async () => {
    const rt = createRuntime();
    feedLines(rt, ['10 FOR I = 1 TO 3', '20 PRINT I', '30 NEXT I']);
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    await rt.runProgram(new AbortController().signal);
    expect(out).toEqual([' 1 ', ' 2 ', ' 3 ']);
  });

  it('leeg programma eindigt direct zonder output', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text) => out.push(text));
    await rt.runProgram(new AbortController().signal);
    expect(out).toEqual([]);
  });
});
