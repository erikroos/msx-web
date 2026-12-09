import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

async function run(lines: string[]): Promise<{ out: string[]; errs: string[] }> {
  const rt = createRuntime();
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => {
    if (kind === 'err') errs.push(text);
    else out.push(text);
  });
  for (const l of lines) rt.run(l);
  const r = rt.run('RUN');
  if (r?.kind === 'async') await rt.runProgram(new AbortController().signal);
  return { out, errs };
}

describe('US-003 — besturing', () => {
  it('AC-003.1: GOTO overslaat regels', async () => {
    const { out } = await run(['10 GOTO 30', '20 PRINT "SKIP"', '30 PRINT "OK"']);
    expect(out).toEqual(['OK']);
  });

  it('AC-003.2: IF THEN ELSE — THEN-tak', async () => {
    const { out } = await run(['10 IF 5 > 3 THEN PRINT "YES" ELSE PRINT "NO"']);
    expect(out).toEqual(['YES']);
  });

  it('AC-003.2b: IF THEN ELSE — ELSE-tak', async () => {
    const { out } = await run(['10 IF 0 THEN PRINT "YES" ELSE PRINT "NO"']);
    expect(out).toEqual(['NO']);
  });

  it('AC-003.3: FOR I = 1 TO 3', async () => {
    const { out } = await run(['10 FOR I = 1 TO 3', '20 PRINT I', '30 NEXT I']);
    expect(out).toEqual([' 1 ', ' 2 ', ' 3 ']);
  });

  it('AC-003.4: FOR I = 10 TO 1 STEP -2', async () => {
    const { out } = await run(['10 FOR I = 10 TO 1 STEP -2', '20 PRINT I', '30 NEXT']);
    expect(out).toEqual([' 10 ', ' 8 ', ' 6 ', ' 4 ', ' 2 ']);
  });

  it('AC-003.5: GOSUB + RETURN + END', async () => {
    const { out } = await run(['10 GOSUB 100', '20 END', '100 PRINT "SUB"', '110 RETURN']);
    expect(out).toEqual(['SUB']);
  });

  it('AC-003.6: NEXT zonder FOR', async () => {
    const { errs } = await run(['10 NEXT I']);
    expect(errs).toEqual(['NEXT without FOR in 10']);
  });

  it('AC-003.7: RETURN zonder GOSUB', async () => {
    const { errs } = await run(['10 RETURN']);
    expect(errs).toEqual(['RETURN without GOSUB in 10']);
  });

  it('AC-003.8: GOTO naar niet-bestaande regel', async () => {
    const { errs } = await run(['10 GOTO 999']);
    expect(errs).toEqual(['Undefined line number in 10']);
  });

  it('AC-003.9: PRINT "A" : END → regel 20 niet uitgevoerd', async () => {
    const { out } = await run(['10 PRINT "A" : END', '20 PRINT "B"']);
    expect(out).toEqual(['A']);
  });

  it('AC-003.10: string-vergelijking in IF', async () => {
    const { out } = await run(['10 A$ = "YES"', '20 IF A$ = "YES" THEN PRINT "OK"']);
    expect(out).toEqual(['OK']);
  });

  it('edge: GOSUB-stack > 16 → Out of memory', async () => {
    const { errs } = await run(['10 GOSUB 10']);
    expect(errs).toEqual(['Out of memory in 10']);
  });

  it('guard (F1 uit code-review): GOTO uit FOR-body laat frame op scheduler-stack', async () => {
    // Documentatie-test: slice 3 valideert dit MSX-authentieke gedrag niet,
    // maar legt het waargenomen pad vast zodat een refactor het niet stil
    // verandert. Zie slice-doc §Wat deze slice níét valideert.
    //
    // Wat er gebeurt: de FOR-frame blijft op de scheduler-stack bestaan na
    // GOTO 50. De NEXT op regel 60 neemt die frame op, verhoogt I, en
    // springt terug naar stmt-na-FOR op regel 10 → regel 20 → GOTO 50 →
    // PRINT I (nu 2) → NEXT (I=3, loopFinished, frame pop) → doorgaan na
    // regel 60 → einde van programma. Netto: 2 PRINT-regels (I=1 en I=2),
    // terwijl een "cleane" GOTO-escape maar 1 PRINT zou geven en vervolgens
    // END (regel 40) zou raken.
    const { out } = await run([
      '10 FOR I = 1 TO 2',
      '20 GOTO 50',
      '30 NEXT',
      '40 END',
      '50 PRINT I',
      '60 NEXT',
    ]);
    expect(out).toEqual([' 1 ', ' 2 ']);
  });

  it('edge: STEP 0 → oneindige lus, abort → Break', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    const errs: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
      else out.push(text);
    });
    rt.run('10 FOR I = 1 TO 5 STEP 0');
    rt.run('20 NEXT');
    const ctrl = new AbortController();
    const promise = rt.runProgram(ctrl.signal, { stepsPerYield: 1 });
    // laat een paar iteraties lopen, dan abort
    let ticks = 0;
    const interval = setInterval(() => {
      if (++ticks >= 50) {
        clearInterval(interval);
        ctrl.abort();
      }
    }, 0);
    await promise;
    clearInterval(interval);
    expect(errs.length).toBe(1);
    expect(errs[0]).toMatch(/^Break in (10|20)$/);
  });
});
