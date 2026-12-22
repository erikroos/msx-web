import {
  type LastProgramNameStore,
  LocalStorageLastProgramNameStore,
} from '../storage/last-program-name';
import { LocalStorageTapeStore, type TapeStore } from '../storage/tape-store';
import { ArrayStore, type ArrayVar } from './arrays';
import { msxCode } from './charset';
import { DataTable } from './data';
import {
  MsxError,
  REDO_FROM_START,
  cantContinue,
  divisionByZero,
  illegalFunctionCall,
  outOfData,
  stringTooLong,
  syntaxError,
  typeMismatch,
} from './errors';
import { callFunction } from './functions';
import type { InputController } from './input-controller';
import { isAbortError } from './input-controller';
import type { KeyBuffer } from './key-buffer';
import type { KeyState } from './key-state';
import { type Token, tokenize } from './lexer';
import { formatNumber } from './numbers';
import {
  type BinaryOp,
  type Expr,
  type InputVar,
  type ParseResult,
  type Stmt,
  parse,
} from './parser';
import { Program } from './program';
import { type Rng, createRng } from './rng';
import { type RunState, type SchedulerOptions, runProgram as runProgramAsync } from './scheduler';
import type { ScreenApi } from './screen-api';
import { stringifyStmts } from './serializer';
import type { SoundApi } from './sound-api';
import { doLoad, doSave } from './tape-ops';
import { Variables, variableKey } from './variables';

export interface CreateRuntimeOptions {
  tapeStore?: TapeStore;
  clock?: () => Date;
  lastProgramNameStore?: LastProgramNameStore;
  /** De generator voor `RND`; tests geven een vaste mee (ADR-0016). */
  rng?: Rng;
}

export type RunResult =
  | { kind: 'out'; text: string; continuation?: boolean }
  | { kind: 'err'; text: string }
  /** De aanroeper start `runProgram`; `resume` hoort bij `CONT`. */
  | { kind: 'async'; resume?: boolean };

export interface RunOptions extends Pick<SchedulerOptions, 'stepsPerYield'> {
  resume?: boolean;
}

export interface RunTrace {
  source: string;
  tokens: Token[] | null;
  ast: ParseResult | null;
  result: RunResult | null;
}

export type OutputCallback = (text: string, kind: 'out' | 'err', continuation?: boolean) => void;

export interface Runtime {
  run(line: string): RunResult | null;
  runWithTrace(line: string): { result: RunResult | null; trace: RunTrace };
  runProgram(signal: AbortSignal, options?: RunOptions): Promise<void>;
  onOutput(cb: OutputCallback): () => void;
  setInputController(controller: InputController): void;
  setScreenApi(api: ScreenApi): void;
  setKeyBuffer(kb: KeyBuffer): void;
  setKeyState(state: KeyState): void;
  setSoundApi(api: SoundApi): void;
  variables: Variables;
  program: Program;
}

/** Scheduler-facing view on the runtime. Not exported through the public barrel. */
export interface InternalRuntime extends Runtime {
  setCurrentLine(line: number | null): void;
  /** Wist variabelen en arrays: `NEW` en de start van `RUN` (BR-15, BR-16). */
  resetState(): void;
  getVar(name: string): number | string;
  setVar(name: string, value: number | string): void;
  evalExpr(expr: Expr): number | string;
  executeInline(stmt: Stmt): RunResult | null;
  emitOutput(text: string, kind: 'out' | 'err', continuation?: boolean): void;
  emitError(text: string): void;
  // DATA/READ/RESTORE
  initDataTable(): void;
  readInto(vars: InputVar[]): void;
  restoreData(lineNumber: number | null): void;
  /** Ga uit SCREEN 2, zodat een melding leesbaar is (BR-13). */
  showTextScreen(): void;
  /** Wacht tot de toon van BEEP klaar is. */
  runBeep(signal: AbortSignal): Promise<void>;
  // INPUT
  runInput(
    promptString: string | null,
    promptSeparator: ',' | ';' | null,
    vars: InputVar[],
    signal: AbortSignal,
  ): Promise<void>;
}

