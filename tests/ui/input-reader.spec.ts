import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Runtime, createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { type InputReader, makeInputReader } from '../../src/ui/input-reader';

// Globale lijst met readers die in deze file gestart zijn: na elke test
// stoppen we ze alle om window-keydown-listeners op te schonen (anders
// ontvangen opgebouwde readers alle keydowns in volgende tests → dubbele
// Break-regels e.d.).
const activeReaders: InputReader[] = [];

function trackReader(r: InputReader): InputReader {
  activeReaders.push(r);
  return r;
}

afterEach(() => {
  while (activeReaders.length > 0) {
    const r = activeReaders.pop();
    r?.stop();
  }
});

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
    reader = trackReader(makeInputReader({ screen, runtime }));
    reader.start();
  });

  it('AC-013.1: start() emit boot-regel MSX-web BASIC / Ok en zet cursor op (1,3)', () => {
    expect(rowText(screen, 0)).toBe('MSX-web BASIC');
    expect(rowText(screen, 1)).toBe('Ok');
    expect(rowText(screen, 2)).toBe('');
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
  });

  it('printbare A → cel (1,3) krijgt A, cursor op (2,3)', () => {
    dispatchKey('A');
    expect(screen.grid[2]?.[0]?.char).toBe(65);
    expect(screen.cursor).toEqual({ col: 2, row: 3 });
  });

  it('shift+teken dispatcht gewoon via KeyboardEvent.key (hoofdletter)', () => {
    dispatchKey('X', { shiftKey: true });
    expect(screen.grid[2]?.[0]?.char).toBe(88);
  });

  it('meerdere tekens → cursor advanceert, geen prompt-prefix', () => {
    for (const c of 'HELLO') dispatchKey(c);
    expect(rowText(screen, 2)).toBe('HELLO');
    expect(screen.cursor).toEqual({ col: 6, row: 3 });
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
    reader = trackReader(makeInputReader({ screen, runtime }));
    reader.start();
  });

  it('AC-013.2: PRINT 1 + Enter → ingetypte regel + " 1" + Ok + lege regel, cursor (1,6)', () => {
    for (const c of 'PRINT 1') dispatchKey(c);
    dispatchKey('Enter');
    expect(rowText(screen, 2)).toBe('PRINT 1');
    expect(rowText(screen, 3)).toBe(' 1');
    expect(rowText(screen, 4)).toBe('Ok');
    expect(rowText(screen, 5)).toBe('');
    expect(screen.cursor).toEqual({ col: 1, row: 6 });
  });

  it('AC-013.7: Enter op lege regel → Ok + nieuwe lege regel', () => {
    dispatchKey('Enter');
    expect(rowText(screen, 3)).toBe('Ok');
    expect(rowText(screen, 4)).toBe('');
    expect(screen.cursor).toEqual({ col: 1, row: 5 });
  });

  it('AC-013.3: Syntax error → "Syntax error" + Ok op volgende regel', () => {
    for (const c of 'PRRINT 1') dispatchKey(c);
    dispatchKey('Enter');
    expect(rowText(screen, 2)).toBe('PRRINT 1');
    expect(rowText(screen, 3)).toBe('Syntax error');
    expect(rowText(screen, 4)).toBe('Ok');
  });

  it('AC-013.4: programma-regel (10 REM test) → geen output, direct Ok', () => {
    for (const c of '10 REM test') dispatchKey(c);
    dispatchKey('Enter');
    expect(rowText(screen, 2)).toBe('10 REM test');
    expect(rowText(screen, 3)).toBe('Ok');
  });
});

describe('input-reader — Backspace', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    trackReader(makeInputReader({ screen, runtime })).start();
  });

  it('AC-012.4: typ ABC, Backspace → cel (3,3) spatie, cursor (3,3)', () => {
    for (const c of 'ABC') dispatchKey(c);
    dispatchKey('Backspace');
    expect(screen.grid[2]?.[2]?.char).toBe(32);
    expect(screen.cursor).toEqual({ col: 3, row: 3 });
  });

  it('AC-012.4: 3× Backspace → cellen 1-3 zijn spatie, cursor (1,3)', () => {
    for (const c of 'ABC') dispatchKey(c);
    dispatchKey('Backspace');
    dispatchKey('Backspace');
    dispatchKey('Backspace');
    expect(screen.grid[2]?.[0]?.char).toBe(32);
    expect(screen.grid[2]?.[1]?.char).toBe(32);
    expect(screen.grid[2]?.[2]?.char).toBe(32);
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
  });

  it('AC-012.5: Backspace op inputStart → geen effect', () => {
    const cursorBefore = screen.cursor;
    dispatchKey('Backspace');
    expect(screen.cursor).toEqual(cursorBefore);
    // Lege regel blijft leeg (geen `>` meer in slice 5c).
    expect(screen.grid[2]?.[0]?.char).toBe(32);
  });
});

