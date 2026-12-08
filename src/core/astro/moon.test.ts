import { describe, expect, it } from 'vitest';
import { caseLabel, positionFixtures, separationArcmin } from './fixtures';
import { moonPosition } from './moon';

const ONE_ARCMINUTE = 1;

const airless = positionFixtures.filter((f) => !f.refracted);
// Horizons' refraction has no taper below the horizon; compare refracted rows only above it.
const refractedAboveHorizon = positionFixtures.filter((f) => f.refracted && f.altitudeDeg > 0);

function observerOf(f: (typeof positionFixtures)[number]) {
  return { latitude: f.latitude, longitude: f.longitude, elevationM: f.elevationM };
}

describe('moonPosition vs JPL Horizons', () => {
  it('has fixtures covering the Moon above and below the horizon', () => {
    expect(airless.some((f) => f.altitudeDeg > 0)).toBe(true);
    expect(airless.some((f) => f.altitudeDeg < 0)).toBe(true);
    expect(refractedAboveHorizon.length).toBeGreaterThanOrEqual(10);
  });

  it.each(airless.map((f) => [caseLabel(f), f] as const))(
    'airless azimuth/altitude within 1′ — %s',
    (_, f) => {
      const p = moonPosition(observerOf(f), new Date(f.utc), { refraction: false });
      expect(
        separationArcmin(p.azimuthDeg, p.altitudeDeg, f.azimuthDeg, f.altitudeDeg),
      ).toBeLessThan(ONE_ARCMINUTE);
    },
  );

  it.each(airless.map((f) => [caseLabel(f), f] as const))(
    'airless topocentric RA/Dec within 1′ — %s',
    (_, f) => {
      const p = moonPosition(observerOf(f), new Date(f.utc), { refraction: false });
      expect(separationArcmin(p.raHours * 15, p.decDeg, f.raHours * 15, f.decDeg)).toBeLessThan(
        ONE_ARCMINUTE,
      );
    },
  );

  // With refraction on, RA/Dec are refracted too (as in Horizons' REFRACTED output: up to 36′
  // away from the airless place near the horizon in these fixtures).
  it.each(refractedAboveHorizon.map((f) => [caseLabel(f), f] as const))(
    'refracted RA/Dec within 1′ — %s',
    (_, f) => {
      const p = moonPosition(observerOf(f), new Date(f.utc), { refraction: true });
      expect(separationArcmin(p.raHours * 15, p.decDeg, f.raHours * 15, f.decDeg)).toBeLessThan(
        ONE_ARCMINUTE,
      );
    },
  );

  // Compared with Horizons' geometric range, not the observer-table "delta": delta is light-time
  // corrected in the barycentric frame (the Earth moves ~40 km during the 1.3 s light time).
  it.each(airless.map((f) => [caseLabel(f), f] as const))(
    'topocentric geometric distance within 1e-4 relative — %s',
    (_, f) => {
      const p = moonPosition(observerOf(f), new Date(f.utc), { refraction: false });
      const relative = Math.abs(p.distanceKm - f.geometricRangeKm) / f.geometricRangeKm;
      expect(relative).toBeLessThan(1e-4);
    },
  );

  it.each(refractedAboveHorizon.map((f) => [caseLabel(f), f] as const))(
    'refracted azimuth/altitude within 1′ — %s',
    (_, f) => {
      const p = moonPosition(observerOf(f), new Date(f.utc), { refraction: true });
      expect(
        separationArcmin(p.azimuthDeg, p.altitudeDeg, f.azimuthDeg, f.altitudeDeg),
      ).toBeLessThan(ONE_ARCMINUTE);
    },
  );
});

describe('moonPosition invariants', () => {
  const paris = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
  const instants = Array.from({ length: 48 }, (_, i) => new Date(Date.UTC(2026, 11, 23, i)));

  it('keeps azimuth in [0, 360)', () => {
    for (const t of instants) {
      const { azimuthDeg } = moonPosition(paris, t, { refraction: false });
      expect(azimuthDeg).toBeGreaterThanOrEqual(0);
      expect(azimuthDeg).toBeLessThan(360);
    }
  });

  it('refraction lifts the Moon near the horizon and leaves azimuth unchanged', () => {
    for (const t of instants) {
      const airlessPos = moonPosition(paris, t, { refraction: false });
      const refracted = moonPosition(paris, t, { refraction: true });
      expect(refracted.azimuthDeg).toBeCloseTo(airlessPos.azimuthDeg, 9);
      if (airlessPos.altitudeDeg > -1) {
        expect(refracted.altitudeDeg).toBeGreaterThan(airlessPos.altitudeDeg);
      }
    }
  });
});
