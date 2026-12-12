import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');

function parse(src: string): Document {
  return new DOMParser().parseFromString(src, 'text/html');
}

describe('index.html DOM-contract (slice-doc §DOM-contract)', () => {
  it('#screen heeft role="log", aria-live="polite" en aria-label="MSX-scherm"', () => {
    const doc = parse(html);
    const screen = doc.getElementById('screen');
    expect(screen).not.toBeNull();
    expect(screen?.getAttribute('role')).toBe('log');
    expect(screen?.getAttribute('aria-live')).toBe('polite');
    expect(screen?.getAttribute('aria-label')).toBe('MSX-scherm');
  });

  it('#cmd heeft aria-label="BASIC-invoer"', () => {
    const doc = parse(html);
    const input = doc.getElementById('cmd');
    expect(input).not.toBeNull();
    expect(input?.getAttribute('aria-label')).toBe('BASIC-invoer');
  });

  it('#prompt-formulier bevat #cmd als enige input', () => {
    const doc = parse(html);
    const form = doc.getElementById('prompt') as HTMLFormElement | null;
    expect(form).not.toBeNull();
    const inputs = form?.querySelectorAll('input');
    expect(inputs?.length).toBe(1);
    expect(inputs?.[0]?.id).toBe('cmd');
  });
});
