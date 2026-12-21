// Slice 14 — MSXGPT: een kleine GPT in BASIC. AC-S14.3 en .5–.10.
// Spec: specs/slices/14-microgpt-voorbeeldlisting.md ("Het model, eenduidig").
// Een driver vervangt het hoofdblok (regels 10–199); de ongewijzigde listing draait in de tests
// van AC-S14.8 t/m .10.
import { describe, expect, it } from 'vitest';
import { makeTestInputController } from '../../src/interpreter/input-controller';
import { KeyBuffer } from '../../src/interpreter/key-buffer';
import { createRng } from '../../src/interpreter/rng';
import { createRuntime } from '../../src/interpreter/runtime';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';
import { NPARAM, adamStep, lossAndGrad, sample } from '../reference/microgpt';

const SOURCE = new BuiltinExamplesSource().get('MSXGPT')?.source ?? '';
const NO_YIELD = { stepsPerYield: 1_000_000_000 };

function lineNumber(l: string): number {
  return Number.parseInt(l, 10);
}

function makeRuntime(driver?: string[]) {
  const rt = createRuntime({
    tapeStore: new InMemoryTapeStore(),
    lastProgramNameStore: new InMemoryLastProgramNameStore(),
  });
  rt.setScreenApi(new ScreenState(new BitmapState()));
  const out: string[] = [];
  rt.onOutput((t) => out.push(t));
  for (const l of SOURCE.split('\n')) {
    if (l.trim() === '') continue;
    const n = lineNumber(l);
    if (driver !== undefined && n >= 10 && n <= 199) continue;
    rt.run(l);
  }
  for (const l of driver ?? []) rt.run(l);
  if (driver !== undefined) rt.run('199 END'); // anders loopt de driver door in regel 200
  return { rt, out };
}

/** Voert `RUN` uit en wacht tot het programma klaar is. */
async function start(
  rt: ReturnType<typeof makeRuntime>['rt'],
  signal = new AbortController().signal,
) {
  const r = rt.run('RUN');
  if (r?.kind === 'async') await rt.runProgram(signal, NO_YIELD);
}

async function runDriver(...lines: string[]): Promise<string[]> {
  const { rt, out } = makeRuntime(lines);
  await start(rt);
  return out;
}

const nums = (lines: string[]): number[] => lines.map((l) => Number(l));

function maxAbsDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  expect(a.length).toBe(b.length);
  let worst = 0;
  for (let i = 0; i < a.length; i++)
    worst = Math.max(worst, Math.abs((a[i] as number) - (b[i] as number)));
  return worst;
}

const PRINT_P = '20 FOR I = 0 TO 791 : PRINT P(I) : NEXT';
const START = '10 GOSUB 200 : RANDOMIZE 1 : GOSUB 1000';

describe('MSXGPT — initialisatie (AC-S14.3)', () => {
  it('P is normaal verdeeld (0 ± 0,01; 0,08 ± 0,01), MM en VV zijn 0, de namen zijn ingelezen', async () => {
    const out = await runDriver(
      START,
      PRINT_P,
      '30 S = 0 : FOR I = 0 TO 791 : S = S + ABS(MM(I)) + ABS(VV(I)) : NEXT : PRINT S',
      '40 E = 0 : FOR I = 0 TO 63 : IF NM$(I) = "" THEN E = E + 1',
      '45 NEXT',
      '50 PRINT E : PRINT NM$(0) : PRINT NM$(63)',
    );
    expect(out).toHaveLength(792 + 4);
    const p = nums(out.slice(0, 792));
    const mean = p.reduce((a, b) => a + b, 0) / p.length;
    const sd = Math.sqrt(p.reduce((a, b) => a + (b - mean) ** 2, 0) / p.length);
    expect(Math.abs(mean)).toBeLessThan(0.01);
    expect(Math.abs(sd - 0.08)).toBeLessThan(0.01);
    expect(Number(out[792])).toBe(0); // MM en VV
    expect(Number(out[793])).toBe(0); // geen lege namen
    expect(out[794]).toBe('ANNA');
    expect(out[795]).toBe('MAX');
  });
});

