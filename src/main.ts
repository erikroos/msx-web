import { createRuntime } from './interpreter/runtime';
import './style.css';
import { mountDebugPanel } from './ui/debug-panel';
import { mountTerminal } from './ui/terminal';

const runtime = createRuntime();
const debugPanel = mountDebugPanel(document, new URLSearchParams(window.location.search));
mountTerminal(document, { runtime, debugPanel });
