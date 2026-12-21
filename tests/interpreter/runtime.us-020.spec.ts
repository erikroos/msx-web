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

/** Voert het programma uit en geeft de uitvoer terug. */
async function run(...lines: string[]): Promise<string[]> {
  const { enter, take } = setup(...lines);
  await enter('RUN');
  return take();
}

describe('US-020 — Arrays (BR-36)', () => {
  it('AC-020.1: DIM, schrijven en lezen', async () => {
    expect(await run('10 DIM A(3)', '20 A(3) = 7', '30 PRINT A(3); A(0)')).toEqual([' 7  0 ']);
  });

  it('AC-020.2: twee dimensies', async () => {
    expect(
      await run(
        '10 DIM M(2,3)',
        '20 M(2,3) = 5 : M(1,1) = 9',
        '30 PRINT M(2,3); M(1,1); M(0,0); M(1,2)',
      ),
    ).toEqual([' 5  9  0  0 ']);
  });

  it('AC-020.3: stringrij', async () => {
    expect(await run('10 DIM N$(2)', '20 N$(1) = "HI"', '30 PRINT N$(1); N$(0); "."')).toEqual([
      'HI.',
    ]);
  });

  it('AC-020.4: A en A(…) zijn verschillend', async () => {
    expect(await run('10 A = 5 : DIM A(2)', '20 PRINT A; A(0)')).toEqual([' 5  0 ']);
  });

  it('AC-020.5: automatisch aanmaken met grens 10', async () => {
    expect(await run('10 A(10) = 1 : PRINT A(10)')).toEqual([' 1 ']);
    expect(await run('10 A(11) = 1')).toEqual(['Subscript out of range in 10']);
    expect(await run('10 B(10,10) = 2 : PRINT B(10,10)')).toEqual([' 2 ']);
  });

  it('AC-020.6: Subscript out of range', async () => {
    const err = ['Subscript out of range in 20'];
    expect(await run('10 DIM A(3)', '20 A(4) = 1')).toEqual(err);
    expect(await run('10 DIM A(3)', '20 PRINT A(-1)')).toEqual(err);
    expect(await run('10 DIM A(3)', '20 PRINT A(1,1)')).toEqual(err);
    expect(await run('10 DIM A(3)', '20 PRINT A(1E999)')).toEqual(err);
  });

  it('AC-020.7: Redimensioned array', async () => {
    expect(await run('10 DIM A(3)', '20 DIM A(5)')).toEqual(['Redimensioned array in 20']);
    expect(await run('10 A(1) = 1 : DIM A(5)')).toEqual(['Redimensioned array in 10']);
  });

  it('AC-020.8: grens uit een uitdrukking, afgerond', async () => {
    expect(await run('10 N = 4 : DIM A(N * 2)', '20 A(8) = 1', '30 A(9) = 1')).toEqual([
      'Subscript out of range in 30',
    ]);
    expect(await run('10 DIM A(3.4)', '20 A(3) = 1')).toEqual([]);
    expect(await run('10 DIM A(3.4)', '20 A(4) = 1')).toEqual(['Subscript out of range in 20']);
    expect(await run('10 DIM A(3.5)', '20 A(4) = 1')).toEqual([]);
    expect(await run('10 DIM A(3.5)', '20 A(5) = 1')).toEqual(['Subscript out of range in 20']);
  });

  it('AC-020.9: types en afronden van indices (directe modus)', async () => {
    const { enter, take } = setup();
    await enter('DIM A(3)');
    await enter('PRINT A("X")');
    await enter('A(1) = "X"');
    expect(take()).toEqual(['Type mismatch', 'Type mismatch']);
    await enter('A(2) = 5 : A(1) = 7');
    await enter('PRINT A(1.5)');
    await enter('PRINT A(1.4)');
    await enter('PRINT A((1 - .9) * 10)');
    expect(take()).toEqual([' 5 ', ' 7 ', ' 7 ']);
  });

  it('AC-020.10: grenzen en plafonds van DIM', async () => {
    const { enter, take } = setup();
    await enter('DIM A(-1)');
    await enter('DIM A(1E999)');
    expect(take()).toEqual(['Illegal function call', 'Illegal function call']);
    await enter('DIM A(999999)');
    expect(take()).toEqual([]);
    await enter('DIM B(1000000)');
    expect(take()).toEqual(['Out of memory']);
    await enter('NEW');
    await enter('DIM A(999999), B(999999), C(999999), D(999999)');
    expect(take()).toEqual([]);
    await enter('DIM E(0)');
    expect(take()).toEqual(['Out of memory']);
  });

  it('AC-020.11: RUN en NEW wissen arrays; het einde van een programma niet', async () => {
    const { enter, take } = setup('10 DIM A(3)', '20 A(1) = 5');
    await enter('RUN');
    await enter('PRINT A(1)');
    expect(take()).toEqual([' 5 ']);
    await enter('RUN');
    await enter('PRINT A(1)');
    expect(take()).toEqual([' 5 ']);
    await enter('NEW');
    await enter('PRINT A(1)');
    expect(take()).toEqual([' 0 ']);
  });

  it('AC-020.11 (mutatie): een tweede RUN zonder wissen geeft Redimensioned array', async () => {
    // Bewaking: als RUN de rijen niet wist, faalt `10 DIM A(3)` de tweede keer.
    const { enter, take } = setup('10 DIM A(3)');
    await enter('RUN');
    await enter('RUN');
    expect(take()).toEqual([]);
  });

  it('AC-020.12: STOP en CONT laten arrays staan', async () => {
    const { enter, take } = setup('10 DIM A(3) : A(1) = 4', '20 STOP', '30 PRINT A(1)');
    await enter('RUN');
    expect(take()).toEqual(['Break in 20']);
    await enter('PRINT A(1)');
    await enter('CONT');
    expect(take()).toEqual([' 4 ', ' 4 ']);
  });

  it('AC-020.13: READ naar elementen', async () => {
    expect(
      await run(
        '10 DIM A(2), N$(1)',
        '20 READ A(0), A(2), N$(1)',
        '30 DATA 4, 5, "X"',
        '40 PRINT A(0); A(2); N$(1)',
      ),
    ).toEqual([' 4  5 X']);
    expect(await run('10 DIM A(1)', '20 READ A(1)', '30 DATA "X"')).toEqual([
      'Type mismatch in 20',
    ]);
  });

  it('AC-020.14: FOR en INPUT met een element → Syntax error', async () => {
    const { enter, take } = setup();
    await enter('FOR A(1) = 1 TO 2');
    await enter('INPUT A(1)');
    expect(take()).toEqual(['Syntax error', 'Syntax error']);
  });

  it('AC-020.15: kale DIM, DIM A(), LET met element', async () => {
    const { enter, take } = setup();
    await enter('DIM A');
    await enter('DIM A()');
    expect(take()).toEqual(['Syntax error', 'Syntax error']);
    await enter('LET A(1) = 2 : PRINT A(1)');
    expect(take()).toEqual([' 2 ']);
  });

  it('AC-020.16: een index die zelf een element is', async () => {
    expect(await run('10 A(1) = 2 : A(2) = 9 : PRINT A(A(1))')).toEqual([' 9 ']);
  });

  it('AC-020.17: LIST en SAVE/LOAD geven alles terug', async () => {
    const { enter, take } = setup(
      '10 dim a(3,n),b$(2),c%(1)',
      '20 a%(i+1,2)=b(1)',
      '30 read a(0),b(1,2)',
    );
    const expected = [
      '10 DIM A(3, N), B$(2), C%(1)',
      '20 A%(I + 1, 2) = B(1)',
      '30 READ A(0),B(1, 2)',
    ];
    await enter('LIST');
    expect(take()).toEqual(expected);
    await enter('SAVE "T"');
    await enter('NEW');
    await enter('LOAD "T"');
    take();
    await enter('LIST');
    expect(take()).toEqual(expected);
  });

  it('AC-020.18: arrays in directe modus', async () => {
    const { enter, take } = setup();
    await enter('DIM A(3)');
    await enter('A(2) = 4');
    await enter('PRINT A(2)');
    expect(take()).toEqual([' 4 ']);
  });

  it('AC-020.19: arrays in lussen, FOR-grens en IF', async () => {
    expect(
      await run(
        '10 DIM A(3)',
        '20 FOR I = 0 TO 3 : A(I) = I * I : NEXT',
        '30 FOR J = 0 TO A(2) : S = S + 1 : NEXT',
        '40 IF A(3) > 8 THEN A(0) = 7 ELSE A(0) = 8',
        '50 PRINT A(3); A(2); S; A(0)',
      ),
    ).toEqual([' 9  4  5  7 ']);
  });

  it('AC-020.20: eerst de index, dan de rechterkant; READ I, A(I)', async () => {
    expect(await run('10 DIM A(3)', '20 A(9) = 1 / 0')).toEqual(['Subscript out of range in 20']);
    expect(await run('10 DIM A(3)', '20 READ I, A(I)', '30 PRINT A(2)', '40 DATA 2, 5')).toEqual([
      ' 5 ',
    ]);
  });

  it('AC-020.21: DIM-lijst met een fout laat de eerdere rij bestaan', async () => {
    const { enter, take } = setup('10 DIM A(3), B(-1)');
    await enter('RUN');
    expect(take()).toEqual(['Illegal function call in 10']);
    await enter('A(1) = 4 : PRINT A(1)');
    await enter('DIM A(5)');
    expect(take()).toEqual([' 4 ', 'Redimensioned array']);
  });

  it('AC-020.21: de rijen van een DIM-lijst ontstaan van links naar rechts', async () => {
    expect(await run('10 DIM A(3), B(A(1))', '20 PRINT "OK"')).toEqual(['OK']);
  });

  it('AC-020.21: een grens die tot 0 afrondt is geldig', async () => {
    expect(await run('10 DIM C(-.5)', '20 C(0) = 3 : PRINT C(0)')).toEqual([' 3 ']);
  });

  it('AC-020.22: bij READ eerst de indices, dan het item', async () => {
    expect(await run('10 DIM A(3)', '20 READ A(9)', '30 DATA "X"')).toEqual([
      'Subscript out of range in 20',
    ]);
    expect(await run('10 DIM A(3)', '20 READ A(9)')).toEqual(['Subscript out of range in 20']);
    expect(await run('10 DIM A(3)', '20 READ A(1)')).toEqual(['Out of DATA in 20']);
    expect(await run('10 DIM A(3)', '20 READ A(1)', '30 DATA "X"')).toEqual([
      'Type mismatch in 20',
    ]);
  });
});
