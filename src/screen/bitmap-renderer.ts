// BitmapRenderer — DOM-brug voor BitmapState (slice 8, US-012).
// Subscribes op dirty-signal, RAF-batched flush via putImageData.
// Palet uit ADR-0002 via hexFor(); converteert naar RGBA Uint8ClampedArray.

import type { BitmapState } from './bitmap-state';
import { BITMAP_HEIGHT, BITMAP_WIDTH } from './bitmap-state';
import { hexFor } from './palette';

export interface BitmapRenderer {
  mount(canvas: HTMLCanvasElement): void;
  unmount(): void;
  flush(): void;
}

function hexToRgb(hex: string): [number, number, number] {
  // hex is '#RRGGBB'
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

export function makeBitmapRenderer(state: BitmapState, doc: Document): BitmapRenderer {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let imageData: ImageData | null = null;
  let rafId: number | null = null;
  let unsub: (() => void) | null = null;

  // Lookup-table 16 kleuren → RGB. Kleur 0 = transparent; voor bitmap
  // gebruiken we bg-kleur 4 als fallback (consistent met ADR-0002 §Kleur 0).
  const palette: Array<[number, number, number]> = [];
  for (let i = 0; i < 16; i++) {
    const hex = hexFor(i === 0 ? 4 : i);
    palette.push(hex ? hexToRgb(hex) : [0, 0, 0]);
  }

  const flush = (): void => {
    if (!canvas || !ctx || !imageData) return;
    const buf = state.buffer;
    const data = imageData.data;
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i] ?? 0;
      const rgb = palette[c] ?? [0, 0, 0];
      const off = i * 4;
      data[off] = rgb[0] ?? 0;
      data[off + 1] = rgb[1] ?? 0;
      data[off + 2] = rgb[2] ?? 0;
      data[off + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
  };

  const schedule = (): void => {
    if (rafId !== null) return;
    const view = doc.defaultView ?? globalThis;
    rafId = view.requestAnimationFrame(() => {
      rafId = null;
      flush();
    });
  };

  return {
    mount(c: HTMLCanvasElement): void {
      canvas = c;
      canvas.width = BITMAP_WIDTH;
      canvas.height = BITMAP_HEIGHT;
      ctx = canvas.getContext('2d');
      if (ctx) imageData = ctx.createImageData(BITMAP_WIDTH, BITMAP_HEIGHT);
      unsub = state.subscribe(schedule);
      schedule();
    },
    unmount(): void {
      unsub?.();
      unsub = null;
      canvas = null;
      ctx = null;
      imageData = null;
    },
    flush,
  };
}
