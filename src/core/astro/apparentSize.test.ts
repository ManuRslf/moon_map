import { Libration } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { chordM, moonApparentDiameterDeg } from './apparentSize';

describe('moonApparentDiameterDeg', () => {
  // astronomy-engine's Libration() returns the geocentric distance and the apparent diameter it
  // derives from it: the same relation must hold for any distance, topocentric included.
  it.each(['2026-01-03T10:00:00Z', '2026-07-21T00:00:00Z', '2027-03-11T18:30:00Z'])(
    'matches astronomy-engine for its own distance on %s',
    (iso) => {
      const { dist_km, diam_deg } = Libration(new Date(iso));
      expect(moonApparentDiameterDeg(dist_km)).toBeCloseTo(diam_deg, 12);
    },
  );

  it('is about half a degree at the mean distance, larger at perigee, smaller at apogee', () => {
    expect(moonApparentDiameterDeg(384_400)).toBeCloseTo(0.5179, 4);
    expect(moonApparentDiameterDeg(356_500)).toBeCloseTo(0.5585, 4);
    expect(moonApparentDiameterDeg(406_700)).toBeCloseTo(0.4895, 4);
  });

  it.each([
    ['inside the Moon', 1000],
    ['zero', 0],
    ['negative', -384_400],
    ['infinite', Infinity],
    ['NaN', NaN],
  ])('rejects a distance that is %s', (_, km) => {
    expect(() => moonApparentDiameterDeg(km)).toThrow(RangeError);
  });
});

describe('chordM', () => {
  it('is the width an angle spans at a distance', () => {
    expect(chordM(1000, 0.5)).toBeCloseTo(8.726702, 6);
    expect(chordM(1e6, 0)).toBe(0);
  });
});
