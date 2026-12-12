import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Runtime, createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { type InputReader, makeInputReader } from '../../src/ui/input-reader';

function key(k: string, extra: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
}

function dispatchKey(k: string, extra: KeyboardEventInit = {}): KeyboardEvent {
  const ev = key(k, extra);
  window.dispatchEvent(ev);
  return ev;
}

async function wait(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
}

function rowText(screen: ScreenState, r: number): string {
  const row = screen.grid[r];
  if (!row) return '';
  return row
    .map((c) => String.fromCharCode(c.char))
    .join('')
    .replace(/ +$/, '');
}

describe('input-reader — basis & printbaar', () => {
  let screen: ScreenState;
  let runtime: Runtime;
  let reader: InputReader;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    reader = makeInputReader({ screen, runtime });
    reader.start();
  });

  it('start() emit de boot-regel en zet cursor op (3, 4)', () => {
    expect(rowText(screen, 0)).toBe('MSX-web BASIC');
    expect(rowText(screen, 1)).toBe('');
    expect(rowText(screen, 2)).toBe('Ok');
    expect(rowText(screen, 3)).toBe('>');
    expect(screen.cursor).toEqual({ col: 3, row: 4 });
  });

  it('AC-012.2: printbare A → cel (3,4) krijgt A, cursor op (4,4)', () => {
    dispatchKey('A');
    expect(screen.grid[3]?.[2]?.char).toBe(65);
    expect(screen.cursor).toEqual({ col: 4, row: 4 });
  });

  it('shift+teken dispatcht gewoon via KeyboardEvent.key (hoofdletter)', () => {
    dispatchKey('X', { shiftKey: true });
    expect(screen.grid[3]?.[2]?.char).toBe(88);
  });

  it('meerdere tekens → cursor advanceert', () => {
    for (const c of 'HELLO') dispatchKey(c);
    expect(rowText(screen, 3)).toBe('> HELLO');
    expect(screen.cursor).toEqual({ col: 8, row: 4 });
  });
});

describe('input-reader — Enter (REPL-commit)', () => {
  let screen: ScreenState;
  let runtime: Runtime;
  let reader: InputReader;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    reader = makeInputReader({ screen, runtime });
    reader.start();
  });

  it('AC-012.3: PRINT 1 + Enter → " 1 " op rij 5, nieuwe prompt op rij 6, cursor (3,6)', () => {
    for (const c of 'PRINT 1') dispatchKey(c);
    dispatchKey('Enter');
    expect(rowText(screen, 4)).toBe(' 1');
    expect(rowText(screen, 5)).toBe('>');
    expect(screen.cursor).toEqual({ col: 3, row: 6 });
  });

  it('AC-012.10: Enter op lege regel → nieuwe prompt-regel, geen crash', () => {
    dispatchKey('Enter');
    expect(rowText(screen, 4)).toBe('>');
    expect(screen.cursor).toEqual({ col: 3, row: 5 });
  });

  it('Syntax error → "Syntax error" op output-regel', () => {
    for (const c of 'PRRINT 1') dispatchKey(c);
    dispatchKey('Enter');
    expect(rowText(screen, 4)).toBe('Syntax error');
  });

  it('programma-regel (10 REM test) → geen output, nieuwe prompt', () => {
    for (const c of '10 REM test') dispatchKey(c);
    dispatchKey('Enter');
    // Geen output; direct nieuwe prompt op rij 5.
    expect(rowText(screen, 4)).toBe('>');
  });
});

