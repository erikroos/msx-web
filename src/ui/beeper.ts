// BEEP (BR-33, ADR-0013): een blokgolf van 1316 Hz, 100 ms. Het wachten hangt
// aan een timer en niet aan de AudioContext: die kan geblokkeerd zijn of
// ontbreken, en dan moet een programma even lang wachten als met geluid.

import { abortError } from '../interpreter/input-controller';
import type { SoundApi } from '../interpreter/sound-api';

const FREQUENCY_HZ = 1316;
const DURATION_MS = 100;
const VOLUME = 0.08;

export type BeeperContext = Pick<
  AudioContext,
  'state' | 'currentTime' | 'destination' | 'resume' | 'createOscillator' | 'createGain'
>;

export interface Beeper extends SoundApi {
  /** Maak of hervat de AudioContext; alleen tijdens een toets of klik toegestaan. */
  unlock(): void;
}

function defaultContext(): BeeperContext | null {
  return typeof AudioContext === 'undefined' ? null : new AudioContext();
}

export function makeBeeper(createContext: () => BeeperContext | null = defaultContext): Beeper {
  let context: BeeperContext | null = null;
  /** `performance.now()`-tijd waarop de laatste toon klaar is. */
  let busyUntil = 0;

  const unlock = (): void => {
    try {
      context ??= createContext();
      if (context?.state === 'suspended') context.resume().catch(() => undefined);
    } catch {
      context = null; // zonder audio verder
    }
  };

  const schedule = (delayMs: number): void => {
    // Een stilstaande context zou tonen opsparen en later alsnog afspelen.
    if (context === null || context.state !== 'running') return;
    const start = context.currentTime + delayMs / 1000;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.value = FREQUENCY_HZ;
    gain.gain.value = VOLUME;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + DURATION_MS / 1000);
  };

  const wait = (ms: number, signal: AbortSignal | undefined): Promise<void> =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(abortError());
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    });

  return {
    unlock,
    beep(signal) {
      // Pieptonen klinken na elkaar, ook als ze tegelijk worden gevraagd.
      const now = performance.now();
      const start = Math.max(now, busyUntil);
      busyUntil = start + DURATION_MS;
      schedule(start - now);
      return wait(busyUntil - now, signal);
    },
  };
}
