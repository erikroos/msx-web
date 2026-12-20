// Datarecorderpaneel (slice 6b US-008 + slice 6c US-009 + slice 7 US-011).
// Toont bewaarde + voorbeeld-listings, filter via zoekveld, download/upload.

import type { Program } from '../interpreter/program';
import { parseProgramLines, programToSource } from '../interpreter/tape-ops';
import type { ExampleProgramsSource } from '../storage/examples-source';
import type { LastProgramNameStore } from '../storage/last-program-name';
import type { TapeEntryMeta, TapeStore } from '../storage/tape-store';
import type { InputReader } from './input-reader';

export interface LibraryPanelOptions {
  tapeStore: TapeStore;
  reader: InputReader;
  /** 6c: actief programma voor download + upload + voorbeeld-direct-pad (7). */
  program: Program;
  /** 6c: filename-source voor download; 7: ge-set bij voorbeeld-klik. */
  lastProgramNameStore: LastProgramNameStore;
  /** 7: voorbeeld-listings; afwezig = pre-slice-7 gedrag (geen zoekveld, geen secties). */
  examples?: ExampleProgramsSource;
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
  const hasExamples = options.examples !== undefined;
  let unsubStore: (() => void) | null = null;
  /** B4: zoekterm overleeft refresh. Module-local, altijd ge-sync met input.value. */
  let currentQuery = '';

  // Persistente DOM-knopen (overleven refresh): header, zoekveld, body-container,
  // actions-rij, feedback. refresh() wist alleen body-container.
  el.replaceChildren();

  const header = doc.createElement('h2');
  header.textContent = 'Datarecorder';
  el.appendChild(header);

  let searchInput: HTMLInputElement | null = null;
  let searchClearBtn: HTMLButtonElement | null = null;
  if (hasExamples) {
    const searchRow = doc.createElement('div');
    searchRow.className = 'library-search-row';
    searchInput = doc.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'library-search';
    searchInput.placeholder = 'Zoek…';
    searchInput.setAttribute('aria-label', 'Zoek in datarecorder');
    searchInput.addEventListener('input', () => {
      currentQuery = searchInput?.value ?? '';
      updateSearchClearVisibility();
      renderBody();
    });
    searchRow.appendChild(searchInput);

    searchClearBtn = doc.createElement('button');
    searchClearBtn.type = 'button';
    searchClearBtn.className = 'library-search-clear';
    searchClearBtn.setAttribute('aria-label', 'Zoekterm wissen');
    searchClearBtn.textContent = '×';
    searchClearBtn.hidden = true;
    searchClearBtn.addEventListener('click', () => {
      if (!searchInput) return;
      searchInput.value = '';
      currentQuery = '';
      updateSearchClearVisibility();
      renderBody();
      searchInput.focus();
    });
    searchRow.appendChild(searchClearBtn);
    el.appendChild(searchRow);
  }

  function updateSearchClearVisibility(): void {
    if (!searchClearBtn) return;
    searchClearBtn.hidden = currentQuery === '';
  }

  const body = doc.createElement('div');
  body.className = 'library-body';
  el.appendChild(body);

  const feedbackEl = doc.createElement('p');
  feedbackEl.className = 'library-upload-feedback';
  feedbackEl.setAttribute('role', 'status');

  el.appendChild(renderActions());
  el.appendChild(feedbackEl);

  function setFeedback(text: string, isError: boolean): void {
    feedbackEl.textContent = text;
    feedbackEl.classList.toggle('library-upload-feedback-error', isError);
  }

  function clearFeedback(): void {
    feedbackEl.textContent = '';
    feedbackEl.classList.remove('library-upload-feedback-error');
  }

  function matchesQuery(name: string): boolean {
    if (currentQuery === '') return true;
    return name.toUpperCase().includes(currentQuery.toUpperCase());
  }

  function refresh(): void {
    renderBody();
  }

  function renderBody(): void {
    body.replaceChildren();
    const metas = options.tapeStore.list();
    if (metas.length === 0) {
      const empty = doc.createElement('p');
      empty.className = 'library-empty';
      empty.textContent = 'Datarecorder leeg';
      body.appendChild(empty);
      return;
    }

    const mine = metas.filter((m) => !m.isExample && matchesQuery(m.name));
    const examples = metas.filter((m) => m.isExample && matchesQuery(m.name));

    if (hasExamples) {
      // 7: secties met kopjes; leeg filterresultaat → "Geen listings gevonden."
      if (mine.length === 0 && examples.length === 0) {
        const none = doc.createElement('p');
        none.className = 'library-empty';
        none.textContent = 'Geen listings gevonden.';
        body.appendChild(none);
        return;
      }
      if (mine.length > 0) {
        body.appendChild(renderSection('Mijn listings', mine, 'mine'));
      }
      if (examples.length > 0) {
        body.appendChild(renderSection('Voorbeelden', examples, 'example'));
      }
    } else {
      // Pre-slice-7: platte lijst, geen zoekveld, geen secties.
      const ul = doc.createElement('ul');
      ul.className = 'library-list';
      for (const meta of mine) ul.appendChild(renderItem(meta, 'mine'));
      body.appendChild(ul);
    }
  }

