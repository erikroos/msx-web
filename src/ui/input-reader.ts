// Grid-cursor-input-reader (slice 5b, BR-26 + ADR-0007).
// - `window`-keydown-listener + paste-listener.
// - Houdt eigen state: mode, inputStart, lineEnd, onStop-callback.
// - Owned door terminal.ts; input.ts (GridInputController) is thin wrapper.

import { MsxError } from '../interpreter/errors';
import type { Runtime } from '../interpreter/runtime';
import type { ScreenEvent, ScreenState } from '../screen/screen';

export type InputMode = 'repl' | 'input' | 'run';

export interface Position {
  col: number;
  row: number;
}

export interface InputReaderOptions {
  screen: ScreenState;
  runtime: Runtime;
  /** Eenmalig bij start: emit boot-regel. Default true. */
  emitBootLine?: boolean;
  /** Callback voor `data-run`-attribute-beheer (DOM is terminal.ts' werk). */
  onRunChange?: (running: boolean) => void;
}

export interface InputCommitEvent {
  line: string;
}

export interface InputReader {
  start(): void;
  stop(): void;
  setMode(mode: InputMode): void;
  getMode(): InputMode;
  /** Zet inputStart op huidige screen-cursor; reset lineEnd naar idem. */
  setInputStart(): void;
  getInputStart(): Position;
  /** Lees de regel van inputStart..lineEnd volgens drie-regel-regel. */
  readCurrentLine(): string;
  /** Registreer een onCommit-callback (voor INPUT-mode). */
  setOnInputCommit(cb: ((ev: InputCommitEvent) => void) | null): void;
  setOnStop(cb: () => void): void;
}

const CR = 13;
const LF = 10;

