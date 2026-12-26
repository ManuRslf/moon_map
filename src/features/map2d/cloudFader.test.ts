import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCloudFader } from './cloudFader';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(fadeMs = 300) {
  const calls: string[] = [];
  const fader = createCloudFader<string>({
    fadeMs: () => fadeMs,
    put: (slot, picture) => calls.push(`put ${picture} in ${String(slot)}`),
    fade: (slot, opacity) => calls.push(`${String(slot)} to ${String(opacity)}`),
    clear: () => calls.push('clear'),
  });
  const since = () => calls.splice(0);
  return { fader, since };
}

describe('createCloudFader', () => {
  it('the first clouds fade in; the next hour takes their place in the other layer', () => {
    const { fader, since } = setup();
    fader.show('21h');
    expect(since()).toEqual(['put 21h in 0', '0 to 1']);
    vi.advanceTimersByTime(300);
    fader.show('22h');
    expect(since()).toEqual(['put 22h in 1', '1 to 1', '0 to 0']);
    vi.advanceTimersByTime(300);
    fader.show('23h');
    expect(since()).toEqual(['put 23h in 0', '0 to 1', '1 to 0']);
  });

  it('one fade at a time: during it only the latest hour waits', () => {
    const { fader, since } = setup();
    fader.show('21h');
    fader.show('22h');
    fader.show('23h');
    expect(since()).toEqual(['put 21h in 0', '0 to 1']);
    vi.advanceTimersByTime(300);
    expect(since()).toEqual(['put 23h in 1', '1 to 1', '0 to 0']);
    vi.advanceTimersByTime(1000);
    expect(since()).toEqual([]);
  });

  it('hiding drops what is shown and what waits; showing starts again', () => {
    const { fader, since } = setup();
    fader.show('21h');
    fader.show('22h');
    fader.hide();
    expect(since().at(-1)).toBe('clear');
    vi.advanceTimersByTime(1000);
    expect(since()).toEqual([]);
    fader.show('23h');
    expect(since()).toEqual(['put 23h in 0', '0 to 1']);
  });

  it('hiding nothing does nothing', () => {
    const { fader, since } = setup();
    fader.hide();
    expect(since()).toEqual([]);
  });
});
