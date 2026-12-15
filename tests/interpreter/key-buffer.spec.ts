// KeyBuffer — slice 8 BR-28.
// 1-char buffer: push overschrijft; pop leegt; lege buffer → "".

import { describe, expect, it } from 'vitest';
import { KeyBuffer } from '../../src/interpreter/key-buffer';

describe('KeyBuffer (BR-28)', () => {
  it('lege buffer → pop() geeft ""', () => {
    const kb = new KeyBuffer();
    expect(kb.pop()).toBe('');
  });

  it('push(X) + pop() → "X"; daarna leeg', () => {
    const kb = new KeyBuffer();
    kb.push('X');
    expect(kb.pop()).toBe('X');
    expect(kb.pop()).toBe('');
  });

  it('push(X) push(Y) + pop() → "Y" (Y overschrijft X; 1-char buffer)', () => {
    const kb = new KeyBuffer();
    kb.push('X');
    kb.push('Y');
    expect(kb.pop()).toBe('Y');
    expect(kb.pop()).toBe('');
  });

  it('push negeert multi-char strings', () => {
    const kb = new KeyBuffer();
    kb.push('ab');
    expect(kb.pop()).toBe('');
  });

  it('push negeert lege string', () => {
    const kb = new KeyBuffer();
    kb.push('');
    expect(kb.pop()).toBe('');
  });
});
