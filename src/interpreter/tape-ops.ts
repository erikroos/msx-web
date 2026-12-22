// Pure tape-operaties voor SAVE/LOAD (slice 6a) + parseProgramLines helper
// (slice 6c B6-refactor): één parse-pad voor doLoad én .BAS-upload.

import {
  TapeCorruptError,
  type TapeEntry,
  TapeMissingError,
  TapeQuotaError,
  type TapeStore,
} from '../storage/tape-store';
import { MsxError, deviceIoError, illegalFunctionCall } from './errors';
import { tokenize } from './lexer';
import { type Stmt, parse } from './parser';
import type { Program } from './program';
import { stringifyStmts } from './serializer';

const NAME_RE = /^[A-Z0-9_]{1,6}$/;

/** Prefix-strip (case-insensitief) + uppercase + validatie. */
export function normalizeTapeName(raw: unknown): string {
  if (typeof raw !== 'string') throw illegalFunctionCall();
  let name = raw;
  if (/^cas:/i.test(name)) name = name.slice(4);
  name = name.toUpperCase();
  if (!NAME_RE.test(name)) throw illegalFunctionCall();
  return name;
}

/** Serialize het actieve programma naar source-string (regels op nummer, `\n`-separated, geen trailing `\n`). */
export function programToSource(program: Program): string {
  const lines: string[] = [];
  for (const ln of program.sortedLines()) {
    const stmts = program.getStmts(ln);
    if (stmts !== null) lines.push(`${ln} ${stringifyStmts(stmts)}`);
  }
  return lines.join('\n');
}

/** SAVE-pad. Throws MsxError. Returns de genormaliseerde naam bij succes. */
export function doSave(
  program: Program,
  rawName: unknown,
  store: TapeStore,
  clock: () => Date,
): string {
  const name = normalizeTapeName(rawName);
  const entry: TapeEntry = {
    source: programToSource(program),
    savedAt: clock().toISOString(),
  };
  try {
    store.save(name, entry);
  } catch (e) {
    if (e instanceof TapeQuotaError) throw deviceIoError();
    throw e;
  }
  return name;
}

export type ParsedLine = { line: number; stmts: Stmt[] };
export type ParseFailReason = 'empty' | 'tooLong' | 'noLineNumber' | 'syntaxError';
export type ParseLinesResult =
  | { ok: true; lines: ParsedLine[] }
  | { ok: false; lineNumber: number; reason: ParseFailReason };

const MAX_LINE_CODEPOINTS = 255;

function startsWithDigit(line: string): boolean {
  const trimmed = line.trimStart();
  if (trimmed.length === 0) return false;
  const first = trimmed.charCodeAt(0);
  return first >= 48 && first <= 57;
}

/** BR-43: regeleinden `\r\n` en `\r` worden `\n`; één afsluitende `\x1A` (MSX-DOS-eindteken) vervalt. */
function normalizeImport(source: string): string {
  const text = source.replace(/\r\n?/g, '\n');
  const eof = text.lastIndexOf('\x1a');
  if (eof >= 0 && text.slice(eof + 1).trim() === '') return text.slice(0, eof);
  return text;
}

/**
 * Parse een `.BAS`-source of tape-source naar ProgramLine-nodes.
 * Alles-of-niets: eerste fout stopt het pad en levert `ok: false` met
 * 1-based bestandsregelnummer (lege regels meegeteld).
 *
 * `empty`-reason: source bevat uitsluitend whitespace/lege regels. `doLoad`
 * behandelt dit NIET als fout (tape mag leeg zijn); upload (6c) toont wel
 * een feedback-regel (AC-009.5). Regeleinden en `\x1A`: zie `normalizeImport` (BR-43).
 */
export function parseProgramLines(rawSource: string): ParseLinesResult {
  const source = normalizeImport(rawSource);
  const rawLines = source.length === 0 ? [''] : source.split('\n');
  const parsed: ParsedLine[] = [];
  let anyNonEmpty = false;
  for (let i = 0; i < rawLines.length; i++) {
    const lineSrc = rawLines[i] as string;
    const lineNumber = i + 1;
    if (lineSrc.trim() === '') continue;
    anyNonEmpty = true;
    if ([...lineSrc].length > MAX_LINE_CODEPOINTS) {
      return { ok: false, lineNumber, reason: 'tooLong' };
    }
    const beginsDigit = startsWithDigit(lineSrc);
    let r: ReturnType<typeof parse>;
    try {
      const tokens = tokenize(lineSrc);
      r = parse(tokens);
    } catch (e) {
      if (!(e instanceof MsxError)) throw e;
      return {
        ok: false,
        lineNumber,
        reason: beginsDigit ? 'syntaxError' : 'noLineNumber',
      };
    }
    if (r.kind !== 'ProgramLine') {
      return {
        ok: false,
        lineNumber,
        reason: beginsDigit ? 'syntaxError' : 'noLineNumber',
      };
    }
    parsed.push({ line: r.lineNumber, stmts: r.stmts });
  }
  if (!anyNonEmpty) {
    return { ok: false, lineNumber: 0, reason: 'empty' };
  }
  return { ok: true, lines: parsed };
}

/** LOAD-pad: atomic reload. Throws MsxError. Returns de genormaliseerde naam bij succes. */
export function doLoad(rawName: unknown, store: TapeStore, program: Program): string {
  const name = normalizeTapeName(rawName);
  let entry: TapeEntry;
  try {
    entry = store.load(name);
  } catch (e) {
    if (e instanceof TapeMissingError || e instanceof TapeCorruptError) {
      throw deviceIoError();
    }
    throw e;
  }
  const result = parseProgramLines(entry.source);
  if (result.ok === false) {
    // 'empty' betekent lege tape — niet als fout behandelen.
    if (result.reason === 'empty') {
      program.clear();
      return name;
    }
    throw deviceIoError();
  }
  program.clear();
  for (const p of result.lines) program.set(p.line, p.stmts);
  return name;
}
