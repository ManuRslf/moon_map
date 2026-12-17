import { Geodesic } from 'geographiclib-geodesic';
import { describe, expect, it } from 'vitest';
import type { GeoPoint } from '../types';
import { geodesicDestination, geodesicDistanceKm, geodesicInverse, geodesicPath } from './geodesic';

/**
 * Reference cases copied from GeographicLib's own test suite
 * (geographiclib-geodesic 2.2.0, test/geodesictest.js — MIT, © 2011-2022 Charles Karney).
 * Columns used: lat1, lon1, azi1, lat2, lon2 (unrolled), s12 (m — divided by 1000 below).
 */
const REFERENCE = [
  [35.60777, -139.44815, 111.09874842956033, -11.17491, -69.95921, 8935244.56048183],
  [55.52454, 106.05087, 22.0200598809828, 77.03196, 197.18234, 4105086.171392441],
  [-21.97856, 142.59065, -32.44456876433189, 41.84138, 98.56635, 8394328.894657671],
  [-66.99028, 112.2363, 173.73491240878403, -12.70631, 285.90344, 11150344.231208025],
  [-25.72959, -144.90758, -153.6474686931172, -57.70581, -269.17879, 9413446.745245311],
] as const;

const paris: GeoPoint = { latitude: 48.8566, longitude: 2.3522 };

/** Initial azimuth of the geodesic from a to b, degrees (test oracle, straight from GeographicLib). */
function azimuthDeg(a: GeoPoint, b: GeoPoint): number {
  const { azi1 } = Geodesic.WGS84.Inverse(a.latitude, a.longitude, b.latitude, b.longitude);
  if (azi1 === undefined) throw new Error('no azimuth');
  return azi1;
}

function segmentLengths(path: GeoPoint[]): number[] {
  return path.slice(1).map((point, i) => geodesicDistanceKm(path[i] ?? point, point));
}

describe('geodesicDistanceKm', () => {
  it.each(REFERENCE)(
    'matches GeographicLib reference (%f, %f) → (%f, %f) within 1 mm',
    (lat1, lon1, _azi1, lat2, lon2, s12) => {
      const distance = geodesicDistanceKm(
        { latitude: lat1, longitude: lon1 },
        { latitude: lat2, longitude: lon2 },
      );
      expect(Math.abs(distance - s12 / 1000)).toBeLessThan(1e-6);
    },
  );

  it('is zero between a point and itself', () => {
    expect(geodesicDistanceKm(paris, paris)).toBe(0);
  });
});

