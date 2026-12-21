import { msxChar, msxCode } from './charset';
import { illegalFunctionCall, overflow, typeMismatch } from './errors';
import { formatNumber } from './numbers';

type ArgKind = 'num' | 'str';

interface Fn {
  readonly returns: ArgKind;
  readonly argTypes: readonly ArgKind[];
  readonly minArgs?: number;
  call(args: (number | string)[]): number | string;
}

function asNum(v: number | string): number {
  if (typeof v !== 'number') throw typeMismatch();
  return v;
}
function asStr(v: number | string): string {
  if (typeof v !== 'string') throw typeMismatch();
  return v;
}

/** Een argument van een wiskundefunctie moet eindig zijn (BR-37). */
function finiteNum(v: number | string): number {
  const n = asNum(v);
  if (!Number.isFinite(n)) throw illegalFunctionCall();
  return n;
}

const FUNCTIONS: Record<string, Fn> = {
  ABS: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.abs(asNum(x as number | string)),
  },
  INT: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.floor(asNum(x as number | string)),
  },
  SGN: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => {
      const n = asNum(x as number | string);
      if (n > 0) return 1;
      if (n < 0) return -1;
      return 0;
    },
  },
  SQR: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => {
      const n = asNum(x as number | string);
      if (n < 0) throw illegalFunctionCall();
      return Math.sqrt(n);
    },
  },
  EXP: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => {
      const r = Math.exp(finiteNum(x as number | string));
      if (!Number.isFinite(r)) throw overflow();
      return r;
    },
  },
  LOG: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => {
      const n = finiteNum(x as number | string);
      if (n <= 0) throw illegalFunctionCall();
      return Math.log(n);
    },
  },
  SIN: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.sin(finiteNum(x as number | string)),
  },
  COS: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.cos(finiteNum(x as number | string)),
  },
  TAN: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.tan(finiteNum(x as number | string)),
  },
  ATN: {
    returns: 'num',
    argTypes: ['num'],
    call: ([x]) => Math.atan(finiteNum(x as number | string)),
  },
  RND: {
    returns: 'num',
    argTypes: ['num'],
    call: () => Math.random(),
  },
  LEN: {
    returns: 'num',
    argTypes: ['str'],
    call: ([s]) => asStr(s as number | string).length,
  },
  LEFT$: {
    returns: 'str',
    argTypes: ['str', 'num'],
    call: ([s, n]) => {
      const str = asStr(s as number | string);
      const nn = Math.floor(asNum(n as number | string));
      if (nn < 0) throw illegalFunctionCall();
      return str.slice(0, nn);
    },
  },
  RIGHT$: {
    returns: 'str',
    argTypes: ['str', 'num'],
    call: ([s, n]) => {
      const str = asStr(s as number | string);
      const nn = Math.floor(asNum(n as number | string));
      if (nn < 0) throw illegalFunctionCall();
      if (nn === 0) return '';
      return str.slice(-nn);
    },
  },
  MID$: {
    returns: 'str',
    argTypes: ['str', 'num', 'num'],
    minArgs: 2,
    call: (args) => {
      const str = asStr(args[0] as number | string);
      const start = Math.floor(asNum(args[1] as number | string));
      if (start < 1) throw illegalFunctionCall();
      if (start > str.length) return '';
      if (args.length === 2) return str.slice(start - 1);
      const len = Math.floor(asNum(args[2] as number | string));
      if (len < 0) throw illegalFunctionCall();
      return str.slice(start - 1, start - 1 + len);
    },
  },
  STR$: {
    returns: 'str',
    argTypes: ['num'],
    call: ([n]) => {
      const num = asNum(n as number | string);
      return formatNumber(num).replace(/ $/, '');
    },
  },
  VAL: {
    returns: 'num',
    argTypes: ['str'],
    call: ([s]) => {
      const str = asStr(s as number | string);
      const trimmed = str.replace(/^\s+/, '');
      const match = trimmed.match(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
      if (!match) return 0;
      const n = Number(match[0]);
      return Number.isNaN(n) ? 0 : n;
    },
  },
  CHR$: {
    returns: 'str',
    argTypes: ['num'],
    call: ([n]) => {
      const num = Math.floor(asNum(n as number | string));
      if (num < 0 || num > 255) throw illegalFunctionCall();
      return msxChar(num);
    },
  },
  ASC: {
    returns: 'num',
    argTypes: ['str'],
    call: ([s]) => {
      const str = asStr(s as number | string);
      if (str === '') throw illegalFunctionCall();
      return msxCode(str[0] as string);
    },
  },
  // STRING$(n, c$) — MSX-standaard. n = aantal; c$ = string waaruit het eerste
  // char wordt genomen. (MSX accepteert ook numerical c als ASCII-code; voor
  // onze subset vragen we een string; wie een getal heeft gebruikt CHR$().)
  // Nuttig voor sprite-patterns (slice 9).
  STRING$: {
    returns: 'str',
    argTypes: ['num', 'str'],
    call: ([n, c]) => {
      const nn = Math.floor(asNum(n as number | string));
      if (nn < 0 || nn > 255) throw illegalFunctionCall();
      const s = asStr(c as number | string);
      if (s === '') throw illegalFunctionCall();
      return s.charAt(0).repeat(nn);
    },
  },
};

export function isFunction(name: string): boolean {
  return Object.hasOwn(FUNCTIONS, name.toUpperCase());
}

export function callFunction(name: string, args: (number | string)[]): number | string {
  const fn = FUNCTIONS[name.toUpperCase()];
  if (!fn) throw illegalFunctionCall();
  const min = fn.minArgs ?? fn.argTypes.length;
  if (args.length < min || args.length > fn.argTypes.length) {
    throw illegalFunctionCall();
  }
  for (let i = 0; i < args.length; i++) {
    const expected = fn.argTypes[i];
    const got = typeof args[i];
    if (expected === 'num' && got !== 'number') throw typeMismatch();
    if (expected === 'str' && got !== 'string') throw typeMismatch();
  }
  return fn.call(args);
}
