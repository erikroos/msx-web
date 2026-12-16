import { KeyBuffer } from './interpreter/key-buffer';
import { createRuntime } from './interpreter/runtime';
import { BitmapState } from './screen/bitmap-state';
import { ScreenState } from './screen/screen';
import { makeScreenRenderer } from './screen/screen-renderer';
import { SpriteState } from './screen/sprite-state';
import { CompositeTapeStore } from './storage/composite-tape-store';
import { BuiltinExamplesSource } from './storage/examples-source';
import { LocalStorageLastProgramNameStore } from './storage/last-program-name';
import { LocalStorageTapeStore } from './storage/tape-store';
import './style.css';
import { mountDebugPanel } from './ui/debug-panel';
import { mountLibraryPanel } from './ui/library-panel';
import { mountTerminal } from './ui/terminal';

const params = new URLSearchParams(window.location.search);
const stepsParam = params.get('steps');
const stepsPerYield =
  stepsParam !== null && Number.isFinite(Number(stepsParam)) ? Number(stepsParam) : undefined;

// Shared stores: één TapeStore + één LastProgramNameStore voor runtime én paneel,
// zodat SAVE in de REPL het paneel live refresht (ADR-0009).
const examples = new BuiltinExamplesSource();
const tapeStore = new CompositeTapeStore(new LocalStorageTapeStore(), examples);
const lastProgramNameStore = new LocalStorageLastProgramNameStore();
const runtime = createRuntime({ tapeStore, lastProgramNameStore });

// Slice 8: bitmap-laag voor SCREEN 2 + key-buffer voor INKEY$.
// Slice 9: sprite-laag voor PUT SPRITE / SPRITE$.
const bitmap = new BitmapState();
const sprites = new SpriteState();
const screen = new ScreenState(bitmap, sprites);
const keyBuffer = new KeyBuffer();
runtime.setKeyBuffer(keyBuffer);

// Window-keydown push naar key-buffer, alleen tijdens RUN (data-run="1").
// Input-reader behandelt REPL-input met eigen preventDefault; tijdens RUN
// laat hij printable keys los, dan vangen wij die hier voor INKEY$.
window.addEventListener('keydown', (ev) => {
  const screenEl = document.getElementById('screen');
  if (!screenEl || screenEl.dataset.run !== '1') return;
  if (ev.key.length !== 1) return;
  keyBuffer.push(ev.key);
});

const debugPanel = mountDebugPanel(document, params);
const opts: Parameters<typeof mountTerminal>[1] = { runtime, debugPanel, screen };
if (stepsPerYield !== undefined) opts.stepsPerYield = stepsPerYield;
const terminal = mountTerminal(document, opts);

// Screen-renderer: mount op canvas, subscribe op BitmapState + SpriteState.
const canvas = document.getElementById('screen-bitmap') as HTMLCanvasElement | null;
if (canvas) {
  const screenRenderer = makeScreenRenderer(bitmap, sprites, document);
  screenRenderer.mount(canvas);
}
mountLibraryPanel(document, {
  tapeStore,
  reader: terminal.reader,
  program: runtime.program,
  lastProgramNameStore,
  examples,
});