export function makeInputReader(options: InputReaderOptions): InputReader {
  const { screen, runtime } = options;
  const emitBoot = options.emitBootLine ?? true;
  const onRunChange = options.onRunChange ?? (() => {});

  let mode: InputMode = 'repl';
  let inputStart: Position = { col: 1, row: 1 };
  let lineEnd: Position = { col: 1, row: 1 };
  let onInputCommit: ((ev: InputCommitEvent) => void) | null = null;
  let onStop: (() => void) | null = null;
  let unsubScreen: (() => void) | null = null;
  let started = false;
  let currentCtrl: AbortController | null = null;

  // --- Position math ---------------------------------------------------------

  const samePos = (a: Position, b: Position): boolean => a.col === b.col && a.row === b.row;

  const beforeOrEqual = (a: Position, b: Position): boolean =>
    a.row < b.row || (a.row === b.row && a.col <= b.col);

  const prevPos = (p: Position): Position => {
    if (p.col > 1) return { col: p.col - 1, row: p.row };
    if (p.row > 1) return { col: screen.cols, row: p.row - 1 };
    return p;
  };

  const nextPos = (p: Position): Position => {
    if (p.col < screen.cols) return { col: p.col + 1, row: p.row };
    if (p.row < screen.rows) return { col: 1, row: p.row + 1 };
    return p;
  };

  // --- Line read -------------------------------------------------------------

  const readCurrentLine = (): string => {
    const start = inputStart;
    const end = lineEnd;
    if (start.row === end.row) {
      return readCells(start.row, start.col, end.col - 1);
    }
    let out = readCells(start.row, start.col, screen.cols);
    for (let r = start.row + 1; r < end.row; r++) {
      out += readCells(r, 1, screen.cols);
    }
    out += readCells(end.row, 1, end.col - 1);
    return out;
  };

  const readCells = (row: number, startCol: number, endCol: number): string => {
    if (endCol < startCol) return '';
    const r = screen.grid[row - 1];
    if (!r) return '';
    let s = '';
    for (let c = startCol; c <= endCol; c++) {
      const cell = r[c - 1];
      if (!cell) continue;
      s += String.fromCharCode(cell.char);
    }
    return s;
  };

  // --- InputStart / lineEnd helpers -----------------------------------------

  const setInputStart = (): void => {
    inputStart = { ...screen.cursor };
    lineEnd = { ...inputStart };
  };

  const updateLineEndAfterTyping = (): void => {
    const cur = screen.cursor;
    if (!beforeOrEqual(cur, lineEnd)) {
      lineEnd = { ...cur };
    }
  };

  const shrinkLineEndToCursor = (): void => {
    const cur = screen.cursor;
    if (beforeOrEqual(cur, lineEnd)) {
      lineEnd = { ...cur };
    }
  };

  // --- Prompt-emit + REPL-commit --------------------------------------------

  const emitBootLine = (): void => {
    screen.writeString('MSX-web BASIC\r\n\r\nOk\r\n> ');
    setInputStart();
  };

  const emitPrompt = (): void => {
    screen.writeString('> ');
    setInputStart();
  };

  const commitRepl = (): void => {
    const line = readCurrentLine();
    // Eén Enter-CRLF; onOutput's trailing CRLF komt uit de runtime-pipeline.
    screen.writeString('\r\n');

    let result: ReturnType<Runtime['run']> = null;
    try {
      result = runtime.run(line);
    } catch (e) {
      if (e instanceof MsxError) {
        screen.writeString(`${e.msxMessage}\r\n`);
      } else {
        throw e;
      }
    }

    if (result !== null) {
      if (result.kind === 'async') {
        const ctrl = new AbortController();
        currentCtrl = ctrl;
        mode = 'run';
        onRunChange(true);
        void runtime.runProgram(ctrl.signal).finally(() => {
          mode = 'repl';
          onRunChange(false);
          emitPrompt();
          currentCtrl = null;
        });
        return;
      }
      // 'out' + 'err' met leading-content gaat buiten de onOutput-pipeline om
      // als result.text; schrijf het netjes met trailing CRLF (behalve bij
      // continuation: alleen bij 'out' met continuation=true overslaan).
      screen.writeString(result.text);
      if (result.kind === 'out' && result.continuation) {
        // geen CRLF
      } else {
        screen.writeString('\r\n');
      }
    }
    emitPrompt();
  };

  const commitInput = (): void => {
    const line = readCurrentLine();
    screen.writeString('\r\n');
    if (onInputCommit) onInputCommit({ line });
  };

  // --- Key handlers ----------------------------------------------------------

  const onKeyDown = (ev: KeyboardEvent): void => {
    // Esc is altijd beschikbaar — ook tijdens run.
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (onStop) onStop();
      return;
    }

    // Shortcut-bypass: laat browser/OS doen (Ctrl+R, Cmd+C, …).
    if (ev.ctrlKey || ev.altKey || ev.metaKey) {
      return;
    }

    if (mode === 'run') {
      // Negeer verder alles.
      return;
    }

    // Pijltjes omhoog/omlaag/PageUp/PageDown altijd preventDefault + negeren.
    if (
      ev.key === 'ArrowUp' ||
      ev.key === 'ArrowDown' ||
      ev.key === 'PageUp' ||
      ev.key === 'PageDown'
    ) {
      ev.preventDefault();
      return;
    }

    if (ev.key === 'Tab') {
      ev.preventDefault();
      return;
    }

    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (mode === 'repl') commitRepl();
      else commitInput();
      return;
    }

    if (ev.key === 'Backspace') {
      ev.preventDefault();
      doBackspace();
      return;
    }

    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      doArrowLeft();
      return;
    }

    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      doArrowRight();
      return;
    }

    if (ev.key === 'Home') {
      ev.preventDefault();
      screen.setCursorUnchecked(inputStart.col, inputStart.row);
      return;
    }

    if (ev.key === 'End') {
      ev.preventDefault();
      screen.setCursorUnchecked(lineEnd.col, lineEnd.row);
      return;
    }

    // Printbaar: single-char `key`.
    if (ev.key.length === 1) {
      ev.preventDefault();
      doPrintable(ev.key);
    }
  };

  const doPrintable = (ch: string): void => {
    const code = ch.charCodeAt(0);
    screen.writeChar(code);
    updateLineEndAfterTyping();
  };

  const doBackspace = (): void => {
    const cur = screen.cursor;
    if (samePos(cur, inputStart)) return;
    const prev = prevPos(cur);
    if (!beforeOrEqual(inputStart, prev)) return;
    screen.setCursorUnchecked(prev.col, prev.row);
    // Wis de cel op prev (nu cursor-positie) met spatie + huidige kleuren.
    const row = screen.grid[prev.row - 1];
    const cell = row?.[prev.col - 1];
    if (cell) {
      cell.char = 32;
      cell.fg = screen.fg;
      cell.bg = screen.bg;
    }
    shrinkLineEndToCursor();
    // setCursorUnchecked notifyt al; cel-mutatie boven zelf niet — forceer.
    screen.setCursorUnchecked(prev.col, prev.row);
  };

  const doArrowLeft = (): void => {
    const cur = screen.cursor;
    if (samePos(cur, inputStart)) return;
    const prev = prevPos(cur);
    if (!beforeOrEqual(inputStart, prev)) return;
    screen.setCursorUnchecked(prev.col, prev.row);
  };

  const doArrowRight = (): void => {
    const cur = screen.cursor;
    if (!beforeOrEqual(cur, lineEnd) || samePos(cur, lineEnd)) return;
    const next = nextPos(cur);
    screen.setCursorUnchecked(next.col, next.row);
  };

  const onPaste = (ev: ClipboardEvent): void => {
    if (mode === 'run') return;
    const text = ev.clipboardData?.getData('text/plain') ?? '';
    ev.preventDefault();
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      // CRLF / LF / CR gaan door writeChar als tekens (zie aanname 9).
      screen.writeChar(code);
      if (code !== CR && code !== LF && code !== 12) {
        updateLineEndAfterTyping();
      }
    }
  };

  const onScreenEvent = (ev: ScreenEvent): void => {
    if (ev.kind === 'reset') {
      inputStart = { col: 1, row: 1 };
      lineEnd = { col: 1, row: 1 };
    } else if (ev.kind === 'cursorJump') {
      inputStart = { ...screen.cursor };
      lineEnd = { ...inputStart };
    } else if (ev.kind === 'scroll') {
      inputStart = {
        col: inputStart.col,
        row: Math.max(1, inputStart.row - 1),
      };
      lineEnd = {
        col: lineEnd.col,
        row: Math.max(1, lineEnd.row - 1),
      };
    }
  };

  // --- Start/stop ------------------------------------------------------------

  return {
    start() {
      if (started) return;
      started = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('paste', onPaste);
      unsubScreen = screen.onEvent(onScreenEvent);
      if (emitBoot) emitBootLine();
      else setInputStart();
    },
    stop() {
      if (!started) return;
      started = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
      if (unsubScreen) unsubScreen();
      unsubScreen = null;
      currentCtrl?.abort();
    },
    setMode(m) {
      mode = m;
    },
    getMode() {
      return mode;
    },
    setInputStart,
    getInputStart() {
      return { ...inputStart };
    },
    readCurrentLine,
    setOnInputCommit(cb) {
      onInputCommit = cb;
    },
    setOnStop(cb) {
      onStop = cb;
    },
  };
}
