import { describe, expect, it, vi } from 'vitest';
import { illegalFunctionCall } from '../../src/interpreter/errors';
import { SpriteState } from '../../src/screen/sprite-state';

describe('SpriteState', () => {
  describe('setPattern', () => {
    it('accepteert 0-byte string (pattern gewist)', () => {
      const s = new SpriteState();
      s.setPattern(0, new Uint8Array(0));
      expect(s.getPattern(0).length).toBe(0);
    });

    it('accepteert 8-byte string (8×8)', () => {
      const s = new SpriteState();
      const bytes = new Uint8Array([0xff, 0x81, 0x81, 0x81, 0x81, 0x81, 0x81, 0xff]);
      s.setPattern(0, bytes);
      expect(s.getPattern(0)).toEqual(bytes);
    });

    it('accepteert 32-byte string (16×16)', () => {
      const s = new SpriteState();
      const bytes = new Uint8Array(32).fill(0xff);
      s.setPattern(0, bytes);
      expect(s.getPattern(0).length).toBe(32);
    });

    it('weigert 7-byte string met Illegal function call (BR-29)', () => {
      const s = new SpriteState();
      expect(() => s.setPattern(0, new Uint8Array(7))).toThrow(illegalFunctionCall().message);
    });

    it('weigert pattern-index buiten [0,15]', () => {
      const s = new SpriteState();
      expect(() => s.setPattern(16, new Uint8Array(8))).toThrow(illegalFunctionCall().message);
      expect(() => s.setPattern(-1, new Uint8Array(8))).toThrow(illegalFunctionCall().message);
    });
  });

  describe('put', () => {
    it('zet sprite-slot', () => {
      const s = new SpriteState();
      s.put(0, 100, 50, 15, 3);
      expect(s.getSlot(0)).toEqual({ x: 100, y: 50, c: 15, p: 3 });
    });

    it('verplaatst dezelfde sprite bij tweede put (AC-015.4)', () => {
      const s = new SpriteState();
      s.put(0, 50, 50, 15, 0);
      s.put(0, 150, 50, 15, 0);
      expect(s.getSlot(0)).toEqual({ x: 150, y: 50, c: 15, p: 0 });
    });

    it('floor floats via INT()', () => {
      const s = new SpriteState();
      s.put(0, 10.7, 20.3, 15, 0);
      expect(s.getSlot(0)).toEqual({ x: 10, y: 20, c: 15, p: 0 });
    });

    it('weigert slot-index buiten [0,15] (AC-015.7)', () => {
      const s = new SpriteState();
      expect(() => s.put(16, 0, 0, 15, 0)).toThrow(illegalFunctionCall().message);
    });

    it('weigert kleur buiten [0,15]', () => {
      const s = new SpriteState();
      expect(() => s.put(0, 0, 0, 16, 0)).toThrow(illegalFunctionCall().message);
      expect(() => s.put(0, 0, 0, -1, 0)).toThrow(illegalFunctionCall().message);
    });

    it('weigert pattern-index buiten [0,15]', () => {
      const s = new SpriteState();
      expect(() => s.put(0, 0, 0, 15, 16)).toThrow(illegalFunctionCall().message);
    });
  });

  describe('clear', () => {
    it('reset alle slots en alle patterns (AC-015.11, AC-015.11b)', () => {
      const s = new SpriteState();
      s.setPattern(0, new Uint8Array(8).fill(0xff));
      s.put(0, 100, 100, 15, 0);
      s.clear();
      expect(s.getPattern(0).length).toBe(0);
      expect(s.getSlot(0)).toEqual({ x: 0, y: 0, c: 0, p: 0 });
    });
  });

  describe('subscribe', () => {
    it('notifiëert bij setPattern en put', () => {
      const s = new SpriteState();
      const cb = vi.fn();
      const unsub = s.subscribe(cb);
      s.setPattern(0, new Uint8Array(8));
      s.put(0, 10, 10, 15, 0);
      expect(cb).toHaveBeenCalledTimes(2);
      unsub();
      s.put(1, 20, 20, 15, 0);
      expect(cb).toHaveBeenCalledTimes(2);
    });
  });
});
