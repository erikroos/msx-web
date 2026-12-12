import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');

function parse(src: string): Document {
  return new DOMParser().parseFromString(src, 'text/html');
}

describe('index.html DOM-contract (slice 5b)', () => {
  it('#screen heeft role="application" en aria-label="MSX-scherm" (geen aria-live)', () => {
    const doc = parse(html);
    const screen = doc.getElementById('screen');
    expect(screen).not.toBeNull();
    expect(screen?.getAttribute('role')).toBe('application');
    expect(screen?.getAttribute('aria-label')).toBe('MSX-scherm');
    expect(screen?.hasAttribute('aria-live')).toBe(false);
  });

  it('#screen heeft data-run="0" bij start', () => {
    const doc = parse(html);
    const screen = doc.getElementById('screen');
    expect(screen?.getAttribute('data-run')).toBe('0');
  });

  it('geen #prompt / #cmd meer (slice 5b verwijdert REPL-input-balk)', () => {
    const doc = parse(html);
    expect(doc.getElementById('prompt')).toBeNull();
    expect(doc.getElementById('cmd')).toBeNull();
  });

  it('<body> heeft tabindex="-1" (focus-model slice 5b aanname 13)', () => {
    const doc = parse(html);
    expect(doc.body.getAttribute('tabindex')).toBe('-1');
  });
});
