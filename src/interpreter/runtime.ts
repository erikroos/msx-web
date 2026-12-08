import { tokenize } from './lexer';
import { formatPositiveInteger } from './numbers';
import { type Expr, type Stmt, parse } from './parser';

export type RunResult = { kind: 'out'; text: string } | { kind: 'err'; text: string };

export function run(line: string): RunResult | null {
  if (line.trim() === '') return null;
  try {
    const tokens = tokenize(line);
    const ast = parse(tokens);
    return execute(ast);
  } catch (e) {
    if (e instanceof SyntaxError) {
      return { kind: 'err', text: 'Syntax error' };
    }
    throw e;
  }
}

function execute(stmt: Stmt): RunResult {
  const value = evaluate(stmt.expr);
  if (typeof value === 'number') {
    return { kind: 'out', text: formatPositiveInteger(value) };
  }
  return { kind: 'out', text: value };
}

function evaluate(expr: Expr): number | string {
  if (expr.kind === 'IntLit') return expr.value;
  if (expr.kind === 'StringLit') return expr.value;

  let sum = 0;
  for (const operand of expr.operands) {
    const v = evaluate(operand);
    if (typeof v !== 'number') {
      throw new SyntaxError('Syntax error');
    }
    sum += v;
  }
  return sum;
}