describe('input-reader — pijltjes + Home/End', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    trackReader(makeInputReader({ screen, runtime })).start();
  });

  it('AC-012.6: HI + ← → cursor (2,3); nog ← → (1,3); nog ← → geen effect; → → (2,3)', () => {
    for (const c of 'HI') dispatchKey(c);
    expect(screen.cursor).toEqual({ col: 3, row: 3 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 2, row: 3 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
    dispatchKey('ArrowLeft');
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
    dispatchKey('ArrowRight');
    expect(screen.cursor).toEqual({ col: 2, row: 3 });
  });

  it('AC-012.7: HELLO + Home → (1,3); End → (6,3)', () => {
    for (const c of 'HELLO') dispatchKey(c);
    expect(screen.cursor).toEqual({ col: 6, row: 3 });
    dispatchKey('Home');
    expect(screen.cursor).toEqual({ col: 1, row: 3 });
    dispatchKey('End');
    expect(screen.cursor).toEqual({ col: 6, row: 3 });
  });

  it('ArrowRight kan niet voorbij lineEnd', () => {
    dispatchKey('A');
    dispatchKey('ArrowLeft');
    dispatchKey('ArrowRight');
    dispatchKey('ArrowRight'); // 2e → geen effect
    expect(screen.cursor).toEqual({ col: 2, row: 3 });
  });
});

describe('input-reader — preventDefault & shortcut-bypass', () => {
  let screen: ScreenState;
  let runtime: Runtime;

  beforeEach(() => {
    screen = new ScreenState();
    runtime = createRuntime();
    runtime.setScreenApi(screen);
    trackReader(makeInputReader({ screen, runtime })).start();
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
    expect(screen.grid[2]?.[0]?.char).toBe(32);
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
    reader = trackReader(makeInputReader({ screen, runtime }));
    reader.start();
  });

  it('setMode("run") → printbare toetsen genegeerd', () => {
    reader.setMode('run');
    dispatchKey('A');
    expect(screen.grid[2]?.[0]?.char).toBe(32);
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
    expect(screen.grid[2]?.[0]?.char).toBe(65);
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
    reader = trackReader(makeInputReader({ screen, runtime }));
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
    reader = trackReader(
      makeInputReader({
        screen,
        runtime,
        onRunChange: (r) => runChanges.push(r),
      }),
    );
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

describe('input-reader — Ok-protocol edges (slice 5c)', () => {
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
    reader = trackReader(makeInputReader({ screen, runtime }));
    reader.start();
  });

  it('US-013c: direct-mode PRINT "A"; → impliciete CR vóór Ok', () => {
    // Trailing `;` → onOutput krijgt continuation=true, geen trailing CRLF.
    // emitOk ziet cursor.col=2 → schrijft \r\n + Ok\r\n + lege regel.
    for (const c of 'PRINT "A";') dispatchKey(c);
    dispatchKey('Enter');
    // Regel 3 = ingetypte regel 'PRINT "A";'
    expect(rowText(screen, 2)).toBe('PRINT "A";');
    // Regel 4 = output `A` + daarna emitOk's impliciete CR → regel 4 blijft 'A'.
    expect(rowText(screen, 3)).toBe('A');
    // Regel 5 = Ok.
    expect(rowText(screen, 4)).toBe('Ok');
    // Regel 6 = lege regel met cursor op (1,6).
    expect(screen.cursor).toEqual({ col: 1, row: 6 });
  });

  it('AC-013.6: 10 GOTO 10 + RUN + Esc → Break in 10 + Ok + lege regel', async () => {
    for (const c of '10 GOTO 10') dispatchKey(c);
    dispatchKey('Enter');
    for (const c of 'RUN') dispatchKey(c);
    dispatchKey('Enter');
    await wait();
    expect(reader.getMode()).toBe('run');
    dispatchKey('Escape');
    // Wacht tot runProgram eindigt én de Break-regel én Ok in het grid staan.
    const deadline = Date.now() + 500;
    const seesOk = (): boolean => {
      for (let r = 0; r < 24; r++) {
        if (rowText(screen, r) === 'Break in 10' && rowText(screen, r + 1) === 'Ok') return true;
      }
      return false;
    };
    while ((reader.getMode() === 'run' || !seesOk()) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(reader.getMode()).toBe('repl');
    const rows = Array.from({ length: 24 }, (_, i) => rowText(screen, i));
    const breakIdx = rows.findIndex((r) => r === 'Break in 10');
    expect(breakIdx).toBeGreaterThanOrEqual(0);
    expect(rows[breakIdx + 1]).toBe('Ok');
  });
});

describe('input-reader — onReplCommit callback (debug-panel-herstel)', () => {
  it('na REPL-commit krijgt onReplCommit bron + trace met tokens/ast/result', () => {
    const screen = new ScreenState();
    const runtime = createRuntime();
    runtime.setScreenApi(screen);
    const spy = vi.fn();
    const reader = trackReader(makeInputReader({ screen, runtime, onReplCommit: spy }));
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
