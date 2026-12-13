// Tests-helper: houd gestarte input-readers bij en stop ze in afterEach,
// zodat window-keydown-listeners niet stapelen tussen tests. Loste de
// flaky dubbele-Break-regel in AC-013.6 op; gebruik dezelfde helper
// in elke spec-file die `makeInputReader(...).start()` doet.

import { afterEach } from 'vitest';
import type { InputReader } from '../../src/ui/input-reader';

const activeReaders: InputReader[] = [];

export function trackReader(r: InputReader): InputReader {
  activeReaders.push(r);
  return r;
}

afterEach(() => {
  while (activeReaders.length > 0) {
    const r = activeReaders.pop();
    r?.stop();
  }
});
