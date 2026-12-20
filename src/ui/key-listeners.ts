// Toetslisteners naast de input-reader: voeden INKEY$ (BR-28) en de
// ingedrukte-toetsen-toestand voor STICK/STRIG (BR-32). `mountTerminal` zet ze
// aan vóór de input-reader, zodat de Enter die RUN start hier nog als "niet aan
// het draaien" binnenkomt.

import type { KeyBuffer } from '../interpreter/key-buffer';
import type { KeyState } from '../interpreter/key-state';

export interface KeyListenerOptions {
  screenEl: HTMLElement;
  keyState: KeyState;
  keyBuffer?: KeyBuffer;
}

/** Toetsen waarvan de standaardactie (scrollen, knop activeren) tijdens RUN stoort. */
const GAME_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  ' ',
]);

/** Toetsen in een formulierveld (zoekveld, file-input) zijn niet voor BASIC. */
export function isFormField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

const hasModifier = (ev: KeyboardEvent): boolean => ev.ctrlKey || ev.altKey || ev.metaKey;

export function mountKeyListeners(options: KeyListenerOptions): () => void {
  const { screenEl, keyState, keyBuffer } = options;
  const running = (): boolean => screenEl.dataset.run === '1';

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (isFormField(ev.target) || hasModifier(ev)) return;
    keyState.press(ev.key);
    if (!running()) return;
    if (GAME_KEYS.has(ev.key)) ev.preventDefault();
    if (ev.key === 'Enter') keyBuffer?.push('\r');
    else if (ev.key.length === 1) keyBuffer?.push(ev.key);
  };

  const onKeyUp = (ev: KeyboardEvent): void => {
    // macOS stuurt geen keyup voor toetsen die met Cmd ingedrukt losgaan.
    if (ev.key === 'Meta') {
      keyState.clear();
      return;
    }
    // Loslaten altijd verwerken, anders blijft een toets hangen.
    keyState.release(ev.key);
    if (running() && GAME_KEYS.has(ev.key) && !isFormField(ev.target) && !hasModifier(ev)) {
      ev.preventDefault();
    }
  };

  const onBlur = (): void => keyState.clear();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  };
}
