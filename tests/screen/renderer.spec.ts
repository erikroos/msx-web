import { beforeEach, describe, expect, it } from 'vitest';
import { makeRenderer } from '../../src/screen/renderer';
import { ScreenState } from '../../src/screen/screen';

describe('screen renderer (DOM)', () => {
  let screen: ScreenState;
  let container: HTMLElement;
  let renderer: ReturnType<typeof makeRenderer>;

  beforeEach(() => {
    document.body.innerHTML = '<div id="screen"></div>';
    container = document.getElementById('screen') as HTMLElement;
    screen = new ScreenState();
    renderer = makeRenderer(screen, document);
    renderer.mount(container);
  });

  it('mount creëert 24 rijen × 40 cellen', () => {
    const rows = container.querySelectorAll('.row');
    expect(rows.length).toBe(24);
    const cells = rows[0]?.querySelectorAll('.cell');
    expect(cells?.length).toBe(40);
  });

  it('elke cel heeft data-fg="15" data-bg="4" (defaults)', () => {
    const cell = container.querySelector('.cell') as HTMLElement;
    expect(cell.dataset.fg).toBe('15');
    expect(cell.dataset.bg).toBe('4');
    expect(cell.textContent).toBe(' ');
  });

  it('data-mode attribute = "0" bij start', () => {
    expect(container.dataset.mode).toBe('0');
  });

  it('CSS-vars --msx-bg-effective en --msx-border-effective worden gezet', () => {
    expect(container.style.getPropertyValue('--msx-bg-effective')).toBe('#5955E0');
    expect(container.style.getPropertyValue('--msx-border-effective')).toBe('#5955E0');
  });

  it('writeChar + flush update de cel-DOM', () => {
    screen.writeChar(65);
    renderer.flush();
    const cell = container.querySelector('.cell') as HTMLElement;
    expect(cell.textContent).toBe('A');
    expect(cell.dataset.fg).toBe('15');
  });

  it('setColor + flush update CSS-vars', () => {
    screen.setColor(1, 2, 3);
    renderer.flush();
    expect(container.style.getPropertyValue('--msx-bg-effective')).toBe('#3EB849'); // Medium Green
    expect(container.style.getPropertyValue('--msx-border-effective')).toBe('#74D07D'); // Light Green
  });

  it('setScreen(1) + flush herbouwt grid naar 32 kolommen', () => {
    screen.setScreen(1);
    renderer.flush();
    const rows = container.querySelectorAll('.row');
    expect(rows.length).toBe(24);
    expect(rows[0]?.querySelectorAll('.cell').length).toBe(32);
    expect(container.dataset.mode).toBe('1');
  });

  it('CLS via writeChar(12) + flush wist alle cellen naar spatie', () => {
    screen.writeString('HI');
    renderer.flush();
    expect((container.querySelector('.cell') as HTMLElement).textContent).toBe('H');
    screen.writeChar(12);
    renderer.flush();
    const cells = Array.from(container.querySelectorAll('.cell'));
    for (const c of cells) {
      expect(c.textContent).toBe(' ');
    }
  });

  it('kleur 0 → cel heeft data-fg="0"/data-bg="0"', () => {
    screen.setColor(0, 0);
    screen.writeChar(66);
    renderer.flush();
    const cell = container.querySelector('.cell') as HTMLElement;
    expect(cell.dataset.fg).toBe('0');
    expect(cell.dataset.bg).toBe('0');
  });

  // Slice 5b
  it('cursor-sprite bestaat met data-col="1" data-row="1" bij mount', () => {
    const cursor = container.querySelector('.cursor') as HTMLElement | null;
    expect(cursor).not.toBeNull();
    expect(cursor?.dataset.col).toBe('1');
    expect(cursor?.dataset.row).toBe('1');
  });

  it('writeString + flush → cursor-sprite data-col/row volgt cursor', () => {
    screen.writeString('HI');
    renderer.flush();
    const cursor = container.querySelector('.cursor') as HTMLElement;
    expect(cursor.dataset.col).toBe('3');
    expect(cursor.dataset.row).toBe('1');
  });

  it('container.dataset.run default "0"', () => {
    expect(container.dataset.run).toBe('0');
  });
});
