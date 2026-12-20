import {
  MsxError,
  breakError,
  nextWithoutFor,
  outOfMemory,
  returnWithoutGosub,
  syntaxError,
  undefinedLineNumber,
} from './errors';
import { isAbortError } from './input-controller';
import type { Stmt } from './parser';
import type { Program } from './program';
import type { InternalRuntime } from './runtime';

export interface SchedulerOptions {
  stepsPerYield?: number;
}

export interface ForFrame {
  varName: string;
  to: number;
  step: number;
  line: number;
  stmtIndexAfterFor: number;
}

interface Position {
  line: number;
  stmtIndex: number;
}

const MAX_STACK = 16;

export async function runProgram(
  program: Program,
  runtime: InternalRuntime,
  signal: AbortSignal,
  options: SchedulerOptions = {},
): Promise<void> {
  const stepsPerYield = options.stepsPerYield ?? 1000;
  // BR-16: RUN begint met lege variabelen, ook bij een leeg programma.
  runtime.variables.clear();
  const lines = program.sortedLines();
  if (lines.length === 0) return;

  // DATA-pointer reset bij elke RUN (BR-16-analoog, Edge US-005d).
  runtime.initDataTable();
  _setActiveSignal(signal);
  try {
    return await runLoop();
  } finally {
    _setActiveSignal(null);
  }

  async function runLoop(): Promise<void> {
    const forStack: ForFrame[] = [];
    const gosubStack: Position[] = [];

    let lineIdx = 0;
    let stmtIdx = 0;
    let stepCount = 0;

    while (lineIdx < lines.length) {
      const line = lines[lineIdx] as number;
      runtime.setCurrentLine(line);
      const stmts = program.getStmts(line);
      if (stmts === null) {
        lineIdx++;
        stmtIdx = 0;
        continue;
      }

      let action: StmtAction = { kind: 'next' };
      while (stmtIdx < stmts.length) {
        if (signal.aborted) {
          emitBreak(runtime, line);
          return;
        }
        const stmt = stmts[stmtIdx] as Stmt;
        const currentStmtIdx = stmtIdx;
        stmtIdx++;
        try {
          action = await executeStmt(stmt, runtime, forStack, gosubStack, line, currentStmtIdx);
        } catch (e) {
          if (isAbortError(e)) {
            emitBreak(runtime, line);
            return;
          }
          if (e instanceof MsxError) {
            runtime.emitError(formatProgramError(e, line));
            return;
          }
          throw e;
        }
        stepCount++;
        if (stepCount % stepsPerYield === 0) {
          // Macrotask-yield (setTimeout 0): geeft setInterval/setTimeout-callbacks
          // de kans te firen, zodat Esc en [STOP] betrouwbaar aangrijpen (anders
          // starveert een queueMicrotask-loop de macrotask-queue).
          await new Promise((r) => setTimeout(r, 0));
          if (signal.aborted) {
            emitBreak(runtime, line);
            return;
          }
        }
        if (action.kind !== 'next') break;
      }

      switch (action.kind) {
        case 'next':
          lineIdx++;
          stmtIdx = 0;
          break;
        case 'goto': {
          const target = findLine(lines, action.target);
          if (target < 0) {
            runtime.emitError(`${undefinedLineNumber().msxMessage} in ${line}`);
            return;
          }
          lineIdx = target;
          stmtIdx = 0;
          break;
        }
        case 'gosub': {
          if (gosubStack.length >= MAX_STACK) {
            runtime.emitError(`${outOfMemory().msxMessage} in ${line}`);
            return;
          }
          const target = findLine(lines, action.target);
          if (target < 0) {
            runtime.emitError(`${undefinedLineNumber().msxMessage} in ${line}`);
            return;
          }
          gosubStack.push({ line, stmtIndex: stmtIdx });
          lineIdx = target;
          stmtIdx = 0;
          break;
        }
        case 'return': {
          const pos = gosubStack.pop();
          if (pos === undefined) {
            runtime.emitError(`${returnWithoutGosub().msxMessage} in ${line}`);
            return;
          }
          lineIdx = findLine(lines, pos.line);
          stmtIdx = pos.stmtIndex;
          break;
        }
        case 'end':
          return;
        case 'forStart': {
          if (forStack.length >= MAX_STACK) {
            runtime.emitError(`${outOfMemory().msxMessage} in ${line}`);
            return;
          }
          forStack.push(action.frame);
          // Check direct of de lus al voorbij is bij ingang.
          if (loopFinished(action.frame, runtime.getVar(action.frame.varName) as number)) {
            // Zoek bijbehorende NEXT en spring daar overheen. Voor eenvoud: scan vooruit.
            const jump = findMatchingNextAfter(
              program,
              lines,
              line,
              action.frame.stmtIndexAfterFor,
            );
            forStack.pop();
            if (jump === null) {
              // Geen NEXT gevonden — wacht tot de scheduler er natuurlijk op stuit en dan fout.
              lineIdx++;
              stmtIdx = 0;
            } else {
              lineIdx = findLine(lines, jump.line);
              stmtIdx = jump.stmtIndexAfterNext;
            }
          }
          break;
        }
        case 'nextStep': {
          const frame = forStack[forStack.length - 1];
          if (frame === undefined) {
            runtime.emitError(`${nextWithoutFor().msxMessage} in ${line}`);
            return;
          }
          if (
            action.varName !== null &&
            action.varName.toUpperCase() !== frame.varName.toUpperCase()
          ) {
            runtime.emitError(`${nextWithoutFor().msxMessage} in ${line}`);
            return;
          }
          const cur = runtime.getVar(frame.varName) as number;
          const nxt = cur + frame.step;
          runtime.setVar(frame.varName, nxt);
          if (loopFinished(frame, nxt)) {
            forStack.pop();
            // doorgaan ná de NEXT
          } else {
            // spring terug naar stmt direct na FOR
            lineIdx = findLine(lines, frame.line);
            stmtIdx = frame.stmtIndexAfterFor;
          }
          break;
        }
      }
    }
  } // end runLoop
}

