// Terminal mount (slice 5b). Afgeslankt: geen <form>/<input> meer, geen
// submit-handler. Input-reader is enige owner van keydown/paste/mode/commit.

import { type Runtime, createRuntime } from '../interpreter/runtime';
import { makeRenderer } from '../screen/renderer';
import { ScreenState } from '../screen/screen';
import type { DebugPanel } from './debug-panel';
import { makeGridInputController } from './input';
import { type InputReader, makeInputReader } from './input-reader';
import { type StopButton, mountStopButton } from './stop-button';

export interface TerminalOptions {
  runtime?: Runtime;
  debugPanel?: DebugPanel | null;
  stopButton?: StopButton | null;
  stepsPerYield?: number;
  screen?: ScreenState;
  /** Bij false slaat input-reader de boot-regel over (voor tests). */
  emitBootLine?: boolean;
}

export interface Terminal {
  readonly screen: ScreenState;
  readonly runtime: Runtime;
  readonly reader: InputReader;
  /** Forceer synchrone renderer-flush (voor tests). */
  flush(): void;
}

export function mountTerminal(doc: Document, options: TerminalOptions = {}): Terminal {
  const screenEl = doc.getElementById('screen');
  if (!screenEl) {
    throw new Error('mountTerminal: #screen element not found');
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

  let stopButton: StopButton | null = null;

  const reader = makeInputReader({
    screen,
    runtime,
    emitBootLine: options.emitBootLine ?? true,
    onRunChange: (running) => {
      screenEl.dataset.run = running ? '1' : '0';
      if (running) stopButton?.show();
      else stopButton?.hide();
    },
    ...(debugPanel
      ? {
          onReplCommit: (source, trace) => {
            debugPanel.update({
              source,
              tokens: trace.tokens,
              ast: trace.ast,
              result: trace.result,
              variables: runtime.variables.snapshot(),
            });
          },
        }
      : {}),
  });

  runtime.setInputController(makeGridInputController({ screen, reader }));

  stopButton =
    options.stopButton !== undefined
      ? options.stopButton
      : mountStopButton(doc, {
          onStop: () => {
            // Delegeer abort naar reader (één abort-pad voor Esc + click).
            reader.abort();
          },
        });
  stopButton?.hide();

  reader.start();

  return {
    screen,
    runtime,
    reader,
    flush: () => renderer.flush(),
  };
}
