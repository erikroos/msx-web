import { syntaxError } from './errors';
import { isFunction } from './functions';
import { NUMERIC_REGEX } from './input-controller';
import type { Token } from './lexer';
import { variableKey } from './variables';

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
  /** `name` zoals getypt (voor LIST), `key` zonder `%`, `!`, `#` (ADR-0016). */
  | { kind: 'ArrayRef'; name: string; key: string; indices: Expr[] }
  | { kind: 'UnaryOp'; op: UnaryOp; operand: Expr }
  | { kind: 'BinOp'; op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'Call'; fn: string; args: Expr[] }
  /** `RND` is niet zuiver: het gebruikt de generator van de runtime (ADR-0016). */
  | { kind: 'Rnd'; args: Expr[] }
  | { kind: 'Inkey' }
  | { kind: 'Joy'; fn: 'STICK' | 'STRIG'; arg: Expr };

export type ListMode = 'all' | 'single' | 'from' | 'to' | 'range';

export type PrintSep = ';' | ',' | 'end';
export interface PrintItem {
  /** Bij `tab`: het argument van `TAB(n)` (BR-42); anders de af te drukken waarde. */
  expr: Expr;
  sep: PrintSep;
  tab?: true;
}

/** Eén deel van een DEFINT-lijst: `X` (`to` is null) of `I-N` (BR-41). */
export interface DefRange {
  from: string;
  to: string | null;
}

export interface InputVar {
  name: string;
  isString: boolean;
  /** Alleen bij `READ`: het doel is een rij-element (BR-36). */
  indices?: Expr[];
}

export interface DimDecl {
  name: string;
  key: string;
  bounds: Expr[];
}

export type DataItem = number | string;

export type Stmt =
  | { kind: 'Print'; items: PrintItem[] }
  | { kind: 'Assign'; name: string; isString: boolean; expr: Expr }
  | {
      kind: 'AssignElem';
      name: string;
      key: string;
      indices: Expr[];
      expr: Expr;
    }
  /** `short`: getypt als `THEN 100` / `ELSE 100` (BR-39); LIST laat dat zo. */
  | { kind: 'Goto'; target: number; short?: true }
  | { kind: 'Gosub'; target: number }
  | { kind: 'Return' }
  | { kind: 'End' }
  | { kind: 'If'; cond: Expr; thenStmts: Stmt[]; elseStmts: Stmt[] | null }
  | { kind: 'For'; varName: string; isString: false; from: Expr; to: Expr; step: Expr | null }
  | { kind: 'Next'; varName: string | null }
  | { kind: 'List'; from: number | null; to: number | null; mode: ListMode }
  | { kind: 'Run' }
  | { kind: 'New' }
  | { kind: 'Dim'; decls: DimDecl[] }
  | { kind: 'Rem'; text: string }
  | {
      kind: 'Input';
      promptString: string | null;
      /** Scheidingsteken tussen prompt en vars: ';' voegt auto-"? " toe, ',' niet. null = geen prompt-string. */
      promptSeparator: ',' | ';' | null;
      vars: InputVar[];
    }
  /** `bare[i]`: item i is getypt zonder aanhalingstekens (alleen tekst; BR-40, voor LIST). */
  | { kind: 'Data'; items: DataItem[]; bare?: boolean[] }
  | { kind: 'Read'; vars: InputVar[] }
  | { kind: 'Restore'; lineNumber: number | null }
  | { kind: 'Cls' }
  | { kind: 'Beep' }
  | { kind: 'Def'; type: 'INT' | 'SNG' | 'DBL'; ranges: DefRange[] }
  | { kind: 'Randomize'; seed: Expr }
  | { kind: 'Stop' }
  | { kind: 'Cont' }
  | { kind: 'Locate'; col: Expr; row: Expr; cursorOn: Expr | null }
  | { kind: 'Color'; fg: Expr | null; bg: Expr | null; border: Expr | null }
  | { kind: 'Screen'; mode: Expr }
  | { kind: 'Save'; name: Expr; alias: 'csave' | null }
  | { kind: 'Load'; name: Expr; alias: 'cload' | null }
  | { kind: 'PutSprite'; n: Expr; x: Expr; y: Expr; c: Expr; p: Expr }
  | { kind: 'SpriteString'; n: Expr; value: Expr }
  | { kind: 'Pset'; x: Expr; y: Expr; color: Expr | null }
  | { kind: 'Preset'; x: Expr; y: Expr }
  | {
      kind: 'Line';
      x1: Expr;
      y1: Expr;
      x2: Expr;
      y2: Expr;
      color: Expr | null;
      shape: 'line' | 'box' | 'boxfill';
    }
  | { kind: 'Circle'; x: Expr; y: Expr; r: Expr; color: Expr | null }
  | { kind: 'Paint'; x: Expr; y: Expr; color: Expr | null };

