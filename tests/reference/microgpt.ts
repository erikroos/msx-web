// Referentie voor de MSXGPT-listing (slice 14): hetzelfde model als in
// specs/slices/14-microgpt-voorbeeldlisting.md ("Het model, eenduidig"),
// in gewone TypeScript-rekenkunde. Alleen voor tests.
import { createRng } from '../../src/interpreter/rng';

export const V = 27;
export const D = 8;
export const H = 16;
export const CTX = 8;
export const NPARAM = 792;
export const OFF = {
  wte: 0,
  wpe: 216,
  wq: 280,
  wk: 344,
  wv: 408,
  wo: 472,
  w1: 536,
  w2: 664,
} as const;
export const BETA1 = 0.85;
export const BETA2 = 0.99;
export const ADAM_EPS = 1e-8;
const NORM_EPS = 1e-5;
const MIN_PROB = 1e-30;

type Vec = ArrayLike<number>;
const at = (a: Vec, i: number): number => a[i] as number;

/** Normaal verdeelde beginwaarden, zoals de listing ze maakt (std 0,08). */
export function randomParams(seed: number): Float64Array {
  const rng = createRng(seed);
  const p = new Float64Array(NPARAM);
  for (let i = 0; i < NPARAM; i++) {
    p[i] = 0.08 * Math.sqrt(-2 * Math.log(rng.next())) * Math.cos(2 * Math.PI * rng.next());
  }
  return p;
}

/** `[0, letters…, 0]`: 0 is begin én einde, A = 1. */
export function tokensOf(name: string): number[] {
  return [0, ...[...name].map((c) => c.charCodeAt(0) - 64), 0];
}

function rms(x: Vec): { y: number[]; r: number } {
  let s = 0;
  for (let i = 0; i < D; i++) s += at(x, i) ** 2;
  const r = 1 / Math.sqrt(s / D + NORM_EPS);
  return { y: Array.from({ length: D }, (_, i) => at(x, i) * r), r };
}

/** `dx` van `y = x · r`, met `r = (gem(x²) + ε)^-½`. */
function rmsBack(x: Vec, r: number, dy: Vec): number[] {
  let dot = 0;
  for (let i = 0; i < D; i++) dot += at(dy, i) * at(x, i);
  return Array.from({ length: D }, (_, i) => r * at(dy, i) - (r * r * r * at(x, i) * dot) / D);
}

function softmax(x: Vec, scale = 1): number[] {
  let mx = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < x.length; i++) mx = Math.max(mx, at(x, i));
  const e = Array.from({ length: x.length }, (_, i) => Math.exp((at(x, i) - mx) / scale));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

interface Pos {
  tok: number;
  x0: number[];
  r0: number;
  a: number[];
  r1: number;
  an: number[];
  q: number[];
  k: number[];
  v: number[];
  pr: number[];
  ctx: number[];
  b: number[];
  r2: number;
  bn: number[];
  hpre: number[];
  h: number[];
  c: number[];
  logits: number[];
}

/** `y(i) = Σj W(i, j)·x(j)`, `W` begint op `off` en heeft `cols` kolommen. */
function matvec(p: Vec, off: number, rows: number, cols: number, x: Vec): number[] {
  return Array.from({ length: rows }, (_, i) => {
    let s = 0;
    for (let j = 0; j < cols; j++) s += at(p, off + i * cols + j) * at(x, j);
    return s;
  });
}

