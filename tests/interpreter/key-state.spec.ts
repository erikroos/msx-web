import { describe, expect, it } from 'vitest';
import { KeyState } from '../../src/interpreter/key-state';

function held(...keys: string[]): KeyState {
  const s = new KeyState();
  for (const k of keys) s.press(k);
  return s;
}

const UP = 'ArrowUp';
const DOWN = 'ArrowDown';
const LEFT = 'ArrowLeft';
const RIGHT = 'ArrowRight';

describe('KeyState (BR-32)', () => {
  it('AC-016.2: één pijl', () => {
    expect(held(UP).stick()).toBe(1);
    expect(held(RIGHT).stick()).toBe(3);
    expect(held(DOWN).stick()).toBe(5);
    expect(held(LEFT).stick()).toBe(7);
  });
  it('AC-016.3: twee pijlen', () => {
    expect(held(UP, RIGHT).stick()).toBe(2);
    expect(held(RIGHT, DOWN).stick()).toBe(4);
    expect(held(DOWN, LEFT).stick()).toBe(6);
    expect(held(LEFT, UP).stick()).toBe(8);
  });
  it('AC-016.4: tegengestelde pijlen heffen elkaar per as op', () => {
    expect(held(LEFT, RIGHT).stick()).toBe(0);
    expect(held(UP, DOWN).stick()).toBe(0);
    expect(held(LEFT, RIGHT, UP).stick()).toBe(1);
  });
  it('spatie, loslaten en wissen', () => {
    const s = held(' ', UP);
    expect(s.strig()).toBe(-1);
    s.release(' ');
    expect(s.strig()).toBe(0);
    s.clear();
    expect(s.stick()).toBe(0);
  });
});
