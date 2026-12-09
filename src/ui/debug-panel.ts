import type { RunTrace } from '../interpreter/runtime';

export interface DebugPanel {
  update(trace: RunTrace & { variables: Record<string, number | string> }): void;
}

export function mountDebugPanel(doc: Document, params: URLSearchParams): DebugPanel | null {
  if (params.get('debug') !== '1') return null;

  const details = doc.createElement('details');
  details.id = 'debug-panel';
  details.open = true;

  const summary = doc.createElement('summary');
  summary.textContent = 'Debug panel (?debug=1)';
  details.appendChild(summary);

  const source = doc.createElement('pre');
  source.dataset.field = 'source';
  const tokens = doc.createElement('pre');
  tokens.dataset.field = 'tokens';
  const ast = doc.createElement('pre');
  ast.dataset.field = 'ast';
  const result = doc.createElement('pre');
  result.dataset.field = 'result';
  const vars = doc.createElement('pre');
  vars.dataset.field = 'variables';

  for (const [label, el] of [
    ['source', source],
    ['tokens', tokens],
    ['ast', ast],
    ['result', result],
    ['variables', vars],
  ] as const) {
    const wrap = doc.createElement('div');
    const heading = doc.createElement('strong');
    heading.textContent = `${label}: `;
    wrap.appendChild(heading);
    wrap.appendChild(el);
    details.appendChild(wrap);
  }

  doc.body.appendChild(details);

  return {
    update(trace) {
      source.textContent = trace.source;
      tokens.textContent = JSON.stringify(trace.tokens, null, 2);
      ast.textContent = JSON.stringify(trace.ast, null, 2);
      result.textContent = JSON.stringify(trace.result, null, 2);
      vars.textContent = JSON.stringify(trace.variables, null, 2);
    },
  };
}
