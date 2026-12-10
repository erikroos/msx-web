import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { mountTerminal } from '../../src/ui/terminal';

function setupDom(): { form: HTMLFormElement; input: HTMLInputElement; output: HTMLElement } {
  document.body.innerHTML = `
    <div id="output"></div>
    <form id="prompt"><input id="cmd" type="text" /></form>
  `;
  return {
    form: document.getElementById('prompt') as HTMLFormElement,
    input: document.getElementById('cmd') as HTMLInputElement,
    output: document.getElementById('output') as HTMLElement,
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

describe('UI — INPUT DOM-integration', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('INPUT N$ → prompt verschijnt, Enter commit, output volgt', async () => {
    const dom = setupDom();
    const runtime = createRuntime();
    mountTerminal(document, { runtime });
    await submit(dom.input, dom.form, '10 INPUT N$');
    await submit(dom.input, dom.form, '20 PRINT "HI "+N$');
    await submit(dom.input, dom.form, 'RUN');
    // Runtime emit "? " met continuation, dan wacht op Enter.
    await new Promise((r) => setTimeout(r, 0));
    const promptRow = Array.from(dom.output.querySelectorAll('.line')).find(
      (el) => el.textContent === '? ',
    );
    expect(promptRow).toBeDefined();
    // User typt naam
    pressEnter(dom.input, 'ANN');
    // Programma vervolgt, "HI ANN" verschijnt
    await new Promise((r) => setTimeout(r, 0));
    const all = Array.from(dom.output.querySelectorAll('.line')).map((el) => el.textContent);
    expect(all).toContain('HI ANN');
  });

  it('INPUT A + user typt abc → ?Redo from start verschijnt, dan 5 → " 10 "', async () => {
    const dom = setupDom();
    const runtime = createRuntime();
    mountTerminal(document, { runtime });
    await submit(dom.input, dom.form, '10 INPUT A');
    await submit(dom.input, dom.form, '20 PRINT A*2');
    await submit(dom.input, dom.form, 'RUN');
    await new Promise((r) => setTimeout(r, 0));
    pressEnter(dom.input, 'abc');
    await new Promise((r) => setTimeout(r, 0));
    const errRows = Array.from(dom.output.querySelectorAll('.line[data-kind="err"]')).map(
      (el) => el.textContent,
    );
    expect(errRows).toContain('?Redo from start');
    // Nieuwe "? " prompt wacht; typ geldig.
    pressEnter(dom.input, '5');
    await new Promise((r) => setTimeout(r, 0));
    const outRows = Array.from(dom.output.querySelectorAll('.line[data-kind="out"]')).map(
      (el) => el.textContent,
    );
    expect(outRows).toContain(' 10 ');
  });
});