describe('MSXGPT — voorwaarts en achterwaarts (AC-S14.5, .6)', () => {
  for (const name of ['EMMA', 'MAARTEN', 'ZOE']) {
    it(`${name}: loss en gradiënt komen overeen met de referentie`, async () => {
      const out = await runDriver(
        START,
        PRINT_P,
        `30 N$ = "${name}" : GOSUB 2000`,
        '40 PRINT LS',
        '50 FOR I = 0 TO 791 : PRINT G(I) : NEXT',
      );
      expect(out).toHaveLength(792 + 1 + 792);
      const p = Float64Array.from(nums(out.slice(0, 792)));
      const ref = lossAndGrad(p, name);
      const loss = Number(out[792]);
      expect(Math.abs(loss - ref.loss) / Math.abs(ref.loss), 'loss').toBeLessThan(1e-9);
      expect(maxAbsDiff(nums(out.slice(793)), ref.grad), 'gradiënt').toBeLessThan(1e-9);
    });
  }
});

describe('MSXGPT — Adam (AC-S14.7)', () => {
  it('twee stappen met een vaste gradiënt komen overeen met de referentie', async () => {
    const out = await runDriver(
      START,
      PRINT_P,
      '30 FOR I = 0 TO 791 : G(I) = ((I MOD 7) - 3) * .01 : NEXT',
      '40 S = 10 : LR = .02 : ST = 1 : GOSUB 3000 : ST = 2 : GOSUB 3000',
      '50 FOR I = 0 TO 791 : PRINT P(I) : NEXT',
      '60 FOR I = 0 TO 791 : PRINT MM(I) : NEXT',
      '70 FOR I = 0 TO 791 : PRINT VV(I) : NEXT',
    );
    expect(out).toHaveLength(792 * 4);
    const p = Float64Array.from(nums(out.slice(0, 792)));
    const m = new Float64Array(NPARAM);
    const v = new Float64Array(NPARAM);
    const g = Float64Array.from({ length: NPARAM }, (_, i) => ((i % 7) - 3) * 0.01);
    adamStep(p, m, v, g, 1, 10, 0.02);
    adamStep(p, m, v, g, 2, 10, 0.02);
    expect(maxAbsDiff(nums(out.slice(792, 1584)), p), 'P').toBeLessThan(1e-9);
    expect(maxAbsDiff(nums(out.slice(1584, 2376)), m), 'MM').toBeLessThan(1e-9);
    expect(maxAbsDiff(nums(out.slice(2376)), v), 'VV').toBeLessThan(1e-9);
  });
});

describe('MSXGPT — genereren (AC-S14.9)', () => {
  it('geeft dezelfde namen als de referentie met dezelfde seed', async () => {
    const out = await runDriver(
      START,
      PRINT_P,
      '30 TE = .5 : RANDOMIZE 7',
      '40 FOR NN = 1 TO 20 : GOSUB 4000 : PRINT R$ : NEXT',
    );
    expect(out).toHaveLength(792 + 20);
    const p = Float64Array.from(nums(out.slice(0, 792)));
    const rng = createRng(7);
    const expected = Array.from({ length: 20 }, () => sample(p, () => rng.next(), 0.5));
    const names = out.slice(792);
    expect(names).toEqual(expected);
    for (const n of names) expect(n).toMatch(/^[A-Z]{1,8}$/);
  });
});

/** De ongewijzigde listing, met `answers` op de `INPUT`. */
function wholeListing(answers: string[]) {
  const { rt, out } = makeRuntime();
  rt.setInputController(makeTestInputController(answers));
  const keys = new KeyBuffer();
  rt.setKeyBuffer(keys);
  return { rt, out, keys };
}

const LOSS_LINE = /^STAP\s+(\d+)\/(\d+)\s+LOSS\s+([\d.]+)$/;

function lossLines(out: string[]): { step: number; total: number; loss: number }[] {
  return out.flatMap((t) => {
    const m = LOSS_LINE.exec(t.trim());
    return m ? [{ step: Number(m[1]), total: Number(m[2]), loss: Number(m[3]) }] : [];
  });
}

