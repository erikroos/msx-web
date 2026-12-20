import { describe, expect, it } from 'vitest';
import { KeyState } from '../../src/interpreter/key-state';
import { createRuntime } from '../../src/interpreter/runtime';

function setup(...keys: string[]) {
  const rt = createRuntime();
  const state = new KeyState();
  for (const k of keys) state.press(k);
  rt.setKeyState(state);
  const out: string[] = [];
  rt.onOutput((text) => out.push(text));
  return { rt, out };
}

async function runProg(lines: string[], ...keys: string[]): Promise<string[]> {
  const { rt, out } = setup(...keys);
  for (const l of lines) rt.run(l);
  await rt.runProgram(new AbortController().signal);
  return out;
}

describe('US-016 — STICK en STRIG', () => {
  it('AC-016.1: niets ingedrukt, ook in kleine letters', async () => {
    expect(await runProg(['10 print stick(0); strig(0)'])).toEqual([' 0  0 ']);
  });
  it('AC-016.2/6: pijl en spatie', async () => {
    expect(await runProg(['10 PRINT STICK(0); STRIG(0)'], 'ArrowRight', ' ')).toEqual([' 3 -1 ']);
  });
  it('AC-016.7: geen joysticks', async () => {
    const lines = ['10 PRINT STICK(1); STICK(2); STRIG(1); STRIG(4)'];
    expect(await runProg(lines, 'ArrowUp', ' ')).toEqual([' 0  0  0  0 ']);
  });
  it('AC-016.7: buiten bereik en verkeerd type', () => {
    const { rt } = setup();
    for (const src of ['PRINT STICK(3)', 'PRINT STICK(-1)', 'PRINT STRIG(5)', 'PRINT STRIG(-1)']) {
      expect(rt.run(src), src).toEqual({ kind: 'err', text: 'Illegal function call' });
    }
    expect(rt.run('PRINT STICK("A")')).toEqual({ kind: 'err', text: 'Type mismatch' });
  });
  it('BR-32: n wordt naar beneden afgerond', () => {
    const { rt } = setup('ArrowUp');
    expect(rt.run('PRINT STICK(0.9)')).toEqual({ kind: 'out', text: ' 1 ' });
  });
  it('zonder haakjes → Syntax error', () => {
    const { rt } = setup();
    expect(rt.run('PRINT STICK')).toEqual({ kind: 'err', text: 'Syntax error' });
  });
  it('LIST toont de aanroep genormaliseerd', () => {
    const { rt, out } = setup();
    rt.run('10 a = stick(0) + strig(1)');
    rt.run('LIST');
    expect(out).toEqual(['10 A = STICK(0) + STRIG(1)']);
  });
});