/** Voorwaarts voor positie `t`; `past` zijn de posities 0 … t−1 (hun `k` en `v`). */
function forwardPos(p: Vec, tok: number, t: number, past: Pos[]): Pos {
  const x0 = Array.from(
    { length: D },
    (_, i) => at(p, OFF.wte + tok * D + i) + at(p, OFF.wpe + t * D + i),
  );
  const { y: a, r: r0 } = rms(x0);
  const { y: an, r: r1 } = rms(a);
  const q = matvec(p, OFF.wq, D, D, an);
  const k = matvec(p, OFF.wk, D, D, an);
  const v = matvec(p, OFF.wv, D, D, an);
  const keys = [...past.map((s) => s.k), k];
  const vals = [...past.map((s) => s.v), v];
  const scores = keys.map(
    (kj) => kj.reduce((s, kv, i) => s + (q[i] as number) * kv, 0) / Math.sqrt(D),
  );
  const pr = softmax(scores);
  const ctx = Array.from({ length: D }, (_, i) =>
    pr.reduce((s, pj, j) => s + pj * ((vals[j] as number[])[i] as number), 0),
  );
  const o = matvec(p, OFF.wo, D, D, ctx);
  const b = a.map((x, i) => x + (o[i] as number));
  const { y: bn, r: r2 } = rms(b);
  const hpre = matvec(p, OFF.w1, H, D, bn);
  const h = hpre.map((x) => Math.max(0, x));
  const m = matvec(p, OFF.w2, D, H, h);
  const c = b.map((x, i) => x + (m[i] as number));
  const logits = Array.from({ length: V }, (_, u) => {
    let s = 0;
    for (let i = 0; i < D; i++) s += at(p, OFF.wte + u * D + i) * (c[i] as number);
    return s;
  });
  return { tok, x0, r0, a, r1, an, q, k, v, pr, ctx, b, r2, bn, hpre, h, c, logits };
}

export function lossOnly(p: Vec, name: string): number {
  return lossAndGrad(p, name, false).loss;
}

/** Loss en gradiënt voor één naam (gemiddeld over de `T` posities). */
export function lossAndGrad(
  p: Vec,
  name: string,
  wantGrad = true,
): { loss: number; grad: Float64Array } {
  const tk = tokensOf(name);
  const T = Math.min(CTX, tk.length - 1);
  const pos: Pos[] = [];
  let loss = 0;
  const probs: number[][] = [];
  for (let t = 0; t < T; t++) {
    const s = forwardPos(p, tk[t] as number, t, pos);
    pos.push(s);
    const pl = softmax(s.logits);
    probs.push(pl);
    loss += -Math.log(Math.max(pl[tk[t + 1] as number] as number, MIN_PROB)) / T;
  }
  const g = new Float64Array(NPARAM);
  if (!wantGrad) return { loss, grad: g };

  const dK = pos.map(() => new Array<number>(D).fill(0));
  const dV = pos.map(() => new Array<number>(D).fill(0));
  /** `g(W) += dy ⊗ x` en geeft `dx = Wᵀ·dy` terug. */
  const back = (off: number, rows: number, cols: number, x: Vec, dy: Vec): number[] => {
    const dx = new Array<number>(cols).fill(0);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        g[off + i * cols + j] = (g[off + i * cols + j] as number) + at(dy, i) * at(x, j);
        dx[j] = (dx[j] as number) + at(p, off + i * cols + j) * at(dy, i);
      }
    }
    return dx;
  };
  for (let t = T - 1; t >= 0; t--) {
    const s = pos[t] as Pos;
    const target = tk[t + 1] as number;
    const dl = (probs[t] as number[]).map((pu, u) => (pu - (u === target ? 1 : 0)) / T);
    const dc = new Array<number>(D).fill(0);
    for (let u = 0; u < V; u++) {
      for (let i = 0; i < D; i++) {
        g[OFF.wte + u * D + i] =
          (g[OFF.wte + u * D + i] as number) + (dl[u] as number) * (s.c[i] as number);
        dc[i] = (dc[i] as number) + (dl[u] as number) * at(p, OFF.wte + u * D + i);
      }
    }
    const dh = back(OFF.w2, D, H, s.h, dc);
    const dhpre = dh.map((x, i) => ((s.hpre[i] as number) > 0 ? x : 0));
    const dbn = back(OFF.w1, H, D, s.bn, dhpre);
    const dbr = rmsBack(s.b, s.r2, dbn);
    const db = dc.map((x, i) => x + (dbr[i] as number));
    const dctx = back(OFF.wo, D, D, s.ctx, db);
    const dpr = Array.from({ length: t + 1 }, (_, j) =>
      dctx.reduce((acc, dx, i) => acc + dx * ((pos[j] as Pos).v[i] as number), 0),
    );
    const dd = dpr.reduce((acc, x, j) => acc + x * (s.pr[j] as number), 0);
    const dq = new Array<number>(D).fill(0);
    for (let j = 0; j <= t; j++) {
      const sj = pos[j] as Pos;
      const dsc = ((s.pr[j] as number) * ((dpr[j] as number) - dd)) / Math.sqrt(D);
      for (let i = 0; i < D; i++) {
        (dV[j] as number[])[i] =
          ((dV[j] as number[])[i] as number) + (s.pr[j] as number) * (dctx[i] as number);
        dq[i] = (dq[i] as number) + dsc * (sj.k[i] as number);
        (dK[j] as number[])[i] = ((dK[j] as number[])[i] as number) + dsc * (s.q[i] as number);
      }
    }
    // dK[t] en dV[t] zijn nu compleet: alleen posities ≥ t leveren eraan.
    const dan = back(OFF.wq, D, D, s.an, dq);
    const danK = back(OFF.wk, D, D, s.an, dK[t] as number[]);
    const danV = back(OFF.wv, D, D, s.an, dV[t] as number[]);
    const danAll = dan.map((x, i) => x + (danK[i] as number) + (danV[i] as number));
    const dar = rmsBack(s.a, s.r1, danAll);
    const da = db.map((x, i) => x + (dar[i] as number));
    const dx0 = rmsBack(s.x0, s.r0, da);
    for (let i = 0; i < D; i++) {
      g[OFF.wte + s.tok * D + i] = (g[OFF.wte + s.tok * D + i] as number) + (dx0[i] as number);
      g[OFF.wpe + t * D + i] = (g[OFF.wpe + t * D + i] as number) + (dx0[i] as number);
    }
  }
  return { loss, grad: g };
}

