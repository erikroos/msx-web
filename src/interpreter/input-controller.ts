import type { InputVar } from './parser';

export interface InputRequest {
  prompt: string;
  vars: InputVar[];
  signal: AbortSignal;
}

export type InputValues = Record<string, number | string>;

export type InputResult = { kind: 'ok'; values: InputValues } | { kind: 'redo' };

export interface InputController {
  request(req: InputRequest): Promise<InputResult>;
}

/**
 * Test-stub: pop-stijl FIFO van vooraf ingevulde invoer-strings. Elke call
 * neemt de eerstvolgende string en parset haar via de shared number-regex.
 * Een string die niet past → Promise rejected met ?Redo from start-simulatie.
 */
export function makeTestInputController(answers: string[]): InputController {
  const queue = [...answers];
  return {
    request({ vars, signal }): Promise<InputResult> {
      return new Promise((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        const onAbort = (): void => {
          signal.removeEventListener('abort', onAbort);
          reject(abortError());
        };
        signal.addEventListener('abort', onAbort, { once: true });

        const raw = queue.shift();
        if (raw === undefined) {
          signal.removeEventListener('abort', onAbort);
          reject(new Error('test-stub: no more answers'));
          return;
        }
        const parsed = parseInputLine(raw, vars);
        signal.removeEventListener('abort', onAbort);
        if (parsed === null) {
          resolve({ kind: 'redo' });
        } else {
          resolve({ kind: 'ok', values: parsed });
        }
      });
    },
  };
}

export const NUMERIC_REGEX = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

export function parseInputLine(raw: string, vars: InputVar[]): InputValues | null {
  const parts = raw.split(',').map((s) => s.trim());
  if (parts.length !== vars.length) return null;
  const out: InputValues = {};
  for (let i = 0; i < vars.length; i++) {
    const v = vars[i];
    const p = parts[i];
    if (v === undefined || p === undefined) return null;
    if (v.isString) {
      // Aanname 4: géén trim voor string-INPUT bij single-var;
      // voor multi-var is trim al toegepast via split(',').
      out[v.name] = vars.length === 1 ? raw : p;
    } else {
      if (!NUMERIC_REGEX.test(p)) return null;
      out[v.name] = Number(p);
    }
  }
  return out;
}

export function abortError(): Error {
  // DOMException is niet in alle JS-omgevingen; val terug op Error.
  if (typeof DOMException !== 'undefined') {
    return new DOMException('aborted', 'AbortError');
  }
  const e = new Error('aborted');
  e.name = 'AbortError';
  return e;
}

export function isAbortError(e: unknown): boolean {
  if (e === null || typeof e !== 'object') return false;
  return (e as { name?: unknown }).name === 'AbortError';
}
