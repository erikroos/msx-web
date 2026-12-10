import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

async function runProgram(lines: string[]): Promise<{ out: string[]; errs: string[] }> {
  const rt = createRuntime();
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => {
    if (kind === 'err') errs.push(text);
    else out.push(text);
  });
  for (const line of lines) rt.run(line);
  const ctrl = new AbortController();
  await rt.runProgram(ctrl.signal);
  return { out, errs };
}

describe('runtime — US-005 DATA/READ/RESTORE', () => {
  it('AC-005.1: READ A,B,C uit DATA 1,2,3 → PRINT A+B+C = 6', async () => {
    const { out, errs } = await runProgram(['10 DATA 1,2,3', '20 READ A,B,C', '30 PRINT A+B+C']);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 6 ']);
  });

  it('AC-005.2: meer READs dan items → Out of DATA in 20', async () => {
    const { errs } = await runProgram(['10 DATA 1', '20 READ A,B']);
    expect(errs).toEqual(['Out of DATA in 20']);
  });

  it('AC-005.3: RESTORE zet pointer op begin → A=1, B=1', async () => {
    const { out, errs } = await runProgram([
      '10 DATA 1,2,3',
      '20 READ A',
      '30 RESTORE',
      '40 READ B',
      '50 PRINT A;B',
    ]);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 1  1 ']);
  });

  it('AC-005.4: RESTORE 20 → pointer op eerste DATA ≥ regel 20 → A=1, B=3', async () => {
    const { out, errs } = await runProgram([
      '10 DATA 1,2',
      '20 DATA 3,4',
      '30 READ A',
      '40 RESTORE 20',
      '50 READ B',
      '60 PRINT A;B',
    ]);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 1  3 ']);
  });

  it('AC-005.5: READ A (numeriek) op "HELLO" (string-DATA) → Type mismatch in 20', async () => {
    const { errs } = await runProgram(['10 DATA "HELLO"', '20 READ A']);
    expect(errs).toEqual(['Type mismatch in 20']);
  });

  it('Edge US-005c: RESTORE 999 → eerstvolgende READ → Out of DATA in 30', async () => {
    const { errs } = await runProgram(['10 DATA 1,2', '20 RESTORE 999', '30 READ A']);
    expect(errs).toEqual(['Out of DATA in 30']);
  });

  it('Edge US-005d: RUN reset DATA-pointer', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'out') out.push(text);
    });
    rt.run('10 DATA 1,2');
    rt.run('20 READ A');
    rt.run('30 PRINT A');
    const ctrl = new AbortController();
    await rt.runProgram(ctrl.signal);
    await rt.runProgram(ctrl.signal);
    // Twee RUN's; beide lezen A=1 omdat pointer bij elke RUN reset.
    expect(out).toEqual([' 1 ', ' 1 ']);
  });

  it('Edge US-005e: DATA "A, B" (quoted met komma) → één item met komma', async () => {
    const { out, errs } = await runProgram(['10 DATA "A, B"', '20 READ A$', '30 PRINT A$']);
    expect(errs).toEqual([]);
    expect(out).toEqual(['A, B']);
  });

  it('Edge US-005f: READ A$ op numeriek DATA-item → Type mismatch in 20 (BR-4)', async () => {
    const { errs } = await runProgram(['10 DATA 42', '20 READ A$']);
    expect(errs).toEqual(['Type mismatch in 20']);
  });

  it('Edge US-005g: READ A,B,C,D over DATA-regel-grens heen', async () => {
    const { out, errs } = await runProgram([
      '10 DATA 1,2',
      '20 DATA 3,4',
      '30 READ A,B,C,D',
      '40 PRINT A+B+C+D',
    ]);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 10 ']);
  });
});
