import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyBuffer } from '../../src/interpreter/key-buffer';
import { createRuntime } from '../../src/interpreter/runtime';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

const CANT = { kind: 'err', text: "Can't continue" };

function setup(...lines: string[]) {
  const tapeStore = new InMemoryTapeStore();
  const rt = createRuntime({
    tapeStore,
    lastProgramNameStore: new InMemoryLastProgramNameStore(),
  });
  const log: string[] = [];
  rt.onOutput((text) => log.push(text));
  for (const l of lines) rt.run(l);
  /** Directe regel, zoals de REPL: start de scheduler als dat nodig is. */
  const enter = async (line: string, signal = new AbortController().signal): Promise<void> => {
    const r = rt.run(line);
    if (r?.kind === 'async') {
      await rt.runProgram(signal, r.resume ? { resume: true } : {});
    } else if (r !== null) {
      log.push(r.text);
    }
  };
  return { rt, tapeStore, log, enter, take: (): string[] => log.splice(0) };
}

/** Een signaal dat bij de k-de controle "afgebroken" meldt. */
function abortingAt(k: number): AbortSignal {
  let checks = 0;
  return {
    get aborted() {
      return ++checks >= k;
    },
    addEventListener() {},
    removeEventListener() {},
  } as unknown as AbortSignal;
}

afterEach(() => vi.unstubAllGlobals());

describe('US-018 — STOP en CONT', () => {
  it('AC-018.1/2: STOP breekt af, CONT gaat verder', async () => {
    const { enter, take } = setup('10 PRINT "A"', '20 STOP', '30 PRINT "B"');
    await enter('RUN');
    expect(take()).toEqual(['A', 'Break in 20']);
    await enter('CONT');
    expect(take()).toEqual(['B']);
  });

  it('AC-018.3: variabelen en DATA-pointer blijven, variabelen zijn aanpasbaar', async () => {
    const { enter, take } = setup('10 DATA 1,2', '20 READ A : STOP', '30 READ B : PRINT A; B');
    await enter('RUN');
    await enter('A = 5');
    take();
    await enter('CONT');
    expect(take()).toEqual([' 5  2 ']);
  });

  it('AC-018.4: FOR en GOSUB blijven bewaard, midden op een regel', async () => {
    const { enter, take } = setup(
      '10 FOR I = 1 TO 3',
      '20 GOSUB 100',
      '30 NEXT',
      '40 END',
      '100 PRINT I : STOP : RETURN',
    );
    await enter('RUN');
    expect(take()).toEqual([' 1 ', 'Break in 100']);
    await enter('CONT');
    expect(take()).toEqual([' 2 ', 'Break in 100']);
    await enter('CONT');
    expect(take()).toEqual([' 3 ', 'Break in 100']);
    await enter('CONT');
    expect(take()).toEqual([]);
    await enter('CONT');
    expect(take()).toEqual(["Can't continue"]);
  });

  it('AC-018.5: onderbreken op elk punt en hervatten slaat niets over', async () => {
    // setTimeout(0) per stap zou seconden kosten; een microtask volstaat.
    vi.stubGlobal('setTimeout', (fn: () => void) => queueMicrotask(fn));
    const program = [
      '10 FOR I = 1 TO 50',
      '20 GOSUB 100',
      '30 NEXT',
      '40 GOTO 60',
      '50 N = 0',
      '60 FOR J = 1 TO 0',
      '70 N = 0',
      '80 NEXT',
      '90 IF I > 0 THEN GOTO 95',
      '92 N = 0',
      '95 PRINT I; N',
      '99 END',
      '100 N = N + 1 : RETURN',
    ];
    let breakPoints = 0;
    for (let k = 1; k < 1000; k++) {
      const { rt, log } = setup(...program);
      await rt.runProgram(abortingAt(k), { stepsPerYield: 1 });
      const broken = log.some((t) => t.startsWith('Break in '));
      if (broken) {
        expect(rt.run('CONT'), `breekpunt ${k}`).toEqual({ kind: 'async', resume: true });
        await rt.runProgram(new AbortController().signal, { resume: true, stepsPerYield: 1 });
      }
      expect(
        log.filter((t) => !t.startsWith('Break')),
        `breekpunt ${k}`,
      ).toEqual([' 51  50 ']);
      if (!broken) break;
      breakPoints++;
    }
    expect(breakPoints).toBeGreaterThan(200);
  });

  it('AC-018.7: niets onderbroken', () => {
    expect(setup().rt.run('CONT')).toEqual(CANT);
  });

  it.each([
    ['(a) einde van het programma', '20 A = 1'],
    ['(b) END', '20 END'],
    ['(c) runtime-fout', '20 A = 1/0'],
  ])('AC-018.8 %s gooit de toestand weg', async (_naam, second) => {
    const { rt, enter } = setup('10 STOP', second);
    await enter('RUN');
    await enter('CONT');
    expect(rt.run('CONT')).toEqual(CANT);
  });

  it.each([
    ['regel toevoegen', '15 REM'],
    ['regel vervangen', '20 PRINT "C"'],
    ['regel verwijderen', '20'],
    ['NEW', 'NEW'],
    ['geslaagde LOAD', 'LOAD "CAS:X"'],
  ])('AC-018.9: na %s kan CONT niet meer', async (_naam, change) => {
    const { rt, enter, tapeStore } = setup('10 STOP', '20 PRINT "B"');
    tapeStore.save('X', { source: '10 PRINT "X"', savedAt: '2026-12-20T00:00:00.000Z' });
    await enter('RUN');
    await enter(change);
    expect(rt.run('CONT')).toEqual(CANT);
  });

  it.each(['LIST', 'PRINT 1', 'A = 1', 'PRINT 1/0', 'LOAD "CAS:NOPE"', 'SAVE "CAS:Y"', '30'])(
    'AC-018.9: na %s werkt CONT nog',
    async (line) => {
      const { enter, take } = setup('10 STOP', '20 PRINT "B"');
      await enter('RUN');
      await enter(line);
      take();
      await enter('CONT');
      expect(take()).toEqual(['B']);
    },
  );

  it('AC-018.10: CONT in een programmaregel of in een IF', async () => {
    const inProgram = setup('10 CONT');
    await inProgram.enter('RUN');
    expect(inProgram.take()).toEqual(["Can't continue in 10"]);

    const broken = setup('10 STOP', '20 PRINT "B"');
    await broken.enter('RUN');
    expect(broken.rt.run('IF 1 THEN CONT')).toEqual(CANT);
  });

  it('AC-018.11: STOP in directe modus doet niets', async () => {
    const { rt, enter, take } = setup('10 STOP', '20 PRINT "B"');
    await enter('RUN');
    expect(rt.run('STOP')).toBeNull();
    take();
    await enter('CONT');
    expect(take()).toEqual(['B']);
  });

  it('AC-018.12: RUN na een break begint opnieuw', async () => {
    const { enter, take } = setup('10 PRINT A', '20 A = 5 : STOP');
    await enter('RUN');
    await enter('RUN');
    expect(take()).toEqual([' 0 ', 'Break in 20', ' 0 ', 'Break in 20']);
  });

  it('AC-018.14: hervat binnen een IF-tak', async () => {
    const { enter, take } = setup('10 IF 1 = 1 THEN STOP : PRINT "X"', '20 PRINT "Y"');
    await enter('RUN');
    expect(take()).toEqual(['Break in 10']);
    await enter('CONT');
    expect(take()).toEqual(['X', 'Y']);
  });

  it('AC-018.16: A = 5 : CONT; wat na CONT staat vervalt', async () => {
    const { enter, take } = setup('10 STOP', '20 PRINT A');
    await enter('RUN');
    take();
    await enter('A = 5 : CONT : PRINT "NOOIT"');
    expect(take()).toEqual([' 5 ']);
  });

  it('een fout vóór CONT op de directe regel: niet hervatten, wel later', async () => {
    const { enter, take } = setup('10 STOP', '20 PRINT "B"');
    await enter('RUN');
    take();
    await enter('A = 1/0 : CONT');
    expect(take()).toEqual(['Division by 0']);
    await enter('CONT');
    expect(take()).toEqual(['B']);
  });

  it('CONT leegt de INKEY$-buffer (aanname 13)', async () => {
    const { rt, enter, take } = setup('10 STOP', '20 PRINT "[" + INKEY$ + "]"');
    const keys = new KeyBuffer();
    rt.setKeyBuffer(keys);
    await enter('RUN');
    keys.push('q');
    take();
    await enter('CONT');
    expect(take()).toEqual(['[]']);
  });

  it('STOP en CONT in LIST', () => {
    const { rt, log } = setup('10 stop : cont');
    rt.run('LIST');
    expect(log).toEqual(['10 STOP : CONT']);
  });
});