function emitBreak(runtime: InternalRuntime, line: number): void {
  runtime.emitError(`${breakError().msxMessage} in ${line}`);
}

function formatProgramError(e: MsxError, line: number): string {
  return `${e.msxMessage} in ${line}`;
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
  for (let li = startIdx; li < lines.length; li++) {
    const lineNum = lines[li] as number;
    const stmts = program.getStmts(lineNum);
    if (stmts === null) continue;
    const beginSi = li === startIdx ? startStmtIdx : 0;
    for (let si = beginSi; si < stmts.length; si++) {
      const s = stmts[si] as Stmt;
      if (s.kind === 'For') depth++;
      else if (s.kind === 'Next') {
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
  | { kind: 'forStart'; frame: ForFrame }
  | { kind: 'nextStep'; varName: string | null };

async function executeStmt(
  stmt: Stmt,
  runtime: InternalRuntime,
  forStack: ForFrame[],
  gosubStack: Position[],
  line: number,
  stmtIndex: number,
): Promise<StmtAction> {
  switch (stmt.kind) {
    case 'Print':
    case 'Assign':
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
    case 'If': {
      const condVal = runtime.evalExpr(stmt.cond);
      if (typeof condVal !== 'number') throw syntaxError();
      const branch = condVal !== 0 ? stmt.thenStmts : stmt.elseStmts;
      if (branch === null) return { kind: 'next' };
      // Execute branch inline; eerste control-flow stmt wint.
      for (const s of branch) {
        const a = await executeStmt(s, runtime, forStack, gosubStack, line, stmtIndex);
        if (a.kind !== 'next') return a;
      }
      return { kind: 'next' };
    }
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
      await runtime.runInput(
        stmt.promptString,
        stmt.promptSeparator,
        stmt.vars,
        signalFromRuntime(runtime),
      );
      return { kind: 'next' };
    case 'Beep':
      await runtime.runBeep(signalFromRuntime(runtime));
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

// Scheduler bezit het AbortSignal zelf, dus geven we het door via closure.
// We stashen het in de runtime via een module-scoped binding tijdens runProgram.
let activeSignal: AbortSignal | null = null;
function signalFromRuntime(_runtime: InternalRuntime): AbortSignal {
  if (activeSignal === null) {
    throw new Error('runInput called outside runProgram');
  }
  return activeSignal;
}
export function _setActiveSignal(sig: AbortSignal | null): void {
  activeSignal = sig;
}
