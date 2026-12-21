import {
  illegalFunctionCall,
  outOfMemory,
  redimensionedArray,
  subscriptOutOfRange,
  typeMismatch,
} from './errors';

/** Plafonds uit BR-36: per rij en over alle rijen samen. */
export const MAX_ARRAY_ELEMENTS = 1_000_000;
export const MAX_TOTAL_ELEMENTS = 4_000_000;
/** Grens per dimensie voor een rij die zonder `DIM` ontstaat (BR-36). */
const AUTO_BOUND = 10;

/** Één rij: platte opslag, indices lopen van 0 t/m `bounds[d]` per dimensie. */
export class ArrayVar {
  constructor(
    readonly bounds: readonly number[],
    readonly isString: boolean,
    private readonly data: Float64Array | string[],
  ) {}

  /** Plaats van een element. Indices worden afgerond (BR-36). */
  offset(indices: readonly number[]): number {
    const bounds = this.bounds;
    if (indices.length !== bounds.length) throw subscriptOutOfRange();
    let offset = 0;
    for (let d = 0; d < bounds.length; d++) {
      const bound = bounds[d] as number;
      const index = Math.round(indices[d] as number);
      // Ook NaN valt hier af: elke vergelijking ermee is onwaar.
      if (!(index >= 0 && index <= bound)) throw subscriptOutOfRange();
      offset = offset * (bound + 1) + index;
    }
    return offset;
  }

  get(offset: number): number | string {
    return this.data[offset] as number | string;
  }

  set(offset: number, value: number | string): void {
    if (this.isString ? typeof value !== 'string' : typeof value !== 'number') throw typeMismatch();
    (this.data as (number | string)[])[offset] = value;
  }

  get size(): number {
    return this.data.length;
  }
}

/** Alle rijen van het programma, op sleutel (`variableKey`; `A$` is een stringrij). */
export class ArrayStore {
  private readonly arrays = new Map<string, ArrayVar>();
  private total = 0;

  /** `DIM`: maakt een rij met de gegeven grenzen (BR-36). */
  dim(key: string, bounds: readonly number[]): void {
    const rounded = bounds.map((b) => Math.round(b));
    for (const b of rounded) {
      if (!Number.isFinite(b) || b < 0) throw illegalFunctionCall();
    }
    if (this.arrays.has(key)) throw redimensionedArray();
    let size = 1;
    for (const b of rounded) {
      size *= b + 1;
      if (size > MAX_ARRAY_ELEMENTS) throw outOfMemory();
    }
    if (this.total + size > MAX_TOTAL_ELEMENTS) throw outOfMemory();
    const isString = key.endsWith('$');
    const data = isString ? new Array<string>(size).fill('') : new Float64Array(size);
    this.arrays.set(key, new ArrayVar(rounded, isString, data));
    this.total += size;
  }

  /** De rij voor een element met `ndims` indices; maakt hem aan als hij nog niet bestaat. */
  access(key: string, ndims: number): ArrayVar {
    const existing = this.arrays.get(key);
    if (existing !== undefined) {
      if (existing.bounds.length !== ndims) throw subscriptOutOfRange();
      return existing;
    }
    this.dim(key, new Array<number>(ndims).fill(AUTO_BOUND));
    return this.arrays.get(key) as ArrayVar;
  }

  clear(): void {
    this.arrays.clear();
    this.total = 0;
  }
}