describe('input-reader — Backspace', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    makeInputReader({ screen, runtime }).start();
  });

  it('AC-012.4: typ ABC, Backspace → cel (5,4) spatie, cursor (5,4)', () => {
    for (const c of 'ABC') dispatchKey(c);
    dispatchKey('Backspace');
    expect(screen.grid[3]?.[4]?.char).toBe(32);
    expect(screen.cursor).toEqual({ col: 5, row: 4 });
  });

  it('AC-012.4: 3× Backspace → cellen 3-5 zijn spatie, cursor (3,4)', () => {
    for (const c of 'ABC') dispatchKey(c);
    dispatchKey('Backspace');
    dispatchKey('Backspace');
    dispatchKey('Backspace');
    expect(screen.grid[3]?.[2]?.char).toBe(32);
    expect(screen.grid[3]?.[3]?.char).toBe(32);
    expect(screen.grid[3]?.[4]?.char).toBe(32);
    expect(screen.cursor).toEqual({ col: 3, row: 4 });
  });

  it('AC-012.5: Backspace op inputStart → geen effect', () => {
    const cursorBefore = screen.cursor;
    dispatchKey('Backspace');
    expect(screen.cursor).toEqual(cursorBefore);
    // Prompt-teken (">") blijft intact.
    expect(screen.grid[3]?.[0]?.char).toBe(62);
  });
});

describe('input-reader — pijltjes + Home/End', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    makeInputReader({ screen, runtime }).start();
  });

  it('AC-012.6: HI + ← → cursor (4,4); nog ← → (3,4); nog ← → geen effect; → → (4,4)', () => {
    for (const c of 'HI') dispatchKey(c);
    expect(screen.cursor).toEqual({ col: 5, row: 4 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 4, row: 4 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 3, row: 4 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 3, row: 4 });
    dispatchKey('ArrowRight');
    expect(screen.cursor).toEqual({ col: 4, row: 4 });
  });

  it('AC-012.7: HELLO + Home → (3,4); End → (8,4)', () => {
    for (const c of 'HELLO') dispatchKey(c);
    expect(screen.cursor).toEqual({ col: 8, row: 4 });
    dispatchKey('Home');
    expect(screen.cursor).toEqual({ col: 3, row: 4 });
    dispatchKey('End');
    expect(screen.cursor).toEqual({ col: 8, row: 4 });
  });

  it('ArrowRight kan niet voorbij lineEnd', () => {
    dispatchKey('A');
    dispatchKey('ArrowLeft');
    dispatchKey('ArrowRight');
    dispatchKey('ArrowRight'); // 2e → geen effect
    expect(screen.cursor).toEqual({ col: 4, row: 4 });
  });
});

describe('input-reader — preventDefault & shortcut-bypass', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    makeInputReader({ screen, runtime }).start();
  });

  it('ArrowUp / ArrowDown / PageUp / PageDown → preventDefault, geen effect', () => {
    const prevCursor = screen.cursor;
    for (const k of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown']) {
      const ev = dispatchKey(k);
      expect(ev.defaultPrevented, `${k} should preventDefault`).toBe(true);
    }
    expect(screen.cursor).toEqual(prevCursor);
  });

  it('Tab → preventDefault, geen effect', () => {
    const ev = dispatchKey('Tab');
    expect(ev.defaultPrevented).toBe(true);
  });

  it('Ctrl+teken wordt niet door reader verwerkt (geen preventDefault)', () => {
    const ev = dispatchKey('r', { ctrlKey: true });
    expect(ev.defaultPrevented).toBe(false);
    // Geen 'r' in grid.
    expect(screen.grid[3]?.[2]?.char).toBe(32);
  });

  it('Cmd+teken (meta) wordt niet verwerkt', () => {
    const ev = dispatchKey('r', { metaKey: true });
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe('input-reader — state-machine (run/input modes)', () => {
  let screen: ScreenState;
  let runtime: Runtime;
  let reader: InputReader;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    reader = makeInputReader({ screen, runtime });
    reader.start();
  });

  it('setMode("run") → printbare toetsen genegeerd', () => {
    reader.setMode('run');
    dispatchKey('A');
    expect(screen.grid[3]?.[2]?.char).toBe(32);
  });

  it('setMode("run") → Esc triggert onStop-callback', () => {
    const onStop = vi.fn();
    reader.setOnStop(onStop);
    reader.setMode('run');
    dispatchKey('Escape');
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('setMode("run") daarna setMode("repl") → printbaar werkt weer', () => {
    reader.setMode('run');
    reader.setMode('repl');
    dispatchKey('A');
    expect(screen.grid[3]?.[2]?.char).toBe(65);
  });
});

describe('input-reader — ScreenState event-sync', () => {
  let screen: ScreenState;
  let runtime: Runtime;
  let reader: InputReader;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    reader = makeInputReader({ screen, runtime });
    reader.start();
  });

  it('CLS via runtime → inputStart = (1,1), Backspace stopt daar', () => {
    for (const c of 'ABC') dispatchKey(c);
    runtime.run('CLS');
    // Na CLS: scherm leeg, cursor (1,1). Backspace moet géén effect hebben.
    const before = screen.cursor;
    dispatchKey('Backspace');
    expect(screen.cursor).toEqual(before);
  });

  it('scroll (via veel writeChar) verschuift inputStart mee', () => {
    // Trigger scroll door naar laatste rij + LF.
    screen.locate(1, 24);
    // Na locate → inputStart naar (1,24) via cursorJump.
    screen.writeChar(10); // LF triggert scroll
    // inputStart was (1,24), moet (1,23) worden.
    // We testen indirect: typ iets en dan Backspace, moet werken want cursor
    // staat nog op geldige positie boven inputStart niet (want inputStart
    // mee-gescrolt).
    dispatchKey('A');
    dispatchKey('Backspace');
    // Backspace lukt; cel moet weer spatie zijn.
    expect(screen.grid[23]?.[0]?.char).toBe(32);
  });
});

