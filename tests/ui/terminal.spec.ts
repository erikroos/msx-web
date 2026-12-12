import { beforeEach, describe, expect, it } from 'vitest';
import type { ScreenState } from '../../src/screen/screen';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';

function setupDOM(): {
  form: HTMLFormElement;
  input: HTMLInputElement;
} {
  document.body.innerHTML = `
    <main id="app">
      <div id="screen" role="log" aria-live="polite" aria-label="MSX-scherm"></div>
      <form id="prompt" data-prompt=">">
        <input id="cmd" type="text" />
      </form>
    </main>
  `;
  return {
    form: document.getElementById('prompt') as HTMLFormElement,
    input: document.getElementById('cmd') as HTMLInputElement,
  };
}

function submit(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

/** Haal de tekst van rij r (0-based) uit het screen; trim trailing spaties. */
function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

describe('terminal (DOM-integration, slice 5a: output via grid)', () => {
  let term: Terminal;
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it("AC-001.1: PRINT 2+2 echo't invoer en output in opeenvolgende rijen", () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = 'PRINT 2+2';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('> PRINT 2+2');
    expect(rowText(term.screen, 1)).toBe(' 4');
  });

  it('AC-001.3: PRINT "HELLO" echo + output', () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = 'PRINT "HELLO"';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('> PRINT "HELLO"');
    expect(rowText(term.screen, 1)).toBe('HELLO');
  });

  it('AC-001.11: PRRINT 2+2 echo + Syntax error', () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = 'PRRINT 2+2';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('> PRRINT 2+2');
    expect(rowText(term.screen, 1)).toBe('Syntax error');
  });

  it("BR-20: lege submit echo't prompt-prefix alleen", () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = '';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('>');
    expect(input.value).toBe('');
  });

  it('BR-20: programma-regel (10 REM hallo) blijft zichtbaar als echo', () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = '10 REM hallo';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('> 10 REM hallo');
  });

  it('elke submit klaart de invoer en herstelt focus', () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = 'PRINT 2+2';
    input.focus();
    submit(form);
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('twee opeenvolgende submits leveren echo + output in volgorde', () => {
    const { form, input } = setupDOM();
    term = mountTerminal(document);
    input.value = 'PRINT 2+2';
    submit(form);
    input.value = 'PRINT "HELLO"';
    submit(form);
    term.flush();
    expect(rowText(term.screen, 0)).toBe('> PRINT 2+2');
    expect(rowText(term.screen, 1)).toBe(' 4');
    expect(rowText(term.screen, 2)).toBe('> PRINT "HELLO"');
    expect(rowText(term.screen, 3)).toBe('HELLO');
  });
});
