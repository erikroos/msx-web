import { formatNumber } from './numbers';
import type { BinaryOp, Expr, InputVar, Stmt, UnaryOp } from './parser';

export function stringifyStmts(stmts: Stmt[]): string {
  return stmts.map(stringifyStmt).join(' : ');
}

export function stringifyStmt(stmt: Stmt): string {
  switch (stmt.kind) {
    case 'Print':
      return stringifyPrint(stmt.items);
    case 'Assign':
      return `${stmt.name.toUpperCase()} = ${stringifyExpr(stmt.expr)}`;
    case 'AssignElem':
      return `${stmt.name.toUpperCase()}(${stringifyArgs(stmt.indices)}) = ${stringifyExpr(stmt.expr)}`;
    case 'Goto':
      return stmt.short === true ? `${stmt.target}` : `GOTO ${stmt.target}`;
    case 'Gosub':
      return `GOSUB ${stmt.target}`;
    case 'Return':
      return 'RETURN';
    case 'End':
      return 'END';
    case 'If': {
      const thenPart = stringifyStmts(stmt.thenStmts);
      const base = `IF ${stringifyExpr(stmt.cond)} THEN ${thenPart}`;
      if (stmt.elseStmts === null) return base;
      return `${base} ELSE ${stringifyStmts(stmt.elseStmts)}`;
    }
    case 'For': {
      const base = `FOR ${stmt.varName.toUpperCase()} = ${stringifyExpr(stmt.from)} TO ${stringifyExpr(stmt.to)}`;
      return stmt.step === null ? base : `${base} STEP ${stringifyExpr(stmt.step)}`;
    }
    case 'Next':
      return stmt.varName === null ? 'NEXT' : `NEXT ${stmt.varName.toUpperCase()}`;
    case 'List':
      switch (stmt.mode) {
        case 'all':
          return 'LIST';
        case 'single':
          return `LIST ${stmt.from}`;
        case 'from':
          return `LIST ${stmt.from}-`;
        case 'to':
          return `LIST -${stmt.to}`;
        case 'range':
          return `LIST ${stmt.from}-${stmt.to}`;
      }
      break;
    case 'Run':
      return 'RUN';
    case 'New':
      return 'NEW';
    case 'Dim':
      return `DIM ${stmt.decls.map((d) => `${d.name.toUpperCase()}(${stringifyArgs(d.bounds)})`).join(', ')}`;
    case 'Rem':
      return `REM${stmt.text}`;
    case 'Input': {
      const varList = stmt.vars.map((v) => v.name.toUpperCase()).join(',');
      if (stmt.promptString === null) return `INPUT ${varList}`;
      // Slice 6d: scheidingsteken terugschrijven voor roundtrip-trouw (SAVE/LOAD).
      return `INPUT "${stmt.promptString}"${stmt.promptSeparator}${varList}`;
    }
    case 'Data':
      return `DATA ${stmt.items.map((it, i) => stringifyDataItem(it, stmt.bare?.[i] === true)).join(',')}`;
    case 'Read':
      return `READ ${stmt.vars.map(stringifyTarget).join(',')}`;
    case 'Restore':
      return stmt.lineNumber === null ? 'RESTORE' : `RESTORE ${stmt.lineNumber}`;
    case 'Beep':
      return 'BEEP';
    case 'Def':
      return `DEF${stmt.type} ${stmt.ranges.map((r) => (r.to === null ? r.from : `${r.from}-${r.to}`)).join(', ')}`;
    case 'Randomize':
      return `RANDOMIZE ${stringifyExpr(stmt.seed)}`;
    case 'Stop':
      return 'STOP';
    case 'Cont':
      return 'CONT';
    case 'Cls':
      return 'CLS';
    case 'Locate': {
      const base = `LOCATE ${stringifyExpr(stmt.col)},${stringifyExpr(stmt.row)}`;
      return stmt.cursorOn === null ? base : `${base},${stringifyExpr(stmt.cursorOn)}`;
    }
    case 'Color': {
      const parts: string[] = [];
      parts.push(stmt.fg === null ? '' : stringifyExpr(stmt.fg));
      if (stmt.bg !== null || stmt.border !== null) {
        parts.push(stmt.bg === null ? '' : stringifyExpr(stmt.bg));
      }
      if (stmt.border !== null) {
        parts.push(stringifyExpr(stmt.border));
      }
      const joined = parts.join(',');
      return joined === '' ? 'COLOR' : `COLOR ${joined}`;
    }
    case 'Screen':
      return `SCREEN ${stringifyExpr(stmt.mode)}`;
    case 'Save':
      return `${stmt.alias === 'csave' ? 'CSAVE' : 'SAVE'} ${stringifyExpr(stmt.name)}`;
    case 'Load':
      return `${stmt.alias === 'cload' ? 'CLOAD' : 'LOAD'} ${stringifyExpr(stmt.name)}`;
    case 'Pset':
      return `PSET (${stringifyExpr(stmt.x)}, ${stringifyExpr(stmt.y)})${
        stmt.color !== null ? `, ${stringifyExpr(stmt.color)}` : ''
      }`;
    case 'Preset':
      return `PRESET (${stringifyExpr(stmt.x)}, ${stringifyExpr(stmt.y)})`;
    case 'Line': {
      const base = `LINE (${stringifyExpr(stmt.x1)}, ${stringifyExpr(stmt.y1)})-(${stringifyExpr(
        stmt.x2,
      )}, ${stringifyExpr(stmt.y2)})`;
      const colorPart = stmt.color !== null ? `, ${stringifyExpr(stmt.color)}` : '';
      const shapePart = stmt.shape === 'line' ? '' : stmt.shape === 'box' ? ', B' : ', BF';
      return base + colorPart + shapePart;
    }
    case 'Circle':
      return `CIRCLE (${stringifyExpr(stmt.x)}, ${stringifyExpr(stmt.y)}), ${stringifyExpr(
        stmt.r,
      )}${stmt.color !== null ? `, ${stringifyExpr(stmt.color)}` : ''}`;
    case 'Paint':
      return `PAINT (${stringifyExpr(stmt.x)}, ${stringifyExpr(stmt.y)})${
        stmt.color !== null ? `, ${stringifyExpr(stmt.color)}` : ''
      }`;
    case 'SpriteString':
      return `SPRITE$(${stringifyExpr(stmt.n)}) = ${stringifyExpr(stmt.value)}`;
    case 'PutSprite':
      return `PUT SPRITE ${stringifyExpr(stmt.n)}, (${stringifyExpr(stmt.x)}, ${stringifyExpr(
        stmt.y,
      )}), ${stringifyExpr(stmt.c)}, ${stringifyExpr(stmt.p)}`;
  }
}

