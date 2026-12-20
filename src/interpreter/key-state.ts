// Ingedrukte toetsen voor STICK(0) en STRIG(0) (slice 12, BR-32). DOM-vrij:
// de UI meldt indrukken en loslaten met `KeyboardEvent.key`-namen.

/** Richting 0..8 per (dx, dy): 1 = omhoog, daarna met de klok mee. */
const DIRECTIONS: Readonly<Record<string, number>> = {
  '0,-1': 1,
  '1,-1': 2,
  '1,0': 3,
  '1,1': 4,
  '0,1': 5,
  '-1,1': 6,
  '-1,0': 7,
  '-1,-1': 8,
};

export class KeyState {
  private readonly held = new Set<string>();

  press(key: string): void {
    this.held.add(key);
  }

  release(key: string): void {
    this.held.delete(key);
  }

  clear(): void {
    this.held.clear();
  }

  /** Richting van de pijltjes; tegengestelde pijlen heffen elkaar per as op. */
  stick(): number {
    const axis = (plus: string, minus: string): number =>
      Number(this.held.has(plus)) - Number(this.held.has(minus));
    const dx = axis('ArrowRight', 'ArrowLeft');
    const dy = axis('ArrowDown', 'ArrowUp');
    return DIRECTIONS[`${dx},${dy}`] ?? 0;
  }

  /** -1 (waar) zolang spatie ingedrukt is. */
  strig(): number {
    return this.held.has(' ') ? -1 : 0;
  }
}
