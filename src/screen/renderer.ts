// DOM-brug voor ScreenState. Subscribet op state-wijzigingen en reconcilieert
// de grid-DOM in batch via requestAnimationFrame. Volgt aanname 13 (ScreenState
// observable; renderer de DOM-brug) en aanname 15 (dirty-row-set + rAF-flush).

import { displayChar } from '../interpreter/charset';
import { hexFor } from './palette';
import type { ScreenState } from './screen';

export interface Renderer {
  mount(container: HTMLElement): void;
  unmount(): void;
  /** Forceer synchrone reconcile (voor tests en handmatige flush). */
  flush(): void;
}

export function makeRenderer(screen: ScreenState, doc: Document): Renderer {
  let container: HTMLElement | null = null;
  let rows: HTMLDivElement[] = [];
  let cursorEl: HTMLDivElement | null = null;
  const dirtyRows = new Set<number>();
  let fullRebuild = true;
  let rafId: number | null = null;
  let unsub: (() => void) | null = null;

  const schedule = (): void => {
    if (rafId !== null) return;
    rafId = (doc.defaultView ?? globalThis).requestAnimationFrame(() => {
      rafId = null;
      flush();
    });
  };

  const flush = (): void => {
    if (!container) return;
    if (fullRebuild) {
      buildGrid();
      fullRebuild = false;
      dirtyRows.clear();
      updateCssVars();
      updateModeAttr();
      updateCursor();
      return;
    }
    for (const r of dirtyRows) {
      renderRow(r);
      if (fullRebuild) {
        buildGrid();
        fullRebuild = false;
        dirtyRows.clear();
        updateCssVars();
        updateModeAttr();
        updateCursor();
        return;
      }
    }
    dirtyRows.clear();
    updateCssVars();
    updateModeAttr();
    updateCursor();
  };

  const buildGrid = (): void => {
    if (!container) return;
    container.textContent = '';
    rows = [];
    const grid = screen.grid;
    for (let r = 0; r < grid.length; r++) {
      const rowEl = doc.createElement('div');
      rowEl.className = 'row';
      const cells = grid[r] ?? [];
      for (const cell of cells) {
        const span = doc.createElement('span');
        span.className = 'cell';
        span.dataset.fg = String(cell.fg);
        span.dataset.bg = String(cell.bg);
        span.textContent = displayChar(cell.char);
        rowEl.appendChild(span);
      }
      container.appendChild(rowEl);
      rows.push(rowEl);
    }
    // Cursor-sprite (slice 5b) herbouwen als onderdeel van de full rebuild.
    cursorEl = doc.createElement('div');
    cursorEl.className = 'cursor';
    container.appendChild(cursorEl);
  };

  const renderRow = (r: number): void => {
    const rowEl = rows[r];
    const cells = screen.grid[r];
    if (!rowEl || !cells) return;
    const spans = rowEl.children;
    if (spans.length !== cells.length) {
      // Kolom-count-wijziging (SCREEN-wissel) → vlag `fullRebuild` en laat
      // `flush()` de rebuild afhandelen. Geen recursive flush hier (zie
      // code-review slice 5a): dat zou een halve iteratie over de dirty-set
      // doen en side-effects dubbel uitvoeren.
      fullRebuild = true;
      return;
    }
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      const span = spans[c] as HTMLElement | undefined;
      if (!cell || !span) continue;
      const ch = displayChar(cell.char);
      if (span.textContent !== ch) span.textContent = ch;
      const fgStr = String(cell.fg);
      if (span.dataset.fg !== fgStr) span.dataset.fg = fgStr;
      const bgStr = String(cell.bg);
      if (span.dataset.bg !== bgStr) span.dataset.bg = bgStr;
    }
  };

  const updateCssVars = (): void => {
    if (!container) return;
    const bgHex = hexFor(screen.bg) ?? '#000000';
    const borderHex = hexFor(screen.borderColor) ?? '#000000';
    container.style.setProperty('--msx-bg-effective', bgHex);
    container.style.setProperty('--msx-border-effective', borderHex);
  };

  const updateModeAttr = (): void => {
    if (!container) return;
    container.dataset.mode = String(screen.mode);
    // Zorg dat data-run bestaat met default "0"; terminal.ts mag het opwaarderen.
    if (container.dataset.run === undefined) container.dataset.run = '0';
  };

  const updateCursor = (): void => {
    if (!cursorEl) return;
    const { col, row } = screen.cursor;
    cursorEl.dataset.col = String(col);
    cursorEl.dataset.row = String(row);
    // Pixel-positioneren via transform; getBoundingClientRect retourneert in
    // jsdom {0,…}, dus pixels zijn dan 0 — tests leunen op data-col/row.
    const firstCell = rows[0]?.children[0] as HTMLElement | undefined;
    if (firstCell) {
      const rect = firstCell.getBoundingClientRect();
      const w = rect.width || 0;
      const h = rect.height || 0;
      cursorEl.style.transform = `translate(${(col - 1) * w}px, ${(row - 1) * h}px)`;
      if (w > 0) cursorEl.style.width = `${w}px`;
      if (h > 0) cursorEl.style.height = `${h}px`;
    }
  };

  const onStateChange = (): void => {
    // Pragmatisch: markeer alle rijen dirty. renderRow() is cheap (idempotente
    // string-compare), dus overhead is laag. Bij SCREEN-wissel wordt fullRebuild
    // in de mount-/setScreen-detectie geraakt — maar aangezien we daar niet
    // rechtstreeks worden gebeld, markeren we het via kolom-count-check in
    // renderRow (defensief) plus een expliciete check hier.
    if (!container) return;
    const currentCols = screen.cols;
    const domCols = rows[0]?.children.length ?? 0;
    if (currentCols !== domCols) fullRebuild = true;
    for (let r = 0; r < screen.grid.length; r++) dirtyRows.add(r);
    schedule();
  };

  return {
    mount(c: HTMLElement) {
      container = c;
      fullRebuild = true;
      flush();
      unsub = screen.subscribe(onStateChange);
    },
    unmount() {
      if (unsub) unsub();
      unsub = null;
      if (rafId !== null && container?.ownerDocument?.defaultView) {
        container.ownerDocument.defaultView.cancelAnimationFrame(rafId);
      }
      rafId = null;
      container = null;
      rows = [];
      dirtyRows.clear();
    },
    flush() {
      flush();
    },
  };
}
