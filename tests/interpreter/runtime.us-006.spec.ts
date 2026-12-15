import { beforeEach, describe, expect, it } from 'vitest';
import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';

describe('runtime — US-006 (SCREEN/COLOR/CLS/LOCATE via screen)', () => {
  let rt: ReturnType<typeof createRuntime>;
  let screen: ScreenState;
  let errs: string[];

  beforeEach(() => {
    rt = createRuntime();
    screen = new ScreenState();
    rt.setScreenApi(screen);
    errs = [];
    rt.onOutput((text, kind) => {
      if (kind === 'err') errs.push(text);
    });
  });

  // Helper: emuleer wat terminal.ts met een `out`-RunResult doet — push
  // de tekst in het screen met CRLF-trailing (BR-22 PRINT-newline).
  function runToScreen(line: string) {
    const r = rt.run(line);
    if (r?.kind === 'out') {
      screen.writeString(r.text);
      if (!r.continuation) screen.writeString('\r\n');
    }
    return r;
  }

  describe('AC-006.1 CLS', () => {
    it('CLS → cursor (1, 1), grid gewist', () => {
      rt.run('CLS');
      expect(screen.cursor).toEqual({ col: 1, row: 1 });
      expect(screen.grid[0]?.[0]?.char).toBe(32);
    });
  });

  describe('AC-006.2 LOCATE + PRINT', () => {
    it('LOCATE 10, 5 + PRINT "X" → X op (10, 5)', () => {
      rt.run('LOCATE 10, 5');
      runToScreen('PRINT "X"');
      expect(screen.grid[4]?.[9]?.char).toBe(88); // 'X' op col 10 (index 9), row 5 (index 4)
    });
  });

  describe('AC-006.3 COLOR', () => {
    it('COLOR 15, 4 + PRINT "A" → cel heeft data-fg=15, data-bg=4', () => {
      rt.run('COLOR 15, 4');
      runToScreen('PRINT "A"');
      expect(screen.grid[0]?.[0]).toEqual({ char: 65, fg: 15, bg: 4 });
    });
  });

  describe('AC-006.4 SCREEN 1', () => {
    it('SCREEN 1 → 32 kolommen, gewist', () => {
      rt.run('SCREEN 1');
      expect(screen.mode).toBe(1);
      expect(screen.cols).toBe(32);
      expect(screen.grid[0]?.length).toBe(32);
    });
  });

  describe('AC-006.5/.6/.7 LOCATE out-of-range', () => {
    it('SCREEN 0, LOCATE 41, 1 → Illegal function call (err)', () => {
      const r = rt.run('LOCATE 41, 1');
      expect(r?.kind).toBe('err');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
    it('SCREEN 1, LOCATE 33, 1 → Illegal function call', () => {
      rt.run('SCREEN 1');
      const r = rt.run('LOCATE 33, 1');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
    it('LOCATE 0, 0 → Illegal function call', () => {
      const r = rt.run('LOCATE 0, 0');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
  });

  describe('AC-006.8 COLOR out-of-range', () => {
    it('COLOR 16 → Illegal function call', () => {
      const r = rt.run('COLOR 16');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
  });

  describe('AC-006.9 SCREEN 3', () => {
    // Sinds slice 8 is SCREEN 2 geldig (bitmap); SCREEN 3 niet.
    it('SCREEN 3 → Illegal function call, grid blijft', () => {
      const r = rt.run('SCREEN 3');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
      expect(screen.mode).toBe(0);
    });
  });

  describe('Edges US-006', () => {
    it('US-006a: start-state SCREEN 0, cursor (1,1), defaults', () => {
      expect(screen.mode).toBe(0);
      expect(screen.cursor).toEqual({ col: 1, row: 1 });
      expect(screen.fg).toBe(15);
      expect(screen.bg).toBe(4);
      expect(screen.borderColor).toBe(4);
    });
    it('US-006b: COLOR zonder args → no-op, geen fout', () => {
      rt.run('COLOR 1, 2, 3');
      const r = rt.run('COLOR');
      expect(r?.kind).not.toBe('err');
      expect(screen.fg).toBe(1);
      expect(screen.bg).toBe(2);
      expect(screen.borderColor).toBe(3);
    });
    it('US-006c: COLOR , , 6 → alleen border wijzigt', () => {
      rt.run('COLOR , , 6');
      expect(screen.borderColor).toBe(6);
      expect(screen.fg).toBe(15);
      expect(screen.bg).toBe(4);
    });
    it('US-006d: COLOR -1 → Illegal function call', () => {
      const r = rt.run('COLOR -1');
      expect(r?.kind === 'err' && r.text).toBe('Illegal function call');
    });
    it('US-006i: COLOR 15, 0 is geldig', () => {
      const r = rt.run('COLOR 15, 0');
      expect(r?.kind).not.toBe('err');
      expect(screen.bg).toBe(0);
    });
  });
});
