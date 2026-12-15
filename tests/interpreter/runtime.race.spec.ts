// AC-014.3 — RACE-listing draait tot END en zet winnaar (W).
// Math.random wordt gestubbed op 0.99 zodat INT(RND(1)*2) altijd 1 is (snel).

import { describe, expect, it, vi } from 'vitest';
import { KeyBuffer } from '../../src/interpreter/key-buffer';
import type { Program } from '../../src/interpreter/program';
import { createRuntime } from '../../src/interpreter/runtime';
import { BitmapState } from '../../src/screen/bitmap-state';
import { ScreenState } from '../../src/screen/screen';
import { BuiltinExamplesSource } from '../../src/storage/examples-source';

describe('RACE (US-014)', () => {
  it('AC-014.3 — RACE parset, draait en eindigt met winnaar (W=1 of 2)', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      const examples = new BuiltinExamplesSource();
      const race = examples.get('RACE');
      if (!race) throw new Error('RACE missing');

      const bm = new BitmapState();
      const screen = new ScreenState(bm);
      const keyBuffer = new KeyBuffer();
      const rt = createRuntime();
      rt.setScreenApi(screen);
      rt.setKeyBuffer(keyBuffer);

      // Laad RACE regel voor regel in het programma.
      const program = rt.program as Program;
      for (const line of race.source.split('\n')) {
        if (line.trim() === '') continue;
        rt.run(line); // parser routeert ProgramLine → program.set
      }
      expect(program.sortedLines().length).toBeGreaterThan(0);

      // Draai het programma via scheduler (publieke API).
      const controller = new AbortController();
      const outputs: string[] = [];
      const unsub = rt.onOutput((text) => outputs.push(text));
      // Kort maximum om te voorkomen dat een bug oneindig loopt.
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        await rt.runProgram(controller.signal, { stepsPerYield: 5000 });
      } finally {
        clearTimeout(timer);
        unsub();
      }

      // W moet 1 of 2 zijn (speler-1 of speler-2 won).
      const w = rt.variables.get('W');
      expect(w === 1 || w === 2).toBe(true);
      // Er moet een "WINS" in de output zitten.
      expect(outputs.join('')).toContain('WINS');
    } finally {
      randomSpy.mockRestore();
    }
  }, 20_000);
});
