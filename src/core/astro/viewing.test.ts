import { describe, expect, it } from 'vitest';
import type { Observer } from '../types';
import { moonPosition } from './moon';
import { moonIllumination } from './phase';
import { sunAltitude } from './sun';
import { nextGoodTime, viewingQuality, viewingSearchStart } from './viewing';

const PARIS = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const TROMSO = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };
/** Antarctic coast near Dumont d'Urville: bright summer nights, a low Moon. */
const ANTARCTIC = { latitude: -66, longitude: 140, elevationM: 0 };
const HOUR = 3_600_000;
const STEP = 600_000;

const night = { sunAltitudeDeg: -20 };

const verdictAt = (observer: Observer, at: Date) =>
  viewingQuality({
    moonAltitudeDeg: moonPosition(observer, at, { refraction: true }).altitudeDeg,
    illuminatedFraction: moonIllumination(observer, at).illuminatedFraction,
    sunAltitudeDeg: sunAltitude(observer, at),
  });
const quality = (observer: Observer, at: Date) => verdictAt(observer, at).quality;

describe('viewingQuality', () => {
  it('is poor below the horizon, before any other reason', () => {
    expect(viewingQuality({ ...night, moonAltitudeDeg: -3, illuminatedFraction: 0.02 })).toEqual({
      quality: 'poor',
      reason: 'below',
    });
  });

  it('is poor when the Moon is low or thin', () => {
    expect(viewingQuality({ ...night, moonAltitudeDeg: 3, illuminatedFraction: 0.9 })).toEqual({
      quality: 'poor',
      reason: 'low',
    });
    expect(viewingQuality({ ...night, moonAltitudeDeg: 40, illuminatedFraction: 0.05 })).toEqual({
      quality: 'poor',
      reason: 'thin',
    });
  });

  it('is great when high, at least half lit and not in daylight', () => {
    expect(viewingQuality({ ...night, moonAltitudeDeg: 40, illuminatedFraction: 0.9 })).toEqual({
      quality: 'great',
      sky: 'night',
    });
    expect(
      viewingQuality({ sunAltitudeDeg: -3, moonAltitudeDeg: 15, illuminatedFraction: 0.5 }),
    ).toEqual({ quality: 'great', sky: 'twilight' });
  });

  it('is only good in daylight, low in the sky or under half lit', () => {
    const good = (sky: string) => ({ quality: 'good', sky });
    expect(
      viewingQuality({ sunAltitudeDeg: 20, moonAltitudeDeg: 40, illuminatedFraction: 0.9 }),
    ).toEqual(good('day'));
    expect(viewingQuality({ ...night, moonAltitudeDeg: 10, illuminatedFraction: 0.9 })).toEqual(
      good('night'),
    );
    expect(viewingQuality({ ...night, moonAltitudeDeg: 40, illuminatedFraction: 0.3 })).toEqual(
      good('night'),
    );
  });
});

describe('viewingSearchStart', () => {
  it('is the next whole 10 minutes, strictly after the start', () => {
    expect(viewingSearchStart(new Date('2026-12-23T11:00:00Z'))).toBe(
      Date.parse('2026-12-23T11:10:00Z'),
    );
    expect(viewingSearchStart(new Date('2026-12-23T11:09:59Z'))).toBe(
      Date.parse('2026-12-23T11:10:00Z'),
    );
  });
});

describe('nextGoodTime', () => {
  // Paris at noon the day before the December 2026 full Moon: the Moon is below the horizon.
  const noon = new Date('2026-12-23T11:00:00Z');

  it('finds the first great time, to 10 minutes, the same evening', () => {
    expect(quality(PARIS, noon)).toBe('poor');
    const next = nextGoodTime(PARIS, noon, true);
    expect(next?.quality).toBe('great');
    if (!next) throw new Error('expected a time');
    const found = next.time;
    expect(found.getTime()).toBeGreaterThan(noon.getTime());
    expect(found.getTime()).toBeLessThan(noon.getTime() + 12 * HOUR);
    expect(found.getTime() % STEP).toBe(0);
    expect(quality(PARIS, found)).toBe('great');
    expect(quality(PARIS, new Date(found.getTime() - STEP))).not.toBe('great');
  });

  it('is the next 10-minute mark when the view is already great', () => {
    const evening = new Date('2026-12-23T20:03:00Z');
    expect(quality(PARIS, evening)).toBe('great');
    expect(nextGoodTime(PARIS, evening, true)?.time.toISOString()).toBe('2026-12-23T20:10:00.000Z');
  });

  it('falls back to the first good time outside daylight when no great one comes', () => {
    // Antarctic midsummer: the sky only reaches twilight, and the Moon stays low while it does.
    const found = nextGoodTime(ANTARCTIC, new Date('2026-12-09T12:00:00Z'), true);
    expect(found?.time.toISOString()).toBe('2027-01-01T14:20:00.000Z');
    expect(found?.quality).toBe('good');
    if (!found) throw new Error('expected a time');
    expect(verdictAt(ANTARCTIC, found.time)).toEqual({ quality: 'good', sky: 'twilight' });
  });

  it('returns null when the sky never darkens (midnight sun)', () => {
    expect(nextGoodTime(TROMSO, new Date('2026-06-10T12:00:00Z'), true)).toBeNull();
  });

  describe('with clouds', () => {
    const first = nextGoodTime(PARIS, noon, true)?.time ?? noon;
    const forecastEnd = noon.getTime() + 10 * 24 * HOUR;
    const within = (time: Date) => time.getTime() <= forecastEnd;

    it('says the clouds are unknown without a forecast', () => {
      expect(nextGoodTime(PARIS, noon, true)).toEqual({
        time: first,
        quality: 'great',
        clouds: 'unknown',
      });
    });

    it('skips a cloudy evening for the next clear one', () => {
      const clearsAt = first.getTime() + 30 * HOUR;
      const next = nextGoodTime(PARIS, noon, true, (t) => t.getTime() >= clearsAt);
      expect(next).toMatchObject({ quality: 'great', clouds: 'clear' });
      if (!next) throw new Error('expected a time');
      expect(next.time.getTime()).toBeGreaterThanOrEqual(clearsAt);
      expect(next.time.getTime()).toBeLessThan(clearsAt + 24 * HOUR);
      expect(quality(PARIS, next.time)).toBe('great');
    });

    it('starts at the first clear 10 minutes, not on the hour before', () => {
      const clearsAt = first.getTime() + 2 * HOUR + 20 * 60_000;
      const next = nextGoodTime(PARIS, noon, true, (t) => t.getTime() >= clearsAt);
      expect(next?.time.getTime()).toBe(clearsAt);
    });

    it('prefers a clear good time in the forecast to a great one after it', () => {
      // Clear only while the Moon is merely good (low, before the first great time).
      const next = nextGoodTime(PARIS, noon, true, (t) =>
        within(t) ? t.getTime() < first.getTime() : null,
      );
      expect(next).toMatchObject({ quality: 'good', clouds: 'clear' });
      expect(next?.time.getTime()).toBeLessThan(first.getTime());
    });

    it('looks past the forecast when every evening in it is cloudy', () => {
      const next = nextGoodTime(PARIS, noon, true, (t) => (within(t) ? false : null));
      expect(next).toMatchObject({ clouds: 'unknown' });
      expect(next?.time.getTime()).toBeGreaterThan(forecastEnd);
    });

    it('finds nothing when every hour is cloudy', () => {
      expect(nextGoodTime(PARIS, noon, true, () => false)).toBeNull();
    });
  });
});
