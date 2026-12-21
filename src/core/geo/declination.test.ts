import { describe, expect, it } from 'vitest';
import { magneticDeclinationDeg } from './declination';
import { WMM2025_TEST_VALUES } from './fixtures/wmm2025TestValues';

/** The instant of a decimal year, as WMM counts it: the fraction of that calendar year (UTC). */
function instantOf(decimalYear: number): Date {
  const year = Math.floor(decimalYear);
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  return new Date(start + (decimalYear - year) * (end - start));
}

describe('magneticDeclinationDeg', () => {
  it.each(WMM2025_TEST_VALUES)(
    'matches the official WMM2025 test value at $latitude, $longitude, $heightKm km, $year',
    ({ year, heightKm, latitude, longitude, declinationDeg }) => {
      const value = magneticDeclinationDeg({ latitude, longitude }, instantOf(year), heightKm);
      // The published values are rounded to 0.01°.
      expect(Math.abs(value - declinationDeg)).toBeLessThanOrEqual(0.01);
    },
  );

  it('is positive where magnetic north lies east of true north (Ross Sea test point)', () => {
    expect(
      magneticDeclinationDeg({ latitude: -80, longitude: 240 }, instantOf(2025)),
    ).toBeGreaterThan(60);
  });

  it('defaults to the ground (height 0)', () => {
    const point = { latitude: 80, longitude: 0 };
    expect(magneticDeclinationDeg(point, instantOf(2025))).toBe(
      magneticDeclinationDeg(point, instantOf(2025), 0),
    );
  });

  it('holds the model at its edges outside 2025–2030 (no wild extrapolation)', () => {
    const point = { latitude: 46.2, longitude: 6.1 };
    expect(magneticDeclinationDeg(point, instantOf(2035))).toBe(
      magneticDeclinationDeg(point, instantOf(2030)),
    );
    expect(magneticDeclinationDeg(point, instantOf(2020))).toBe(
      magneticDeclinationDeg(point, instantOf(2025)),
    );
  });
});
