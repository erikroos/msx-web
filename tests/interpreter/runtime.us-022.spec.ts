import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

function setup(...lines: string[]) {
  const rt = createRuntime({
    tapeStore: new InMemoryTapeStore(),
    lastProgramNameStore: new InMemoryLastProgramNameStore(),
  });
  const log: string[] = [];
  rt.onOutput((text) => log.push(text));
  for (const l of lines) rt.run(l);
  const enter = async (line: string): Promise<void> => {
    const r = rt.run(line);
    if (r?.kind === 'async') {
      await rt.runProgram(new AbortController().signal, r.resume ? { resume: true } : {});
    } else if (r !== null) {
      log.push(r.text);
    }
  };
  return { rt, log, enter, take: (): string[] => log.splice(0) };
}

const TRUE = ['-1 '];

/** Twee opeenvolgende getallen na `RANDOMIZE 7`, zoals PRINT ze toont (A en B). */
async function referenceAB(enter: (l: string) => Promise<void>, take: () => string[]) {
  await enter('RANDOMIZE 7');
  await enter('PRINT RND(1)');
  await enter('PRINT RND(1)');
  const [a, b] = take();
  expect(a).toBeDefined();
  expect(b).toBeDefined();
  expect(a).not.toEqual(b);
  return { a: a as string, b: b as string };
}

describe('US-022 — RANDOMIZE en seedbare RND (BR-38)', () => {
  it('AC-022.1: dezelfde seed, hetzelfde getal', async () => {
    const { enter, take } = setup();
    await enter('RANDOMIZE 7 : A = RND(1) : RANDOMIZE 7 : B = RND(1) : PRINT A = B');
    expect(take()).toEqual(TRUE);
  });

  it('AC-022.2: andere seed, ander getal', async () => {
    const { enter, take } = setup();
    await enter('RANDOMIZE 1 : A = RND(1) : RANDOMIZE 2 : B = RND(1) : PRINT A <> B');
    expect(take()).toEqual(TRUE);
  });

  it('AC-022.3: een programma geeft na dezelfde seed dezelfde uitvoer', async () => {
    const { enter, take } = setup('10 FOR I = 1 TO 5 : PRINT RND(1) : NEXT');
    await enter('RANDOMIZE 7');
    await enter('RUN');
    const first = take();
    await enter('RANDOMIZE 7');
    await enter('RUN');
    const second = take();
    expect(second).toEqual(first);
    expect(first).toHaveLength(5);
    expect(new Set(first).size).toBeGreaterThan(1);
    for (const text of first) {
      const v = Number(text);
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('AC-022.4: RND met een negatief argument zet de generator', async () => {
    const { enter, take } = setup();
    await enter('A = RND(-3) : B = RND(-3) : PRINT A = B');
    await enter('X = RND(-3) : Y = RND(1) : X2 = RND(-3) : Y2 = RND(1) : PRINT Y = Y2');
    await enter('PRINT RND(-3) <> RND(-4)');
    expect(take()).toEqual([...TRUE, ...TRUE, ...TRUE]);
  });

  it('AC-022.5: RUN zet de generator niet terug', async () => {
    const { enter, take } = setup();
    const { a, b } = await referenceAB(enter, take);
    await enter('10 PRINT RND(1)');
    await enter('RANDOMIZE 7');
    await enter('RUN');
    await enter('RUN');
    expect(take()).toEqual([a, b]);
  });

  it('AC-022.6: NEW zet de generator niet terug', async () => {
    const { enter, take } = setup();
    const { a, b } = await referenceAB(enter, take);
    await enter('10 PRINT RND(1)');
    await enter('RANDOMIZE 7');
    await enter('RUN');
    await enter('NEW');
    await enter('10 PRINT RND(1)');
    await enter('RUN');
    expect(take()).toEqual([a, b]);
  });

  it('AC-022.7: CONT zet de generator niet terug', async () => {
    const { enter, take } = setup();
    const { a, b } = await referenceAB(enter, take);
    await enter('10 PRINT RND(1)');
    await enter('20 STOP');
    await enter('30 PRINT RND(1)');
    await enter('RANDOMIZE 7');
    await enter('RUN');
    await enter('CONT');
    expect(take()).toEqual([a, 'Break in 20', b]);
  });

  it('AC-022.8: RANDOMIZE: fouten en randgevallen', async () => {
    const { enter, take } = setup();
    await enter('RANDOMIZE');
    await enter('RANDOMIZE "A"');
    await enter('RANDOMIZE 1E999');
    expect(take()).toEqual(['Syntax error', 'Type mismatch', 'Illegal function call']);
    await enter('RANDOMIZE 1.5');
    await enter('RANDOMIZE -2');
    expect(take()).toEqual([]);
    await enter('RANDOMIZE 0 : A = RND(1) : RANDOMIZE -0 : B = RND(1) : PRINT A = B');
    expect(take()).toEqual(TRUE);
  });

  it('AC-022.9: RND(0) is het volgende getal; zonder seed verschillen de getallen', async () => {
    const { enter, take } = setup();
    await enter('RANDOMIZE 7 : A = RND(1) : RANDOMIZE 7 : B = RND(0) : PRINT A = B');
    expect(take()).toEqual(TRUE);
    await enter('PRINT RND(1)');
    await enter('PRINT RND(1)');
    await enter('PRINT RND(1)');
    const three = take();
    expect(new Set(three).size).toBeGreaterThanOrEqual(2);
  });

  it('AC-022.8: RND met een argument dat geen getal is (NaN) is een fout', async () => {
    const { enter, take } = setup();
    await enter('PRINT RND((-8)^(1/3))');
    await enter('PRINT RND(-1E999)');
    await enter('RANDOMIZE (-8)^(1/3)');
    expect(take()).toEqual([
      'Illegal function call',
      'Illegal function call',
      'Illegal function call',
    ]);
  });

  it('RND met tekst of meer argumenten', async () => {
    const { enter, take } = setup();
    await enter('PRINT RND("A")');
    await enter('PRINT RND(1, 2)');
    expect(take()).toEqual(['Type mismatch', 'Illegal function call']);
  });

  it('LIST: RANDOMIZE en RND', async () => {
    const { enter, take } = setup('10 randomize 3 : x = rnd(-1) + rnd(1)');
    await enter('LIST');
    expect(take()).toEqual(['10 RANDOMIZE 3 : X = RND(-1) + RND(1)']);
  });
});
