import { beforeEach, describe, expect, it } from 'vitest';
import type { ScreenState } from '../../src/screen/screen';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';

function setupDom(): { form: HTMLFormElement; input: HTMLInputElement } {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="log" aria-live="polite" aria-label="MSX-scherm"></div>
      <form id="prompt" data-prompt=">"><input id="cmd" type="text" /></form>
    </main>
  `;
  return {
    form: document.getElementById('prompt') as HTMLFormElement,
    input: document.getElementById('cmd') as HTMLInputElement,
  };
}

async function submit(input: HTMLInputElement, form: HTMLFormElement, text: string): Promise<void> {
  input.value = text;
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 0));
}

function pressEnter(input: HTMLInputElement, text: string): void {
  input.value = text;
  input.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
}

function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

describe('UI — INPUT DOM-integration (slice 5a: via grid)', () => {
  let term: Terminal;
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('INPUT N$ → prompt-prefix wisselt, Enter commit, echo + output volgen in grid', async () => {
    const dom = setupDom();
    term = mountTerminal(document);
    await submit(dom.input, dom.form, '10 INPUT N$');
    await submit(dom.input, dom.form, '20 PRINT "HI "+N$');
    await submit(dom.input, dom.form, 'RUN');
    await new Promise((r) => setTimeout(r, 0));
    // Tijdens INPUT-wacht is de REPL-prompt-prefix `? ` (niet `>`).
    expect(dom.form.dataset.prompt).toBe('? ');
    pressEnter(dom.input, 'ANN');
    await new Promise((r) => setTimeout(r, 0));
    term.flush();
    // Echo-regel `? ANN` en PRINT-output `HI ANN` moeten ergens in de grid staan.
    const allRows = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(allRows).toContain('? ANN');
    expect(allRows).toContain('HI ANN');
    expect(dom.form.dataset.prompt).toBe('>');
  });

  it('INPUT A + user typt abc → ?Redo from start, dan 5 → " 10 "', async () => {
    const dom = setupDom();
    term = mountTerminal(document);
    await submit(dom.input, dom.form, '10 INPUT A');
    await submit(dom.input, dom.form, '20 PRINT A*2');
    await submit(dom.input, dom.form, 'RUN');
    await new Promise((r) => setTimeout(r, 0));
    pressEnter(dom.input, 'abc');
    await new Promise((r) => setTimeout(r, 0));
    term.flush();
    const allRows = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(allRows).toContain('?Redo from start');
    expect(dom.form.dataset.prompt).toBe('? ');
    pressEnter(dom.input, '5');
    // Programma vervolgt async: wacht meerdere ticks en rAF-flush.
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    term.flush();
    const rowsAfter = Array.from({ length: 24 }, (_, i) => rowText(term.screen, i));
    expect(rowsAfter).toContain(' 10');
  });
});
