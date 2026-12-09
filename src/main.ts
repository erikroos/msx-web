import { createRuntime } from './interpreter/runtime';
import './style.css';
import { mountDebugPanel } from './ui/debug-panel';
import { mountTerminal } from './ui/terminal';

const params = new URLSearchParams(window.location.search);
const stepsParam = params.get('steps');
const stepsPerYield =
  stepsParam !== null && Number.isFinite(Number(stepsParam)) ? Number(stepsParam) : undefined;

const runtime = createRuntime();
const debugPanel = mountDebugPanel(document, params);
const opts: Parameters<typeof mountTerminal>[1] = { runtime, debugPanel };
if (stepsPerYield !== undefined) opts.stepsPerYield = stepsPerYield;
mountTerminal(document, opts);
