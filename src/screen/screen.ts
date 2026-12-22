// ScreenState — MSX-tekst-grid met cursor, kleuren, mode.
// Slice 5a: BR-21 (default+wissel), BR-22 (cursor-advance/wrap/scroll/CR/LF/FF),
// BR-23 (locate), BR-24 (color), BR-25 (border — hier alleen als state;
// visueel in renderer.ts). DOM-vrij: renderer.ts subscribet en reconcilieert.

import { illegalFunctionCall } from '../interpreter/errors';
import type { BitmapState } from './bitmap-state';
import { SCREEN_DEFAULTS } from './palette';
import type { SpriteState } from './sprite-state';

export interface Cell {
  char: number;
  fg: number;
  bg: number;
}

export type ScreenMode = 0 | 1 | 2;

type Listener = () => void;

/** Slice 5b: event-signalen die input-reader gebruikt. 'change' vuurt bij
 * ELKE state-mutatie (ook de 3 specifieke); de andere zijn aanvullend. */
export type ScreenEvent =
  | { kind: 'change' }
  | { kind: 'scroll' }
  | { kind: 'reset' }
  | { kind: 'cursorJump' };

export type EventListener = (ev: ScreenEvent) => void;

const SPACE = 32;
const CR = 13;
const LF = 10;
const FF = 12;
const ROWS = 24;
// Mode 2 heeft geen text-grid; COLS/TAB zijn placeholders (0). PRINT in SCREEN 2
// faalt vroeger met Illegal function call (AC-012.8), dus deze waarden worden niet gebruikt.
const COLS_FOR: Readonly<Record<ScreenMode, number>> = { 0: 40, 1: 32, 2: 0 };
const TAB_FOR: Readonly<Record<ScreenMode, number>> = { 0: 14, 1: 8, 2: 0 };

function checkColor(n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > 15) throw illegalFunctionCall();
}

export class ScreenState {
  private _mode: ScreenMode = 0;
  private _fg = 15;
  private _bg = 4;
  private _border = 4;
  private _cursor = { col: 1, row: 1 };
  private _grid: Cell[][] = [];
  private listeners = new Set<Listener>();
  private eventListeners = new Set<EventListener>();

  constructor(
    private readonly bitmap?: BitmapState,
    private readonly sprites?: SpriteState,
  ) {
    this.resetToDefaults(0);
  }

  get bitmapState(): BitmapState | undefined {
    return this.bitmap;
  }

  get spriteState(): SpriteState | undefined {
    return this.sprites;
  }

  get mode(): ScreenMode {
    return this._mode;
  }
  get cols(): number {
    return COLS_FOR[this._mode];
  }
  get rows(): number {
    return ROWS;
  }
  get fg(): number {
    return this._fg;
  }
  get bg(): number {
    return this._bg;
  }
  get borderColor(): number {
    return this._border;
  }
  get cursor(): { col: number; row: number } {
    return { col: this._cursor.col, row: this._cursor.row };
  }
  get grid(): readonly Cell[][] {
    return this._grid;
  }
  get columns(): number {
    return this.cols;
  }
  get cursorColumn(): number {
    return this._cursor.col - 1;
  }

