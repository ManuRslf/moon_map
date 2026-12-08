import { describe, expect, it } from 'vitest';
import { caseLabel, positionFixtures } from './fixtures';
import { moonIllumination, phaseNameFor, type PhaseName } from './phase';

// Airless rows carry the same Illu% / S-T-O as refracted ones; use each instant once.
const cases = positionFixtures.filter((f) => !f.refracted);

describe('moonIllumination vs JPL Horizons (topocentric)', () => {
  it.each(cases.map((f) => [caseLabel(f), f] as const))(
    'phase angle (S-T-O) within 1′ — %s',
    (_, f) => {
      const observer = { latitude: f.latitude, longitude: f.longitude, elevationM: f.elevationM };
      const { phaseAngleDeg } = moonIllumination(observer, new Date(f.utc));
      expect(Math.abs(phaseAngleDeg - f.stoDeg) * 60).toBeLessThan(1);
    },
  );

  // A 1′ phase-angle error moves the fraction by ≤ 1.5e-4; doubled for Horizons' disk model.
  it.each(cases.map((f) => [caseLabel(f), f] as const))(
    'illuminated fraction within 3e-4 — %s',
    (_, f) => {
      const observer = { latitude: f.latitude, longitude: f.longitude, elevationM: f.elevationM };
      const { illuminatedFraction } = moonIllumination(observer, new Date(f.utc));
      expect(Math.abs(illuminatedFraction - f.illuminatedPercent / 100)).toBeLessThan(3e-4);
    },
  );
});

describe('moonIllumination fields', () => {
  const paris = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };

  it('reports elongation in [0, 360) and waxing iff elongation is in (0, 180)', () => {
    for (let day = 0; day < 30; day++) {
      const m = moonIllumination(paris, new Date(Date.UTC(2026, 11, 1 + day, 12)));
      expect(m.elongationLonDeg).toBeGreaterThanOrEqual(0);
      expect(m.elongationLonDeg).toBeLessThan(360);
      expect(m.waxing).toBe(m.elongationLonDeg > 0 && m.elongationLonDeg < 180);
      expect(m.phaseName).toBe(phaseNameFor(m.elongationLonDeg));
    }
  });
});

describe('phaseNameFor', () => {
  it.each<[number, PhaseName]>([
    [0, 'new'],
    [12, 'new'],
    [13, 'waxing-crescent'],
    [77.7, 'waxing-crescent'],
    [77.9, 'first-quarter'],
    [90, 'first-quarter'],
    [150, 'waxing-gibbous'],
    [180, 'full'],
    [200, 'waning-gibbous'],
    [270, 'last-quarter'],
    [300, 'waning-crescent'],
    [348, 'new'],
    [359, 'new'],
  ])('%f° → %s', (elongation, expected) => {
    expect(phaseNameFor(elongation)).toBe(expected);
  });
});