describe('geodesicPath', () => {
  it.each(REFERENCE)(
    'ends at GeographicLib reference from (%f, %f) azimuth %f within 1e-9°',
    (lat1, lon1, azi1, lat2, lon2, s12) => {
      const path = geodesicPath({ latitude: lat1, longitude: lon1 }, azi1, s12 / 1000, {
        maxSegmentKm: 500,
      });
      const end = path.at(-1);
      expect(end?.latitude).toBeCloseTo(lat2, 9);
      expect(end?.longitude).toBeCloseTo(lon2, 9);
    },
  );

  it('starts exactly at the start point', () => {
    const path = geodesicPath(paris, 123.4, 250);
    expect(path[0]).toEqual(paris);
  });

  it('keeps only latitude and longitude from a richer start (e.g. an observer)', () => {
    const observer = { ...paris, elevationM: 35 };
    expect(geodesicPath(observer, 0, 0)).toEqual([paris]);
  });

  it('leaves the start along the requested azimuth (within 1e-6°)', () => {
    for (const azimuth of [0, 37.5, 90, 181, 300]) {
      const path = geodesicPath(paris, azimuth, 100, { maxSegmentKm: 1 });
      const second = path[1];
      if (second === undefined) throw new Error('path too short');
      expect(
        Math.abs(azimuthDeg(paris, second) - (azimuth > 180 ? azimuth - 360 : azimuth)),
      ).toBeLessThan(1e-6);
    }
  });

  it('keeps every segment within maxSegmentKm and sums to lengthKm', () => {
    const lengthKm = 1234.567;
    const maxSegmentKm = 50;
    const lengths = segmentLengths(geodesicPath(paris, 75, lengthKm, { maxSegmentKm }));
    expect(lengths.length).toBe(Math.ceil(lengthKm / maxSegmentKm));
    for (const length of lengths) expect(length).toBeLessThanOrEqual(maxSegmentKm + 1e-9);
    const total = lengths.reduce((sum, length) => sum + length, 0);
    expect(Math.abs(total - lengthKm)).toBeLessThan(1e-6);
  });

  it('defaults to segments of at most 10 km', () => {
    const lengths = segmentLengths(geodesicPath(paris, 200, 95));
    expect(lengths.length).toBe(10);
    for (const length of lengths) expect(length).toBeLessThanOrEqual(10 + 1e-9);
  });

  it('a path shorter than one segment is a single segment', () => {
    const path = geodesicPath(paris, 10, 2);
    expect(path).toHaveLength(2);
    expect(geodesicDistanceKm(paris, path[1] ?? paris)).toBeCloseTo(2, 9);
  });

  it('unrolls longitude across the antimeridian (Fiji heading east for 1000 km)', () => {
    const fiji = { latitude: -17.7134, longitude: 178.065 };
    const longitudes = geodesicPath(fiji, 90, 1000).map((p) => p.longitude);
    for (let i = 1; i < longitudes.length; i++) {
      expect(longitudes[i]).toBeGreaterThan(longitudes[i - 1] ?? Infinity);
    }
    expect(longitudes.at(-1)).toBeGreaterThan(180);
  });

  it('unrolls westward past −180 too', () => {
    const samoa = { latitude: -13.759, longitude: -172.1046 };
    const end = geodesicPath(samoa, 270, 1500).at(-1);
    expect(end?.longitude).toBeLessThan(-180);
  });

  it('accepts azimuths outside [0, 360)', () => {
    const reference = geodesicPath(paris, 90, 300);
    expect(geodesicPath(paris, 450, 300)).toEqual(reference);
    const west = geodesicPath(paris, 270, 300);
    const negative = geodesicPath(paris, -90, 300);
    negative.forEach((point, i) => {
      expect(point.latitude).toBeCloseTo(west[i]?.latitude ?? NaN, 12);
      expect(point.longitude).toBeCloseTo(west[i]?.longitude ?? NaN, 12);
    });
  });

  it.each([
    ['negative length', -1, {}],
    ['non-finite length', Infinity, {}],
    ['zero maxSegmentKm', 1, { maxSegmentKm: 0 }],
    ['negative maxSegmentKm', 1, { maxSegmentKm: -5 }],
    ['infinite maxSegmentKm', 1, { maxSegmentKm: Infinity }],
  ])('rejects %s', (_label, lengthKm, options) => {
    expect(() => geodesicPath(paris, 0, lengthKm, options)).toThrow(RangeError);
  });
});

describe('geodesicDestination', () => {
  it.each(REFERENCE)(
    'matches GeographicLib reference from (%f, %f) azimuth %f within 1e-9°',
    (lat1, lon1, azi1, lat2, lon2, s12) => {
      const end = geodesicDestination({ latitude: lat1, longitude: lon1 }, azi1, s12 / 1000);
      expect(end.latitude).toBeCloseTo(lat2, 9);
      expect(end.longitude).toBeCloseTo(lon2, 9);
    },
  );

  it('is the last point of the matching path', () => {
    const start = { latitude: -17.7134, longitude: 178.065 };
    expect(geodesicDestination(start, 80, 750)).toEqual(geodesicPath(start, 80, 750).at(-1));
  });

  it('zero distance gives the start point (lat/lon only)', () => {
    const start = { latitude: 10, longitude: 20, elevationM: 5 };
    expect(geodesicDestination(start, 33, 0)).toEqual({ latitude: 10, longitude: 20 });
  });
});

describe('geodesicInverse', () => {
  const paris = { latitude: 48.8566, longitude: 2.3522 };
  const geneva = { latitude: 46.2044, longitude: 6.1432 };

  it('gives the distance and the initial azimuth, normalised to [0, 360)', () => {
    const { distanceKm, azimuthDeg } = geodesicInverse(paris, geneva);
    expect(distanceKm).toBeCloseTo(geodesicDistanceKm(paris, geneva), 9);
    const { azi1 } = Geodesic.WGS84.Inverse(48.8566, 2.3522, 46.2044, 6.1432);
    expect(azimuthDeg).toBeCloseTo(azi1 ?? NaN, 9);
    // Westward: GeographicLib says negative, the core says [0, 360).
    expect(geodesicInverse(geneva, paris).azimuthDeg).toBeGreaterThan(180);
    expect(geodesicInverse(geneva, paris).azimuthDeg).toBeLessThan(360);
  });
});
