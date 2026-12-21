import { describe, expect, it } from 'vitest';
import { compassStatus, facesAzimuth } from './compassStatus';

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
