/** Seedbare generator voor `RND` en `RANDOMIZE` (BR-38, ADR-0016). */
export interface Rng {
  /** Het volgende getal, strikt tussen 0 en 1. */
  next(): number;
  /** Zet de generator in de vaste stand die bij `x` hoort (`x` is eindig). */
  seed(x: number): void;
}

const buffer = new Float64Array(1);
const words = new Uint32Array(buffer.buffer);

/** De 64 bits van het getal tot 32 bit samengevouwen; `-0` is `0`. */
function foldSeed(x: number): number {
  buffer[0] = x === 0 ? 0 : x;
  return ((words[0] as number) ^ (words[1] as number)) | 0;
}

/** mulberry32: één 32-bits toestand, twee `Math.imul` per getal. */
export function createRng(seed?: number): Rng {
  let state = seed === undefined ? (Math.random() * 4294967296) | 0 : foldSeed(seed);
  return {
    next(): number {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const n = (t ^ (t >>> 14)) >>> 0;
      return (n + 0.5) / 4294967296;
    },
    seed(x: number): void {
      state = foldSeed(x);
    },
  };
}
