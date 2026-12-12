import { describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';

// Code-review slice 5a: CLS/LOCATE/COLOR/SCREEN op een runtime zonder
// gekoppelde ScreenApi is een wiring-bug, geen MSX-Syntax error.
describe('runtime — CLS/LOCATE/COLOR/SCREEN zonder gekoppeld screen', () => {
  it('CLS → gooit internal Error, niet MsxError "Syntax error"', () => {
    const rt = createRuntime();
    expect(() => rt.run('CLS')).toThrowError(/no ScreenApi bound/);
  });

  it('LOCATE 1, 1 → internal Error', () => {
    const rt = createRuntime();
    expect(() => rt.run('LOCATE 1, 1')).toThrowError(/no ScreenApi bound/);
  });

  it('COLOR 15, 4 → internal Error', () => {
    const rt = createRuntime();
    expect(() => rt.run('COLOR 15, 4')).toThrowError(/no ScreenApi bound/);
  });

  it('SCREEN 1 → internal Error', () => {
    const rt = createRuntime();
    expect(() => rt.run('SCREEN 1')).toThrowError(/no ScreenApi bound/);
  });
});
