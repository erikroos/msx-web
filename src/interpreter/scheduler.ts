import {
  MsxError,
  breakError,
  cantContinue,
  nextWithoutFor,
  outOfMemory,
  returnWithoutGosub,
  syntaxError,
  undefinedLineNumber,
} from './errors';
import { isAbortError } from './input-controller';
import type { Expr, Stmt } from './parser';
import type { Program } from './program';
import type { InternalRuntime } from './runtime';

export interface SchedulerOptions {
  stepsPerYield?: number;
  /** Hervat een onderbroken run in plaats van opnieuw te beginnen. */
  resume?: RunState;
}

export interface ForFrame {
  varName: string;
  to: number;
  step: number;
  line: number;
  stmtIndexAfterFor: number;
}

/** Een plek in het programma: regel en index in de platte lijst van die regel. */
export interface Position {
  line: number;
  stmtIndex: number;
}

/** Waar een onderbroken run staat (ADR-0015). */
export interface RunState extends Position {
  forStack: ForFrame[];
  gosubStack: Position[];
  /** Versie van het programma bij de start van `RUN`. */
  programVersion: number;
}

type PlainStmt = Exclude<Stmt, { kind: 'If' }>;

/** Een regel zonder `IF`-nesting, zodat elke plek een index heeft. */
type Op =
  /** `branch` is het pad van `IF`-takken waarin het statement staat. */
  | { kind: 'stmt'; stmt: PlainStmt; branch: string }
  | { kind: 'jumpUnless'; cond: Expr; target: number }
  | { kind: 'jump'; target: number };

const MAX_STACK = 16;

function flatten(stmts: readonly Stmt[], out: Op[] = [], branch = ''): Op[] {
  for (const stmt of stmts) {
    if (stmt.kind !== 'If') {
      out.push({ kind: 'stmt', stmt, branch });
      continue;
    }
    const test = { kind: 'jumpUnless' as const, cond: stmt.cond, target: 0 };
    out.push(test);
    flatten(stmt.thenStmts, out, `${branch}t`);
    if (stmt.elseStmts === null) {
      test.target = out.length;
      continue;
    }
    const skipElse = { kind: 'jump' as const, target: 0 };
    out.push(skipElse);
    test.target = out.length;
    flatten(stmt.elseStmts, out, `${branch}e`);
    skipElse.target = out.length;
  }
  return out;
}

const flatLines = new WeakMap<readonly Stmt[], Op[]>();

function opsFor(program: Program, line: number): Op[] {
  const stmts = program.getStmts(line);
  if (stmts === null) return [];
  let ops = flatLines.get(stmts);
  if (ops === undefined) {
    ops = flatten(stmts);
    flatLines.set(stmts, ops);
  }
  return ops;
}

