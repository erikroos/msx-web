import {
  type InputController,
  type InputRequest,
  type InputResult,
  parseInputLine,
} from '../interpreter/input-controller';

export interface DomInputOptions {
  doc: Document;
  output: HTMLElement;
  promptInput: HTMLInputElement;
  /** Zet INPUT-mode uit (bv. REPL-input weer accepteren). */
  onEnter?: () => void;
}

/**
 * Maakt een InputController die de bestaande REPL-input hergebruikt voor
 * INPUT-wacht. Gedrag per aanname 1/2/12/13 uit slice-doc:
 * - prompt verschijnt al via emitOutput door de runtime
 * - Enter commit de regel
 * - Backspace werkt binnen de input (browser-default binnen <input>)
 * - Abort: Promise rejectet via signal-listener
 */
export function makeDomInputController(options: DomInputOptions): InputController {
  const { doc, output, promptInput } = options;
  const form = promptInput.form;
  return {
    request({ prompt, vars, signal }: InputRequest): Promise<InputResult> {
      return new Promise<InputResult>((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        // INPUT-prompt visueel als REPL-prefix (aanname 2, slice-doc):
        // vervang `>` tijdelijk door de prompt via data-attribute.
        const prevPrompt = form?.dataset.prompt ?? '>';
        if (form) form.dataset.prompt = prompt;
        // INPUT-mode-flag: terminal.ts's submit-handler slaat zichzelf over.
        // Voorkomt dubbele verwerking van de Enter-toets (keydown-preventDefault
        // stopt in sommige browsers de implicit form submission niet betrouwbaar).
        promptInput.dataset.msxInputMode = '1';
        promptInput.disabled = false;
        promptInput.value = '';
        // Focus op volgende tick: Firefox-quirk met disabled→focus timing.
        setTimeout(() => promptInput.focus(), 0);

        const cleanup = (): void => {
          delete promptInput.dataset.msxInputMode;
          if (form) form.dataset.prompt = prevPrompt;
          promptInput.removeEventListener('keydown', onKey);
          signal.removeEventListener('abort', onAbort);
        };
        const onAbort = (): void => {
          cleanup();
          reject(abortError());
        };
        const onKey = (ev: KeyboardEvent): void => {
          if (ev.key !== 'Enter') return;
          ev.preventDefault();
          ev.stopPropagation();
          const raw = promptInput.value;
          promptInput.value = '';
          // Echo de volledige regel (prompt + input) als één output-regel.
          appendRow(doc, output, prompt + raw);
          const parsed = parseInputLine(raw, vars);
          cleanup();
          resolve(parsed === null ? { kind: 'redo' } : { kind: 'ok', values: parsed });
        };
        signal.addEventListener('abort', onAbort, { once: true });
        promptInput.addEventListener('keydown', onKey);
      });
    },
  };
}

function appendRow(doc: Document, output: HTMLElement, text: string): void {
  const row = doc.createElement('div');
  row.className = 'line';
  row.dataset.kind = 'out';
  row.textContent = text;
  output.appendChild(row);
}

function abortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('aborted', 'AbortError');
  }
  const e = new Error('aborted');
  e.name = 'AbortError';
  return e;
}
