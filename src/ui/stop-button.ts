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

  // Esc-keydown-handler op document-niveau.
  const onKey = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && btn.style.display !== 'none') {
      options.onStop();
    }
  };
  doc.addEventListener('keydown', onKey);

  // Plaats de knop onder de prompt. Als het prompt-element in een container
  // staat (bv. #screen), voeg de knop daar toe; anders aan body.
  const prompt = doc.getElementById('prompt');
  const container = prompt?.parentElement ?? doc.body;
  container.appendChild(btn);

  return {
    show: () => {
      btn.style.display = '';
    },
    hide: () => {
      btn.style.display = 'none';
    },
    destroy: () => {
      doc.removeEventListener('keydown', onKey);
      btn.remove();
    },
  };
}
