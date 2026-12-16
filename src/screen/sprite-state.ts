import { illegalFunctionCall } from '../interpreter/errors';

export type SpriteSlot = { x: number; y: number; c: number; p: number };

export const SPRITE_COUNT = 16;
export const PATTERN_COUNT = 16;

type Listener = () => void;

export class SpriteState {
  private patterns: Uint8Array[];
  private slots: SpriteSlot[];
  private listeners = new Set<Listener>();

  constructor() {
    this.patterns = Array.from({ length: PATTERN_COUNT }, () => new Uint8Array(0));
    this.slots = Array.from({ length: SPRITE_COUNT }, () => ({ x: 0, y: 0, c: 0, p: 0 }));
  }

  setPattern(n: number, bytes: Uint8Array): void {
    if (!Number.isInteger(n) || n < 0 || n >= PATTERN_COUNT) throw illegalFunctionCall();
    const len = bytes.length;
    if (len !== 0 && len !== 8 && len !== 32) throw illegalFunctionCall();
    this.patterns[n] = new Uint8Array(bytes);
    this.notify();
  }

  getPattern(n: number): Uint8Array {
    const pattern = this.patterns[n];
    if (!pattern) throw illegalFunctionCall();
    return pattern;
  }

  put(n: number, x: number, y: number, c: number, p: number): void {
    if (!Number.isInteger(n) || n < 0 || n >= SPRITE_COUNT) throw illegalFunctionCall();
    if (!Number.isInteger(c) || c < 0 || c > 15) throw illegalFunctionCall();
    if (!Number.isInteger(p) || p < 0 || p >= PATTERN_COUNT) throw illegalFunctionCall();
    this.slots[n] = { x: Math.floor(x), y: Math.floor(y), c, p };
    this.notify();
  }

  getSlot(n: number): SpriteSlot {
    const slot = this.slots[n];
    if (!slot) throw illegalFunctionCall();
    return slot;
  }

  allSlots(): readonly SpriteSlot[] {
    return this.slots;
  }

  clear(): void {
    for (let i = 0; i < PATTERN_COUNT; i++) this.patterns[i] = new Uint8Array(0);
    for (let i = 0; i < SPRITE_COUNT; i++) this.slots[i] = { x: 0, y: 0, c: 0, p: 0 };
    this.notify();
  }

  subscribe(cb: Listener): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify(): void {
    for (const cb of this.listeners) cb();
  }
}