/** Voert het programma uit. Geeft bij een break of `STOP` terug waar het staat. */
export async function runProgram(
  program: Program,
  runtime: InternalRuntime,
  signal: AbortSignal,
  options: SchedulerOptions = {},
): Promise<RunState | null> {
  const stepsPerYield = options.stepsPerYield ?? 1000;
  const resume = options.resume;
  // BR-16: RUN begint met lege variabelen, ook bij een leeg programma.
  if (resume === undefined) runtime.resetState();
  const lines = program.sortedLines();
  if (lines.length === 0) return null;
  // DATA-pointer reset bij elke RUN (BR-16-analoog, Edge US-005d), niet bij CONT.
  if (resume === undefined) runtime.initDataTable();

  const programVersion = resume?.programVersion ?? program.version;
  const forStack: ForFrame[] = resume ? [...resume.forStack] : [];
  const gosubStack: Position[] = resume ? [...resume.gosubStack] : [];
  let lineIdx = resume ? findLine(lines, resume.line) : 0;
  let stmtIdx = resume?.stmtIndex ?? 0;
  let stepCount = 0;

  const breakAt = (line: number, stmtIndex: number): RunState => {
    report(runtime, `${breakError().msxMessage} in ${line}`);
    return { line, stmtIndex, forStack, gosubStack, programVersion };
  };
  const fail = (error: MsxError, line: number): null => {
    report(runtime, `${error.msxMessage} in ${line}`);
    return null;
  };

  for (;;) {
    const line = lines[lineIdx];
    if (line === undefined) return null; // einde van het programma
    const op = opsFor(program, line)[stmtIdx];
    if (op === undefined) {
      lineIdx++;
      stmtIdx = 0;
      continue;
    }
    if (op.kind === 'jump') {
      stmtIdx = op.target;
      continue;
    }
    // Alleen hier op een break controleren: een openstaande sprong is dan al
    // verwerkt, dus CONT slaat niets over.
    if (signal.aborted) return breakAt(line, stmtIdx);

    runtime.setCurrentLine(line);
    const current = stmtIdx;
    stmtIdx++;
    let action: StmtAction = { kind: 'next' };
    try {
      if (op.kind === 'jumpUnless') {
        const value = runtime.evalExpr(op.cond);
        if (typeof value !== 'number') throw syntaxError();
        if (value === 0) stmtIdx = op.target;
      } else {
        action = await executeStmt(op.stmt, runtime, signal, line, current);
      }
    } catch (e) {
      if (isAbortError(e)) {
        // Een onderbroken INPUT wordt bij CONT opnieuw gevraagd; na BEEP gaat het verder.
        const again = op.kind === 'stmt' && op.stmt.kind === 'Input';
        return breakAt(line, again ? current : stmtIdx);
      }
      if (e instanceof MsxError) return fail(e, line);
      throw e;
    }

    switch (action.kind) {
      case 'next':
        break;
      case 'goto': {
        const target = findLine(lines, action.target);
        if (target < 0) return fail(undefinedLineNumber(), line);
        lineIdx = target;
        stmtIdx = 0;
        break;
      }
      case 'gosub': {
        if (gosubStack.length >= MAX_STACK) return fail(outOfMemory(), line);
        const target = findLine(lines, action.target);
        if (target < 0) return fail(undefinedLineNumber(), line);
        gosubStack.push({ line, stmtIndex: stmtIdx });
        lineIdx = target;
        stmtIdx = 0;
        break;
      }
      case 'return': {
        const pos = gosubStack.pop();
        if (pos === undefined) return fail(returnWithoutGosub(), line);
        lineIdx = findLine(lines, pos.line);
        stmtIdx = pos.stmtIndex;
        break;
      }
      case 'end':
        return null;
      case 'stop':
        return breakAt(line, stmtIdx);
      case 'forStart': {
        if (forStack.length >= MAX_STACK) return fail(outOfMemory(), line);
        // Check direct of de lus al voorbij is bij ingang.
        if (!loopFinished(action.frame, runtime.getVar(action.frame.varName) as number)) {
          forStack.push(action.frame);
          break;
        }
        // Zoek bijbehorende NEXT en spring daar overheen. Voor eenvoud: scan vooruit.
        const jump = findMatchingNextAfter(program, lines, line, stmtIdx);
        if (jump === null) {
          // Geen NEXT gevonden — wacht tot de scheduler er natuurlijk op stuit en dan fout.
          lineIdx++;
          stmtIdx = 0;
        } else {
          lineIdx = findLine(lines, jump.line);
          stmtIdx = jump.stmtIndexAfterNext;
        }
        break;
      }
      case 'nextStep': {
        const frame = forStack[forStack.length - 1];
        if (
          frame === undefined ||
          (action.varName !== null && action.varName.toUpperCase() !== frame.varName.toUpperCase())
        ) {
          return fail(nextWithoutFor(), line);
        }
        const nxt = (runtime.getVar(frame.varName) as number) + frame.step;
        runtime.setVar(frame.varName, nxt);
        if (loopFinished(frame, nxt)) {
          forStack.pop(); // doorgaan ná de NEXT
        } else {
          // spring terug naar stmt direct na FOR
          lineIdx = findLine(lines, frame.line);
          stmtIdx = frame.stmtIndexAfterFor;
        }
        break;
      }
    }

    stepCount++;
    if (stepCount % stepsPerYield === 0) {
      // Macrotask-yield (setTimeout 0): geeft setInterval/setTimeout-callbacks
      // de kans te firen, zodat Esc en [STOP] betrouwbaar aangrijpen (anders
      // starveert een queueMicrotask-loop de macrotask-queue).
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}

/** Meldingen moeten leesbaar zijn: eerst terug uit SCREEN 2 (BR-13). */
function report(runtime: InternalRuntime, message: string): void {
  runtime.showTextScreen();
  runtime.emitError(message);
}

function findLine(lines: number[], target: number): number {
  // binary search
  let lo = 0;
  let hi = lines.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const v = lines[mid] as number;
    if (v === target) return mid;
    if (v < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

function loopFinished(frame: ForFrame, value: number): boolean {
  if (frame.step === 0) return false; // oneindige lus
  if (frame.step > 0) return value > frame.to;
  return value < frame.to;
}

function findMatchingNextAfter(
  program: Program,
  lines: number[],
  startLine: number,
  startStmtIdx: number,
): { line: number; stmtIndexAfterNext: number } | null {
  let depth = 0;
  const startIdx = findLine(lines, startLine);
  const forOp = opsFor(program, startLine)[startStmtIdx - 1];
  const forBranch = forOp?.kind === 'stmt' ? forOp.branch : '';
  for (let li = startIdx; li < lines.length; li++) {
    const lineNum = lines[li] as number;
    const ops = opsFor(program, lineNum);
    const beginSi = li === startIdx ? startStmtIdx : 0;
    for (let si = beginSi; si < ops.length; si++) {
      const op = ops[si] as Op;
      if (op.kind !== 'stmt') continue;
      // Andere IF-takken tellen niet mee: alleen de tak van de FOR en wat eromheen ligt.
      const enclosing = li === startIdx ? forBranch.startsWith(op.branch) : op.branch === '';
      if (!enclosing) continue;
      if (op.stmt.kind === 'For') depth++;
      else if (op.stmt.kind === 'Next') {
        if (depth === 0) return { line: lineNum, stmtIndexAfterNext: si + 1 };
        depth--;
      }
    }
  }
  return null;
}

type StmtAction =
  | { kind: 'next' }
  | { kind: 'goto'; target: number }
  | { kind: 'gosub'; target: number }
  | { kind: 'return' }
  | { kind: 'end' }
  | { kind: 'stop' }
  | { kind: 'forStart'; frame: ForFrame }
  | { kind: 'nextStep'; varName: string | null };

async function executeStmt(
  stmt: PlainStmt,
  runtime: InternalRuntime,
  signal: AbortSignal,
  line: number,
  stmtIndex: number,
): Promise<StmtAction> {
  switch (stmt.kind) {
    case 'Print':
    case 'Assign':
    case 'AssignElem':
    case 'Randomize':
    case 'Dim':
    case 'Rem': {
      const r = runtime.executeInline(stmt);
      if (r !== null && r.kind !== 'async') {
        runtime.emitOutput(
          r.text,
          r.kind === 'err' ? 'err' : 'out',
          r.kind === 'out' && r.continuation === true,
        );
      }
      return { kind: 'next' };
    }
    case 'Goto':
      return { kind: 'goto', target: stmt.target };
    case 'Gosub':
      return { kind: 'gosub', target: stmt.target };
    case 'Return':
      return { kind: 'return' };
    case 'End':
      return { kind: 'end' };
    case 'Stop':
      return { kind: 'stop' };
    case 'Cont':
      throw cantContinue();
    case 'For': {
      const from = runtime.evalExpr(stmt.from);
      const to = runtime.evalExpr(stmt.to);
      const step = stmt.step === null ? 1 : runtime.evalExpr(stmt.step);
      if (typeof from !== 'number' || typeof to !== 'number' || typeof step !== 'number') {
        throw syntaxError();
      }
      runtime.setVar(stmt.varName, from);
      const frame: ForFrame = {
        varName: stmt.varName,
        to,
        step,
        line,
        stmtIndexAfterFor: stmtIndex + 1,
      };
      return { kind: 'forStart', frame };
    }
    case 'Next':
      return { kind: 'nextStep', varName: stmt.varName };
    case 'Run':
    case 'New':
    case 'List':
    case 'Save':
    case 'Load':
      // Tijdens RUN zijn deze statements geen no-ops: ze horen niet in een programmaregel.
      // Direct-mode-REPL handelt ze af; in programmamodus zijn ze onzinnig maar niet strafbaar.
      // Volg MSX: NEW tijdens RUN beëindigt de run; RUN/LIST/SAVE/LOAD tijdens RUN eveneens 'End'.
      return { kind: 'end' };
    case 'Data':
      // DATA is pre-scanned (zie runProgram); tijdens executie no-op.
      return { kind: 'next' };
    case 'Read':
      runtime.readInto(stmt.vars);
      return { kind: 'next' };
    case 'Restore':
      runtime.restoreData(stmt.lineNumber);
      return { kind: 'next' };
    case 'Input':
      await runtime.runInput(stmt.promptString, stmt.promptSeparator, stmt.vars, signal);
      return { kind: 'next' };
    case 'Def':
      return { kind: 'next' }; // BR-41: doet niets
    case 'Beep':
      await runtime.runBeep(signal);
      return { kind: 'next' };
    case 'Cls':
    case 'Locate':
    case 'Color':
    case 'Screen':
    case 'Pset':
    case 'Preset':
    case 'Line':
    case 'Circle':
    case 'Paint':
    case 'PutSprite':
    case 'SpriteString': {
      // Zelfde handlers als direct-mode: runtime.executeInline dekt alles.
      runtime.executeInline(stmt);
      return { kind: 'next' };
    }
  }
}
