// Pure tape-operaties voor SAVE/LOAD (slice 6a). Vertalen TapeStore-errors
// naar MSX-errors en orchestreren het reload-pad.

import {
  TapeCorruptError,
  type TapeEntry,
  TapeMissingError,
  TapeQuotaError,
  type TapeStore,
} from '../storage/tape-store';
import { deviceIoError, illegalFunctionCall, syntaxError } from './errors';
import { tokenize } from './lexer';
import { parse } from './parser';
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
  // Atomic reload: parse eerst alles; alleen bij volledig succes schrijven we naar program.
  const linesSrc = entry.source.length === 0 ? [] : entry.source.split('\n');
  const parsed: Array<{ line: number; stmts: import('./parser').Stmt[] }> = [];
  for (const lineSrc of linesSrc) {
    if (lineSrc.trim() === '') continue;
    try {
      const tokens = tokenize(lineSrc);
      const r = parse(tokens);
      if (r.kind !== 'ProgramLine') throw syntaxError();
      parsed.push({ line: r.lineNumber, stmts: r.stmts });
    } catch {
      // Elke parse-fout bij LOAD = corrupte band.
      throw deviceIoError();
    }
  }
  program.clear();
  for (const p of parsed) program.set(p.line, p.stmts);
  return name;
}
