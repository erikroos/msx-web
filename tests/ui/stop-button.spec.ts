import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountStopButton } from '../../src/ui/stop-button';

describe('stop-button (BR-13)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('mount creëert knop met [STOP] label', () => {
    const onStop = vi.fn();
    mountStopButton(document, { onStop });
    const btn = document.getElementById('stop-button');
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toBe('[STOP]');
  });

  it('klik op knop triggert onStop wanneer zichtbaar', () => {
    const onStop = vi.fn();
    const sb = mountStopButton(document, { onStop });
    sb.show();
    const btn = document.getElementById('stop-button') as HTMLButtonElement;
    btn.click();
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('Esc triggert onStop wanneer zichtbaar', () => {
    const onStop = vi.fn();
    const sb = mountStopButton(document, { onStop });
    sb.show();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('Esc triggert géén onStop wanneer verborgen', () => {
    const onStop = vi.fn();
    mountStopButton(document, { onStop });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onStop).not.toHaveBeenCalled();
  });

  it('destroy verwijdert knop + listener', () => {
    const onStop = vi.fn();
    const sb = mountStopButton(document, { onStop });
    sb.show();
    sb.destroy();
    expect(document.getElementById('stop-button')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onStop).not.toHaveBeenCalled();
  });
});
