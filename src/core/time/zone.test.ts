import { describe, expect, it } from 'vitest';
import { instantToWallTime, localDayBounds, timeZoneAt, wallTimeToInstant } from './zone';

const HOUR = 3_600_000;

describe('timeZoneAt', () => {
  it.each([
    [48.8566, 2.3522, 'Europe/Paris'],
    [-33.8688, 151.2093, 'Australia/Sydney'],
    [35.6762, 139.6503, 'Asia/Tokyo'],
    [40.7128, -74.006, 'America/New_York'],
    [-0.1807, -78.4678, 'America/Guayaquil'],
  ])('(%f, %f) → %s', (lat, lon, zone) => {
    expect(timeZoneAt(lat, lon)).toBe(zone);
  });

  it('returns a usable zone in the open ocean and at the antimeridian', () => {
    for (const [lat, lon] of [
      [0, -160],
      [10, 180],
      [10, -180],
      [-60, 0],
    ] as const) {
      const zone = timeZoneAt(lat, lon);
      expect(zone).toMatch(/^[A-Za-z]+(\/[A-Za-z0-9_+-]+)*$/);
      expect(() => instantToWallTime(new Date(0), zone)).not.toThrow();
    }
  });

  it('rejects invalid coordinates', () => {
    expect(() => timeZoneAt(Number.NaN, 0)).toThrow(RangeError);
    expect(() => timeZoneAt(91, 0)).toThrow(RangeError);
    expect(() => timeZoneAt(0, 181)).toThrow(RangeError);
  });
});

describe('wallTimeToInstant', () => {
  it('converts an ordinary local time exactly', () => {
    const r = wallTimeToInstant(
      { year: 2026, month: 12, day: 8, hour: 21, minute: 30 },
      'Europe/Paris',
    );
    expect(r.resolution).toBe('exact');
    expect(r.instant.toISOString()).toBe('2026-12-08T20:30:00.000Z');
  });

  it('shifts a non-existent spring-forward time forward and says so', () => {
    const r = wallTimeToInstant(
      { year: 2026, month: 3, day: 29, hour: 2, minute: 30 },
      'Europe/Paris',
    );
    expect(r.resolution).toBe('nonexistent-shifted-forward');
    expect(r.instant.toISOString()).toBe('2026-03-29T01:30:00.000Z');
  });

  it('picks the earlier of two fall-back times and says so', () => {
    const r = wallTimeToInstant(
      { year: 2026, month: 10, day: 25, hour: 2, minute: 30 },
      'Europe/Paris',
    );
    expect(r.resolution).toBe('ambiguous-earlier-chosen');
    expect(r.instant.toISOString()).toBe('2026-10-25T00:30:00.000Z');
  });

  it('handles southern-hemisphere DST (Sydney, April fall-back)', () => {
    const r = wallTimeToInstant(
      { year: 2027, month: 4, day: 4, hour: 2, minute: 30 },
      'Australia/Sydney',
    );
    expect(r.resolution).toBe('ambiguous-earlier-chosen');
    expect(r.instant.toISOString()).toBe('2027-04-03T15:30:00.000Z');
  });
});

describe('instantToWallTime', () => {
  it('gives local wall time and UTC offset (winter and summer)', () => {
    expect(instantToWallTime(new Date('2026-12-08T20:30:00Z'), 'Europe/Paris')).toEqual({
      year: 2026,
      month: 12,
      day: 8,
      hour: 21,
      minute: 30,
      offsetMinutes: 60,
    });
    expect(instantToWallTime(new Date('2026-07-01T12:00:00Z'), 'Europe/Paris').offsetMinutes).toBe(
      120,
    );
  });

  it('round-trips with wallTimeToInstant for ordinary times', () => {
    const instant = new Date('2027-03-10T12:07:00Z');
    const { offsetMinutes, ...wall } = instantToWallTime(instant, 'Australia/Sydney');
    expect(wallTimeToInstant(wall, 'Australia/Sydney').instant).toEqual(instant);
  });
});

describe('localDayBounds', () => {
  it('spans 24 h on an ordinary day, starting at local midnight', () => {
    const { start, end } = localDayBounds(new Date('2026-12-08T20:30:00Z'), 'Europe/Paris');
    expect(start.toISOString()).toBe('2026-12-07T23:00:00.000Z');
    expect(end.getTime() - start.getTime()).toBe(24 * HOUR);
  });

  it('spans 23 h on the spring-forward day and 25 h on the fall-back day', () => {
    const spring = localDayBounds(new Date('2026-03-29T12:00:00Z'), 'Europe/Paris');
    const autumn = localDayBounds(new Date('2026-10-25T12:00:00Z'), 'Europe/Paris');
    expect(spring.end.getTime() - spring.start.getTime()).toBe(23 * HOUR);
    expect(autumn.end.getTime() - autumn.start.getTime()).toBe(25 * HOUR);
  });

  it('uses the local date, not the UTC date', () => {
    // 2026-12-08T23:30Z is already 9 December in Tokyo.
    const { start } = localDayBounds(new Date('2026-12-08T23:30:00Z'), 'Asia/Tokyo');
    expect(start.toISOString()).toBe('2026-12-08T15:00:00.000Z');
  });
});
