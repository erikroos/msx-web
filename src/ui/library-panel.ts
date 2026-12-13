// Bibliotheekpaneel (slice 6b, US-008, ADR-0009 optie B).
// Toont bewaarde band-entries; klik = LOAD via input-reader; delete = confirm + remove.
// Luistert naar TapeStore.subscribe() voor live refresh.

import type { TapeEntryMeta, TapeStore } from '../storage/tape-store';
import type { InputReader } from './input-reader';

export interface LibraryPanelOptions {
  tapeStore: TapeStore;
  reader: InputReader;
  /** Override voor delete-bevestiging (tests). Default: window.confirm. */
  confirmFn?: (msg: string) => boolean;
}

export interface LibraryPanel {
  readonly el: HTMLElement;
  refresh(): void;
  unmount(): void;
}

function fmtDate(iso: string): string {
  if (iso === '') return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('nl-NL', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtSize(meta: TapeEntryMeta): string {
  if (meta.corrupt) return '?';
  return `${meta.size} B`;
}

export function mountLibraryPanel(doc: Document, options: LibraryPanelOptions): LibraryPanel {
  const maybeEl = doc.getElementById('library-panel');
  if (!maybeEl) throw new Error('mountLibraryPanel: #library-panel element not found');
  const el: HTMLElement = maybeEl;

  const confirmFn = options.confirmFn ?? ((msg) => window.confirm(msg));
  let unsubStore: (() => void) | null = null;

  function refresh(): void {
    const metas = options.tapeStore.list();
    el.innerHTML = '';
    const header = doc.createElement('h2');
    header.textContent = 'Bibliotheek';
    el.appendChild(header);
    if (metas.length === 0) {
      const empty = doc.createElement('p');
      empty.className = 'library-empty';
      empty.textContent = 'Bibliotheek leeg';
      el.appendChild(empty);
      return;
    }
    const ul = doc.createElement('ul');
    ul.className = 'library-list';
    for (const meta of metas) {
      ul.appendChild(renderItem(meta));
    }
    el.appendChild(ul);
  }

  function renderItem(meta: TapeEntryMeta): HTMLLIElement {
    const li = doc.createElement('li');
    li.className = 'library-item';
    if (meta.corrupt) li.classList.add('library-item-corrupt');
    li.dataset.name = meta.name;

    // Load-knop (naam + meta inline).
    const loadBtn = doc.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'library-load';
    loadBtn.setAttribute('aria-label', `Laad ${meta.name}`);
    loadBtn.innerHTML = '';
    const nameEl = doc.createElement('span');
    nameEl.className = 'library-name';
    nameEl.textContent = meta.name;
    const dateEl = doc.createElement('span');
    dateEl.className = 'library-date';
    dateEl.textContent = fmtDate(meta.savedAt);
    const sizeEl = doc.createElement('span');
    sizeEl.className = 'library-size';
    sizeEl.textContent = fmtSize(meta);
    loadBtn.appendChild(nameEl);
    loadBtn.appendChild(dateEl);
    loadBtn.appendChild(sizeEl);
    if (meta.corrupt) {
      const warn = doc.createElement('span');
      warn.className = 'library-warn';
      warn.textContent = '⚠';
      warn.setAttribute('aria-label', 'Corrupt');
      loadBtn.appendChild(warn);
    }
    loadBtn.addEventListener('click', () => {
      options.reader.runReplLine(`LOAD "CAS:${meta.name}"`);
    });

    // Delete-knop.
    const delBtn = doc.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'library-delete';
    delBtn.setAttribute('aria-label', `Verwijder ${meta.name}`);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      if (!confirmFn(`Weet je zeker dat je '${meta.name}' van de band wilt verwijderen?`)) return;
      options.tapeStore.remove(meta.name);
      // subscribe triggert refresh; expliciet is overbodig maar schaadt niet.
    });

    li.appendChild(loadBtn);
    li.appendChild(delBtn);
    return li;
  }

  // Initial render + subscribe.
  refresh();
  unsubStore = options.tapeStore.subscribe(() => refresh());

  return {
    el,
    refresh,
    unmount() {
      if (unsubStore) unsubStore();
      unsubStore = null;
      el.innerHTML = '';
    },
  };
}
