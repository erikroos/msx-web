// GridInputController (slice 5b) — dunne wrapper rondom input-reader.
// Owner van mode-state + commit-pad is de input-reader; deze controller
// delegeert alleen.

import {
  type InputController,
  type InputRequest,
  type InputResult,
  parseInputLine,
} from '../interpreter/input-controller';
import type { ScreenState } from '../screen/screen';
import type { InputReader } from './input-reader';

export interface GridInputOptions {
  screen: ScreenState;
  reader: InputReader;
}

export function makeGridInputController(options: GridInputOptions): InputController {
  const { screen, reader } = options;
  return {
    request({ prompt, vars, signal }: InputRequest): Promise<InputResult> {
      return new Promise<InputResult>((resolve, reject) => {
        if (signal.aborted) {
          reject(abortError());
          return;
        }

        // Na INPUT terug naar de modus van ervoor: tijdens RUN negeert de
        // reader weer alle toetsen behalve Esc (AC-004.8).
        const previousMode = reader.getMode();

        const begin = (): void => {
          screen.writeString(prompt);
          reader.setInputStart();
          reader.setMode('input');
          reader.setOnInputCommit(({ line }) => {
            const parsed = parseInputLine(line, vars);
            if (parsed === null) {
              screen.writeString(`?Redo from start\r\n${prompt}`);
              reader.setInputStart();
              // Blijf in 'input'-mode.
              return;
            }
            cleanup();
            resolve({ kind: 'ok', values: parsed });
          });
        };

        const cleanup = (): void => {
          reader.setOnInputCommit(null);
          reader.setMode(previousMode);
          signal.removeEventListener('abort', onAbort);
        };

        const onAbort = (): void => {
          cleanup();
          reject(abortError());
        };

        signal.addEventListener('abort', onAbort, { once: true });
        begin();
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