function stringifyPrint(items: readonly import('./parser').PrintItem[]): string {
  if (items.length === 0) return 'PRINT';
  let s = 'PRINT ';
  for (const item of items) {
    s += item.tab === true ? `TAB(${stringifyExpr(item.expr)})` : stringifyExpr(item.expr);
    if (item.sep !== 'end') s += item.sep;
  }
  return s;
}

function stringifyDataItem(item: number | string, bare: boolean): string {
  if (typeof item === 'number') return numberLiteral(item);
  return bare ? item : `"${item}"`;
}

const BINOP_PREC: Record<BinaryOp, number> = {
  OR: 1,
  XOR: 1,
  AND: 2,
  '=': 4,
  '<>': 4,
  '<': 4,
  '>': 4,
  '<=': 4,
  '>=': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
  '\\': 7,
  MOD: 7,
  '^': 9,
};

const BINOP_RIGHT_ASSOC: Record<BinaryOp, boolean> = {
  OR: false,
  XOR: false,
  AND: false,
  '=': false,
  '<>': false,
  '<': false,
  '>': false,
  '<=': false,
  '>=': false,
  '+': false,
  '-': false,
  '*': false,
  '/': false,
  '\\': false,
  MOD: false,
  '^': true,
};

function stringifyExpr(
  expr: Expr,
  parentPrec = 0,
  parentSide: 'left' | 'right' | 'none' = 'none',
): string {
  switch (expr.kind) {
    case 'NumLit':
      return numberLiteral(expr.value);
    case 'StringLit':
      return `"${expr.value}"`;
    case 'VarRef':
      return expr.name.toUpperCase();
    case 'ArrayRef':
      return `${expr.name.toUpperCase()}(${stringifyArgs(expr.indices)})`;
    case 'UnaryOp': {
      const inner = stringifyExpr(expr.operand, 8, 'right');
      return unaryToken(expr.op) + inner;
    }
    case 'BinOp': {
      const prec = BINOP_PREC[expr.op];
      const rightAssoc = BINOP_RIGHT_ASSOC[expr.op];
      const leftStr = stringifyExpr(expr.left, prec, 'left');
      const rightStr = stringifyExpr(expr.right, prec, 'right');
      const needsSpace = isWordOp(expr.op);
      const opStr = needsSpace ? ` ${expr.op} ` : ` ${expr.op} `;
      const joined = `${leftStr}${opStr}${rightStr}`;
      // Haakjes nodig als eigen prio lager is dan parent, of gelijk en op verkeerde kant.
      let paren = false;
      if (prec < parentPrec) paren = true;
      else if (prec === parentPrec) {
        if (rightAssoc && parentSide === 'left') paren = true;
        if (!rightAssoc && parentSide === 'right') paren = true;
      }
      return paren ? `(${joined})` : joined;
    }
    case 'Call':
      return `${expr.fn.toUpperCase()}(${stringifyArgs(expr.args)})`;
    case 'Rnd':
      return `RND(${stringifyArgs(expr.args)})`;
    case 'Joy':
      return `${expr.fn}(${stringifyExpr(expr.arg)})`;
    case 'Inkey':
      return 'INKEY$';
  }
}

function unaryToken(op: UnaryOp): string {
  if (op === 'NOT') return 'NOT ';
  return op;
}

function isWordOp(op: BinaryOp): boolean {
  return op === 'MOD' || op === 'AND' || op === 'OR' || op === 'XOR';
}

function numberLiteral(n: number): string {
  // Hergebruik PRINT-formattering voor consistentie, maar strip de PRINT-padding.
  const t = formatNumber(n);
  return t.trimStart().trimEnd();
}

/** Argumenten of indices, gescheiden door `, ` (BR-36). */
function stringifyArgs(args: readonly Expr[]): string {
  return args.map((a) => stringifyExpr(a, 1, 'none')).join(', ');
}

function stringifyTarget(v: InputVar): string {
  const name = v.name.toUpperCase();
  return v.indices === undefined ? name : `${name}(${stringifyArgs(v.indices)})`;
}
