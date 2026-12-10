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
      <form id="prompt" data-prompt=">">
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

  it('AC-001.1: PRINT 2+2 echo\'t de invoer en voegt " 4 " toe (BR-20)', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT 2+2';
    submit(form);
    expect(output.children.length).toBe(2);
    expect(output.children[0]?.textContent).toBe('> PRINT 2+2');
    expect((output.children[0] as HTMLElement).dataset.kind).toBe('out');
    const child = output.children[1] as HTMLElement;
    expect(child.textContent).toBe(' 4 ');
    expect(child.dataset.kind).toBe('out');
    expect(child.classList.contains('line')).toBe(true);
  });

  it('AC-001.3: PRINT "HELLO" echo\'t de invoer en voegt "HELLO" toe', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT "HELLO"';
    submit(form);
    expect(output.children.length).toBe(2);
    expect(output.children[0]?.textContent).toBe('> PRINT "HELLO"');
    const child = output.children[1] as HTMLElement;
    expect(child.textContent).toBe('HELLO');
    expect(child.dataset.kind).toBe('out');
  });

  it('AC-001.11: PRRINT 2+2 echo\'t de invoer en voegt "Syntax error" toe', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRRINT 2+2';
    submit(form);
    expect(output.children.length).toBe(2);
    expect(output.children[0]?.textContent).toBe('> PRRINT 2+2');
    const child = output.children[1] as HTMLElement;
    expect(child.textContent).toBe('Syntax error');
    expect(child.dataset.kind).toBe('err');
  });

  it("BR-20: lege submit echo't de prompt-prefix alleen", () => {
    const { form, input, output } = setupDOM();
    input.value = '';
    submit(form);
    expect(output.children.length).toBe(1);
    expect(output.children[0]?.textContent).toBe('>');
    expect(input.value).toBe('');
  });

  it('BR-20: programma-regel (10 REM hallo) blijft zichtbaar als echo', () => {
    const { form, input, output } = setupDOM();
    input.value = '10 REM hallo';
    submit(form);
    expect(output.children.length).toBe(1);
    expect(output.children[0]?.textContent).toBe('> 10 REM hallo');
    expect((output.children[0] as HTMLElement).dataset.kind).toBe('out');
  });

  it('elke submit klaart de invoer en herstelt focus', () => {
    const { form, input } = setupDOM();
    input.value = 'PRINT 2+2';
    input.focus();
    submit(form);
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('twee opeenvolgende submits leveren echo + output in volgorde', () => {
    const { form, input, output } = setupDOM();
    input.value = 'PRINT 2+2';
    submit(form);
    input.value = 'PRINT "HELLO"';
    submit(form);
    expect(output.children.length).toBe(4);
    expect(output.children[0]?.textContent).toBe('> PRINT 2+2');
    expect(output.children[1]?.textContent).toBe(' 4 ');
    expect(output.children[2]?.textContent).toBe('> PRINT "HELLO"');
    expect(output.children[3]?.textContent).toBe('HELLO');
  });
});
