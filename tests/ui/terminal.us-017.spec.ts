// US-017 via de echte bedrading; jsdom heeft geen AudioContext (AC-017.6).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Terminal, mountTerminal } from '../../src/ui/terminal';
import { trackReader } from '../helpers/input-reader-track';
import { key, runLines, screenText, typeString } from '../helpers/terminal-keys';

let term: Terminal;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="screen" data-mode="0" data-run="0"></div>';
  term = mountTerminal(document);
  trackReader(term.reader);
});

describe('BEEP in de app', () => {
  it('AC-017.6: zonder audio verschijnt A na 100 ms, zonder foutmelding', async () => {
    const started = performance.now();
    runLines(['10 BEEP : PRINT "A"']);
    expect(screenText(term.screen)).not.toContain('\nA\nOk');
    await vi.waitFor(() => expect(screenText(term.screen)).toContain('RUN\nA\nOk'));
    expect(performance.now() - started).toBeGreaterThanOrEqual(90);
  });

  it('AC-017.1: BEEP in directe modus geeft meteen Ok', () => {
    typeString('BEEP');
    key('Enter');
    expect(screenText(term.screen)).toContain('BEEP\nOk');
  });
});
