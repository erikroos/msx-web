// BitmapState — in-memory 256×192 pixel-buffer voor SCREEN 2 (slice 8, US-012).
// DOM-vrij; subscribers krijgen een dirty-signal, renderer flusht.
// Primitieven: setPixel/pget/clear/line/box/boxFill/circle/paint.
// Clipping (BR-27): coords buiten canvas = no-op, voor alle primitieven.
// Kleurvalidatie zit in de caller (runtime); hier geen check.

export const BITMAP_WIDTH = 256;
export const BITMAP_HEIGHT = 192;

type Listener = () => void;

export class BitmapState {
  private readonly pixels = new Uint8Array(BITMAP_WIDTH * BITMAP_HEIGHT);
  private readonly listeners = new Set<Listener>();

  constructor() {
    this.pixels.fill(4);
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private idx(x: number, y: number): number {
    return y * BITMAP_WIDTH + x;
  }

  pget(x: number, y: number): number {
    if (x < 0 || x >= BITMAP_WIDTH || y < 0 || y >= BITMAP_HEIGHT) return 0;
    return this.pixels[this.idx(x, y)] ?? 0;
  }

  /** Raw pixel-array (read-only view); gebruikt door renderer voor putImageData. */
  get buffer(): Uint8Array {
    return this.pixels;
  }

  clear(bg: number): void {
    this.pixels.fill(bg);
    this.notify();
  }

  setPixel(x: number, y: number, c: number): void {
    if (x < 0 || x >= BITMAP_WIDTH || y < 0 || y >= BITMAP_HEIGHT) return;
    this.pixels[this.idx(x, y)] = c;
    this.notify();
  }

  private setPixelNoNotify(x: number, y: number, c: number): void {
    if (x < 0 || x >= BITMAP_WIDTH || y < 0 || y >= BITMAP_HEIGHT) return;
    this.pixels[this.idx(x, y)] = c;
  }

  /** Bresenham line. */
  line(x1: number, y1: number, x2: number, y2: number, c: number): void {
    let x = Math.trunc(x1);
    let y = Math.trunc(y1);
    const xe = Math.trunc(x2);
    const ye = Math.trunc(y2);
    const dx = Math.abs(xe - x);
    const dy = Math.abs(ye - y);
    const sx = x < xe ? 1 : -1;
    const sy = y < ye ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      this.setPixelNoNotify(x, y, c);
      if (x === xe && y === ye) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
    this.notify();
  }

  box(x1: number, y1: number, x2: number, y2: number, c: number): void {
    const xl = Math.min(x1, x2);
    const xr = Math.max(x1, x2);
    const yt = Math.min(y1, y2);
    const yb = Math.max(y1, y2);
    this.line(xl, yt, xr, yt, c);
    this.line(xl, yb, xr, yb, c);
    this.line(xl, yt, xl, yb, c);
    this.line(xr, yt, xr, yb, c);
  }

  boxFill(x1: number, y1: number, x2: number, y2: number, c: number): void {
    const xl = Math.min(x1, x2);
    const xr = Math.max(x1, x2);
    const yt = Math.min(y1, y2);
    const yb = Math.max(y1, y2);
    for (let y = yt; y <= yb; y++) {
      for (let x = xl; x <= xr; x++) this.setPixelNoNotify(x, y, c);
    }
    this.notify();
  }

  /** Midpoint-cirkel; r=0 → één pixel. Negatief r wordt in de runtime geweigerd. */
  circle(cx: number, cy: number, r: number, c: number): void {
    const cxi = Math.trunc(cx);
    const cyi = Math.trunc(cy);
    const ri = Math.trunc(r);
    if (ri === 0) {
      this.setPixelNoNotify(cxi, cyi, c);
      this.notify();
      return;
    }
    let x = ri;
    let y = 0;
    let err = 1 - x;
    while (x >= y) {
      this.setPixelNoNotify(cxi + x, cyi + y, c);
      this.setPixelNoNotify(cxi + y, cyi + x, c);
      this.setPixelNoNotify(cxi - x, cyi + y, c);
      this.setPixelNoNotify(cxi - y, cyi + x, c);
      this.setPixelNoNotify(cxi + x, cyi - y, c);
      this.setPixelNoNotify(cxi + y, cyi - x, c);
      this.setPixelNoNotify(cxi - x, cyi - y, c);
      this.setPixelNoNotify(cxi - y, cyi - x, c);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x) + 1;
      }
    }
    this.notify();
  }

  /** Flood-fill vanaf (x,y) met kleur c; stopt bij elke pixel met andere kleur dan de startpixel.
   * Startpunt buiten canvas is no-op (BR-27). Iteratief (stack) om stack-overflow te vermijden. */
  paint(x: number, y: number, c: number): void {
    const xi = Math.trunc(x);
    const yi = Math.trunc(y);
    if (xi < 0 || xi >= BITMAP_WIDTH || yi < 0 || yi >= BITMAP_HEIGHT) return;
    const target = this.pixels[this.idx(xi, yi)] ?? 0;
    if (target === c) return;
    const stack: Array<[number, number]> = [[xi, yi]];
    while (stack.length > 0) {
      const top = stack.pop();
      if (!top) break;
      const [sx, sy] = top;
      if (sx < 0 || sx >= BITMAP_WIDTH || sy < 0 || sy >= BITMAP_HEIGHT) continue;
      if (this.pixels[this.idx(sx, sy)] !== target) continue;
      this.pixels[this.idx(sx, sy)] = c;
      stack.push([sx + 1, sy]);
      stack.push([sx - 1, sy]);
      stack.push([sx, sy + 1]);
      stack.push([sx, sy - 1]);
    }
    this.notify();
  }
}
