import { describe, expect, it } from 'vitest';
import {
  apparentElevationDeg,
  EARTH_RADIUS_M,
  effectiveRadiusM,
  lineOfSight,
  maxSightDistanceM,
  terrainErrorM,
  type ProfileSample,
} from './sight';

const DEG = Math.PI / 180;

/** Ground at a constant height every `stepM` metres, up to (not including) `lengthM`. */
function flat(lengthM: number, heightM = 0, stepM = 100): ProfileSample[] {
  return Array.from({ length: Math.ceil(lengthM / stepM) }, (_, k) => ({
    distanceM: k * stepM,
    heightM,
  }));
}

/** The height a point at `distanceM` needs to be seen at `elevationDeg` (inverse of the formula). */
function heightSeenAt(
  distanceM: number,
  elevationDeg: number,
  eyeHeightM: number,
  refraction: boolean,
): number {
  const r = effectiveRadiusM(refraction);
  const theta = distanceM / r;
  return (r + eyeHeightM) / (Math.cos(theta) - Math.tan(elevationDeg * DEG) * Math.sin(theta)) - r;
}

describe('apparentElevationDeg', () => {
  it('on flat ground at 10 km matches the closed form', () => {
    const drop = 10_000 ** 2 / (2 * EARTH_RADIUS_M);
    const expected = Math.atan((100 - 2 - drop) / 10_000) / DEG;
    expect(apparentElevationDeg(10_000, 100, 2, false)).toBeCloseTo(expected, 4);
  });

  it('Mont Blanc from 170 km drops ~2.3 km airless, ~2.0 km with refraction', () => {
    const airless = apparentElevationDeg(170_000, 4806, 300, false);
    const refracted = apparentElevationDeg(170_000, 4806, 300, true);
    expect(Math.abs(airless - 0.7545)).toBeLessThan(0.005);
    expect(Math.abs(refracted - 0.8541)).toBeLessThan(0.005);
    // The closed form with each effective radius agrees with the exact one.
    for (const [value, refraction] of [
      [airless, false],
      [refracted, true],
    ] as const) {
      const drop = 170_000 ** 2 / (2 * effectiveRadiusM(refraction));
      expect(value).toBeCloseTo(Math.atan((4806 - 300 - drop) / 170_000) / DEG, 2);
    }
  });

  it('sees a point at eye height nearby just below level, by the curve alone', () => {
    // Over 1 m the ground falls away by 1 / 2R: the angle is −1 / 2R radians.
    expect(apparentElevationDeg(1, 10, 10, false)).toBeCloseTo(-1 / (2 * EARTH_RADIUS_M) / DEG, 9);
  });
});

describe('effectiveRadiusM', () => {
  it('grows by 1 / (1 − 0.13) with refraction', () => {
    expect(effectiveRadiusM(false)).toBe(EARTH_RADIUS_M);
    expect(effectiveRadiusM(true) / effectiveRadiusM(false)).toBeCloseTo(1 / 0.87, 12);
  });
});

describe('maxSightDistanceM', () => {
  it('for Mont Blanc from sea level is ~247.5 km airless', () => {
    expect(maxSightDistanceM(0, 4806, false) / 1000).toBeCloseTo(247.5, 0);
  });

  it('adds both horizons, and treats heights below sea level as 0', () => {
    const both = maxSightDistanceM(100, 100, false);
    expect(both).toBeCloseTo(2 * maxSightDistanceM(0, 100, false), 6);
    expect(maxSightDistanceM(-50, 100, true)).toBe(maxSightDistanceM(0, 100, true));
  });
});

