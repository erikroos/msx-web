import { createRuntime } from '../../src/interpreter/runtime';
import { ScreenState } from '../../src/screen/screen';
import { InMemoryLastProgramNameStore } from '../../src/storage/last-program-name';
import { InMemoryTapeStore } from '../../src/storage/tape-store';

/** Gedeelde opzet voor de US-023-tests: een runtime met geheugenopslag en (optioneel) een scherm. */
export function setup(opts: { screen?: boolean } = {}) {
  const rt = createRuntime({
    tapeStore: new InMemoryTapeStore(),
    lastProgramNameStore: new InMemoryLastProgramNameStore(),
  });
  const screen = opts.screen ? new ScreenState() : undefined;
  if (screen) rt.setScreenApi(screen);
  const log: string[] = [];
  // Zoals terminal.ts: de uitvoer gaat ook naar het scherm, zodat de cursor meeloopt (BR-11, BR-42).
  rt.onOutput((text, kind, continuation) => {
    log.push(text);
    if (screen) {
      if (kind === 'err' && screen.cursor.col !== 1) screen.writeString('\r\n');
      screen.writeString(text);
      if (!continuation) screen.writeString('\r\n');
    }
  });
  /** Voert één regel in en geeft de eventuele foutmelding of directe uitvoer terug. */
  const type = (line: string): string | null => {
    const r = rt.run(line);
    if (r === null) return null;
    if (r.kind === 'err') return r.text;
    if (r.kind === 'out') return r.text;
    return null;
  };
  /** Voert regels in en laat de test falen als een regel niet wordt geaccepteerd (geen valse groenen). */
  const load = (...lines: string[]): void => {
    for (const l of lines) {
      const r = rt.run(l);
      if (r?.kind === 'err') throw new Error(`regel niet geaccepteerd: ${l} → ${r.text}`);
    }
  };
  const run = async (): Promise<string[]> => {
    log.length = 0;
    const r = rt.run('RUN');
    if (r?.kind === 'async') await rt.runProgram(new AbortController().signal, {});
    else if (r) log.push(r.text);
    return log.splice(0);
  };
  /** LIST als tekst, ongeacht of de uitvoer terugkomt of via de callback loopt. */
  const list = (): string => {
    log.length = 0;
    const r = rt.run('LIST');
    const direct = r && (r.kind === 'out' || r.kind === 'err') ? r.text : '';
    return direct + log.splice(0).join('\n');
  };
  return { rt, screen, log, type, load, run, list };
}
