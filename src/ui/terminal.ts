// Terminal mount (slice 5b). Afgeslankt: geen <form>/<input> meer, geen
// submit-handler. Input-reader is enige owner van keydown/paste/mode/commit.

import type { KeyBuffer } from '../interpreter/key-buffer';
import { KeyState } from '../interpreter/key-state';
import { type Runtime, createRuntime } from '../interpreter/runtime';
import { makeRenderer } from '../screen/renderer';
import { ScreenState } from '../screen/screen';
import { makeBeeper } from './beeper';
import type { DebugPanel } from './debug-panel';
import { makeGridInputController } from './input';
import { type InputReader, makeInputReader } from './input-reader';
import { mountKeyListeners } from './key-listeners';
import { type StopButton, mountStopButton } from './stop-button';

export interface TerminalOptions {
  runtime?: Runtime;
  debugPanel?: DebugPanel | null;
  stopButton?: StopButton | null;
  stepsPerYield?: number;
  screen?: ScreenState;
  /** Toetsbuffer voor INKEY$; zonder buffer geeft INKEY$ altijd "". */
  keyBuffer?: KeyBuffer;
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

  // Slice 8: renderer mount op #screen-text (sub-laag binnen #screen-wrapper).
  // Fallback naar #screen voor oude tests die alleen de wrapper opzetten.
  const screenTextEl = (doc.getElementById('screen-text') as HTMLElement | null) ?? screenEl;
  const renderer = makeRenderer(screen, doc);
  renderer.mount(screenTextEl);

  // Slice 8: spiegel screen.mode naar #screen[data-mode] zodat CSS de
  // SCREEN 2-bitmap-laag kan tonen/verbergen (ADR-0011).
  const syncScreenMode = (): void => {
    screenEl.dataset.mode = String(screen.mode);
  };
  syncScreenMode();
  screen.subscribe(syncScreenMode);

  runtime.setScreenApi(screen);

  // Runtime emit → screen (character-stream). CRLF bij einde regel tenzij
  // continuation=true (trailing `;`/`,` in PRINT; INPUT-prompt).
  runtime.onOutput((text, kind, continuation) => {
    // BR-7: een melding begint op een eigen regel, ook na `PRINT "A";`.
    if (kind === 'err' && screen.cursor.col !== 1) screen.writeString('\r\n');
    screen.writeString(text);
    if (!continuation) screen.writeString('\r\n');
  });

  let stopButton: StopButton | null = null;

  // Toetslisteners vóór de input-reader: die volgorde telt (BR-28).
  const keyState = new KeyState();
  runtime.setKeyState(keyState);
  // BEEP: browsers staan geluid pas toe na een toets of klik (ADR-0013).
  const beeper = makeBeeper();
  runtime.setSoundApi(beeper);
  window.addEventListener('keydown', beeper.unlock);
  window.addEventListener('click', beeper.unlock);
  if (options.keyBuffer) runtime.setKeyBuffer(options.keyBuffer);
  const unmountKeys = mountKeyListeners({
    screenEl,
    keyState,
    ...(options.keyBuffer ? { keyBuffer: options.keyBuffer } : {}),
  });

  const reader = makeInputReader({
    onDispose: () => {
      unmountKeys();
      window.removeEventListener('keydown', beeper.unlock);
      window.removeEventListener('click', beeper.unlock);
    },
    screen,
    runtime,
    emitBootLine: options.emitBootLine ?? true,
    onRunChange: (running) => {
      screenEl.dataset.run = running ? '1' : '0';
      // Een gefocuste knop zou op spatie reageren tijdens een spel.
      if (running && doc.activeElement?.tagName === 'BUTTON') {
        (doc.activeElement as HTMLElement).blur();
      }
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
