// KeyBuffer — 1-char toets-buffer voor INKEY$ (slice 8, BR-28).
// MSX1 heeft een 7-char-buffer; wij nemen bewust 1 char — zie slice-doc 08 aanname 1.
// Push overschrijft; pop leegt. Esc wordt niet hier gepusht (US-010-break-path).

export class KeyBuffer {
  private slot = '';

  push(ch: string): void {
    if (ch.length !== 1) return;
    this.slot = ch;
  }

  clear(): void {
    this.slot = '';
  }

  pop(): string {
    const v = this.slot;
    this.slot = '';
    return v;
  }
}
