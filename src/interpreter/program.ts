import type { Stmt } from './parser';

export class Program {
  private readonly lines = new Map<number, Stmt[]>();
  private sortedCache: number[] | null = null;
  private revision = 0;

  /** Loopt op bij elke wijziging; `CONT` vergelijkt hiermee (ADR-0015). */
  get version(): number {
    return this.revision;
  }

  set(lineNumber: number, stmts: Stmt[]): void {
    this.lines.set(lineNumber, stmts);
    this.revision++;
    this.sortedCache = null;
  }

  delete(lineNumber: number): void {
    if (this.lines.delete(lineNumber)) {
      this.revision++;
      this.sortedCache = null;
    }
  }

  getStmts(lineNumber: number): Stmt[] | null {
    return this.lines.get(lineNumber) ?? null;
  }

  sortedLines(): number[] {
    if (this.sortedCache === null) {
      this.sortedCache = Array.from(this.lines.keys()).sort((a, b) => a - b);
    }
    return this.sortedCache;
  }

  clear(): void {
    this.lines.clear();
    this.revision++;
    this.sortedCache = null;
  }

  size(): number {
    return this.lines.size;
  }
}