export function createRuntime(options?: CreateRuntimeOptions): Runtime {
  const variables = new Variables();
  const arrays = new ArrayStore();
  const program = new Program();
  const outputCbs = new Set<OutputCallback>();
  let currentLine: number | null = null;
  let dataTable: DataTable | null = null;
  let inputController: InputController | null = null;
  let screenApi: ScreenApi | null = null;
  const inputs: Inputs = { buffer: null, state: null };
  const rng = options?.rng ?? createRng();
  const ctx: EvalCtx = { variables, arrays, inputs, rng };
  let soundApi: SoundApi | null = null;
  /** Waar de onderbroken run staat; `null` als `CONT` niet kan. */
  let suspended: RunState | null = null;
  const tapeStore: TapeStore = options?.tapeStore ?? new LocalStorageTapeStore();
  const clock: () => Date = options?.clock ?? (() => new Date());
  const lastProgramNameStore: LastProgramNameStore =
    options?.lastProgramNameStore ?? new LocalStorageLastProgramNameStore();

  const emit = (text: string, kind: 'out' | 'err', continuation = false): void => {
    for (const cb of outputCbs) cb(text, kind, continuation);
  };

  const internal: InternalRuntime = {
    run: (line: string) => run(line),
    runWithTrace: (line: string) => runWithTrace(line),
    runProgram: async (signal, opts = {}) => {
      // Ongelezen toetsen van vóór deze run tellen niet mee (BR-28).
      inputs.buffer?.clear();
      const { resume, ...options } = opts;
      const state = resume ? suspended : null;
      suspended = null;
      if (resume && state === null) return;
      suspended = await runProgramAsync(
        program,
        internal,
        signal,
        state === null ? options : { ...options, resume: state },
      );
    },
    onOutput: (cb) => {
      outputCbs.add(cb);
      return () => outputCbs.delete(cb);
    },
    setInputController: (ctrl) => {
      inputController = ctrl;
    },
    setScreenApi: (api) => {
      screenApi = api;
    },
    setKeyBuffer: (kb) => {
      inputs.buffer = kb;
    },
    setKeyState: (state) => {
      inputs.state = state;
    },
    setSoundApi: (api) => {
      soundApi = api;
    },
    variables,
    program,
    setCurrentLine: (line) => {
      currentLine = line;
    },
    resetState: () => {
      variables.clear();
      arrays.clear();
    },
    getVar: (name) => variables.get(name),
    setVar: (name, value) => variables.set(name, value),
    evalExpr: (expr) => evaluate(expr, ctx),
    executeInline: (stmt) => executeInline(stmt),
    emitOutput: (text, kind, continuation) => emit(text, kind, continuation),
    emitError: (text) => emit(text, 'err'),
    initDataTable: () => {
      dataTable = new DataTable(program);
    },
    readInto: (vars) => {
      if (dataTable === null) dataTable = new DataTable(program);
      for (const v of vars) {
        // Bij een rij-element eerst de indices, dan het item (BR-36).
        let arr: ArrayVar | null = null;
        let offset = 0;
        if (v.indices !== undefined) {
          arr = arrays.access(variableKey(v.name), v.indices.length);
          offset = arr.offset(evalIndices(v.indices, ctx));
        }
        const item = dataTable.next();
        if (item === null) throw outOfData();
        if (v.isString ? typeof item !== 'string' : typeof item !== 'number') throw typeMismatch();
        if (arr !== null) arr.set(offset, item);
        else variables.set(v.name, item);
      }
    },
    restoreData: (lineNumber) => {
      if (dataTable === null) dataTable = new DataTable(program);
      dataTable.restore(lineNumber ?? undefined);
    },
    showTextScreen: () => {
      if (screenApi?.mode === 2) screenApi.setScreen(0);
    },
    runBeep: async (signal) => {
      await soundApi?.beep(signal);
    },
    runInput: async (promptString, promptSeparator, vars, signal) => {
      if (inputController === null) throw syntaxError();
      // Slice 6d: MSX-authentiek. ';' voegt "? " toe, ',' niet; geen prompt-string → "? ".
      let prompt: string;
      if (promptString === null) {
        prompt = '? ';
      } else if (promptSeparator === ';') {
        prompt = `${promptString}? `;
      } else {
        prompt = promptString;
      }
      while (true) {
        // Prompt wordt NIET als output geëmit — de UI schrijft hem direct naar
        // het grid (zie src/ui/input.ts:30). Deze call geeft hem alleen aan de
        // InputController zodat die weet wat vóór de cursor staat.
        const result = await inputController.request({ prompt, vars, signal });
        // Toetsen die aan INPUT zijn besteed komen niet in INKEY$ (BR-28).
        inputs.buffer?.clear();
        if (result.kind === 'redo') {
          emit(REDO_FROM_START, 'err');
          continue;
        }
        for (const v of vars) {
          variables.set(v.name, result.values[v.name] as number | string);
        }
        return;
      }
    },
  };

  /** Een PRINT die op `;` of `,` eindigt houdt de regel open (BR-11). */
  function emitResult(r: Exclude<RunResult, { kind: 'async' }>): void {
    emit(r.text, r.kind, r.kind === 'out' && r.continuation === true);
  }

  function runWithTrace(line: string): { result: RunResult | null; trace: RunTrace } {
    const trace: RunTrace = { source: line, tokens: null, ast: null, result: null };
    if (line.trim() === '') return { result: null, trace };
    currentLine = null;
    try {
      if (line.length > 255) throw stringTooLong();
      const tokens = tokenize(line);
      trace.tokens = tokens;
      const ast = parse(tokens);
      trace.ast = ast;
      const result = executeParseResult(ast);
      trace.result = result;
      return { result, trace };
    } catch (e) {
      if (e instanceof MsxError) {
        const result: RunResult = { kind: 'err', text: e.msxMessage };
        trace.result = result;
        return { result, trace };
      }
      throw e;
    }
  }

  function run(line: string): RunResult | null {
    return runWithTrace(line).result;
  }

  function executeParseResult(result: ParseResult): RunResult | null {
    if (result.kind === 'ProgramLine') {
      program.set(result.lineNumber, result.stmts);
      return null;
    }
    if (result.kind === 'DeleteLine') {
      program.delete(result.lineNumber);
      return null;
    }
    const stmts = result.stmts;
    if (stmts.length === 0) return null;
    // Detect RUN anywhere in a direct-mode statement list.
    for (const s of stmts) {
      if (s.kind === 'Run') {
        // Signal async; caller (UI) starts runProgram.
        return { kind: 'async' };
      }
    }
    // CONT: wat ervoor staat wordt eerst uitgevoerd, wat erna staat vervalt (BR-34).
    const contAt = stmts.findIndex((s) => s.kind === 'Cont');
    if (contAt >= 0) {
      for (const s of stmts.slice(0, contAt)) {
        const r = executeInline(s);
        if (r !== null && r.kind !== 'async') emitResult(r);
      }
      if (suspended === null || suspended.programVersion !== program.version) {
        throw cantContinue();
      }
      return { kind: 'async', resume: true };
    }
    // Single-stmt direct mode: behoud bestaand slice-1/2-gedrag (één RunResult terug).
    if (stmts.length === 1) {
      return executeInline(stmts[0] as Stmt);
    }
    // Multi-stmt: elke output via de callback; return null.
    for (const s of stmts) {
      const r = executeInline(s);
      if (r !== null && r.kind !== 'async') emitResult(r);
    }
    return null;
  }

  function formatPrint(items: readonly import('./parser').PrintItem[]): RunResult {
    if (items.length === 0) return { kind: 'out', text: '' };
    let text = '';
    // De regel kan nog open staan van een eerdere PRINT (BR-11).
    let column = screenApi?.cursorColumn ?? 0;
    for (const item of items) {
      if (item.tab === true) {
        // BR-42: TAB(n) — kolom n (0 = linkerrand); zonder scherm een no-op.
        const arg = evaluate(item.expr, ctx);
        if (typeof arg !== 'number') throw typeMismatch();
        const n = Math.round(arg);
        if (screenApi != null) {
          if (n < 0 || n > screenApi.columns - 1) throw illegalFunctionCall();
          if (n > column) {
            text += ' '.repeat(n - column);
            column = n;
          }
        }
      } else {
        const v = evaluate(item.expr, ctx);
        const piece = typeof v === 'number' ? formatNumber(v) : v;
        text += piece;
        column += piece.length;
      }
      if (item.sep === ',') {
        // BR-11: tab-breedte volgt SCREEN-mode (14 in SCREEN 0, 8 in SCREEN 1).
        // Zonder gekoppelde screen (bv. unit-tests zonder DOM) is de fallback 14.
        const PAD = screenApi?.tabWidth ?? 14;
        const next = (Math.floor(column / PAD) + 1) * PAD;
        text += ' '.repeat(next - column);
        column = next;
      }
    }
    const lastItem = items[items.length - 1];
    const trailing = lastItem ? lastItem.sep : 'end';
    const continuation = trailing === ';' || trailing === ',';
    const result: RunResult =
      continuation === true ? { kind: 'out', text, continuation: true } : { kind: 'out', text };
    return result;
  }

  function executeInline(stmt: Stmt): RunResult | null {
    switch (stmt.kind) {
      case 'Assign': {
        const value = evaluate(stmt.expr, ctx);
        variables.set(stmt.name, value);
        return null;
      }
      case 'AssignElem': {
        // Eerst de indices, dan de rechterkant (BR-36).
        const arr = arrays.access(stmt.key, stmt.indices.length);
        const offset = arr.offset(evalIndices(stmt.indices, ctx));
        arr.set(offset, evaluate(stmt.expr, ctx));
        return null;
      }
      case 'Randomize': {
        seedRng(rng, evaluate(stmt.seed, ctx));
        return null;
      }
      case 'Dim': {
        for (const d of stmt.decls) arrays.dim(d.key, evalIndices(d.bounds, ctx));
        return null;
      }
      case 'Print': {
        // AC-012.8: PRINT in SCREEN 2 is niet ondersteund.
        if (screenApi?.mode === 2) throw illegalFunctionCall();
        return formatPrint(stmt.items);
      }
      case 'Rem':
      case 'End':
        // No-op in direct mode; End tijdens RUN wordt door scheduler als 'end' afgehandeld.
        return null;
      case 'List': {
        const lines = program.sortedLines();
        for (const ln of lines) {
          if (stmt.mode === 'single' && ln !== stmt.from) continue;
          if (stmt.mode === 'from' && stmt.from !== null && ln < stmt.from) continue;
          if (stmt.mode === 'to' && stmt.to !== null && ln > stmt.to) continue;
          if (stmt.mode === 'range' && stmt.from !== null && stmt.to !== null) {
            if (ln < stmt.from || ln > stmt.to) continue;
          }
          const stmts = program.getStmts(ln);
          if (stmts !== null) emit(`${ln} ${stringifyStmts(stmts)}`, 'out');
        }
        return null;
      }
      case 'New':
        program.clear();
        internal.resetState();
        lastProgramNameStore.set('');
        return null;
      case 'Save': {
        const rawName = evaluate(stmt.name, ctx);
        const name = doSave(program, rawName, tapeStore, clock);
        lastProgramNameStore.set(name);
        return null;
      }
      case 'Load': {
        const rawName = evaluate(stmt.name, ctx);
        const name = doLoad(rawName, tapeStore, program);
        lastProgramNameStore.set(name);
        return null;
      }
      case 'Goto':
      case 'Gosub':
      case 'Return':
      case 'For':
      case 'Next':
      case 'Run':
        // Deze statements horen niet in executeInline. RUN wordt al vóór dit
        // pad in executeParseResult gedetecteerd en als async-marker
        // teruggegeven; de scheduler heeft eigen 'Run'-handling. De overige
        // control-flow-statements zijn in direct mode uit slice-3-scope.
        throw syntaxError();
      case 'If': {
        const condVal = evaluate(stmt.cond, ctx);
        if (typeof condVal !== 'number') throw syntaxError();
        const branch = condVal !== 0 ? stmt.thenStmts : stmt.elseStmts;
        if (branch === null) return null;
        // Direct-mode IF: branches mogen alleen inline-safe stmts bevatten.
        let last: RunResult | null = null;
        for (const s of branch) {
          const r = executeInline(s);
          if (r !== null && r.kind !== 'async') {
            if (last !== null) emitResult(last);
            last = r;
          }
        }
        return last;
      }
      case 'Input':
      case 'Data':
      case 'Read':
      case 'Restore':
        // In direct mode uit scope slice 4: alleen in programmaregels geldig.
        throw syntaxError();
      case 'Stop':
        return null; // in directe modus doet STOP niets (BR-34)
      case 'Cont':
        throw cantContinue(); // alleen bereikbaar via een IF (BR-34)
      case 'Def':
        return null; // BR-41: DEFINT/DEFSNG/DEFDBL doen niets
      case 'Beep':
        // Directe modus wacht niet (BR-33); de tonen rijen zichzelf op.
        soundApi?.beep().catch(() => undefined);
        return null;
      case 'Cls': {
        requireScreen().cls();
        return null;
      }
      case 'Locate': {
        const col = evaluate(stmt.col, ctx);
        const row = evaluate(stmt.row, ctx);
        if (typeof col !== 'number' || typeof row !== 'number') throw typeMismatch();
        // Optioneel 3e arg wordt alleen geëvalueerd (zodat eventuele side-effects niet
        // worden overgeslagen) maar genegeerd — zie BR-23.
        if (stmt.cursorOn !== null) evaluate(stmt.cursorOn, ctx);
        requireScreen().locate(Math.floor(col), Math.floor(row));
        return null;
      }
      case 'Color': {
        const fg = stmt.fg === null ? undefined : evalToInt(stmt.fg);
        const bg = stmt.bg === null ? undefined : evalToInt(stmt.bg);
        const border = stmt.border === null ? undefined : evalToInt(stmt.border);
        requireScreen().setColor(fg, bg, border);
        return null;
      }
      case 'Screen': {
        const n = evalToInt(stmt.mode);
        requireScreen().setScreen(n);
        return null;
      }
      case 'Pset': {
        const scr = requireScreen();
        if (scr.mode !== 2) throw illegalFunctionCall();
        const x = evalToInt(stmt.x);
        const y = evalToInt(stmt.y);
        const c = stmt.color === null ? scr.fg : evalToInt(stmt.color);
        scr.pset(x, y, c);
        return null;
      }
      case 'Preset': {
        const scr = requireScreen();
        if (scr.mode !== 2) throw illegalFunctionCall();
        const x = evalToInt(stmt.x);
        const y = evalToInt(stmt.y);
        scr.preset(x, y);
        return null;
      }
      case 'Line': {
        const scr = requireScreen();
        if (scr.mode !== 2) throw illegalFunctionCall();
        const x1 = evalToInt(stmt.x1);
        const y1 = evalToInt(stmt.y1);
        const x2 = evalToInt(stmt.x2);
        const y2 = evalToInt(stmt.y2);
        const c = stmt.color === null ? scr.fg : evalToInt(stmt.color);
        scr.line(x1, y1, x2, y2, c, stmt.shape);
        return null;
      }
      case 'Circle': {
        const scr = requireScreen();
        if (scr.mode !== 2) throw illegalFunctionCall();
        const x = evalToInt(stmt.x);
        const y = evalToInt(stmt.y);
        const r = evalToInt(stmt.r);
        const c = stmt.color === null ? scr.fg : evalToInt(stmt.color);
        scr.circle(x, y, r, c);
        return null;
      }
      case 'Paint': {
        const scr = requireScreen();
        if (scr.mode !== 2) throw illegalFunctionCall();
        const x = evalToInt(stmt.x);
        const y = evalToInt(stmt.y);
        const c = stmt.color === null ? scr.fg : evalToInt(stmt.color);
        scr.paint(x, y, c);
        return null;
      }
      case 'SpriteString': {
        // BR-29: mode-check + lengte-check (0/8/32) in SpriteState (runtime).
        const scr = requireScreen();
        const n = evalToInt(stmt.n);
        const value = evaluate(stmt.value, ctx);
        if (typeof value !== 'string') throw typeMismatch();
        const bytes = new Uint8Array(value.length);
        for (let i = 0; i < value.length; i++) bytes[i] = msxCode(value[i] as string);
        scr.spriteSetPattern(n, bytes);
        return null;
      }
      case 'PutSprite': {
        const scr = requireScreen();
        const n = evalToInt(stmt.n);
        const x = evalToInt(stmt.x);
        const y = evalToInt(stmt.y);
        const c = evalToInt(stmt.c);
        const p = evalToInt(stmt.p);
        scr.spritePut(n, x, y, c, p);
        return null;
      }
    }
  }

  function requireScreen(): ScreenApi {
    // Invariant-failure, geen MSX-BASIC-error: een programma dat CLS/LOCATE/
    // COLOR/SCREEN gebruikt op een runtime zonder gekoppelde ScreenApi is
    // een wiring-bug, geen Syntax error voor de gebruiker.
    if (screenApi === null) {
      throw new Error(
        'runtime: no ScreenApi bound — call setScreenApi() before CLS/LOCATE/COLOR/SCREEN',
      );
    }
    return screenApi;
  }

  function evalToInt(expr: Expr): number {
    const v = evaluate(expr, ctx);
    if (typeof v !== 'number') throw typeMismatch();
    return Math.floor(v);
  }

  return internal;
}

