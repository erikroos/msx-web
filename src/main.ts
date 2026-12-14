import { createRuntime } from './interpreter/runtime';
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
const debugPanel = mountDebugPanel(document, params);
const opts: Parameters<typeof mountTerminal>[1] = { runtime, debugPanel };
if (stepsPerYield !== undefined) opts.stepsPerYield = stepsPerYield;
const terminal = mountTerminal(document, opts);
mountLibraryPanel(document, {
  tapeStore,
  reader: terminal.reader,
  program: runtime.program,
  lastProgramNameStore,
  examples,
});
