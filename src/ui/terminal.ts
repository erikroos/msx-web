import { type Runtime, createRuntime } from '../interpreter/runtime';
import type { DebugPanel } from './debug-panel';
import { makeDomInputController } from './input';
import { type StopButton, mountStopButton } from './stop-button';

export interface TerminalOptions {
  runtime?: Runtime;
  debugPanel?: DebugPanel | null;
  stopButton?: StopButton | null;
  stepsPerYield?: number;
}

export function mountTerminal(doc: Document, options: TerminalOptions = {}): void {
  const form = doc.getElementById('prompt') as HTMLFormElement | null;
  const input = doc.getElementById('cmd') as HTMLInputElement | null;
  const output = doc.getElementById('output');

  if (!form || !input || !output) {
    throw new Error('mountTerminal: required DOM elements not found');
  }

  const runtime = options.runtime ?? createRuntime();
  const debugPanel = options.debugPanel ?? null;

  const appendLine = (text: string, kind: 'out' | 'err', continuation = false): void => {
    if (continuation) {
      const last = output.lastElementChild as HTMLElement | null;
      if (last !== null && last.dataset.kind === kind) {
        last.textContent = (last.textContent ?? '') + text;
        return;
      }
    }
    const row = doc.createElement('div');
    row.className = 'line';
    row.dataset.kind = kind;
    row.textContent = text;
    if (continuation) row.dataset.continuation = 'true';
    output.appendChild(row);
  };

  // Callback-pad voor async RUN + multi-statement direct-mode output.
  runtime.onOutput(appendLine);

  // INPUT-controller bindt hetzelfde prompt-input element.
  runtime.setInputController(
    makeDomInputController({ doc, output: output as HTMLElement, promptInput: input }),
  );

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
    // Tijdens INPUT-wacht hoort de REPL geen BASIC-regel te parseren; de
    // ui/input.ts-keydown-listener handelt de Enter af. Zie zijn dataset-flag.
    if (input.dataset.msxInputMode === '1') return;
    const line = input.value;
    input.value = '';
    // BR-20: elke REPL-invoer wordt geëchood als `<prompt-prefix><tekst>`.
    const promptPrefix = form.dataset.prompt ?? '>';
    appendLine(`${promptPrefix}${line === '' ? '' : ` ${line}`}`, 'out');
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
        appendLine(result.text, result.kind);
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
}
