import {
  type InputController,
  type InputRequest,
  type InputResult,
  parseInputLine,
} from '../interpreter/input-controller';
import type { ScreenState } from '../screen/screen';

export interface DomInputOptions {
  screen: ScreenState;
  promptInput: HTMLInputElement;
}

/**
 * Maakt een InputController die het bestaande REPL-`<input>`-element
 * hergebruikt voor INPUT-wacht (slice 5a: `<input>` blijft; grid-cursor-input
 * komt in 5b). Bij commit wordt `prompt + raw` als één regel in het scherm
 * geschreven (character-stream → ScreenState).
 */
export function makeDomInputController(options: DomInputOptions): InputController {
  const { screen, promptInput } = options;
  const form = promptInput.form;
  return {
    request({ prompt, vars, signal }: InputRequest): Promise<InputResult> {
      return new Promise<InputResult>((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        // Prompt-prefix visueel wisselen (REPL-input-balk toont nu `? ` of `NAAM? `).
        const prevPrompt = form?.dataset.prompt ?? '>';
        if (form) form.dataset.prompt = prompt;
        // INPUT-mode-flag voor terminal.ts's submit-handler.
        promptInput.dataset.msxInputMode = '1';
        promptInput.disabled = false;
        promptInput.value = '';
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
          // Echo prompt + input in het grid als één regel.
          screen.writeString(prompt + raw);
          screen.writeString('\r\n');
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

function abortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('aborted', 'AbortError');
  }
  const e = new Error('aborted');
  e.name = 'AbortError';
  return e;
}
