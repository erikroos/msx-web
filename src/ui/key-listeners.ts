// Toetslisteners naast de input-reader: voeden INKEY$ tijdens RUN (BR-28).
// `mountTerminal` zet ze aan vóór de input-reader, zodat de Enter die RUN
// start hier nog als "niet aan het draaien" binnenkomt.

import type { KeyBuffer } from '../interpreter/key-buffer';

export interface KeyListenerOptions {
  screenEl: HTMLElement;
  keyBuffer: KeyBuffer;
}

/** Toetsen in een formulierveld (zoekveld, file-input) zijn niet voor BASIC. */
export function isFormField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

export function mountKeyListeners(options: KeyListenerOptions): () => void {
  const { screenEl, keyBuffer } = options;

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (screenEl.dataset.run !== '1') return;
    if (isFormField(ev.target)) return;
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ev.key === 'Enter') keyBuffer.push('\r');
    else if (ev.key.length === 1) keyBuffer.push(ev.key);
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
