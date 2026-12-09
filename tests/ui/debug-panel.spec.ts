import { beforeEach, describe, expect, it } from 'vitest';
import { mountDebugPanel } from '../../src/ui/debug-panel';

describe('debug panel', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('wordt niet gemonteerd zonder debug=1', () => {
    mountDebugPanel(document, new URLSearchParams(''));
    expect(document.querySelector('#debug-panel')).toBeNull();
  });

  it('wordt niet gemonteerd met debug=0', () => {
    mountDebugPanel(document, new URLSearchParams('?debug=0'));
    expect(document.querySelector('#debug-panel')).toBeNull();
  });

  it('wordt gemonteerd met debug=1', () => {
    mountDebugPanel(document, new URLSearchParams('?debug=1'));
    const panel = document.querySelector('#debug-panel');
    expect(panel).not.toBeNull();
    expect(panel?.tagName.toLowerCase()).toBe('details');
  });

  it('update() toont source, tokens, ast, result en variables', () => {
    const panel = mountDebugPanel(document, new URLSearchParams('?debug=1'));
    expect(panel).not.toBeNull();
    panel?.update({
      source: 'PRINT 2+2',
      tokens: [{ kind: 'KW', name: 'PRINT' }],
      ast: { kind: 'DirectStmts', stmts: [{ kind: 'Print', expr: null }] },
      result: { kind: 'out', text: ' 4 ' },
      variables: { A: 10, N$: 'HI' },
    });
    const text = document.querySelector('#debug-panel')?.textContent ?? '';
    expect(text).toContain('PRINT 2+2');
    expect(text).toContain('PRINT');
    expect(text).toContain('out');
    expect(text).toContain('A');
    expect(text).toContain('10');
    expect(text).toContain('N$');
    expect(text).toContain('HI');
  });
});
