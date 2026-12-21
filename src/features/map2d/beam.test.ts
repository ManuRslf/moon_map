import { describe, expect, it } from 'vitest';
import { geodesicDestination } from '../../core/geo/geodesic';
import { beamPolygon, compassStatus, facesAzimuth } from './beam';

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

describe('facesAzimuth', () => {
  it('is true within the beam, across north too', () => {
    expect(facesAzimuth(350, 15, 5)).toBe(true);
    expect(facesAzimuth(10, 15, 355)).toBe(true);
    expect(facesAzimuth(350, 15, 10)).toBe(false);
  });
});

describe('compassStatus', () => {
  const moon = { azimuthDeg: 120, altitudeDeg: 30 };
  const on = (headingDeg: number) =>
    ({
      status: 'on',
      reading: {
        angles: { alphaDeg: 0, betaDeg: 90, gammaDeg: 0 },
        headingDeg,
        halfWidthDeg: 10,
        screenAngleDeg: 0,
      },
    }) as const;

  it('names where the phone points, or says it faces the Moon', () => {
    expect(compassStatus(on(250), moon)).toBe('Pointing WSW');
    expect(compassStatus(on(125), moon)).toBe('Facing the Moon');
    expect(compassStatus(on(125), { azimuthDeg: 120, altitudeDeg: -5 })).toBe(
      'Facing the Moon, below the horizon',
    );
  });

  it('says what is happening when there is no reading', () => {
    expect(compassStatus({ status: 'off' }, moon)).toBe('');
    expect(compassStatus({ status: 'waiting' }, moon)).toBe('Turning on the compass…');
    expect(compassStatus({ status: 'unavailable', message: 'No.' }, moon)).toBe('No.');
  });
});
