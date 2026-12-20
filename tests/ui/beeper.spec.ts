import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BeeperContext, makeBeeper } from '../../src/ui/beeper';

interface Tone {
  type: string;
  frequency: number;
  start: number;
  stop: number;
  gain: number;
}

function fakeContext(state: AudioContextState = 'running') {
  const tones: Tone[] = [];
  let resumed = 0;
  const context = {
    state,
    currentTime: 2,
    destination: {},
    resume: () => {
      resumed++;
      context.state = 'running';
      return Promise.resolve();
    },
    createOscillator: () => {
      const tone: Tone = { type: '', frequency: 0, start: -1, stop: -1, gain: -1 };
      tones.push(tone);
      return {
        set type(v: string) {
          tone.type = v;
        },
        frequency: {
          set value(v: number) {
            tone.frequency = v;
          },
        },
        connect: (node: { tone?: (t: Tone) => void }) => node.tone?.(tone),
        start: (t: number) => {
          tone.start = t;
        },
        stop: (t: number) => {
          tone.stop = t;
        },
      };
    },
    createGain: () => {
      let value = 1;
      return {
        gain: {
          set value(v: number) {
            value = v;
          },
        },
        tone: (t: Tone) => {
          t.gain = value;
        },
        connect: () => undefined,
      };
    },
  };
  return { context: context as unknown as BeeperContext, tones, resumed: () => resumed };
}

// Ook `performance.now` nep: de beeper rekent daarmee de wachttijd uit.
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
afterEach(() => vi.useRealTimers());

function settled(p: Promise<unknown>): () => boolean {
  let done = false;
  void p.then(() => {
    done = true;
  });
  return () => done;
}

describe('beeper (BR-33, ADR-0013)', () => {
  it('AC-017.8: twee blokgolven van 1316 Hz en 100 ms, de tweede na de eerste', async () => {
    const fake = fakeContext();
    const beeper = makeBeeper(() => fake.context);
    beeper.unlock();
    const first = settled(beeper.beep());
    const second = settled(beeper.beep());
    expect(fake.tones.map((t) => [t.type, t.frequency])).toEqual([
      ['square', 1316],
      ['square', 1316],
    ]);
    const [a, b] = fake.tones as [Tone, Tone];
    expect(a.start).toBeCloseTo(2, 5);
    expect(a.stop - a.start).toBeCloseTo(0.1, 5);
    expect(b.start).toBeCloseTo(2.1, 5);
    expect(b.stop - b.start).toBeCloseTo(0.1, 5);
    expect(a.gain).toBeGreaterThan(0);
    expect(a.gain).toBeLessThanOrEqual(0.2);
    await vi.advanceTimersByTimeAsync(99);
    expect(first()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(first()).toBe(true);
    expect(second()).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(second()).toBe(true);
  });

  it('AC-017.6: zonder audio geen fout, wel dezelfde wachttijd', async () => {
    for (const create of [
      () => null,
      () => {
        throw new Error('geen audio');
      },
    ]) {
      const beeper = makeBeeper(create);
      beeper.unlock();
      const done = settled(beeper.beep());
      await vi.advanceTimersByTimeAsync(99);
      expect(done()).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done()).toBe(true);
    }
  });

  it('een gepauzeerde AudioContext wordt bij unlock hervat', () => {
    const fake = fakeContext('suspended');
    const beeper = makeBeeper(() => fake.context);
    beeper.unlock();
    expect(fake.resumed()).toBe(1);
  });

  it('zolang de context niet draait wordt geen toon opgespaard', () => {
    const fake = fakeContext('suspended');
    const beeper = makeBeeper(() => fake.context);
    void beeper.beep();
    expect(fake.tones).toEqual([]);
  });

  it('een break verwerpt het wachten met AbortError', async () => {
    const beeper = makeBeeper(() => null);
    const ctrl = new AbortController();
    const result = beeper.beep(ctrl.signal).catch((e: Error) => e.name);
    ctrl.abort();
    expect(await result).toBe('AbortError');
    expect(vi.getTimerCount()).toBe(0);
  });
});
