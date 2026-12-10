import {
  type InputController,
  type InputRequest,
  type InputValues,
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
    request({ vars, signal }: InputRequest): Promise<InputValues> {
      return new Promise<InputValues>((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        promptInput.disabled = false;
        promptInput.value = '';
        promptInput.focus();

        const cleanup = (): void => {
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
          const raw = promptInput.value;
          // Echo de ingetypte tekst in de output, zodat het als één regel
          // gelezen wordt na de prompt.
          appendInline(doc, output, raw);
          promptInput.value = '';
          const parsed = parseInputLine(raw, vars);
          if (parsed === null) {
            // ?Redo from start — de runtime print het bericht; we vragen
            // gewoon opnieuw om invoer via een nieuwe request-call.
            cleanup();
            resolve({ __redo: 1 } as unknown as InputValues);
            return;
          }
          cleanup();
          resolve(parsed);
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