function namesAfterTraining(out: string[]): string[] {
  const i = out.findIndex((t) => t.includes('20 NIEUWE NAMEN'));
  return i < 0
    ? []
    : out
        .slice(i + 1)
        .map((t) => t.trim())
        .filter((t) => t !== '' && t !== 'Ok');
}

describe('MSXGPT — de ongewijzigde listing', () => {
  it('AC-S14.8: 300 stappen leren; AC-S14.9: daarna 20 namen', async () => {
    const { rt, out } = wholeListing(['300']);
    await start(rt);
    expect(out.join('\n')).toContain('792 PARAMETERS');
    const lines = lossLines(out);
    expect(lines).toHaveLength(30);
    expect(lines.at(-1)).toMatchObject({ step: 300, total: 300 });
    expect((lines[0] as { loss: number }).loss).toBeGreaterThan(3.0);
    const last50 = lines.slice(-5).reduce((a, l) => a + l.loss, 0) / 5;
    expect(last50).toBeLessThan(2.6);
    const names = namesAfterTraining(out);
    expect(names).toHaveLength(20);
    for (const n of names) expect(n).toMatch(/^[A-Z]{1,8}$/);
  }, 180_000);

  it('AC-S14.10: een toets stopt de training na de lopende stap', async () => {
    const { rt, out, keys } = wholeListing(['300']);
    rt.onOutput((t) => {
      if (t.includes('TRAINING')) keys.push('X');
    });
    await start(rt);
    const stops = out.filter((t) => t.includes('GESTOPT'));
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatch(/^GESTOPT NA STAP\s+1\s+LOSS\s+[\d.]+$/);
    expect(lossLines(out)).toHaveLength(0);
    expect(namesAfterTraining(out)).toHaveLength(20);
  }, 60_000);

  it('AC-S14.10: een toets midden in de training stopt na de lopende stap (code review)', async () => {
    const { rt, out, keys } = wholeListing(['300']);
    let pressed = false;
    rt.onOutput((t) => {
      if (!pressed && /^STAP\s+10\/300\b/.test(t.trim())) {
        pressed = true;
        keys.push('X');
      }
    });
    await start(rt);
    const stops = out.filter((t) => t.includes('GESTOPT'));
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatch(/^GESTOPT NA STAP\s+11\s+LOSS\s+[\d.]+$/);
    expect(lossLines(out).map((l) => l.step)).toEqual([10]);
    expect(namesAfterTraining(out)).toHaveLength(20);
  }, 60_000);

  it('aanname 4/6: S=15 geeft een slotregel; 15.5 telt als 15; leeg of tekst geeft 1000', async () => {
    for (const answer of ['15', '15.5']) {
      const { rt, out } = wholeListing([answer]);
      await start(rt);
      expect(lossLines(out).map((l) => [l.step, l.total])).toEqual([
        [10, 15],
        [15, 15],
      ]);
    }
    for (const answer of ['', 'abc', '0']) {
      const { rt, out } = wholeListing([answer]);
      const stop = new AbortController();
      rt.onOutput((t) => {
        if (/^STAP\s+10\//.test(t.trim())) stop.abort();
      });
      await start(rt, stop.signal);
      expect(lossLines(out)[0]).toMatchObject({ step: 10, total: 1000 });
    }
  }, 60_000);

  it('AC-S14.10: Esc geeft Break en CONT gaat verder', async () => {
    const { rt, out } = wholeListing(['20']);
    const esc = new AbortController();
    rt.onOutput((t) => {
      if (/^STAP\s+10\/20\b/.test(t.trim())) esc.abort();
    });
    await start(rt, esc.signal);
    expect(out.some((t) => t.startsWith('Break in '))).toBe(true);
    expect(lossLines(out).map((l) => l.step)).toEqual([10]);
    const r = rt.run('CONT');
    expect(r).toEqual({ kind: 'async', resume: true });
    await rt.runProgram(new AbortController().signal, { resume: true, ...NO_YIELD });
    expect(lossLines(out).map((l) => l.step)).toEqual([10, 20]);
    expect(namesAfterTraining(out)).toHaveLength(20);
  }, 60_000);
});