export type ParseResult =
  | { kind: 'ProgramLine'; lineNumber: number; stmts: Stmt[] }
  | { kind: 'DirectStmts'; stmts: Stmt[] }
  | { kind: 'DeleteLine'; lineNumber: number };

const MAX_LINE_NUMBER = 65529;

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

export function parse(tokens: Token[]): ParseResult {
  const state = { pos: 0 };

  function peek(offset = 0): Token {
    const t = tokens[state.pos + offset];
    if (!t) throw syntaxError();
    return t;
  }
  function advance(): Token {
    const t = peek();
    state.pos++;
    return t;
  }
  function isEol(): boolean {
    return peek().kind === 'EOL';
  }

  // Line-level entry: NUM in [0, 65529] is regelnummer; alleen NUM + EOL = delete.
  const first = peek();
  if (first.kind === 'NUM') {
    // Alleen non-negative integers mogen regelnummer zijn.
    if (!Number.isInteger(first.value) || first.value < 0) {
      // Niet een regelnummer → direct mode met deze NUM als expressie-start.
      // Maar in BASIC begint een direct-mode-statement nooit met een getal
      // (statements beginnen met een keyword of een IDENT). Dus Syntax error.
      throw syntaxError();
    }
    if (first.value > MAX_LINE_NUMBER) throw syntaxError();
    advance();
    if (isEol()) {
      return { kind: 'DeleteLine', lineNumber: first.value };
    }
    const stmts = parseStatements();
    return { kind: 'ProgramLine', lineNumber: first.value, stmts };
  }

  // Direct mode.
  if (first.kind === 'EOL') {
    // Lege regel — niets te doen (caller filtert normaalgesproken).
    return { kind: 'DirectStmts', stmts: [] };
  }
  const stmts = parseStatements();
  return { kind: 'DirectStmts', stmts };

  function parseStatements(): Stmt[] {
    const stmts: Stmt[] = [];
    while (true) {
      if (isEol()) break;
      const stmt = parseOneStatement();
      stmts.push(stmt);
      // REM slurpt al tot EOL via de lexer; na een REM-stmt moeten we direct klaar zijn.
      if (stmt.kind === 'Rem') break;
      if (isEol()) break;
      if (peek().kind === 'OP' && (peek() as { op: string }).op === ':') {
        advance();
        // Een `:` direct gevolgd door ELSE is Syntax error (BR-19 strict).
        if (peek().kind === 'KW' && (peek() as { name: string }).name === 'ELSE') {
          throw syntaxError();
        }
        continue;
      }
      throw syntaxError();
    }
    return stmts;
  }

  function parseOneStatement(): Stmt {
    const t = peek();
    if (t.kind === 'KW') {
      switch (t.name) {
        case 'PRINT':
          return parsePrint();
        case 'LET':
          advance();
          return parseAssignRest();
        case 'GOTO':
          return parseGoto();
        case 'GOSUB':
          return parseGosub();
        case 'RETURN':
          advance();
          return { kind: 'Return' };
        case 'END':
          advance();
          return { kind: 'End' };
        case 'IF':
          return parseIf();
        case 'FOR':
          return parseFor();
        case 'NEXT':
          return parseNext();
        case 'LIST':
          return parseList();
        case 'RUN':
          advance();
          return { kind: 'Run' };
        case 'NEW':
          advance();
          return { kind: 'New' };
        case 'DIM':
          return parseDim();
        case 'RANDOMIZE':
          advance();
          return { kind: 'Randomize', seed: parseExpr(1) };
        case 'REM':
          return parseRem();
        case 'INPUT':
          return parseInput();
        case 'DATA':
          return parseData();
        case 'READ':
          return parseRead();
        case 'RESTORE':
          return parseRestore();
        case 'CLS':
          advance();
          return { kind: 'Cls' };
        case 'BEEP':
          advance();
          return { kind: 'Beep' };
        case 'DEFINT':
        case 'DEFSNG':
        case 'DEFDBL':
          return parseDef();
        case 'DEFSTR':
          throw syntaxError(); // gereserveerd, niet ondersteund (BR-41)
        case 'STOP':
          advance();
          return { kind: 'Stop' };
        case 'CONT':
          advance();
          return { kind: 'Cont' };
        case 'LOCATE':
          return parseLocate();
        case 'COLOR':
          return parseColor();
        case 'SCREEN':
          return parseScreen();
        case 'PSET':
          return parsePset(false);
        case 'PRESET':
          return parsePset(true);
        case 'LINE':
          return parseLineStmt();
        case 'CIRCLE':
          return parseCircle();
        case 'PAINT':
          return parsePaint();
        case 'PUT':
          return parsePutSprite();
        case 'SPRITE$':
          return parseSpriteString();
        case 'SAVE':
          return parseTapeCmd('Save', null);
        case 'LOAD':
          return parseTapeCmd('Load', null);
        case 'CSAVE':
          return parseTapeCmd('Save', 'csave');
        case 'CLOAD':
          return parseTapeCmd('Load', 'cload');
        default:
          // Alle andere keywords zijn Syntax error tot hun slice.
          throw syntaxError();
      }
    }
    if (t.kind === 'IDENT') {
      // Assignment: IDENT = expr (BR-3a).
      return parseAssignRest();
    }
    throw syntaxError();
  }

  function parseTapeCmd(kind: 'Save' | 'Load', alias: 'csave' | 'cload' | null): Stmt {
    advance(); // keyword
    if (isEol() || isStatementEnd()) {
      // Slice 6a: alle 4 vormen vereisen een filespec.
      throw syntaxError();
    }
    const name = parseExpr(1);
    if (kind === 'Save') return { kind: 'Save', name, alias: alias as 'csave' | null };
    return { kind: 'Load', name, alias: alias as 'cload' | null };
  }

  function parsePrint(): Stmt {
    advance(); // PRINT
    const items: PrintItem[] = [];
    if (isEol() || isStatementEnd()) {
      return { kind: 'Print', items };
    }
    while (true) {
      const isTab = peek().kind === 'KW' && (peek() as { name: string }).name === 'TAB';
      const expr = isTab ? parseTabArg() : parseExpr(1);
      const t = peek();
      if (t.kind === 'OP' && (t.op === ';' || t.op === ',')) {
        advance();
        items.push(isTab ? { expr, sep: t.op, tab: true } : { expr, sep: t.op });
        if (isEol() || isStatementEnd()) {
          return { kind: 'Print', items };
        }
        continue;
      }
      items.push(isTab ? { expr, sep: 'end', tab: true } : { expr, sep: 'end' });
      return { kind: 'Print', items };
    }
  }

  /** `TAB ( expr )` — alleen als PRINT-item (BR-42). Geeft het argument terug. */
  function parseTabArg(): Expr {
    advance(); // TAB
    const open = peek();
    if (open.kind !== 'OP' || open.op !== '(') throw syntaxError();
    advance();
    const arg = parseExpr(1);
    const close = peek();
    if (close.kind !== 'OP' || close.op !== ')') throw syntaxError();
    advance();
    return arg;
  }

  /** `DEFINT lijst` met letters en letterbereiken (BR-41). */
  function parseDef(): Stmt {
    const kw = (peek() as { name: string }).name;
    advance();
    const letter = (): string => {
      const t = peek();
      if (t.kind !== 'IDENT' || !/^[A-Za-z]$/.test(t.name)) throw syntaxError();
      advance();
      return t.name.toUpperCase();
    };
    const ranges: DefRange[] = [];
    while (true) {
      const from = letter();
      let to: string | null = null;
      const dash = peek();
      if (dash.kind === 'OP' && dash.op === '-') {
        advance();
        to = letter();
        if (to < from) throw syntaxError();
      }
      ranges.push({ from, to });
      const sep = peek();
      if (sep.kind === 'OP' && sep.op === ',') {
        advance();
        continue;
      }
      break;
    }
    return { kind: 'Def', type: kw.slice(3) as 'INT' | 'SNG' | 'DBL', ranges };
  }

  function parseInput(): Stmt {
    advance(); // INPUT
    let promptString: string | null = null;
    let promptSeparator: ',' | ';' | null = null;
    const first = peek();
    if (first.kind === 'STRING') {
      advance();
      promptString = first.value;
      const sep = peek();
      if (sep.kind === 'OP' && (sep.op === ',' || sep.op === ';')) {
        promptSeparator = sep.op;
        advance();
      } else {
        throw syntaxError();
      }
    }
    const vars: InputVar[] = [];
    while (true) {
      const n = peek();
      if (n.kind !== 'IDENT') throw syntaxError();
      advance();
      vars.push({ name: n.name, isString: n.name.endsWith('$') });
      const sep = peek();
      if (sep.kind === 'OP' && sep.op === ',') {
        advance();
        continue;
      }
      break;
    }
    if (vars.length === 0) throw syntaxError();
    return { kind: 'Input', promptString, promptSeparator, vars };
  }

  function parseData(): Stmt {
    advance(); // DATA
    const t = peek();
    if (t.kind !== 'DATA_TEXT') throw syntaxError();
    advance();
    return parseDataItems(t.text);
  }

  /** BR-40: splits de ruwe DATA-tekst in items (één plek voor alle regels). */
  function parseDataItems(text: string): Stmt {
    const items: DataItem[] = [];
    const bare: boolean[] = [];
    // Splits op `,` buiten aanhalingstekens.
    const segments: string[] = [];
    let cur = '';
    let quoted = false;
    for (const ch of text) {
      if (ch === '"') quoted = !quoted;
      if (ch === ',' && !quoted) {
        segments.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    segments.push(cur);
    for (const raw of segments) {
      const seg = raw.replace(/^[ \t]+|[ \t]+$/g, '');
      if (seg === '') throw syntaxError(); // leeg item of afsluitende komma
      if (seg.startsWith('"')) {
        const close = seg.indexOf('"', 1);
        if (close < 0 || seg.slice(close + 1) !== '') throw syntaxError();
        items.push(seg.slice(1, close));
        bare.push(false);
        continue;
      }
      if (seg.includes('"')) throw syntaxError();
      for (const ch of seg) {
        const code = ch.codePointAt(0) as number;
        if (code < 32 && code !== 9) throw syntaxError();
      }
      // BR-40: het patroon van INPUT/VAL, met toegestane spaties na het teken.
      const compact = seg.replace(/^([+-])[ \t]+/, '$1');
      if (NUMERIC_REGEX.test(compact)) {
        const n = Number(compact);
        if (!Number.isFinite(n)) throw syntaxError();
        items.push(n);
        bare.push(false);
      } else {
        items.push(seg);
        bare.push(true);
      }
    }
    return bare.some(Boolean) ? { kind: 'Data', items, bare } : { kind: 'Data', items };
  }

  function parseRead(): Stmt {
    advance(); // READ
    const vars: InputVar[] = [];
    while (true) {
      const n = peek();
      if (n.kind !== 'IDENT') throw syntaxError();
      advance();
      const target: InputVar = { name: n.name, isString: n.name.endsWith('$') };
      if (isOpen()) target.indices = parseIndices();
      vars.push(target);
      const sep = peek();
      if (sep.kind === 'OP' && sep.op === ',') {
        advance();
        continue;
      }
      break;
    }
    if (vars.length === 0) throw syntaxError();
    return { kind: 'Read', vars };
  }

  function parseRestore(): Stmt {
    advance(); // RESTORE
    if (isEol() || isStatementEnd()) {
      return { kind: 'Restore', lineNumber: null };
    }
    const n = parseLineNumber();
    return { kind: 'Restore', lineNumber: n };
  }

  function parseLocate(): Stmt {
    advance(); // LOCATE
    const col = parseExpr(1);
    expectComma();
    const row = parseExpr(1);
    let cursorOn: Expr | null = null;
    const t = peek();
    if (t.kind === 'OP' && t.op === ',') {
      advance();
      cursorOn = parseExpr(1);
    }
    return { kind: 'Locate', col, row, cursorOn };
  }

  function parseColor(): Stmt {
    advance(); // COLOR
    // COLOR [fg][, bg][, border]. Elk argument optioneel; posities tellen.
    // Na een komma is iets vereist: expr of een volgende `,`. Een trailing
    // komma (bv. `COLOR 15,`) is Syntax error, net als op MSX.
    if (isEol() || isStatementEnd()) return { kind: 'Color', fg: null, bg: null, border: null };
    const fg = parseOptionalColorArg();
    let bg: Expr | null = null;
    let border: Expr | null = null;
    const t1 = peek();
    if (t1.kind === 'OP' && t1.op === ',') {
      advance();
      if (isEol() || isStatementEnd()) throw syntaxError();
      bg = parseOptionalColorArg();
      const t2 = peek();
      if (t2.kind === 'OP' && t2.op === ',') {
        advance();
        if (isEol() || isStatementEnd()) throw syntaxError();
        border = parseOptionalColorArg();
      }
    }
    return { kind: 'Color', fg, bg, border };
  }

  function parseOptionalColorArg(): Expr | null {
    // Op positie waar een argument wordt verwacht: expr, of niets (voor volgende `,` of eol).
    const t = peek();
    if (t.kind === 'OP' && t.op === ',') return null;
    if (isEol() || isStatementEnd()) return null;
    return parseExpr(1);
  }

  function parseScreen(): Stmt {
    advance(); // SCREEN
    if (isEol() || isStatementEnd()) throw syntaxError();
    const mode = parseExpr(1);
    return { kind: 'Screen', mode };
  }

  // Slice 8 — graphics-statements. Syntax: `PSET (x, y) [, color]` enz.
  function expectOp(ch: string): void {
    const t = peek();
    if (t.kind !== 'OP' || t.op !== ch) throw syntaxError();
    advance();
  }

  function parseCoordPair(): { x: Expr; y: Expr } {
    expectOp('(');
    const x = parseExpr(1);
    expectOp(',');
    const y = parseExpr(1);
    expectOp(')');
    return { x, y };
  }

  function parseOptionalColor(): Expr | null {
    const t = peek();
    if (t.kind === 'OP' && t.op === ',') {
      advance();
      return parseExpr(1);
    }
    return null;
  }

  function parsePset(isPreset: boolean): Stmt {
    advance(); // PSET or PRESET
    const { x, y } = parseCoordPair();
    if (isPreset) {
      // PRESET negeert een optionele kleur-arg (MSX: PRESET kan óók kleur
      // aangeven, maar wij volgen BR-27: PRESET = PSET met bg). We tolereren
      // een trailing `, c` door hem te parsen en te negeren.
      parseOptionalColor();
      return { kind: 'Preset', x, y };
    }
    const color = parseOptionalColor();
    return color !== null ? { kind: 'Pset', x, y, color } : { kind: 'Pset', x, y, color: null };
  }

  function parseLineStmt(): Stmt {
    advance(); // LINE
    const { x: x1, y: y1 } = parseCoordPair();
    // Verwacht '-' (minus-operator; lexer tokenizet dit als OP '-')
    const dash = peek();
    if (dash.kind !== 'OP' || dash.op !== '-') throw syntaxError();
    advance();
    const { x: x2, y: y2 } = parseCoordPair();
    const color = parseOptionalColor();
    // Optioneel: `, B` of `, BF`
    let shape: 'line' | 'box' | 'boxfill' = 'line';
    const t = peek();
    if (t.kind === 'OP' && t.op === ',') {
      advance();
      const marker = peek();
      if (marker.kind === 'IDENT' && marker.name === 'B') {
        shape = 'box';
        advance();
      } else if (marker.kind === 'IDENT' && marker.name === 'BF') {
        shape = 'boxfill';
        advance();
      } else {
        throw syntaxError();
      }
    }
    return { kind: 'Line', x1, y1, x2, y2, color, shape };
  }

  function parseCircle(): Stmt {
    advance(); // CIRCLE
    const { x, y } = parseCoordPair();
    expectOp(',');
    const r = parseExpr(1);
    const color = parseOptionalColor();
    return { kind: 'Circle', x, y, r, color };
  }

  function parsePaint(): Stmt {
    advance(); // PAINT
    const { x, y } = parseCoordPair();
    const color = parseOptionalColor();
    return { kind: 'Paint', x, y, color };
  }

  // PUT SPRITE n, (x, y), c, p  — slice 9 (BR-30). Alle vier verplicht.
  function parsePutSprite(): Stmt {
    advance(); // PUT
    const t = peek();
    if (t.kind !== 'KW' || t.name !== 'SPRITE') throw syntaxError();
    advance(); // SPRITE
    const n = parseExpr(1);
    expectOp(',');
    const { x, y } = parseCoordPair();
    expectOp(',');
    const c = parseExpr(1);
    expectOp(',');
    const p = parseExpr(1);
    return { kind: 'PutSprite', n, x, y, c, p };
  }

  // SPRITE$(n) = expr  — slice 9 (BR-29).
  function parseSpriteString(): Stmt {
    advance(); // SPRITE$
    expectOp('(');
    const n = parseExpr(1);
    expectOp(')');
    expectOp('=');
    const value = parseExpr(1);
    return { kind: 'SpriteString', n, value };
  }

  function expectComma(): void {
    const t = peek();
    if (t.kind !== 'OP' || t.op !== ',') throw syntaxError();
    advance();
  }

  function parseAssignRest(): Stmt {
    const nameTok = peek();
    if (nameTok.kind !== 'IDENT') throw syntaxError();
    advance();
    const isString = nameTok.name.endsWith('$');
    const indices = isOpen() ? parseIndices() : null;
    const eq = peek();
    if (eq.kind !== 'OP' || eq.op !== '=') throw syntaxError();
    advance();
    const expr = parseExpr(1);
    if (indices === null) return { kind: 'Assign', name: nameTok.name, isString, expr };
    const key = variableKey(nameTok.name);
    return { kind: 'AssignElem', name: nameTok.name, key, indices, expr };
  }

  function isOpen(): boolean {
    const t = peek();
    return t.kind === 'OP' && t.op === '(';
  }

  /** `( expr [, expr …] )`, minstens één index (BR-36). */
  function parseIndices(): Expr[] {
    advance(); // (
    const indices: Expr[] = [parseExpr(1)];
    while (peek().kind === 'OP' && (peek() as { op: string }).op === ',') {
      advance();
      indices.push(parseExpr(1));
    }
    const close = peek();
    if (close.kind !== 'OP' || close.op !== ')') throw syntaxError();
    advance();
    return indices;
  }

  function parseGoto(): Stmt {
    advance(); // GOTO
    const target = parseLineNumber();
    return { kind: 'Goto', target };
  }

  function parseGosub(): Stmt {
    advance(); // GOSUB
    const target = parseLineNumber();
    return { kind: 'Gosub', target };
  }

  function parseLineNumber(): number {
    const t = peek();
    if (
      t.kind !== 'NUM' ||
      !Number.isInteger(t.value) ||
      t.value < 0 ||
      t.value > MAX_LINE_NUMBER
    ) {
      throw syntaxError();
    }
    advance();
    return t.value;
  }

  function parseIf(): Stmt {
    advance(); // IF
    const cond = parseExpr(1);
    const thenTok = peek();
    if (thenTok.kind !== 'KW' || thenTok.name !== 'THEN') throw syntaxError();
    advance();
    // BR-39: `THEN <regelnr>` en `ELSE <regelnr>` springen als GOTO; daarna alleen
    // einde regel of ELSE (van een omsluitende IF).
    const thenStmts = peek().kind === 'NUM' ? parseShortBranch() : parseBranch();
    let elseStmts: Stmt[] | null = null;
    if (peek().kind === 'KW' && (peek() as { name: string }).name === 'ELSE') {
      advance();
      elseStmts = peek().kind === 'NUM' ? parseShortBranch() : parseBranch();
    }
    return { kind: 'If', cond, thenStmts, elseStmts };
  }

  function parseShortBranch(): Stmt[] {
    const target = parseLineNumber();
    if (!isEol() && !(peek().kind === 'KW' && (peek() as { name: string }).name === 'ELSE')) {
      throw syntaxError();
    }
    return [{ kind: 'Goto', target, short: true }];
  }

  function parseBranch(): Stmt[] {
    // Parse 1+ statements, gescheiden door `:`, tot EOL of ELSE.
    const stmts: Stmt[] = [];
    while (true) {
      const stmt = parseOneStatement();
      stmts.push(stmt);
      if (stmt.kind === 'Rem') break;
      if (isEol()) break;
      if (peek().kind === 'KW' && (peek() as { name: string }).name === 'ELSE') break;
      if (peek().kind === 'OP' && (peek() as { op: string }).op === ':') {
        advance();
        if (peek().kind === 'KW' && (peek() as { name: string }).name === 'ELSE') {
          // `:` direct voor ELSE → Syntax error (BR-19 strict).
          throw syntaxError();
        }
        continue;
      }
      throw syntaxError();
    }
    return stmts;
  }

  function parseFor(): Stmt {
    advance(); // FOR
    const nameTok = peek();
    if (nameTok.kind !== 'IDENT') throw syntaxError();
    if (nameTok.name.endsWith('$')) throw syntaxError(); // alleen numerieke vars
    advance();
    const eq = peek();
    if (eq.kind !== 'OP' || eq.op !== '=') throw syntaxError();
    advance();
    const from = parseExpr(1);
    const toTok = peek();
    if (toTok.kind !== 'KW' || toTok.name !== 'TO') throw syntaxError();
    advance();
    const to = parseExpr(1);
    let step: Expr | null = null;
    if (peek().kind === 'KW' && (peek() as { name: string }).name === 'STEP') {
      advance();
      step = parseExpr(1);
    }
    return { kind: 'For', varName: nameTok.name, isString: false, from, to, step };
  }

  function parseNext(): Stmt {
    advance(); // NEXT
    if (isEol() || isStatementEnd()) {
      return { kind: 'Next', varName: null };
    }
    const nameTok = peek();
    if (nameTok.kind !== 'IDENT') throw syntaxError();
    if (nameTok.name.endsWith('$')) throw syntaxError();
    advance();
    return { kind: 'Next', varName: nameTok.name };
  }

  function parseList(): Stmt {
    advance(); // LIST
    // LIST → all
    if (isEol() || isStatementEnd()) {
      return { kind: 'List', from: null, to: null, mode: 'all' };
    }
    // LIST -M → to-M
    if (peek().kind === 'OP' && (peek() as { op: string }).op === '-') {
      advance();
      const to = parseLineNumber();
      return { kind: 'List', from: null, to, mode: 'to' };
    }
    // Eerste NUM
    const nTok = peek();
    if (
      nTok.kind !== 'NUM' ||
      !Number.isInteger(nTok.value) ||
      nTok.value < 0 ||
      nTok.value > MAX_LINE_NUMBER
    ) {
      throw syntaxError();
    }
    advance();
    // LIST N → single
    if (isEol() || isStatementEnd()) {
      return { kind: 'List', from: nTok.value, to: nTok.value, mode: 'single' };
    }
    // LIST N- of LIST N-M
    if (peek().kind === 'OP' && (peek() as { op: string }).op === '-') {
      advance();
      if (isEol() || isStatementEnd()) {
        return { kind: 'List', from: nTok.value, to: null, mode: 'from' };
      }
      const to = parseLineNumber();
      if (nTok.value > to) throw syntaxError();
      return { kind: 'List', from: nTok.value, to, mode: 'range' };
    }
    throw syntaxError();
  }

  function parseDim(): Stmt {
    advance(); // DIM
    const decls: DimDecl[] = [];
    while (true) {
      const nameTok = peek();
      if (nameTok.kind !== 'IDENT') throw syntaxError();
      advance();
      if (!isOpen()) throw syntaxError(); // `DIM A` zonder grenzen (BR-36)
      decls.push({
        name: nameTok.name,
        key: variableKey(nameTok.name),
        bounds: parseIndices(),
      });
      if (peek().kind === 'OP' && (peek() as { op: string }).op === ',') {
        advance();
        continue;
      }
      break;
    }
    return { kind: 'Dim', decls };
  }

  function parseRem(): Stmt {
    advance(); // REM
    // Lexer heeft de resterende tekst als STRING-token achter REM geplakt.
    const next = peek();
    if (next.kind === 'STRING') {
      advance();
      return { kind: 'Rem', text: next.value };
    }
    // EOL direct na REM → lege commentaar.
    return { kind: 'Rem', text: '' };
  }

  function isStatementEnd(): boolean {
    const t = peek();
    if (t.kind === 'EOL') return true;
    if (t.kind === 'OP' && t.op === ':') return true;
    if (t.kind === 'KW' && t.name === 'ELSE') return true;
    return false;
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
      const operand = parseExpr(3);
      return { kind: 'UnaryOp', op: 'NOT', operand };
    }
    if (t.kind === 'OP' && (t.op === '-' || t.op === '+')) {
      advance();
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
      const close = peek();
      if (close.kind !== 'OP' || close.op !== ')') throw syntaxError();
      advance();
      return inner;
    }
    if (t.kind === 'KW' && t.name === 'INKEY$') {
      advance();
      return { kind: 'Inkey' };
    }
    if (t.kind === 'KW' && (t.name === 'STICK' || t.name === 'STRIG')) {
      // Eigen soort i.p.v. 'Call': ze lezen toetsen, `callFunction` is puur.
      const fn = t.name;
      advance();
      const open = peek();
      if (open.kind !== 'OP' || open.op !== '(') throw syntaxError();
      advance();
      const arg = parseExpr(1);
      const close = peek();
      if (close.kind !== 'OP' || close.op !== ')') throw syntaxError();
      advance();
      return { kind: 'Joy', fn, arg };
    }
    if (t.kind === 'KW' && (t.name === 'RND' || isFunction(t.name))) {
      const fn = t.name;
      advance();
      const open = peek();
      if (open.kind !== 'OP' || open.op !== '(') throw syntaxError();
      advance();
      const args: Expr[] = [parseExpr(1)];
      while (peek().kind === 'OP' && (peek() as { op: string }).op === ',') {
        advance();
        args.push(parseExpr(1));
      }
      const close = peek();
      if (close.kind !== 'OP' || close.op !== ')') throw syntaxError();
      advance();
      return fn === 'RND' ? { kind: 'Rnd', args } : { kind: 'Call', fn, args };
    }
    if (t.kind === 'IDENT') {
      advance();
      const isString = t.name.endsWith('$');
      if (isOpen()) {
        return {
          kind: 'ArrayRef',
          name: t.name,
          key: variableKey(t.name),
          indices: parseIndices(),
        };
      }
      return { kind: 'VarRef', name: t.name, isString };
    }
    throw syntaxError();
  }
}
