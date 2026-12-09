import { MsxError, divisionByZero, syntaxError, typeMismatch } from './errors';
import { callFunction } from './functions';
import { type Token, tokenize } from './lexer';
import { formatNumber } from './numbers';
import { type BinaryOp, type Expr, type Stmt, parse } from './parser';
import { Variables } from './variables';

export type RunResult = { kind: 'out'; text: string } | { kind: 'err'; text: string };

export interface RunTrace {
  source: string;
  tokens: Token[] | null;
  ast: Stmt | null;
  result: RunResult | null;
}

export interface Runtime {
  run(line: string): RunResult | null;
  runWithTrace(line: string): { result: RunResult | null; trace: RunTrace };
  variables: Variables;
}

export function createRuntime(): Runtime {
  const variables = new Variables();

  function runWithTrace(line: string): { result: RunResult | null; trace: RunTrace } {
    const trace: RunTrace = { source: line, tokens: null, ast: null, result: null };
    if (line.trim() === '') return { result: null, trace };
    try {
      const tokens = tokenize(line);
      trace.tokens = tokens;
      const ast = parse(tokens);
      trace.ast = ast;
      const result = execute(ast, variables);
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

  return { run, runWithTrace, variables };
}

let defaultRuntime: Runtime | null = null;
function getDefaultRuntime(): Runtime {
  if (defaultRuntime === null) defaultRuntime = createRuntime();
  return defaultRuntime;
}

export function run(line: string): RunResult | null {
  return getDefaultRuntime().run(line);
}

export function resetDefaultRuntime(): void {
  defaultRuntime = null;
}

function execute(stmt: Stmt, variables: Variables): RunResult | null {
  if (stmt.kind === 'Assign') {
    const value = evaluate(stmt.expr, variables);
    variables.set(stmt.name, value);
    return null;
  }
  // Print
  if (stmt.expr === null) {
    return { kind: 'out', text: '' };
  }
  const value = evaluate(stmt.expr, variables);
  if (typeof value === 'number') {
    return { kind: 'out', text: formatNumber(value) };
  }
  return { kind: 'out', text: value };
}

function evaluate(expr: Expr, variables: Variables): number | string {
  switch (expr.kind) {
    case 'NumLit':
      return expr.value;
    case 'StringLit':
      return expr.value;
    case 'VarRef':
      return variables.get(expr.name);
    case 'UnaryOp':
      return evalUnary(expr.op, evaluate(expr.operand, variables));
    case 'BinOp':
      return evalBinary(expr.op, evaluate(expr.left, variables), evaluate(expr.right, variables));
    case 'Call':
      return callFunction(
        expr.fn,
        expr.args.map((a) => evaluate(a, variables)),
      );
  }
}

function evalUnary(op: '-' | '+' | 'NOT', v: number | string): number {
  if (typeof v !== 'number') throw typeMismatch();
  if (op === '-') return -v;
  if (op === '+') return v;
  // NOT bitwise op signed 16-bit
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
  // String vergelijkingen — slice 2 scope: niet ondersteund; type-strings geven Type mismatch
  if (typeof left !== typeof right) throw typeMismatch();
  if (typeof left === 'string') {
    // String op (anders dan +) niet in scope slice 2
    throw typeMismatch();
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
      // BR-5 regel 5: INT(a/b), en BR-18 definieert INT als floor.
      return Math.floor(a / b);
    }
    case 'MOD': {
      if (b === 0) throw divisionByZero();
      // Consistent met \: a - (a \ b) * b, met floor-gebaseerde \.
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
  // Compiler safety
  throw syntaxError();
}
