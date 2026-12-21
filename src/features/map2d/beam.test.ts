import { describe, expect, it } from 'vitest';
import { geodesicDestination } from '../../core/geo/geodesic';
import { beamPolygon } from './beam';

const FROM = { latitude: 46.2, longitude: 6.1 };

describe('beamPolygon', () => {
  it('is a closed wedge from the place, its edges at heading ± half-width', () => {
    const ring = beamPolygon(FROM, 90, 15, 10);
    expect(ring[0]).toEqual(FROM);
    expect(ring.at(-1)).toEqual(FROM);
    const left = geodesicDestination(FROM, 75, 10);
    const right = geodesicDestination(FROM, 105, 10);
    expect(ring).toContainEqual(left);
    expect(ring).toContainEqual(right);
    expect(ring.indexOf(left)).toBeLessThan(ring.length);
  });

  it('has a smooth far end (a point every 2° at least)', () => {
    expect(beamPolygon(FROM, 0, 30, 10).length).toBeGreaterThanOrEqual(30 + 3);
  });
});
