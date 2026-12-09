import { describe, expect, it } from 'vitest';
import { cachedNextGoodTime } from './verdict';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const TROMSO = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };
const HOUR = 3_600_000;

describe('cachedNextGoodTime', () => {
  // Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
  const noon = new Date('2026-12-23T11:00:00Z');

  it('reuses the answer from a later start in the same poor stretch', () => {
    const first = cachedNextGoodTime(PARIS, noon, true);
    expect(first).not.toBeNull();
    const later = cachedNextGoodTime(PARIS, new Date(noon.getTime() + 2 * HOUR), true);
    expect(later).toBe(first);
  });

  it('reuses the answer for a start in the same 10 minutes, even going back', () => {
    const first = cachedNextGoodTime(PARIS, new Date('2026-12-23T11:09:00Z'), true);
    expect(cachedNextGoodTime(PARIS, new Date('2026-12-23T11:01:00Z'), true)).toBe(first);
  });

  it('remembers that there is no good time', () => {
    const midnightSun = new Date('2026-06-10T12:00:00Z');
    expect(cachedNextGoodTime(TROMSO, midnightSun, true)).toBeNull();
    expect(cachedNextGoodTime(TROMSO, new Date(midnightSun.getTime() + 60_000), true)).toBeNull();
  });

  it('searches again from a later start when the answer was only good', () => {
    // Antarctic midsummer: no great view within 30 days, so the answer is the first good one.
    const antarctic = { latitude: -66, longitude: 140, elevationM: 0 };
    const first = cachedNextGoodTime(antarctic, new Date('2026-12-09T12:00:00Z'), true);
    expect(first?.quality).toBe('good');
    const later = cachedNextGoodTime(antarctic, new Date('2026-12-10T12:00:00Z'), true);
    expect(later).not.toBe(first);
  });

  it('searches again for another place or refraction setting', () => {
    const first = cachedNextGoodTime(PARIS, noon, true);
    expect(cachedNextGoodTime(PARIS, noon, false)).not.toBe(first);
    expect(cachedNextGoodTime({ ...PARIS, latitude: 48.9 }, noon, true)).not.toBe(first);
  });
});
