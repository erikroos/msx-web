import { syntaxError } from './errors';

export type Token =
  | { kind: 'KW'; name: string }
  | { kind: 'IDENT'; name: string }
  | { kind: 'NUM'; value: number }
  | { kind: 'STRING'; value: string }
  /** Ruwe tekst na `DATA` tot de `:` buiten aanhalingstekens of het regeleinde (BR-40, ADR-0017). */
  | { kind: 'DATA_TEXT'; text: string }
  | { kind: 'OP'; op: string }
  | { kind: 'EOL' };

const KEYWORDS: ReadonlySet<string> = new Set([
  'PRINT',
  'LET',
  'IF',
  'THEN',
  'ELSE',
  'GOTO',
  'GOSUB',
  'RETURN',
  'FOR',
  'TO',
  'STEP',
  'NEXT',
  'END',
  'NEW',
  'LIST',
  'RUN',
  'DIM',
  'REM',
  'STOP',
  'CONT',
  'DATA',
  'READ',
  'RESTORE',
  'INPUT',
  'SCREEN',
  'CLS',
  'TAB',
  'DEFINT',
  'DEFSNG',
  'DEFDBL',
  'DEFSTR',
  'LOCATE',
  'COLOR',
  'SAVE',
  'LOAD',
  'CSAVE',
  'CLOAD',
  'AND',
  'OR',
  'NOT',
  'XOR',
  'MOD',
  'ABS',
  'INT',
  'RND',
  'SGN',
  'SQR',
  'RANDOMIZE',
  'EXP',
  'LOG',
  'SIN',
  'COS',
  'TAN',
  'ATN',
  'LEN',
  'LEFT$',
  'RIGHT$',
  'MID$',
  'STR$',
  'VAL',
  'CHR$',
  'ASC',
  'INKEY$',
  'STICK',
  'STRIG',
  'BEEP',
  'STRING$',
  'PSET',
  'PRESET',
  'LINE',
  'CIRCLE',
  'PAINT',
  'SPRITE$',
  'SPRITE',
  'PUT',
]);

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isLetter(ch: string): boolean {
  return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z');
}

function isAlnum(ch: string): boolean {
  return isLetter(ch) || isDigit(ch);
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = source.length;

  while (i < n) {
    const ch = source.charAt(i);

    if (ch === ' ' || ch === '\t' || ch === '\r') {
      // '\r' wordt stilzwijgend geskipt zodat CRLF-bronnen (clipboard-paste,
      // `.BAS`-upload in slice 6c, toekomstige MERGE) niet breken. Slice 6b
      // bijvangst (B7 uit spec-review).
      i++;
      continue;
    }

    if (isDigit(ch) || (ch === '.' && i + 1 < n && isDigit(source.charAt(i + 1)))) {
      const start = i;
      while (i < n && isDigit(source.charAt(i))) i++;
      if (i < n && source.charAt(i) === '.') {
        i++;
        while (i < n && isDigit(source.charAt(i))) i++;
      }
      if (i < n && (source.charAt(i) === 'E' || source.charAt(i) === 'e')) {
        i++;
        if (i < n && (source.charAt(i) === '+' || source.charAt(i) === '-')) i++;
        if (i >= n || !isDigit(source.charAt(i))) throw syntaxError();
        while (i < n && isDigit(source.charAt(i))) i++;
      }
      tokens.push({ kind: 'NUM', value: Number(source.slice(start, i)) });
      continue;
    }

    if (isLetter(ch)) {
      const start = i;
      while (i < n && isAlnum(source.charAt(i))) i++;
      // Optional suffix: $, %, !, #
      let suffix = '';
      if (i < n) {
        const sfx = source.charAt(i);
        if (sfx === '$' || sfx === '%' || sfx === '!' || sfx === '#') {
          suffix = sfx;
          i++;
        }
      }
      const base = source.slice(start, i - (suffix.length > 0 ? 1 : 0)).toUpperCase();
      const withSuffix = base + suffix;
      // REM slurpt de rest van de regel als commentaar-tekst (BR-19: `:` binnen
      // REM is géén separator). Produceer KW REM + STRING(resterende tekst).
      if (suffix === '' && base === 'REM') {
        tokens.push({ kind: 'KW', name: 'REM' });
        const textStart = i;
        i = n;
        tokens.push({ kind: 'STRING', value: source.slice(textStart, i) });
        continue;
      }
      // DATA: de rest van het statement is vrije tekst (ADR-0017): lees tot de `:`
      // buiten aanhalingstekens of het einde van de regel; de parser splitst de items.
      if (suffix === '' && base === 'DATA') {
        tokens.push({ kind: 'KW', name: 'DATA' });
        const textStart = i;
        let quoted = false;
        while (i < n && (quoted || source.charAt(i) !== ':')) {
          if (source.charAt(i) === '"') quoted = !quoted;
          i++;
        }
        let text = source.slice(textStart, i);
        if (i === n && text.endsWith('\r')) text = text.slice(0, -1); // zoals elders in de lexer
        tokens.push({ kind: 'DATA_TEXT', text });
        continue;
      }
      // KEYWORD-check: zowel woord zonder suffix als woord met $-suffix (string-functies)
      if (KEYWORDS.has(withSuffix)) {
        tokens.push({ kind: 'KW', name: withSuffix });
      } else if (suffix === '' && KEYWORDS.has(base)) {
        tokens.push({ kind: 'KW', name: base });
      } else {
        tokens.push({ kind: 'IDENT', name: withSuffix });
      }
      continue;
    }

    if (ch === '"') {
      let j = i + 1;
      while (j < n && source.charAt(j) !== '"') j++;
      if (j === n) throw syntaxError();
      tokens.push({ kind: 'STRING', value: source.slice(i + 1, j) });
      i = j + 1;
      continue;
    }

    // Multi-char operators
    if (ch === '<') {
      if (i + 1 < n && source.charAt(i + 1) === '>') {
        tokens.push({ kind: 'OP', op: '<>' });
        i += 2;
        continue;
      }
      if (i + 1 < n && source.charAt(i + 1) === '=') {
        tokens.push({ kind: 'OP', op: '<=' });
        i += 2;
        continue;
      }
      tokens.push({ kind: 'OP', op: '<' });
      i++;
      continue;
    }
    if (ch === '>') {
      if (i + 1 < n && source.charAt(i + 1) === '=') {
        tokens.push({ kind: 'OP', op: '>=' });
        i += 2;
        continue;
      }
      tokens.push({ kind: 'OP', op: '>' });
      i++;
      continue;
    }

    if (
      ch === '+' ||
      ch === '-' ||
      ch === '*' ||
      ch === '/' ||
      ch === '\\' ||
      ch === '^' ||
      ch === '=' ||
      ch === '(' ||
      ch === ')' ||
      ch === ',' ||
      ch === ':' ||
      ch === ';'
    ) {
      tokens.push({ kind: 'OP', op: ch });
      i++;
      continue;
    }

    throw syntaxError();
  }

  tokens.push({ kind: 'EOL' });
  return tokens;
}
