import type { DataItem } from './parser';
import type { Program } from './program';

interface FlatItem {
  lineNumber: number;
  value: DataItem;
}

export class DataTable {
  private readonly items: FlatItem[];
  private pointer = 0;

  constructor(program: Program) {
    this.items = [];
    for (const lineNumber of program.sortedLines()) {
      const stmts = program.getStmts(lineNumber);
      if (stmts === null) continue;
      for (const s of stmts) {
        if (s.kind === 'Data') {
          for (const v of s.items) this.items.push({ lineNumber, value: v });
        }
      }
    }
  }

  next(): DataItem | null {
    const item = this.items[this.pointer];
    if (item === undefined) return null;
    this.pointer++;
    return item.value;
  }

  restore(lineNumber?: number): void {
    if (lineNumber === undefined) {
      this.pointer = 0;
      return;
    }
    // Eerste DATA-item op regel ≥ lineNumber; geen → na einde.
    const idx = this.items.findIndex((it) => it.lineNumber >= lineNumber);
    this.pointer = idx === -1 ? this.items.length : idx;
  }

  /** Regelnummer van eerstvolgende DATA-item; null wanneer leeg of uitgeput. */
  currentLineForNext(): number | null {
    const item = this.items[this.pointer];
    return item === undefined ? null : item.lineNumber;
  }
}