/**
 * Convenience voor éénregelige expressies zonder state-opbouw: elke call
 * krijgt een verse Runtime, dus toewijzingen leven niet voort.
 */
export function run(line: string): RunResult | null {
  return createRuntime().run(line);
}

/** Alles wat een uitdrukking kan lezen (ADR-0016). */
interface EvalCtx {
  variables: Variables;
  arrays: ArrayStore;
  inputs: Inputs;
  rng: Rng;
}

/** Waar expressies de toetsen lezen (INKEY$, STICK, STRIG). */
interface Inputs {
  buffer: KeyBuffer | null;
  state: KeyState | null;
}

/** STICK(0..2) en STRIG(0..4); alleen 0 is het toetsenbord (BR-32). */
function readJoystick(fn: 'STICK' | 'STRIG', n: number | string, state: KeyState | null): number {
  if (typeof n !== 'number') throw typeMismatch();
  const device = Math.floor(n);
  if (device < 0 || device > (fn === 'STICK' ? 2 : 4)) throw illegalFunctionCall();
  if (device !== 0 || state === null) return 0;
  return fn === 'STICK' ? state.stick() : state.strig();
}

/** `RANDOMIZE` en `RND(x)` met `x < 0`: de seed moet een eindig getal zijn (BR-38). */
function seedRng(rng: Rng, x: number | string): void {
  if (typeof x !== 'number') throw typeMismatch();
  if (!Number.isFinite(x)) throw illegalFunctionCall();
  rng.seed(x);
}

