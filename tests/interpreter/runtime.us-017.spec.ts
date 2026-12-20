import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import type { SoundApi } from '../../src/interpreter/sound-api';

/** Nep-geluid: elke toon klinkt tot de test `finish()` aanroept. */
function fakeSound() {
  const pending: Array<() => void> = [];
  let count = 0;
  const api: SoundApi = {
    beep(signal) {
      count++;
      return new Promise((resolve, reject) => {
        pending.push(resolve);
        signal?.addEventListener('abort', () => reject(new DOMException('x', 'AbortError')));
      });
    },
  };
  return { api, count: () => count, finish: () => pending.shift()?.() };
}

function setup() {
  const rt = createRuntime();
  const sound = fakeSound();
  rt.setSoundApi(sound.api);
  const out: string[] = [];
  const errs: string[] = [];
  rt.onOutput((text, kind) => (kind === 'err' ? errs : out).push(text));
  return { rt, sound, out, errs };
}

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('US-017 — BEEP', () => {
  it('AC-017.1: directe modus, één toon, geen uitvoer', () => {
    const { rt, sound, out } = setup();
    expect(rt.run('BEEP')).toBeNull();
    expect(sound.count()).toBe(1);
    expect(out).toEqual([]);
  });

  it('AC-017.2: A verschijnt pas na de toon', async () => {
    const { rt, sound, out } = setup();
    rt.run('10 BEEP : PRINT "A"');
    const done = rt.runProgram(new AbortController().signal);
    await tick();
    expect(out).toEqual([]);
    sound.finish();
    await done;
    expect(out).toEqual(['A']);
  });

  it('AC-017.3: drie tonen na elkaar', async () => {
    const { rt, sound } = setup();
    for (const l of ['10 FOR I = 1 TO 3', '20 BEEP', '30 NEXT']) rt.run(l);
    const done = rt.runProgram(new AbortController().signal);
    for (let n = 1; n <= 3; n++) {
      await tick();
      expect(sound.count()).toBe(n);
      sound.finish();
    }
    await done;
    expect(sound.count()).toBe(3);
  });

  it('AC-017.4: Esc tijdens de toon → Break in 10', async () => {
    const { rt, errs, out } = setup();
    rt.run('10 BEEP : PRINT "A"');
    const ctrl = new AbortController();
    const done = rt.runProgram(ctrl.signal);
    await tick();
    ctrl.abort();
    await done;
    expect(errs).toEqual(['Break in 10']);
    expect(out).toEqual([]);
  });

  it('AC-017.5: BEEP 1 → Syntax error', () => {
    const { rt, sound } = setup();
    expect(rt.run('BEEP 1')).toEqual({ kind: 'err', text: 'Syntax error' });
    expect(sound.count()).toBe(0);
  });

  it('AC-017.7: LIST normaliseert en RUN piept een keer', async () => {
    const { rt, sound, out } = setup();
    rt.run('10 if 1 then beep');
    rt.run('LIST');
    expect(out).toEqual(['10 IF 1 THEN BEEP']);
    const done = rt.runProgram(new AbortController().signal);
    await tick();
    sound.finish();
    await done;
    expect(sound.count()).toBe(1);
  });
});
