// ScreenRenderer — DOM-brug voor BitmapState + SpriteState (slices 8 + 9).
// Subscribes op dirty-signal van beide, RAF-batched flush via putImageData.
// Palet uit ADR-0002 via hexFor(); converteert naar RGBA Uint8ClampedArray.
// Rendering per frame: bitmap eerst, dan sprites van index 15 → 0 (lagere index bovenop).

import type { BitmapState } from './bitmap-state';
import { BITMAP_HEIGHT, BITMAP_WIDTH } from './bitmap-state';
import { hexFor } from './palette';
import type { SpriteState } from './sprite-state';
import { SPRITE_COUNT } from './sprite-state';

export interface ScreenRenderer {
  mount(canvas: HTMLCanvasElement): void;
  unmount(): void;
  flush(): void;
}

function hexToRgb(hex: string): [number, number, number] {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

export function makeScreenRenderer(
  bitmapState: BitmapState,
  spriteState: SpriteState,
  doc: Document,
): ScreenRenderer {
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let imageData: ImageData | null = null;
  let rafId: number | null = null;
  let unsubBitmap: (() => void) | null = null;
  let unsubSprite: (() => void) | null = null;

  const palette: Array<[number, number, number]> = [];
  for (let i = 0; i < 16; i++) {
    const hex = hexFor(i === 0 ? 4 : i);
    palette.push(hex ? hexToRgb(hex) : [0, 0, 0]);
  }

  const renderBitmap = (data: Uint8ClampedArray): void => {
    const buf = bitmapState.buffer;
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i] ?? 0;
      const rgb = palette[c] ?? [0, 0, 0];
      const off = i * 4;
      data[off] = rgb[0] ?? 0;
      data[off + 1] = rgb[1] ?? 0;
      data[off + 2] = rgb[2] ?? 0;
      data[off + 3] = 255;
    }
  };

  // Teken 1 pixel in ImageData mits binnen canvas-grenzen (per-pixel-clipping, BR-30).
  const paintPixel = (
    data: Uint8ClampedArray,
    x: number,
    y: number,
    rgb: readonly number[],
  ): void => {
    if (x < 0 || x >= BITMAP_WIDTH || y < 0 || y >= BITMAP_HEIGHT) return;
    const off = (y * BITMAP_WIDTH + x) * 4;
    data[off] = rgb[0] ?? 0;
    data[off + 1] = rgb[1] ?? 0;
    data[off + 2] = rgb[2] ?? 0;
    data[off + 3] = 255;
  };

  // Teken één 8×8-blok van 8 bytes op (originX, originY). MSB = linkse pixel.
  const paintBlock = (
    data: Uint8ClampedArray,
    bytes: Uint8Array,
    offset: number,
    originX: number,
    originY: number,
    rgb: readonly number[],
  ): void => {
    for (let row = 0; row < 8; row++) {
      const byte = bytes[offset + row] ?? 0;
      for (let col = 0; col < 8; col++) {
        if ((byte & (0x80 >> col)) !== 0) {
          paintPixel(data, originX + col, originY + row, rgb);
        }
      }
    }
  };

  const renderSprite = (data: Uint8ClampedArray, slotIndex: number): void => {
    const slot = spriteState.allSlots()[slotIndex];
    if (!slot) return;
    // Kleur 0 = transparent → sprite onzichtbaar (BR-30, AC-015.6).
    if (slot.c === 0) return;
    const pattern = spriteState.getPattern(slot.p);
    // Lege pattern → sprite onzichtbaar (BR-29/31, AC-015.15).
    if (pattern.length === 0) return;
    const rgb = palette[slot.c] ?? [0, 0, 0];
    if (pattern.length === 8) {
      // 8×8: 8 bytes op (x, y).
      paintBlock(data, pattern, 0, slot.x, slot.y, rgb);
    } else if (pattern.length === 32) {
      // 16×16 MSX L-vormig: TL (0..7), BL (8..15), TR (16..23), BR (24..31).
      paintBlock(data, pattern, 0, slot.x, slot.y, rgb);
      paintBlock(data, pattern, 8, slot.x, slot.y + 8, rgb);
      paintBlock(data, pattern, 16, slot.x + 8, slot.y, rgb);
      paintBlock(data, pattern, 24, slot.x + 8, slot.y + 8, rgb);
    }
  };

  const flush = (): void => {
    if (!canvas || !ctx || !imageData) return;
    const data = imageData.data;
    renderBitmap(data);
    // Loop van 15 → 0: hogere index eerst, lagere index tekent erbovenop (BR-31, AC-015.10).
    for (let i = SPRITE_COUNT - 1; i >= 0; i--) {
      renderSprite(data, i);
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
      unsubBitmap = bitmapState.subscribe(schedule);
      unsubSprite = spriteState.subscribe(schedule);
      schedule();
    },
    unmount(): void {
      unsubBitmap?.();
      unsubSprite?.();
      unsubBitmap = null;
      unsubSprite = null;
      canvas = null;
      ctx = null;
      imageData = null;
    },
    flush,
  };
}
