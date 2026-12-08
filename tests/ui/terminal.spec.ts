import { beforeEach, describe, expect, it } from 'vitest';
import { mountTerminal } from '../../src/ui/terminal';

function setupDOM(): {
  form: HTMLFormElement;
  input: HTMLInputElement;
  output: HTMLElement;
} {
  document.body.innerHTML = `
    <main id="screen">
      <div id="output" role="log" aria-live="polite"></div>
      <form id="prompt">
        <input id="cmd" type="text" />
      </form>
    </main>
  `;
  const form = document.getElementById('prompt') as HTMLFormElement;
  const input = document.getElementById('cmd') as HTMLInputElement;
  const output = document.getElementById('output') as HTMLElement;
  mountTerminal(document);
  return { form, input, output };
}

function submit(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

describe('terminal (DOM-integration)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('AC-001.1: PRINT 2+2 voegt " 4 " toe met data-kind="out"', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT 2+2';
    submit(form);
    expect(output.children.length).toBe(1);
    const child = output.children[0] as HTMLElement;
    expect(child.textContent).toBe(' 4 ');
    expect(child.dataset.kind).toBe('out');
    expect(child.classList.contains('line')).toBe(true);
  });

  it('AC-001.3: PRINT "HELLO" voegt "HELLO" toe met data-kind="out"', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT "HELLO"';
    submit(form);
    expect(output.children.length).toBe(1);
    const child = output.children[0] as HTMLElement;
    expect(child.textContent).toBe('HELLO');
    expect(child.dataset.kind).toBe('out');
  });

  it('AC-001.11: PRRINT 2+2 voegt "Syntax error" toe met data-kind="err"', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRRINT 2+2';
    submit(form);
    expect(output.children.length).toBe(1);
    const child = output.children[0] as HTMLElement;
    expect(child.textContent).toBe('Syntax error');
    expect(child.dataset.kind).toBe('err');
  });

  it('US-001 Edge case: lege submit voegt niets toe en klaart de invoer', () => {
    const { form, input, output } = setupDOM();
    input.value = '';
    submit(form);
    expect(output.children.length).toBe(0);
    expect(input.value).toBe('');
  });

  it('elke submit klaart de invoer en herstelt focus', () => {
    const { form, input } = setupDOM();
    input.value = 'PRINT 2+2';
    input.focus();
    submit(form);
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('twee opeenvolgende submits leveren twee rijen in volgorde (append-only)', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT 2+2';
    submit(form);
    input.value = 'PRINT "HELLO"';
    submit(form);
    expect(output.children.length).toBe(2);
    expect(output.children[0]?.textContent).toBe(' 4 ');
    expect(output.children[1]?.textContent).toBe('HELLO');
    expect((output.children[0] as HTMLElement).dataset.kind).toBe('out');
    expect((output.children[1] as HTMLElement).dataset.kind).toBe('out');
  });
});