/** De indices van een rij-element; tekst is een `Type mismatch`. */
function evalIndices(exprs: readonly Expr[], ctx: EvalCtx): number[] {
  const out = new Array<number>(exprs.length);
  for (let i = 0; i < exprs.length; i++) {
    const v = evaluate(exprs[i] as Expr, ctx);
    if (typeof v !== 'number') throw typeMismatch();
    out[i] = v;
  }
  return out;
}

function evaluate(expr: Expr, ctx: EvalCtx): number | string {
  switch (expr.kind) {
    case 'NumLit':
      return expr.value;
    case 'StringLit':
      return expr.value;
    case 'VarRef':
      return ctx.variables.get(expr.name);
    case 'ArrayRef': {
      const arr = ctx.arrays.access(expr.key, expr.indices.length);
      return arr.get(arr.offset(evalIndices(expr.indices, ctx)));
    }
    case 'UnaryOp':
      return evalUnary(expr.op, evaluate(expr.operand, ctx));
    case 'BinOp':
      return evalBinary(expr.op, evaluate(expr.left, ctx), evaluate(expr.right, ctx));
    case 'Rnd': {
      if (expr.args.length !== 1) throw illegalFunctionCall();
      const x = evaluate(expr.args[0] as Expr, ctx);
      if (typeof x !== 'number') throw typeMismatch();
      if (!(x >= 0)) seedRng(ctx.rng, x); // negatief of NaN: een seed, en NaN is geen geldige (BR-38)
      return ctx.rng.next();
    }
    case 'Call':
      return callFunction(
        expr.fn,
        expr.args.map((a) => evaluate(a, ctx)),
      );
    case 'Inkey':
      return ctx.inputs.buffer?.pop() ?? '';
    case 'Joy':
      return readJoystick(expr.fn, evaluate(expr.arg, ctx), ctx.inputs.state);
  }
}

