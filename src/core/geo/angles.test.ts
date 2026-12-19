import { describe, expect, it } from 'vitest';
import { centralAngleDeg, normalizeAngle, turnBetween } from './angles';

describe('normalizeAngle', () => {
  it.each([
    [0, 0],
    [359.5, 359.5],
    [360, 0],
    [725, 5],
    [-10, 350],
    [-360, 0],
    [-725, 355],
  ])('%f° → %f°', (input, expected) => {
    expect(normalizeAngle(input)).toBeCloseTo(expected, 12);
  });

  it('wraps into [0, period) for other periods (hours of right ascension)', () => {
    expect(normalizeAngle(-1, 24)).toBe(23);
    expect(normalizeAngle(24, 24)).toBe(0);
    expect(normalizeAngle(25.5, 24)).toBe(1.5);
  });

  it('never returns −0', () => {
    expect(Object.is(normalizeAngle(-360), 0)).toBe(true);
  });
});

describe('centralAngleDeg', () => {
  it('is the angle between two points on a sphere, by latitude and longitude', () => {
    expect(centralAngleDeg(0, 0, 0, 90)).toBeCloseTo(90, 12);
    expect(centralAngleDeg(0, 0, 90, 0)).toBeCloseTo(90, 12);
    expect(centralAngleDeg(45, 10, 45, 10)).toBe(0);
    expect(centralAngleDeg(0, -179.5, 0, 179.5)).toBeCloseTo(1, 12);
    // Antipodes: rounding must not push the haversine past 1 (a NaN). Haversine loses digits
    // there (asin near 1), harmlessly for these uses: summits and the Moon are never antipodal.
    expect(centralAngleDeg(10, 20, -10, -160)).toBeCloseTo(180, 4);
    // Tiny angles keep their precision (one arcsecond).
    expect(centralAngleDeg(46, 7, 46 + 1 / 3600, 7)).toBeCloseTo(1 / 3600, 12);
  });
});

describe('turnBetween', () => {
  it('is the short way round, clockwise positive', () => {
    expect(turnBetween(10, 30)).toBe(20);
    expect(turnBetween(350, 10)).toBe(20);
    expect(turnBetween(10, 350)).toBe(-20);
    expect(turnBetween(90, 270)).toBe(-180);
    expect(turnBetween(42, 42)).toBe(0);
  });
});
