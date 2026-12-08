export type Token =
  | { kind: 'KW'; name: string }
  | { kind: 'INT'; value: number }
  | { kind: 'STRING'; value: string }
  | { kind: 'OP'; op: string }
  | { kind: 'EOL' };

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isLetter(ch: string): boolean {
  return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z');
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = source.length;

  while (i < n) {
    const ch = source.charAt(i);

    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }

    if (isDigit(ch)) {
      let j = i;
      while (j < n && isDigit(source.charAt(j))) j++;
      tokens.push({ kind: 'INT', value: Number(source.slice(i, j)) });
      i = j;
      continue;
    }

    if (isLetter(ch)) {
      let j = i;
      while (j < n && isLetter(source.charAt(j))) j++;
      tokens.push({ kind: 'KW', name: source.slice(i, j).toUpperCase() });
      i = j;
      continue;
    }

    if (ch === '"') {
      let j = i + 1;
      while (j < n && source.charAt(j) !== '"') j++;
      if (j === n) throw new SyntaxError('Syntax error');
      tokens.push({ kind: 'STRING', value: source.slice(i + 1, j) });
      i = j + 1;
      continue;
    }

    if (ch === '+' || ch === '-') {
      tokens.push({ kind: 'OP', op: ch });
      i++;
      continue;
    }

    throw new SyntaxError('Syntax error');
  }

  tokens.push({ kind: 'EOL' });
  return tokens;
}
