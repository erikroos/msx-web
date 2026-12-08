import type { Token } from './lexer';

export type Expr =
  | { kind: 'IntLit'; value: number }
  | { kind: 'StringLit'; value: string }
  | { kind: 'Add'; operands: Expr[] };

export type Stmt = { kind: 'Print'; expr: Expr };

export function parse(tokens: Token[]): Stmt {
  let pos = 0;

  function peek(): Token {
    const t = tokens[pos];
    if (!t) throw new SyntaxError('Syntax error');
    return t;
  }

  function advance(): void {
    pos++;
  }

  const first = peek();
  if (first.kind !== 'KW' || first.name !== 'PRINT') {
    throw new SyntaxError('Syntax error');
  }
  advance();

  const expr = parseExpr();

  if (peek().kind !== 'EOL') {
    throw new SyntaxError('Syntax error');
  }

  return { kind: 'Print', expr };

  function parseExpr(): Expr {
    const t = peek();

    if (t.kind === 'STRING') {
      advance();
      return { kind: 'StringLit', value: t.value };
    }

    if (t.kind !== 'INT') {
      throw new SyntaxError('Syntax error');
    }
    advance();
    const operands: Expr[] = [{ kind: 'IntLit', value: t.value }];

    while (true) {
      const p = peek();
      if (p.kind !== 'OP') break;
      if (p.op !== '+') throw new SyntaxError('Syntax error');
      advance();
      const next = peek();
      if (next.kind !== 'INT') throw new SyntaxError('Syntax error');
      advance();
      operands.push({ kind: 'IntLit', value: next.value });
    }

    if (operands.length === 1) {
      const only = operands[0];
      if (!only) throw new SyntaxError('Syntax error');
      return only;
    }
    return { kind: 'Add', operands };
  }
}