/** Eén Adam-stap `s` (1-gebaseerd) van `S`, op zijn plek. */
export function adamStep(
  p: Float64Array,
  m: Float64Array,
  v: Float64Array,
  g: Vec,
  s: number,
  S: number,
  lr: number,
): void {
  const lrs = lr * (1 - (s - 1) / S);
  const b1t = 1 - BETA1 ** s;
  const b2t = 1 - BETA2 ** s;
  for (let i = 0; i < NPARAM; i++) {
    const gi = at(g, i);
    const mi = BETA1 * (m[i] as number) + (1 - BETA1) * gi;
    const vi = BETA2 * (v[i] as number) + (1 - BETA2) * gi * gi;
    m[i] = mi;
    v[i] = vi;
    p[i] = (p[i] as number) - (lrs * (mi / b1t)) / (Math.sqrt(vi / b2t) + ADAM_EPS);
  }
}

/** Eén naam bedenken; `next` geeft getallen in (0, 1). Lege namen worden opnieuw getrokken. */
export function sample(p: Vec, next: () => number, temp: number): string {
  const tok = [0];
  const pos: Pos[] = [];
  let out = '';
  for (let t = 0; t < CTX; t++) {
    const s = forwardPos(p, tok[t] as number, t, pos);
    pos.push(s);
    const e = softmax(s.logits, temp);
    let u = 0;
    for (;;) {
      const z = e.reduce((a, b) => a + b, 0);
      const r = next() * z;
      let acc = 0;
      u = V - 1;
      for (let c = 0; c < V; c++) {
        acc += e[c] as number;
        if (acc >= r) {
          u = c;
          break;
        }
      }
      if (u === 0 && t === 0) continue;
      break;
    }
    if (u === 0) break;
    out += String.fromCharCode(64 + u);
    tok.push(u);
  }
  return out;
}
