import { describe, expect, it } from 'vitest';
import type { ViewingQuality } from '../../core/astro/viewing';
import type { Clouds, PlaceForecast } from '../../core/weather/types';
import { outlookOf } from '../../core/weather/verdict';
import { cachedNextGoodTime, verdictText } from './verdict';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const TROMSO = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };
const HOUR = 3_600_000;

describe('cachedNextGoodTime', () => {
  // Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
  const noon = new Date('2026-12-23T11:00:00Z');

  it('reuses the answer from a later start in the same poor stretch', () => {
    const first = cachedNextGoodTime(PARIS, noon, true, null);
    expect(first).not.toBeNull();
    const later = cachedNextGoodTime(PARIS, new Date(noon.getTime() + 2 * HOUR), true, null);
    expect(later).toBe(first);
  });

  it('reuses the answer for a start in the same 10 minutes, even going back', () => {
    const first = cachedNextGoodTime(PARIS, new Date('2026-12-23T11:09:00Z'), true, null);
    expect(cachedNextGoodTime(PARIS, new Date('2026-12-23T11:01:00Z'), true, null)).toBe(first);
  });

  it('remembers that there is no good time', () => {
    const midnightSun = new Date('2026-06-10T12:00:00Z');
    expect(cachedNextGoodTime(TROMSO, midnightSun, true, null)).toBeNull();
    expect(
      cachedNextGoodTime(TROMSO, new Date(midnightSun.getTime() + 60_000), true, null),
    ).toBeNull();
  });

  it('searches again from a later start when the answer was only good', () => {
    // Antarctic midsummer: no great view within 30 days, so the answer is the first good one.
    const antarctic = { latitude: -66, longitude: 140, elevationM: 0 };
    const first = cachedNextGoodTime(antarctic, new Date('2026-12-09T12:00:00Z'), true, null);
    expect(first?.quality).toBe('good');
    const later = cachedNextGoodTime(antarctic, new Date('2026-12-10T12:00:00Z'), true, null);
    expect(later).not.toBe(first);
  });

  it('searches again for another place or refraction setting', () => {
    const first = cachedNextGoodTime(PARIS, noon, true, null);
    expect(cachedNextGoodTime(PARIS, noon, false, null)).not.toBe(first);
    expect(cachedNextGoodTime({ ...PARIS, latitude: 48.9 }, noon, true, null)).not.toBe(first);
  });
});

/** 16 days from 23 December 2026, every run cloudy before `clearsAt` and clear from then on. */
function clearingForecast(clearsAt: Date): PlaceForecast {
  const start = Date.parse('2026-12-23T00:00:00Z');
  const hours = Array.from({ length: 384 }, (_, k) => start + k * HOUR);
  const none = hours.map(() => null);
  return {
    hours,
    members: [hours.map((ms) => (ms < clearsAt.getTime() ? 100 : 0))],
    layers: { low: none, mid: none, high: none, rainMm: none, visibilityM: none },
    runAt: new Date(start),
    layersRunAt: new Date(start),
  };
}

describe('cachedNextGoodTime with a forecast', () => {
  const noon = new Date('2026-12-23T11:00:00Z');

  it('waits for the clouds to clear, and searches again for another forecast', () => {
    const clearsAt = new Date('2026-12-25T12:00:00Z');
    const next = cachedNextGoodTime(PARIS, noon, true, clearingForecast(clearsAt));
    expect(next).toMatchObject({ quality: 'great', clouds: 'clear' });
    expect(next?.time.getTime()).toBeGreaterThan(clearsAt.getTime());
    const unknown = cachedNextGoodTime(PARIS, noon, true, null);
    expect(unknown?.clouds).toBe('unknown');
    expect(unknown?.time.getTime()).toBeLessThan(clearsAt.getTime());
  });
});

describe('verdictText', () => {
  const clouds = (clearChance: number): Clouds => ({
    clearChance,
    median: 50,
    low10: 0,
    high90: 100,
  });
  const NIGHT: ViewingQuality = { quality: 'great', sky: 'night' };
  const DUSK: ViewingQuality = { quality: 'good', sky: 'twilight' };
  const DAY: ViewingQuality = { quality: 'good', sky: 'day' };
  const text = (quality: ViewingQuality, sky: Clouds | null, unknown = 'clouds not known yet') =>
    verdictText({
      quality,
      verdict: outlookOf(quality, sky),
      clouds: sky,
      unknown,
      altitudeDeg: 63,
      azimuthDeg: 180,
      illuminatedFraction: 0.85,
    });

  it('says it is a good time, and how sure the clear sky is', () => {
    expect(text(NIGHT, clouds(0.72))).toEqual({
      headline: 'Great night to see the Moon',
      detail: '63° up in the south, 85% lit · 72% chance of clear sky',
    });
    expect(text(DUSK, clouds(1)).headline).toBe('Good time to see the Moon');
  });

  it('hedges when the clouds could go either way, or are unknown', () => {
    expect(text(NIGHT, clouds(0.45))).toEqual({
      headline: 'Great night, if the clouds hold off',
      detail: '63° up in the south, 85% lit · 45% chance of clear sky',
    });
    expect(text(NIGHT, null)).toEqual({
      headline: 'Great night, if the sky is clear',
      detail: '63° up in the south, 85% lit · clouds not known yet',
    });
    expect(text(DUSK, null, 'checking the clouds…').detail).toContain('checking the clouds…');
  });

  it('says the Moon is pale in daylight', () => {
    expect(text(DAY, clouds(0.8))).toEqual({
      headline: 'The Moon is up in daylight, pale but visible',
      detail: '63° up in the south, 85% lit · 80% chance of clear sky',
    });
    expect(text(DAY, clouds(0.45)).headline).toBe('Visible in daylight, if the clouds hold off');
    expect(text(DAY, null).headline).toBe('Visible in daylight, if the sky is clear');
  });

  it('gives the one reason for a poor time', () => {
    expect(text(NIGHT, clouds(0.06))).toEqual({
      headline: 'Poor time: clouds are likely',
      detail: '6% chance of clear sky',
    });
    const poor = (reason: 'below' | 'low' | 'thin') =>
      verdictText({
        quality: { quality: 'poor', reason },
        verdict: { outlook: 'down', because: 'moon' },
        clouds: null,
        unknown: '',
        altitudeDeg: 4.6,
        azimuthDeg: 90,
        illuminatedFraction: 0.046,
      });
    expect(poor('below')).toEqual({
      headline: 'Poor time to see the Moon',
      detail: 'It is below the horizon',
    });
    expect(poor('low').detail).toBe('It is only 4.6° above the horizon');
    expect(poor('thin').detail).toBe('It is only 4.6% lit');
  });
});