describe('lineOfSight', () => {
  const base = {
    eyeHeightM: 500,
    refraction: false,
    guardStartM: 0,
    guardEndM: 0,
  };

  it('sees a summit over flat ground', () => {
    const result = lineOfSight({
      ...base,
      profile: flat(50_000),
      targetDistanceM: 50_000,
      targetHeightM: 2000,
    });
    expect(result.visibility).toBe('visible');
    expect(result.clearanceDeg).toBeGreaterThan(0.05);
  });

  it('a 1500 m ridge at 20 km hides a 2000 m summit at 50 km', () => {
    const profile = flat(50_000).map((s) =>
      Math.abs(s.distanceM - 20_000) < 1 ? { ...s, heightM: 1500 } : s,
    );
    const result = lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 });
    expect(result.visibility).toBe('hidden');
    expect(result.clearanceDeg).toBeLessThan(-0.05);
  });

  it("the summit's own crown never hides it", () => {
    // A dome: the last 300 m before the top lie within 10 m of it (Petit Salève from Geneva).
    const profile = flat(50_000).map((s) => (s.distanceM > 49_700 ? { ...s, heightM: 1990 } : s));
    const result = lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 });
    expect(result.visibility).toBe('visible');
  });

  it('a top within the error of its height hides it from more than 300 m before it, not within', () => {
    const topAt = (distanceM: number) =>
      lineOfSight({
        ...base,
        profile: flat(50_000).map((s) =>
          Math.abs(s.distanceM - distanceM) < 1 ? { ...s, heightM: 2025 } : s,
        ),
        targetDistanceM: 50_000,
        targetHeightM: 2000,
      }).visibility;
    expect(topAt(49_600)).toBe('hidden');
    expect(topAt(49_800)).toBe('visible');
  });

  it('a clearly higher top just before the summit still hides it', () => {
    const profile = flat(50_000).map((s) =>
      Math.abs(s.distanceM - 49_800) < 1 ? { ...s, heightM: 2100 } : s,
    );
    const result = lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 });
    expect(result.visibility).toBe('hidden');
  });

  it('a ridge just under the sight line, within its height error, is borderline', () => {
    const target = apparentElevationDeg(50_000, 2000, 500, false);
    const ridge = heightSeenAt(20_000, target - 0.01, 500, false);
    const profile = flat(50_000).map((s) =>
      Math.abs(s.distanceM - 20_000) < 1 ? { ...s, heightM: ridge } : s,
    );
    const result = lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 });
    expect(result.visibility).toBe('borderline');
    expect(result.clearanceDeg).toBeCloseTo(0.01, 6);
  });

  it('a ridge clearly under the sight line (beyond its height error) leaves it visible', () => {
    // 30 m at 20 km is 0.086°: 0.2° under the line is clear.
    const target = apparentElevationDeg(50_000, 2000, 500, false);
    const ridge = heightSeenAt(20_000, target - 0.2, 500, false);
    const profile = flat(50_000).map((s) =>
      Math.abs(s.distanceM - 20_000) < 1 ? { ...s, heightM: ridge } : s,
    );
    const result = lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 });
    expect(result.visibility).toBe('visible');
  });

  it('ignores samples inside the guard at both ends', () => {
    const profile = flat(50_000).map((s) =>
      s.distanceM === 100 || s.distanceM === 49_900 ? { ...s, heightM: 3000 } : s,
    );
    const guarded = { ...base, guardStartM: 150, guardEndM: 150 };
    expect(
      lineOfSight({ ...guarded, profile, targetDistanceM: 50_000, targetHeightM: 2000 }).visibility,
    ).toBe('visible');
    expect(
      lineOfSight({ ...base, profile, targetDistanceM: 50_000, targetHeightM: 2000 }).visibility,
    ).toBe('hidden');
  });

  it('with nothing in front, the summit is visible', () => {
    const result = lineOfSight({
      ...base,
      profile: [],
      targetDistanceM: 50_000,
      targetHeightM: 2000,
    });
    expect(result).toEqual({ visibility: 'visible', clearanceDeg: Infinity });
  });
});

describe('terrainErrorM', () => {
  it.each([
    [0, 0],
    [2500, 15],
    [5000, 30],
    [50_000, 30],
  ])('at %i m the terrain may be %i m off (relative to the eye)', (distance, error) => {
    expect(terrainErrorM(distance)).toBeCloseTo(error, 9);
  });
});
