import { syntaxError } from './errors';
import { isFunction } from './functions';
import type { Token } from './lexer';

export type BinaryOp =
  | '+'
  | '-'
  | '*'
  | '/'
  | '\\'
  | 'MOD'
  | '^'
  | '='
  | '<>'
  | '<'
  | '>'
  | '<='
  | '>='
  | 'AND'
  | 'OR'
  | 'XOR';

export type UnaryOp = '-' | '+' | 'NOT';

export type Expr =
  | { kind: 'NumLit'; value: number }
  | { kind: 'StringLit'; value: string }
  | { kind: 'VarRef'; name: string; isString: boolean }
  | { kind: 'UnaryOp'; op: UnaryOp; operand: Expr }
  | { kind: 'BinOp'; op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'Call'; fn: string; args: Expr[] };

export type Stmt =
  | { kind: 'Print'; expr: Expr | null }
  | { kind: 'Assign'; name: string; isString: boolean; expr: Expr };

// Precedence levels (laag = laagste prioriteit)
// 1: OR, XOR
// 2: AND
// 3: NOT (unary, in parseUnary)
// 4: =, <>, <, >, <=, >=
// 5: +, - (binary)
// 6: *, /
// 7: \, MOD
// 8: unary -, + (in parseUnary)
// 9: ^
// 10: primary (literals, var, call, grouping)

interface InfixInfo {
  level: number;
  rightAssoc: boolean;
  op: BinaryOp;
}

function infixOf(token: Token): InfixInfo | null {
  if (token.kind === 'OP') {
    switch (token.op) {
      case '+':
        return { level: 5, rightAssoc: false, op: '+' };
      case '-':
        return { level: 5, rightAssoc: false, op: '-' };
      case '*':
        return { level: 6, rightAssoc: false, op: '*' };
      case '/':
        return { level: 6, rightAssoc: false, op: '/' };
      case '\\':
        return { level: 7, rightAssoc: false, op: '\\' };
      case '^':
        return { level: 9, rightAssoc: true, op: '^' };
      case '=':
        return { level: 4, rightAssoc: false, op: '=' };
      case '<>':
        return { level: 4, rightAssoc: false, op: '<>' };
      case '<':
        return { level: 4, rightAssoc: false, op: '<' };
      case '>':
        return { level: 4, rightAssoc: false, op: '>' };
      case '<=':
        return { level: 4, rightAssoc: false, op: '<=' };
      case '>=':
        return { level: 4, rightAssoc: false, op: '>=' };
    }
  }
  if (token.kind === 'KW') {
    switch (token.name) {
      case 'MOD':
        return { level: 7, rightAssoc: false, op: 'MOD' };
      case 'AND':
        return { level: 2, rightAssoc: false, op: 'AND' };
      case 'OR':
        return { level: 1, rightAssoc: false, op: 'OR' };
      case 'XOR':
        return { level: 1, rightAssoc: false, op: 'XOR' };
    }
  }
  return null;
}

const STATEMENT_KEYWORDS = new Set(['PRINT', 'LET']);

export function parse(tokens: Token[]): Stmt {
  let pos = 0;

  function peek(offset = 0): Token {
    const t = tokens[pos + offset];
    if (!t) throw syntaxError();
    return t;
  }
  function advance(): Token {
    const t = peek();
    pos++;
    return t;
  }
  function eat(predicate: (t: Token) => boolean): void {
    if (!predicate(peek())) throw syntaxError();
    advance();
  }

  const first = peek();

  if (first.kind === 'KW' && first.name === 'PRINT') {
    advance();
    if (peek().kind === 'EOL') {
      return { kind: 'Print', expr: null };
    }
    const expr = parseExpr(1);
    if (peek().kind !== 'EOL') throw syntaxError();
    return { kind: 'Print', expr };
  }

  if (first.kind === 'KW' && first.name === 'LET') {
    advance();
    return parseAssignRest();
  }

  if (first.kind === 'IDENT') {
    const next = tokens[pos + 1];
    if (next && next.kind === 'OP' && next.op === '=') {
      return parseAssignRest();
    }
    throw syntaxError();
  }

  // Elke andere KW (slice-3-keyword, enz.) is Syntax error in slice 2.
  // Statement-keywords PRINT/LET zijn hierboven al afgehandeld.
  if (first.kind === 'KW' && !STATEMENT_KEYWORDS.has(first.name)) {
    throw syntaxError();
  }

  throw syntaxError();

  function parseAssignRest(): Stmt {
    const nameTok = peek();
    if (nameTok.kind !== 'IDENT') throw syntaxError();
    advance();
    eat((t) => t.kind === 'OP' && t.op === '=');
    const expr = parseExpr(1);
    if (peek().kind !== 'EOL') throw syntaxError();
    const isString = nameTok.name.endsWith('$');
    return { kind: 'Assign', name: nameTok.name, isString, expr };
  }

  function parseExpr(minLevel: number): Expr {
    let left = parseUnary();
    while (true) {
      const info = infixOf(peek());
      if (!info || info.level < minLevel) break;
      advance();
      const nextMin = info.rightAssoc ? info.level : info.level + 1;
      const right = parseExpr(nextMin);
      left = { kind: 'BinOp', op: info.op, left, right };
    }
    return left;
  }

  function parseUnary(): Expr {
    const t = peek();
    if (t.kind === 'KW' && t.name === 'NOT') {
      advance();
      // NOT heeft prio 3 → operand consumeert infixen ≥ 3 (dus boven vergelijkingen)
      const operand = parseExpr(3);
      return { kind: 'UnaryOp', op: 'NOT', operand };
    }
    if (t.kind === 'OP' && (t.op === '-' || t.op === '+')) {
      advance();
      // Unary -/+ heeft prio 8: bindt onder ^ (prio 9) maar boven *, /, \, MOD, enz.
      const operand = parseExpr(8);
      return { kind: 'UnaryOp', op: t.op, operand };
    }
    return parsePrimary();
  }

  function parsePrimary(): Expr {
    const t = peek();
    if (t.kind === 'NUM') {
      advance();
      return { kind: 'NumLit', value: t.value };
    }
    if (t.kind === 'STRING') {
      advance();
      return { kind: 'StringLit', value: t.value };
    }
    if (t.kind === 'OP' && t.op === '(') {
      advance();
      const inner = parseExpr(1);
      eat((tok) => tok.kind === 'OP' && tok.op === ')');
      return inner;
    }
    if (t.kind === 'KW' && isFunction(t.name)) {
      const fn = t.name;
      advance();
      eat((tok) => tok.kind === 'OP' && tok.op === '(');
      const args: Expr[] = [parseExpr(1)];
      while (peek().kind === 'OP' && (peek() as { op: string }).op === ',') {
        advance();
        args.push(parseExpr(1));
      }
      eat((tok) => tok.kind === 'OP' && tok.op === ')');
      return { kind: 'Call', fn, args };
    }
    if (t.kind === 'IDENT') {
      advance();
      return { kind: 'VarRef', name: t.name, isString: t.name.endsWith('$') };
    }
    throw syntaxError();
  }
}
