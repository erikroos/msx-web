// Bibliotheekpaneel (slice 6b US-008 + slice 6c US-009).
// Toont bewaarde band-entries; klik = LOAD via input-reader; delete = confirm + remove.
// Download .BAS / Upload .BAS onderin.

import type { Program } from '../interpreter/program';
import { parseProgramLines, programToSource } from '../interpreter/tape-ops';
import type { LastProgramNameStore } from '../storage/last-program-name';
import type { TapeEntryMeta, TapeStore } from '../storage/tape-store';
import type { InputReader } from './input-reader';

export interface LibraryPanelOptions {
  tapeStore: TapeStore;
  reader: InputReader;
  /** 6c: actief programma voor download + upload. */
  program: Program;
  /** 6c: filename-source voor download. */
  lastProgramNameStore: LastProgramNameStore;
  /** Override voor delete-bevestiging (tests). Default: window.confirm. */
  confirmFn?: (msg: string) => boolean;
}

export interface LibraryPanel {
  readonly el: HTMLElement;
  refresh(): void;
  unmount(): void;
}

const MAX_UPLOAD_BYTES = 65_536;

function uploadFeedbackText(result: ReturnType<typeof parseProgramLines>): string | null {
  if (result.ok) return null;
  switch (result.reason) {
    case 'empty':
      return 'Bestand bevat geen BASIC-regels.';
    case 'tooLong':
      return `Regel ${result.lineNumber}: te lang (maximaal 255 tekens). Niets geladen.`;
    case 'noLineNumber':
      return `Regel ${result.lineNumber}: ontbreekt regelnummer. Niets geladen.`;
    case 'syntaxError':
      return `Regel ${result.lineNumber}: syntax error. Niets geladen.`;
  }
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

  // 6c: feedback-regel voor upload/download. Overleeft refresh-calls van de lijst.
  const feedbackEl = doc.createElement('p');
  feedbackEl.className = 'library-upload-feedback';
  feedbackEl.setAttribute('role', 'status');

  function setFeedback(text: string, isError: boolean): void {
    feedbackEl.textContent = text;
    feedbackEl.classList.toggle('library-upload-feedback-error', isError);
  }

  function clearFeedback(): void {
    feedbackEl.textContent = '';
    feedbackEl.classList.remove('library-upload-feedback-error');
  }

  function refresh(): void {
    const metas = options.tapeStore.list();
    el.replaceChildren();
    const header = doc.createElement('h2');
    header.textContent = 'Bibliotheek';
    el.appendChild(header);
    if (metas.length === 0) {
      const empty = doc.createElement('p');
      empty.className = 'library-empty';
      empty.textContent = 'Bibliotheek leeg';
      el.appendChild(empty);
    } else {
      const ul = doc.createElement('ul');
      ul.className = 'library-list';
      for (const meta of metas) {
        ul.appendChild(renderItem(meta));
      }
      el.appendChild(ul);
    }
    // 6c: knop-rij + feedback altijd onderaan.
    el.appendChild(renderActions());
    el.appendChild(feedbackEl);
  }

  function renderActions(): HTMLElement {
    const row = doc.createElement('div');
    row.className = 'library-actions';

    const downloadBtn = doc.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'library-download-btn';
    downloadBtn.textContent = 'Download .BAS';
    downloadBtn.addEventListener('click', () => handleDownload());
    row.appendChild(downloadBtn);

    const uploadBtn = doc.createElement('button');
    uploadBtn.type = 'button';
    uploadBtn.className = 'library-upload-btn';
    uploadBtn.textContent = 'Upload .BAS';
    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.bas,.BAS,text/plain';
    fileInput.className = 'library-file-input';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => handleUpload(fileInput));
    uploadBtn.addEventListener('click', () => {
      clearFeedback();
      fileInput.click();
    });
    row.appendChild(uploadBtn);
    row.appendChild(fileInput);

    return row;
  }

  function handleDownload(): void {
    clearFeedback();
    const program = options.program;
    if (program.size() === 0) {
      setFeedback('Programma is leeg, niks te downloaden.', false);
      return;
    }
    const source = `${programToSource(program)}\n`;
    const naam = options.lastProgramNameStore.get() || 'UNTITLED';
    const filename = `${naam}.BAS`;
    const blob = new Blob([source], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    // Revoke in rAF om browsers tijd te geven de download te starten.
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout;
    raf(() => URL.revokeObjectURL(url));
  }

  async function handleUpload(input: HTMLInputElement): Promise<void> {
    clearFeedback();
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_UPLOAD_BYTES) {
        setFeedback('Bestand te groot (maximaal 64 KB).', true);
        return;
      }
      const text = await file.text();
      const result = parseProgramLines(text);
      if (!result.ok) {
        const msg = uploadFeedbackText(result);
        if (msg) setFeedback(msg, true);
        return;
      }
      // Alles-of-niets: pas nu muteren.
      options.program.clear();
      for (const p of result.lines) options.program.set(p.line, p.stmts);
    } finally {
      // Reset zodat dezelfde file opnieuw triggert bij volgende select (edge US-009i).
      input.value = '';
    }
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
      el.replaceChildren();
    },
  };
}
