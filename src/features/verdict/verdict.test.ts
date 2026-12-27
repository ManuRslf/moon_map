import { describe, expect, it } from 'vitest';
import type { PoorReason, ViewingQuality } from '../../core/astro/viewing';
import type { Clouds, Layers, PlaceForecast } from '../../core/weather/types';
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
    layers: { low: none, mid: none, high: none, rainMm: none, visibilityM: none, code: none },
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

describe('cachedNextGoodTime with fog', () => {
  it('waits for the fog to lift, even under a clear sky', () => {
    const noon = new Date('2026-12-23T11:00:00Z');
    const lifts = Date.parse('2026-12-25T12:00:00Z');
    const clear = clearingForecast(new Date(0));
    const foggy: PlaceForecast = {
      ...clear,
      layers: { ...clear.layers, visibilityM: clear.hours.map((ms) => (ms < lifts ? 200 : 9000)) },
    };
    expect(cachedNextGoodTime(PARIS, noon, true, clear)?.time.getTime()).toBeLessThan(lifts);
    const next = cachedNextGoodTime(PARIS, noon, true, foggy);
    expect(next).toMatchObject({ quality: 'great', clouds: 'clear' });
    expect(next?.time.getTime()).toBeGreaterThan(lifts);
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
  const text = (
    quality: ViewingQuality,
    sky: Clouds | null,
    unknown = 'Clouds not known yet',
    layers: Layers | null = null,
  ) => verdictText({ quality, verdict: outlookOf(quality, sky, layers), clouds: sky, unknown });

  it('says it is a good time, and how sure the clear sky is', () => {
    expect(text(NIGHT, clouds(0.72))).toEqual({
      headline: 'Great time to see the Moon',
      detail: '72% chance of clear sky',
    });
    expect(text(DUSK, clouds(1)).headline).toBe('Good time to see the Moon');
  });

  it('hedges when the clouds could go either way, or are unknown', () => {
    expect(text(NIGHT, clouds(0.45))).toEqual({
      headline: 'Clouds may hide the Moon',
      detail: '45% chance of clear sky',
    });
    expect(text(NIGHT, null)).toEqual({
      headline: 'Great time if the sky is clear',
      detail: 'Clouds not known yet',
    });
    expect(text(DUSK, null, 'Checking the clouds')).toEqual({
      headline: 'Good time if the sky is clear',
      detail: 'Checking the clouds',
    });
  });

  it('names fog and thin clouds', () => {
    const high = { low: 0, mid: 0, high: 90, rainMm: 0, visibilityM: 24_000, code: 3 };
    const fog = { ...high, visibilityM: 200, code: 45 };
    const words = (chance: number, layers: Layers) => text(NIGHT, clouds(chance), '', layers);
    expect(words(0.84, fog)).toEqual({
      headline: 'Fog may hide the Moon',
      detail: '84% chance of clear sky above',
    });
    expect(words(0.1, fog).headline).toBe('Probably too foggy');
    expect(words(0.1, high)).toEqual({
      headline: 'Thin clouds may dim the Moon',
      detail: '10% chance of clear sky',
    });
  });

  it('says the Moon is pale in daylight', () => {
    expect(text(DAY, clouds(0.8))).toEqual({
      headline: 'Visible but pale in daylight',
      detail: '80% chance of clear sky',
    });
    expect(text(DAY, clouds(0.45)).headline).toBe('Clouds may hide the Moon');
    expect(text(DAY, null).headline).toBe('Visible if the sky is clear');
  });

  it('gives the one reason for a poor time', () => {
    expect(text(NIGHT, clouds(0.06))).toEqual({
      headline: 'Probably too cloudy',
      detail: '6% chance of clear sky',
    });
    const poor = (reason: PoorReason) => text({ quality: 'poor', reason }, clouds(1));
    expect(poor('below')).toEqual({ headline: 'The Moon is not up', detail: null });
    expect(poor('low')).toEqual({ headline: 'The Moon is too low', detail: null });
    expect(poor('thin')).toEqual({ headline: 'The Moon is too thin', detail: null });
  });
});