  get tabWidth(): number {
    return TAB_FOR[this._mode];
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Slice 5b: event-signalen (reset/scroll/cursorJump naast change). */
  onEvent(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  private notify(): void {
    for (const l of this.listeners) l();
    for (const l of this.eventListeners) l({ kind: 'change' });
  }

  private emit(kind: 'scroll' | 'reset' | 'cursorJump'): void {
    for (const l of this.eventListeners) l({ kind });
  }

  private resetToDefaults(mode: ScreenMode): void {
    this._mode = mode;
    const d = SCREEN_DEFAULTS[mode];
    this._fg = d.fg;
    this._bg = d.bg;
    this._border = d.border;
    this._cursor = { col: 1, row: 1 };
    this._grid = this.makeGrid();
  }

  private makeGrid(): Cell[][] {
    const cols = this.cols;
    const grid: Cell[][] = [];
    for (let r = 0; r < ROWS; r++) {
      const row: Cell[] = [];
      for (let c = 0; c < cols; c++) {
        row.push({ char: SPACE, fg: this._fg, bg: this._bg });
      }
      grid.push(row);
    }
    return grid;
  }

  writeChar(code: number): void {
    if (code === FF) {
      this.cls();
      return;
    }
    if (code === CR) {
      this._cursor.col = 1;
      this.notify();
      return;
    }
    if (code === LF) {
      this.advanceRow();
      this.notify();
      return;
    }
    // Printable
    const row = this._grid[this._cursor.row - 1];
    const cell = row?.[this._cursor.col - 1];
    if (cell) {
      cell.char = code;
      cell.fg = this._fg;
      cell.bg = this._bg;
    }
    this._cursor.col += 1;
    if (this._cursor.col > this.cols) {
      this._cursor.col = 1;
      this.advanceRow();
    }
    this.notify();
  }

  writeString(text: string): void {
    for (let i = 0; i < text.length; i++) {
      this.writeChar(text.charCodeAt(i));
    }
  }

  private advanceRow(): void {
    this._cursor.row += 1;
    if (this._cursor.row > ROWS) {
      this.scroll();
      this._cursor.row = ROWS;
    }
  }

  private scroll(): void {
    this._grid.shift();
    const row: Cell[] = [];
    for (let c = 0; c < this.cols; c++) {
      row.push({ char: SPACE, fg: this._fg, bg: this._bg });
    }
    this._grid.push(row);
    this.emit('scroll');
  }

  cls(): void {
    for (const row of this._grid) {
      for (const cell of row) {
        cell.char = SPACE;
        cell.fg = this._fg;
        cell.bg = this._bg;
      }
    }
    this._cursor = { col: 1, row: 1 };
    this.emit('reset');
    this.notify();
  }

  locate(col: number, row: number): void {
    if (
      !Number.isInteger(col) ||
      !Number.isInteger(row) ||
      col < 1 ||
      col > this.cols ||
      row < 1 ||
      row > ROWS
    ) {
      throw illegalFunctionCall();
    }
    this._cursor = { col, row };
    this.emit('cursorJump');
    this.notify();
  }

  /** Slice 5b: zet cursor zonder throw; clamp op (1..cols, 1..rows). Voor
   * input-reader (BR-26-nav). Stuurt géén cursorJump — dat is voor runtime. */
  setCursorUnchecked(col: number, row: number): void {
    const c = Math.max(1, Math.min(this.cols, Math.floor(col)));
    const r = Math.max(1, Math.min(ROWS, Math.floor(row)));
    this._cursor = { col: c, row: r };
    this.notify();
  }

  /** Slice 5b: wis één cel met spatie + huidige kleuren; notifyt. Voor
   * input-reader-Backspace (zonder encapsulatiebreuk). Out-of-range: no-op. */
  clearCellAt(col: number, row: number): void {
    const r = this._grid[row - 1];
    const cell = r?.[col - 1];
    if (!cell) return;
    cell.char = SPACE;
    cell.fg = this._fg;
    cell.bg = this._bg;
    this.notify();
  }

  setColor(fg?: number, bg?: number, border?: number): void {
    if (fg !== undefined) checkColor(fg);
    if (bg !== undefined) checkColor(bg);
    if (border !== undefined) checkColor(border);
    if (fg !== undefined) this._fg = fg;
    if (bg !== undefined) this._bg = bg;
    if (border !== undefined) this._border = border;
    this.notify();
  }

  setScreen(n: number): void {
    if (n !== 0 && n !== 1 && n !== 2) throw illegalFunctionCall();
    this.resetToDefaults(n);
    if (n === 2) this.bitmap?.clear(this._bg);
    // BR-21 uitbreiding (slice 9): elke SCREEN-call wist sprites + patterns.
    this.sprites?.clear();
    this.emit('reset');
    this.notify();
  }

  // Slice 9 — sprites (ScreenApi). Delegeren naar SpriteState; mode-check hier.
  spriteSetPattern(n: number, bytes: Uint8Array): void {
    if (this._mode !== 2) throw illegalFunctionCall();
    if (!this.sprites) throw illegalFunctionCall();
    this.sprites.setPattern(n, bytes);
  }

  spritePut(n: number, x: number, y: number, c: number, p: number): void {
    if (this._mode !== 2) throw illegalFunctionCall();
    if (!this.sprites) throw illegalFunctionCall();
    this.sprites.put(n, x, y, c, p);
  }

  // Slice 8 — graphics-primitieven (ScreenApi). Delegeren naar BitmapState;
  // clipping zit daar (BR-27). Zonder BitmapState: no-op.
  pset(x: number, y: number, color: number): void {
    checkColor(color);
    this.bitmap?.setPixel(Math.trunc(x), Math.trunc(y), color);
  }
  preset(x: number, y: number): void {
    this.bitmap?.setPixel(Math.trunc(x), Math.trunc(y), this._bg);
  }
  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    shape: 'line' | 'box' | 'boxfill',
  ): void {
    checkColor(color);
    if (!this.bitmap) return;
    const xa = Math.trunc(x1);
    const ya = Math.trunc(y1);
    const xb = Math.trunc(x2);
    const yb = Math.trunc(y2);
    if (shape === 'line') this.bitmap.line(xa, ya, xb, yb, color);
    else if (shape === 'box') this.bitmap.box(xa, ya, xb, yb, color);
    else this.bitmap.boxFill(xa, ya, xb, yb, color);
  }
  circle(x: number, y: number, r: number, color: number): void {
    checkColor(color);
    if (r < 0 || !Number.isFinite(r)) throw illegalFunctionCall();
    this.bitmap?.circle(Math.trunc(x), Math.trunc(y), Math.trunc(r), color);
  }
  paint(x: number, y: number, color: number): void {
    checkColor(color);
    this.bitmap?.paint(Math.trunc(x), Math.trunc(y), color);
  }
}