describe('input-reader — Esc tijdens RUN aborteert runProgram (code-review fix)', () => {
  let screen: ScreenState;
  let runtime: Runtime;
  let reader: InputReader;
  let runChanges: boolean[];

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    runtime.onOutput((text, _kind, continuation) => {
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    });
    runChanges = [];
    reader = makeInputReader({
      screen,
      runtime,
      onRunChange: (r) => runChanges.push(r),
    });
    reader.start();
  });

  it('endless loop + Esc → runProgram eindigt binnen 100 ms', async () => {
    for (const c of '10 GOTO 10') dispatchKey(c);
    dispatchKey('Enter');
    for (const c of 'RUN') dispatchKey(c);
    dispatchKey('Enter');
    // Wacht 1 tick zodat runProgram daadwerkelijk is gestart.
    await wait();
    expect(reader.getMode()).toBe('run');
    expect(runChanges).toContain(true);

    const t0 = Date.now();
    dispatchKey('Escape');

    // Wacht tot runChange(false) kwam (max 500 ms).
    const deadline = Date.now() + 500;
    while (!runChanges.includes(false) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    const elapsed = Date.now() - t0;

    expect(runChanges).toContain(false);
    expect(elapsed).toBeLessThan(200);
    expect(reader.getMode()).toBe('repl');
  });

  it('reader.abort() direct aanroepen heeft hetzelfde effect (voor stop-button)', async () => {
    for (const c of '10 GOTO 10') dispatchKey(c);
    dispatchKey('Enter');
    for (const c of 'RUN') dispatchKey(c);
    dispatchKey('Enter');
    await wait();
    expect(reader.getMode()).toBe('run');

    reader.abort();
    const deadline = Date.now() + 500;
    while (!runChanges.includes(false) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(reader.getMode()).toBe('repl');
  });
});

describe('input-reader — onReplCommit callback (debug-panel-herstel)', () => {
  it('na REPL-commit krijgt onReplCommit bron + trace met tokens/ast/result', () => {
    const screen = new ScreenState();
    const runtime = createRuntime();
    runtime.setScreenApi(screen);
    const spy = vi.fn();
    const reader = makeInputReader({ screen, runtime, onReplCommit: spy });
    reader.start();

    for (const c of 'PRINT 2+2') dispatchKey(c);
    dispatchKey('Enter');

    expect(spy).toHaveBeenCalledTimes(1);
    const [source, trace] = spy.mock.calls[0] as [
      string,
      { tokens: unknown; ast: unknown; result: unknown },
    ];
    expect(source).toBe('PRINT 2+2');
    expect(trace.tokens).not.toBeNull();
    expect(trace.ast).not.toBeNull();
    expect(trace.result).not.toBeNull();
  });
});
