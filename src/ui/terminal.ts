import { run } from '../interpreter/runtime';

export function mountTerminal(doc: Document): void {
  const form = doc.getElementById('prompt') as HTMLFormElement | null;
  const input = doc.getElementById('cmd') as HTMLInputElement | null;
  const output = doc.getElementById('output');

  if (!form || !input || !output) {
    throw new Error('mountTerminal: required DOM elements not found');
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const line = input.value;
    const result = run(line);

    if (result !== null) {
      const row = doc.createElement('div');
      row.className = 'line';
      row.dataset.kind = result.kind;
      row.textContent = result.text;
      output.appendChild(row);
    }

    input.value = '';
    input.focus();
  });
}
