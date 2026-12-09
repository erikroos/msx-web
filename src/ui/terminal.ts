import { type Runtime, createRuntime } from '../interpreter/runtime';
import type { DebugPanel } from './debug-panel';

export interface TerminalOptions {
  runtime?: Runtime;
  debugPanel?: DebugPanel | null;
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

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      const line = input.value;
      const { result, trace } = runtime.runWithTrace(line);

      if (result !== null) {
        const row = doc.createElement('div');
        row.className = 'line';
        row.dataset.kind = result.kind;
        row.textContent = result.text;
        output.appendChild(row);
      }

      if (debugPanel) {
        debugPanel.update({
          ...trace,
          variables: runtime.variables.snapshot(),
        });
      }
    } finally {
      input.value = '';
      input.focus();
    }
  });
}