function evalUnary(op: '-' | '+' | 'NOT', v: number | string): number {
  if (typeof v !== 'number') throw typeMismatch();
  if (op === '-') return -v;
  if (op === '+') return v;
  return toInt16(~toInt16(Math.round(v)));
}

function toInt16(n: number): number {
  const masked = n & 0xffff;
  return masked >= 0x8000 ? masked - 0x10000 : masked;
}

function toInt16Rounded(n: number): number {
  return toInt16(Math.round(n));
}

function evalBinary(op: BinaryOp, left: number | string, right: number | string): number | string {
  // String concat
  if (op === '+' && typeof left === 'string' && typeof right === 'string') {
    return left + right;
  }
  if (typeof left !== typeof right) throw typeMismatch();
  if (typeof left === 'string') {
    // String-vergelijkingen (BR-5 regel 7) — lexicografisch; TRUE=-1, FALSE=0.
    const a = left;
    const b = right as string;
    switch (op) {
      case '=':
        return a === b ? -1 : 0;
      case '<>':
        return a !== b ? -1 : 0;
      case '<':
        return a < b ? -1 : 0;
      case '>':
        return a > b ? -1 : 0;
      case '<=':
        return a <= b ? -1 : 0;
      case '>=':
        return a >= b ? -1 : 0;
      default:
        throw typeMismatch();
    }
  }
  const a = left as number;
  const b = right as number;
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      if (b === 0) throw divisionByZero();
      return a / b;
    case '\\': {
      if (b === 0) throw divisionByZero();
      return Math.floor(a / b);
    }
    case 'MOD': {
      if (b === 0) throw divisionByZero();
      return a - Math.floor(a / b) * b;
    }
    case '^':
      return a ** b;
    case '=':
      return a === b ? -1 : 0;
    case '<>':
      return a !== b ? -1 : 0;
    case '<':
      return a < b ? -1 : 0;
    case '>':
      return a > b ? -1 : 0;
    case '<=':
      return a <= b ? -1 : 0;
    case '>=':
      return a >= b ? -1 : 0;
    case 'AND':
      return toInt16(toInt16Rounded(a) & toInt16Rounded(b));
    case 'OR':
      return toInt16(toInt16Rounded(a) | toInt16Rounded(b));
    case 'XOR':
      return toInt16(toInt16Rounded(a) ^ toInt16Rounded(b));
  }
  throw syntaxError();
}
