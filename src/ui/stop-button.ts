// Stop-button — click-only (slice 5b, B8).
// Esc-afhandeling is overgedragen aan input-reader; deze knop luistert niet
// meer op keydown.

export interface StopButton {
  show(): void;
  hide(): void;
  destroy(): void;
}

export interface StopButtonOptions {
  onStop: () => void;
}

export function mountStopButton(doc: Document, options: StopButtonOptions): StopButton {
  const btn = doc.createElement('button');
  btn.id = 'stop-button';
  btn.type = 'button';
  btn.textContent = '[STOP]';
  btn.setAttribute('aria-label', 'Stop uitvoering');
  btn.style.display = 'none';
  btn.addEventListener('click', () => options.onStop());

  // Plaats de knop onder #app (slice 5b: geen #prompt meer).
  const anchor = doc.getElementById('app') ?? doc.body;
  anchor.appendChild(btn);

  return {
    show: () => {
      btn.style.display = '';
    },
    hide: () => {
      btn.style.display = 'none';
    },
    destroy: () => {
      btn.remove();
    },
  };
}
