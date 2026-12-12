import { beforeEach, describe, expect, it } from 'vitest';
import { ScreenState } from '../../src/screen/screen';

describe('ScreenState — event-signalen (slice 5b aanname 16)', () => {
  let screen: ScreenState;
  let events: Array<{ kind: string }>;

  beforeEach(() => {
    screen = new ScreenState();
    events = [];
    screen.onEvent((ev) => {
      events.push(ev);
    });
  });

  it('writeChar stuurt alleen "change"', () => {
    screen.writeChar(65);
    expect(events.map((e) => e.kind)).toEqual(['change']);
  });

  it('cls stuurt "reset" en "change"', () => {
    screen.cls();
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('reset');
    expect(kinds).toContain('change');
  });

  it('setScreen(1) stuurt "reset" en "change"', () => {
    screen.setScreen(1);
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('reset');
    expect(kinds).toContain('change');
  });

  it('locate(10, 5) stuurt "cursorJump" en "change"', () => {
    screen.locate(10, 5);
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('cursorJump');
    expect(kinds).toContain('change');
  });

  it('scroll (via writeChar op laatste rij) stuurt "scroll" en "change"', () => {
    screen.locate(1, 24);
    events.length = 0;
    // Trigger scroll via LF op laatste rij.
    screen.writeChar(10);
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('scroll');
  });

  it('unsubscribe werkt', () => {
    const unsub = screen.onEvent(() => {
      events.push({ kind: 'extra' });
    });
    events.length = 0;
    screen.writeChar(65);
    expect(events.filter((e) => e.kind === 'extra').length).toBe(1);
    unsub();
    screen.writeChar(66);
    expect(events.filter((e) => e.kind === 'extra').length).toBe(1);
  });
});

describe('ScreenState — setCursorUnchecked (slice 5b aanname 16)', () => {
  let screen: ScreenState;

  beforeEach(() => {
    screen = new ScreenState();
  });

  it('zet cursor binnen bereik zonder throw', () => {
    screen.setCursorUnchecked(10, 5);
    expect(screen.cursor).toEqual({ col: 10, row: 5 });
  });

  it('clampt col onder 1 naar 1', () => {
    screen.setCursorUnchecked(0, 5);
    expect(screen.cursor.col).toBe(1);
  });

  it('clampt col boven maxCol naar maxCol (SCREEN 0 = 40)', () => {
    screen.setCursorUnchecked(99, 5);
    expect(screen.cursor.col).toBe(40);
  });

  it('clampt row onder 1 naar 1', () => {
    screen.setCursorUnchecked(10, 0);
    expect(screen.cursor.row).toBe(1);
  });

  it('clampt row boven 24 naar 24', () => {
    screen.setCursorUnchecked(10, 99);
    expect(screen.cursor.row).toBe(24);
  });

  it('respecteert SCREEN 1 maxCol=32', () => {
    screen.setScreen(1);
    screen.setCursorUnchecked(99, 5);
    expect(screen.cursor.col).toBe(32);
  });

  it('stuurt "change"-event maar géén "cursorJump" (want publieke input-side move)', () => {
    const events: string[] = [];
    screen.onEvent((ev) => events.push(ev.kind));
    screen.setCursorUnchecked(10, 5);
    expect(events).toContain('change');
    expect(events).not.toContain('cursorJump');
  });
});