  function renderSection(
    title: string,
    items: TapeEntryMeta[],
    kind: 'mine' | 'example',
  ): HTMLElement {
    const section = doc.createElement('section');
    section.className = `library-section library-section-${kind}`;
    const h = doc.createElement('h3');
    h.textContent = title;
    section.appendChild(h);
    const ul = doc.createElement('ul');
    ul.className = 'library-list';
    for (const meta of items) ul.appendChild(renderItem(meta, kind));
    section.appendChild(ul);
    return section;
  }

  function renderItem(meta: TapeEntryMeta, kind: 'mine' | 'example'): HTMLLIElement {
    const li = doc.createElement('li');
    li.className = 'library-item';
    if (meta.corrupt) li.classList.add('library-item-corrupt');
    if (kind === 'example') li.classList.add('library-item-example');
    li.dataset.name = meta.name;
    li.dataset.kind = kind;

    const loadBtn = doc.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'library-load';
    loadBtn.setAttribute('aria-label', `Laad ${meta.name}`);
    const nameEl = doc.createElement('span');
    nameEl.className = 'library-name';
    nameEl.textContent = meta.name;
    loadBtn.appendChild(nameEl);
    if (kind === 'mine') {
      const dateEl = doc.createElement('span');
      dateEl.className = 'library-date';
      dateEl.textContent = fmtDate(meta.savedAt);
      const sizeEl = doc.createElement('span');
      sizeEl.className = 'library-size';
      sizeEl.textContent = fmtSize(meta);
      loadBtn.appendChild(dateEl);
      loadBtn.appendChild(sizeEl);
    }
    if (meta.corrupt) {
      const warn = doc.createElement('span');
      warn.className = 'library-warn';
      warn.textContent = '⚠';
      warn.setAttribute('aria-label', 'Corrupt');
      loadBtn.appendChild(warn);
    }
    loadBtn.addEventListener('click', () => {
      if (kind === 'example') {
        loadExampleDirect(meta.name);
      } else {
        options.reader.runReplLine(`LOAD "CAS:${meta.name}"`);
      }
    });

    // 7: voorbeeld-metadata als altijd-zichtbare subregel.
    if (kind === 'example' && options.examples) {
      const ex = options.examples.get(meta.name);
      if (ex) {
        const info = doc.createElement('span');
        info.className = 'library-example-meta';
        info.textContent = `${ex.bron} · ${ex.licentie}`;
        loadBtn.appendChild(info);
      }
    }

    const delBtn = doc.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'library-delete';
    delBtn.setAttribute('aria-label', `Verwijder ${meta.name}`);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      if (kind === 'example') {
        setFeedback('Voorbeeld-listings kun je niet verwijderen.', true);
        return;
      }
      if (!confirmFn(`Weet je zeker dat je '${meta.name}' van de band wilt verwijderen?`)) return;
      options.tapeStore.remove(meta.name);
    });

    li.appendChild(loadBtn);
    li.appendChild(delBtn);
    return li;
  }

  /** B1: voorbeeld-klik bypassed composite-LOAD (die bewaarde laat winnen). */
  function loadExampleDirect(name: string): void {
    clearFeedback();
    const ex = options.examples?.get(name);
    if (!ex) return;
    const result = parseProgramLines(ex.source);
    if (!result.ok) {
      // Shouldn't happen (eigen werk); defensief toch melden.
      const msg = uploadFeedbackText(result);
      if (msg) setFeedback(`Voorbeeld ${name}: ${msg}`, true);
      return;
    }
    options.reader.showTextScreen();
    options.program.clear();
    for (const p of result.lines) options.program.set(p.line, p.stmts);
    options.lastProgramNameStore.set(name);
    setFeedback(`${name} geladen.`, false);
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
      options.reader.showTextScreen();
      options.program.clear();
      for (const p of result.lines) options.program.set(p.line, p.stmts);
    } finally {
      input.value = '';
    }
  }

  // Initial render + subscribe.
  renderBody();
  unsubStore = options.tapeStore.subscribe(() => renderBody());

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
