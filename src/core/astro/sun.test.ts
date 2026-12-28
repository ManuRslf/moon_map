import { describe, expect, it } from 'vitest';
import { skyOf, sunAltitude, sunsetBetween } from './sun';

// Expected values come from geometry at the Sun's culminations, where the altitude barely changes
// for minutes either side: upper 90° − |φ − δ|, lower φ + δ − 90°. Solstice declination ±23.436°.
const GREENWICH = { latitude: 51.4779, longitude: -0.0015, elevationM: 46 };
const TROMSO = { latitude: 69.6492, longitude: 18.9553, elevationM: 10 };
const EQUATOR = { latitude: 0, longitude: 0, elevationM: 0 };

describe('sunAltitude', () => {
  it('June solstice noon at Greenwich: 90 − (51.48 − 23.44) = 61.96°', () => {
    expect(sunAltitude(GREENWICH, new Date('2026-06-21T12:02:00Z'))).toBeCloseTo(61.96, 1);
  });

  it('equinox noon on the equator: the Sun is almost overhead', () => {
    expect(sunAltitude(EQUATOR, new Date('2026-03-20T12:07:00Z'))).toBeGreaterThan(88);
  });

  it('midnight sun at Tromsø: 69.65 + 23.44 − 90 = 3.09° at the lowest point', () => {
    expect(sunAltitude(TROMSO, new Date('2026-06-20T22:46:00Z'))).toBeCloseTo(3.09, 1);
  });

  it('polar night at Tromsø: −3.09° at the highest point', () => {
    expect(sunAltitude(TROMSO, new Date('2026-12-21T10:42:00Z'))).toBeCloseTo(-3.09, 1);
  });

  it('is geometric: no refraction lift at the horizon', () => {
    // Refraction would add about 0.5° near 0°; the geometric value keeps the culmination value.
    const lowest = sunAltitude(TROMSO, new Date('2026-06-20T22:46:00Z'));
    expect(lowest).toBeLessThan(3.25);
  });
});

describe('skyOf', () => {
  it('is daylight above the standard sunrise altitude', () => {
    expect(skyOf(10)).toBe('day');
    expect(skyOf(-0.8)).toBe('day');
  });

  it('is twilight down to −6° and night below', () => {
    expect(skyOf(-0.9)).toBe('twilight');
    expect(skyOf(-5.9)).toBe('twilight');
    expect(skyOf(-6)).toBe('night');
    expect(skyOf(-30)).toBe('night');
  });
});

describe('sunsetBetween', () => {
  const day = (date: string) =>
    [
      new Date(`${date}T00:00:00Z`),
      new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000),
    ] as const;
  const minutesOff = (found: Date | null, expected: string) =>
    Math.abs((found?.getTime() ?? NaN) - Date.parse(expected)) / 60_000;

  // Almanac times for London: 21:21 BST on the longest day, 15:53 GMT on the shortest.
  it('finds the sunset of the almanac at Greenwich, to about a minute', () => {
    expect(
      minutesOff(sunsetBetween(GREENWICH, ...day('2026-06-21')), '2026-06-21T20:21:30Z'),
    ).toBeLessThan(1.5);
    expect(
      minutesOff(sunsetBetween(GREENWICH, ...day('2026-12-21')), '2026-12-21T15:53:30Z'),
    ).toBeLessThan(1.5);
  });

  it('is where the daylight of the sky ends', () => {
    const found = sunsetBetween(GREENWICH, ...day('2026-03-20'))?.getTime() ?? NaN;
    expect(skyOf(sunAltitude(GREENWICH, new Date(found - 60_000)))).toBe('day');
    expect(skyOf(sunAltitude(GREENWICH, new Date(found + 60_000)))).toBe('twilight');
  });

  it('is none while the Sun stays up, or down, all day', () => {
    expect(sunsetBetween(TROMSO, ...day('2026-06-20'))).toBeNull();
    expect(sunsetBetween(TROMSO, ...day('2026-12-21'))).toBeNull();
  });

  it('is none in a stretch of the day without it', () => {
    const [start] = day('2026-06-21');
    expect(sunsetBetween(GREENWICH, start, new Date('2026-06-21T12:00:00Z'))).toBeNull();
  });
});
