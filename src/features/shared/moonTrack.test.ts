import { describe, expect, it } from 'vitest';
import { cachedMoonTrack, TRACK_CACHE_SIZE } from './moonTrack';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const HOUR = 3_600_000;
const t0 = Date.parse('2026-03-28T00:00:00Z');

describe('cachedMoonTrack', () => {
  it('same inputs return the same array', () => {
    const first = cachedMoonTrack(PARIS, t0, t0 + HOUR, 10, true);
    expect(first).toHaveLength(7);
    expect(cachedMoonTrack({ ...PARIS }, t0, t0 + HOUR, 10, true)).toBe(first);
    expect(cachedMoonTrack(PARIS, t0, t0 + HOUR, 10, false)).not.toBe(first);
  });

  it('one window too many evicts the least recently used', () => {
    const windowAt = (h: number) =>
      cachedMoonTrack(PARIS, t0 + h * HOUR, t0 + (h + 1) * HOUR, 30, true);
    const [a, b] = [windowAt(100), windowAt(101)];
    for (let h = 102; h < 100 + TRACK_CACHE_SIZE; h += 1) windowAt(h); // cache now full
    expect(windowAt(100)).toBe(a); // touching A makes B the least recently used
    windowAt(100 + TRACK_CACHE_SIZE); // one too many: B goes
    expect(windowAt(100)).toBe(a);
    expect(windowAt(101)).not.toBe(b);
  });
});