describe('US-003 — hele IF-tak (AC-003.10/11)', () => {
  it('AC-003.10: GOSUB in een tak keert terug naar de rest van de tak', async () => {
    const { enter, take } = setup(
      '10 IF 1 = 1 THEN GOSUB 100 : PRINT "NA"',
      '20 END',
      '100 RETURN',
    );
    await enter('RUN');
    expect(take()).toEqual(['NA']);
  });

  it('AC-003.11: FOR ... NEXT binnen een tak', async () => {
    const { enter, take } = setup('10 IF 1 = 1 THEN FOR I = 1 TO 3 : PRINT I : NEXT');
    await enter('RUN');
    expect(take()).toEqual([' 1 ', ' 2 ', ' 3 ']);
  });

  it('ELSE-tak en geneste IF blijven werken', async () => {
    const { enter, take } = setup(
      '10 FOR I = 1 TO 3',
      '20 IF I > 1 THEN IF I > 2 THEN PRINT "C" ELSE PRINT "B" ELSE PRINT "A"',
      '30 NEXT',
    );
    await enter('RUN');
    expect(take()).toEqual(['A', 'B', 'C']);
  });
});

describe('US-003 — NEXT zoeken slaat andere IF-takken over (AC-003.12)', () => {
  it('een lus van nul keer springt niet een tak in', async () => {
    const { enter, take } = setup(
      '10 FOR I = 1 TO 0',
      '20 IF I = 99 THEN NEXT I : PRINT "IN IF"',
      '30 PRINT "BODY"',
      '40 NEXT I',
      '50 PRINT "NA"',
    );
    await enter('RUN');
    expect(take()).toEqual(['NA']);
  });

  it('een lus van nul keer binnen een tak vindt zijn eigen NEXT', async () => {
    const { enter, take } = setup(
      '10 IF 1 = 1 THEN FOR I = 1 TO 0 : PRINT "X" : NEXT : PRINT "NA"',
    );
    await enter('RUN');
    expect(take()).toEqual(['NA']);
  });
});
