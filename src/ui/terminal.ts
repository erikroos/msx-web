import { type Runtime, createRuntime } from '../interpreter/runtime';
import { makeRenderer } from '../screen/renderer';
import { ScreenState } from '../screen/screen';
import type { DebugPanel } from './debug-panel';
import { makeDomInputController } from './input';
import { type StopButton, mountStopButton } from './stop-button';

export interface TerminalOptions {
  runtime?: Runtime;
  debugPanel?: DebugPanel | null;
  stopButton?: StopButton | null;
  stepsPerYield?: number;
  screen?: ScreenState;
}

export interface Terminal {
  readonly screen: ScreenState;
  readonly runtime: Runtime;
  /** Forceer synchrone renderer-flush (voor tests). */
  flush(): void;
}

export function mountTerminal(doc: Document, options: TerminalOptions = {}): Terminal {
  const form = doc.getElementById('prompt') as HTMLFormElement | null;
  const input = doc.getElementById('cmd') as HTMLInputElement | null;
  const screenEl = doc.getElementById('screen');

  if (!form || !input || !screenEl) {
    throw new Error('mountTerminal: required DOM elements not found');
  }

  const runtime = options.runtime ?? createRuntime();
  const screen = options.screen ?? new ScreenState();
  const debugPanel = options.debugPanel ?? null;

  const renderer = makeRenderer(screen, doc);
  renderer.mount(screenEl);

  runtime.setScreenApi(screen);

  // Runtime emit → screen (character-stream). CRLF bij einde regel tenzij
  // continuation=true (trailing `;`/`,` in PRINT; INPUT-prompt).
  runtime.onOutput((text, _kind, continuation) => {
    screen.writeString(text);
    if (!continuation) screen.writeString('\r\n');
  });

  runtime.setInputController(makeDomInputController({ screen, promptInput: input }));

  let currentCtrl: AbortController | null = null;
  const stopButton =
    options.stopButton !== undefined
      ? options.stopButton
      : mountStopButton(doc, {
          onStop: () => currentCtrl?.abort(),
        });
  stopButton?.hide();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.dataset.msxInputMode === '1') return;
    const line = input.value;
    input.value = '';
    // BR-20: elke REPL-invoer wordt geëchood in het grid als één regel.
    const promptPrefix = form.dataset.prompt ?? '>';
    const echo = `${promptPrefix}${line === '' ? '' : ` ${line}`}`;
    screen.writeString(echo);
    screen.writeString('\r\n');

    const { result, trace } = runtime.runWithTrace(line);

    if (result !== null) {
      if (result.kind === 'async') {
        const ctrl = new AbortController();
        currentCtrl = ctrl;
        input.disabled = true;
        stopButton?.show();
        const schedOpts = options.stepsPerYield
          ? { stepsPerYield: options.stepsPerYield }
          : undefined;
        void runtime.runProgram(ctrl.signal, schedOpts).finally(() => {
          stopButton?.hide();
          input.disabled = false;
          input.focus();
          currentCtrl = null;
        });
      } else {
        // Direct-mode result (bv. error of niet-async out): schrijf naar scherm.
        screen.writeString(result.text);
        if (result.kind !== 'out' || !result.continuation) screen.writeString('\r\n');
      }
    }

    if (debugPanel) {
      debugPanel.update({
        ...trace,
        variables: runtime.variables.snapshot(),
      });
    }
    input.focus();
  });

  return {
    screen,
    runtime,
    flush: () => renderer.flush(),
  };
}
