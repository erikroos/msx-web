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
  return {
    request({ vars, signal }: InputRequest): Promise<InputResult> {
      return new Promise<InputResult>((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        // INPUT-mode-flag: terminal.ts leest dit om de REPL-submit-handler
        // over te slaan. Voorkomt dubbele verwerking van de Enter-toets
        // (keydown-preventDefault stopt in sommige browsers de implicit
        // form submission niet betrouwbaar — met name Firefox).
        promptInput.dataset.msxInputMode = '1';
        promptInput.disabled = false;
        promptInput.value = '';
        // Focus op volgende tick: in Firefox werkt .focus() direct na het
        // weghalen van disabled niet altijd (bekende quirk).
        setTimeout(() => promptInput.focus(), 0);

        const cleanup = (): void => {
          delete promptInput.dataset.msxInputMode;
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
          appendInline(doc, output, raw);
          promptInput.value = '';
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

function appendInline(doc: Document, output: HTMLElement, text: string): void {
  const last = output.lastElementChild as HTMLElement | null;
  if (last !== null && last.dataset.kind === 'out') {
    last.textContent = (last.textContent ?? '') + text;
    return;
  }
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
