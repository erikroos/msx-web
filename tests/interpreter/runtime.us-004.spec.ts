import { describe, expect, it } from 'vitest';
import {
  type InputController,
  type InputRequest,
  type InputResult,
  makeTestInputController,
} from '../../src/interpreter/input-controller';
import { createRuntime } from '../../src/interpreter/runtime';

async function runWithInput(
  lines: string[],
  answers: string[],
): Promise<{ out: string[]; errs: string[] }> {
  const rt = createRuntime();
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => {
    if (kind === 'err') errs.push(text);
    else out.push(text);
  });
  rt.setInputController(makeTestInputController(answers));
  for (const line of lines) rt.run(line);
  const ctrl = new AbortController();
  await rt.runProgram(ctrl.signal);
  return { out, errs };
}

/** Tracking-wrapper rond makeTestInputController: vangt elke req.prompt op (slice 6d, B3). */
function trackingInputController(answers: string[]): {
  controller: InputController;
  prompts: string[];
} {
  const prompts: string[] = [];
  const inner = makeTestInputController(answers);
  const controller: InputController = {
    request(req: InputRequest): Promise<InputResult> {
      prompts.push(req.prompt);
      return inner.request(req);
    },
  };
  return { controller, prompts };
}

async function runCapturingPrompts(
  lines: string[],
  answers: string[],
): Promise<{ out: string[]; errs: string[]; prompts: string[] }> {
  const rt = createRuntime();
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => {
    if (kind === 'err') errs.push(text);
    else out.push(text);
  });
  const { controller, prompts } = trackingInputController(answers);
  rt.setInputController(controller);
  for (const line of lines) rt.run(line);
  const ctrl = new AbortController();
  await rt.runProgram(ctrl.signal);
  return { out, errs, prompts };
}

describe('runtime — US-004 INPUT', () => {
  // De prompt wordt door de UI (niet de runtime) als REPL-prefix getoond
  // (aanname 2 slice-doc). Runtime-tests gebruiken de test-stub en zien
  // dus alleen PRINT-output in `out`; de prompt-echo is UI-verantwoordelijk
  // en wordt getest in tests/ui/input.spec.ts.

  it('AC-004.1: INPUT A → user typt 7 → PRINT A*2 → " 14 "', async () => {
    const { out, errs } = await runWithInput(['10 INPUT A', '20 PRINT A*2'], ['7']);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 14 ']);
  });

  it('AC-004.2 (6d-r2): INPUT "NAAM? ", N$ → prompt exact "NAAM? " (geen dubbel-?)', async () => {
    const { out, errs, prompts } = await runCapturingPrompts(
      ['10 INPUT "NAAM? ", N$', '20 PRINT "HI " + N$'],
      ['ANN'],
    );
    expect(errs).toEqual([]);
    expect(out).toEqual(['HI ANN']);
    expect(prompts).toEqual(['NAAM? ']);
  });

  it('AC-004.6 (6d): INPUT "NAAM";N$ → prompt "NAAM? " (auto-? via ;)', async () => {
    const { out, errs, prompts } = await runCapturingPrompts(
      ['10 INPUT "NAAM";N$', '20 PRINT "HI " + N$'],
      ['ANN'],
    );
    expect(errs).toEqual([]);
    expect(out).toEqual(['HI ANN']);
    expect(prompts).toEqual(['NAAM? ']);
  });

  it('AC-004.6-edge (6d): INPUT "Naam? ";N$ → prompt "Naam? ? " (dubbel, MSX-authentiek)', async () => {
    const { prompts } = await runCapturingPrompts(['10 INPUT "Naam? ";N$'], ['x']);
    expect(prompts).toEqual(['Naam? ? ']);
  });

  it('AC-004.7 (6d): INPUT A zonder prompt-string → prompt "? "', async () => {
    const { prompts } = await runCapturingPrompts(['10 INPUT A'], ['42']);
    expect(prompts).toEqual(['? ']);
  });

  it('AC-004.3: INPUT A → user typt abc → ?Redo from start, dan 5 → " 10 "', async () => {
    const { out, errs } = await runWithInput(['10 INPUT A', '20 PRINT A*2'], ['abc', '5']);
    expect(errs).toEqual(['?Redo from start']);
    expect(out).toEqual([' 10 ']);
  });

  it('Edge US-004a: INPUT N$ + lege Enter → N$ = ""', async () => {
    const { out, errs } = await runWithInput(['10 INPUT N$', '20 PRINT "<"+N$+">"'], ['']);
    expect(errs).toEqual([]);
    expect(out).toEqual(['<>']);
  });

  it('Edge US-004b: INPUT A, B + user typt alleen 5 → ?Redo from start, dan 3,5 → " 8 "', async () => {
    const { out, errs } = await runWithInput(['10 INPUT A, B', '20 PRINT A+B'], ['5', '3, 5']);
    expect(errs).toEqual(['?Redo from start']);
    expect(out).toEqual([' 8 ']);
  });

  it('Edge US-004c: INPUT A, B + user typt "3, 5" → A=3, B=5', async () => {
    const { out, errs } = await runWithInput(['10 INPUT A, B', '20 PRINT A;B'], ['3, 5']);
    expect(errs).toEqual([]);
    expect(out).toEqual([' 3  5 ']);
  });

  it('Edge US-004d: INPUT A + user typt "3, 5" → ?Redo from start (teveel waarden)', async () => {
    const { out, errs } = await runWithInput(['10 INPUT A', '20 PRINT A'], ['3, 5', '7']);
    expect(errs).toEqual(['?Redo from start']);
    expect(out).toEqual([' 7 ']);
  });

  it('Edge US-004f: VAL-notatie werkt (.5, 1E3, -5)', async () => {
    const r1 = await runWithInput(['10 INPUT A', '20 PRINT A'], ['.5']);
    expect(r1.out).toEqual([' .5 ']);
    const r2 = await runWithInput(['10 INPUT A', '20 PRINT A'], ['1E3']);
    expect(r2.out).toEqual([' 1000 ']);
    const r3 = await runWithInput(['10 INPUT A', '20 PRINT A'], ['-5']);
    expect(r3.out).toEqual(['-5 ']);
  });

  it('Edge US-004e: Esc tijdens INPUT → Break in 10', async () => {
    const rt = createRuntime();
    const out: string[] = [];
    const errs: string[] = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
      else out.push(text);
    });
    // Een controller die nooit antwoordt tot abort.
    rt.setInputController({
      request: ({ signal }) =>
        new Promise((_resolve, reject) => {
          const onAbort = (): void => {
            signal.removeEventListener('abort', onAbort);
            reject(new DOMException('aborted', 'AbortError'));
          };
          if (signal.aborted) {
            reject(new DOMException('aborted', 'AbortError'));
            return;
          }
          signal.addEventListener('abort', onAbort, { once: true });
        }),
    });
    rt.run('10 INPUT A');
    rt.run('20 PRINT A');
    const ctrl = new AbortController();
    const p = rt.runProgram(ctrl.signal);
    // Abort op volgende macrotask.
    setTimeout(() => ctrl.abort(), 0);
    await p;
    expect(errs).toEqual(['Break in 10']);
  });
});
