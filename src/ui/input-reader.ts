// Grid-cursor-input-reader (slice 5b, BR-26 + ADR-0007).
// - `window`-keydown-listener + paste-listener.
// - Houdt eigen state: mode, inputStart, lineEnd, onStop-callback.
// - Owned door terminal.ts; input.ts (GridInputController) is thin wrapper.

import type { RunResult, RunTrace, Runtime } from '../interpreter/runtime';
import type { ScreenEvent, ScreenState } from '../screen/screen';
import { isFormField } from './key-listeners';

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
  /** Elke REPL-commit (na runtime.runWithTrace): bron + trace voor debug-panel. */
  onReplCommit?: (line: string, trace: RunTrace) => void;
  /** Ruim op wat bij deze reader hoort (toetslisteners), bij `stop()`. */
  onDispose?: () => void;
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
  /** Ga uit SCREEN 2 als de REPL op invoer wacht (BR-21). */
  showTextScreen(): void;
  /** Stop lopende runProgram (Esc + stop-button-click gaan hier door heen). */
  abort(): void;
  /**
   * Voer een REPL-regel uit alsof de gebruiker hem typte + Enter indrukte.
   * Schrijft `line` + CRLF op het scherm, draait runtime.run, echoed err-text
   * en emit Ok. Alleen geldig in REPL-mode; anders no-op. Bron: panel-klik
   * (ADR-0009 optie B).
   */
  runReplLine(line: string): void;
}

const CR = 13;
const LF = 10;

export function makeInputReader(options: InputReaderOptions): InputReader {
  const { screen, runtime } = options;
  const emitBoot = options.emitBootLine ?? true;
  const onRunChange = options.onRunChange ?? (() => {});
  const onReplCommit = options.onReplCommit ?? (() => {});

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

  // --- Ok-emit + REPL-commit (slice 5c Ok-protocol) -------------------------

  const emitBootLine = (): void => {
    // MSX-authentiek: titel + Ok, geen prompt-prefix.
    screen.writeString('MSX-web BASIC\r\nOk\r\n');
    setInputStart();
  };

  /** Schrijf Ok op een eigen regel; voeg impliciete CR toe als de cursor niet
   * op kolom 1 staat (bv. na een `PRINT "A";` zonder trailing CRLF). Zet
   * daarna inputStart op de nieuwe lege regel. */
  const emitOk = (): void => {
    if (screen.cursor.col !== 1) screen.writeString('\r\n');
    screen.writeString('Ok\r\n');
    setInputStart();
  };

  /** Schrijf het resultaat van een directe-modus-regel. */
  const writeResult = (result: RunResult | null): void => {
    if (result === null || result.kind === 'async') return;
    // Een melding moet leesbaar zijn (BR-13) en begint op een eigen regel (BR-7).
    if (result.kind === 'err' && screen.mode === 2) screen.setScreen(0);
    if (result.kind === 'err' && screen.cursor.col !== 1) screen.writeString('\r\n');
    screen.writeString(result.text);
    if (!(result.kind === 'out' && result.continuation)) screen.writeString('\r\n');
  };

  /** AC-012.9: in SCREEN 2 is het tekstscherm onzichtbaar. Wacht de REPL op
   * invoer, dan haalt de eerste invoer SCREEN 0 terug. */
  const leaveGraphics = (): boolean => {
    if (mode !== 'repl' || screen.mode !== 2) return false;
    screen.setScreen(0);
    emitOk();
    return true;
  };

  const commitRepl = (): void => {
    const line = readCurrentLine();
    // Eén Enter-CRLF; onOutput's trailing CRLF komt uit de runtime-pipeline.
    screen.writeString('\r\n');

    // runWithTrace: trace gaat naar debug-panel via onReplCommit.
    const { result, trace } = runtime.runWithTrace(line);
    onReplCommit(line, trace);

    // Async-run: emitOk gebeurt in de finally() na runProgram; hier stoppen.
    if (result?.kind === 'async') {
      const ctrl = new AbortController();
      currentCtrl = ctrl;
      mode = 'run';
      onRunChange(true);
      void runtime.runProgram(ctrl.signal, result.resume ? { resume: true } : {}).finally(() => {
        mode = 'repl';
        onRunChange(false);
        emitOk();
        currentCtrl = null;
      });
      return;
    }

    // Sync-pad: resultaat schrijven, daarna altijd één emitOk.
    writeResult(result);
    emitOk();
  };

  const commitInput = (): void => {
    const line = readCurrentLine();
    screen.writeString('\r\n');
    if (onInputCommit) onInputCommit({ line });
  };

  // --- Key handlers ----------------------------------------------------------

  const abort = (): void => {
    currentCtrl?.abort();
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    // Slice 7-regressiefix: toetsen die naar een form-element gaan (zoekveld,
    // file-input, toekomstige inputs) blijven daar — ook Esc, zodat een
    // search-input zijn eigen clear-gedrag houdt.
    if (isFormField(ev.target)) return;

    // Esc is altijd beschikbaar — ook tijdens run. Break = abort scheduler.
    if (ev.key === 'Escape') {
      ev.preventDefault();
      abort();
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

    // Na SCREEN 2 eerst het tekstscherm terug; de toets wordt daarna verwerkt.
    // Een Enter heeft dan niets meer te doen.
    if (ev.key === 'Enter' || ev.key.length === 1) {
      // Een nog ingedrukte speltoets die herhaalt, mag de tekening niet wissen.
      const heldOver = ev.repeat && mode === 'repl' && screen.mode === 2;
      if (heldOver || (leaveGraphics() && ev.key === 'Enter')) {
        ev.preventDefault();
        return;
      }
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
    screen.clearCellAt(prev.col, prev.row);
    shrinkLineEndToCursor();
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
    if (isFormField(ev.target)) return;
    ev.preventDefault();
    if (mode === 'run') return;
    leaveGraphics();
    const raw = ev.clipboardData?.getData('text/plain') ?? '';
    // Strip CR/LF/FF: control-chars in paste zouden lineEnd corrumperen (tekens
    // na een CR landen op lagere kolom en zouden een "gat" veroorzaken bij
    // readCurrentLine). MSX-paste is sowieso een non-authentiek pad; keuze is
    // "paste = reeks printbare tekens, user drukt zelf Enter".
    for (let i = 0; i < raw.length; i++) {
      const code = raw.charCodeAt(i);
      if (code === CR || code === LF || code === 12) continue;
      screen.writeChar(code);
      updateLineEndAfterTyping();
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
      options.onDispose?.();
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
    abort,
    showTextScreen() {
      leaveGraphics();
    },
    runReplLine(line) {
      // Alleen zinvol in REPL-mode. Negeer stilzwijgend bij run/input zodat
      // paneel-klik tijdens RUN niets kapotmaakt.
      if (mode !== 'repl') return;
      leaveGraphics();
      // Echo de regel alsof de user hem typte, gevolgd door Enter-CRLF.
      screen.writeString(`${line}\r\n`);
      const { result, trace } = runtime.runWithTrace(line);
      onReplCommit(line, trace);
      if (result?.kind === 'async') {
        // Panel levert geen async-statements (LOAD is sync); safeguard: start niets.
        emitOk();
        return;
      }
      writeResult(result);
      emitOk();
    },
  };
}
