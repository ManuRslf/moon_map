import { describe, expect, it } from 'vitest';
import { geodesicDistanceKm } from '../../core/geo/geodesic';
import { PARIS, skyAt } from '../shared/testing/skyAt';
import { directions } from './directions';
import { directionLine, lineLengthKm, toFeatureCollection } from './mapData';

const LENGTH_KM = 50;
const evening = skyAt(PARIS, '2026-12-23T20:00:00Z', 'Europe/Paris');
const linesOf = (sky: typeof evening, lengthKm = LENGTH_KM) =>
  directions(sky).map((direction) => directionLine(PARIS, direction, lengthKm));

describe('directionLine', () => {
  it('keeps what the direction says', () => {
    expect(
      linesOf(evening).map(({ kind, aboveHorizon, azimuthDeg, label }) => ({
        kind,
        aboveHorizon,
        azimuthDeg,
        label,
      })),
    ).toEqual(directions(evening));
  });

  it('is a geodesic of the requested length starting at the observer', () => {
    for (const line of linesOf(evening)) {
      expect(line.path[0]).toEqual({ latitude: PARIS.latitude, longitude: PARIS.longitude });
      const end = line.path.at(-1) ?? PARIS;
      expect(geodesicDistanceKm(PARIS, end)).toBeCloseTo(LENGTH_KM, 6);
    }
  });

  it('stops at the edge of the Mercator world (±85.05°) instead of crossing the pole', () => {
    const northward = { ...evening, position: { ...evening.position, azimuthDeg: 0 } };
    const [moon] = linesOf(northward, 5000);
    const latitudes = moon?.path.map((p) => p.latitude) ?? [];
    expect(Math.max(...latitudes)).toBeLessThanOrEqual(85.051129);
    expect(latitudes.at(-1)).toBeGreaterThan(84.9);
  });
});

describe('toFeatureCollection', () => {
  it('turns lines into GeoJSON LineStrings with [lon, lat] coordinates', () => {
    const lines = linesOf(evening);
    const collection = toFeatureCollection(lines);
    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features).toHaveLength(lines.length);
    collection.features.forEach((feature, i) => {
      const line = lines[i];
      expect(feature.geometry.type).toBe('LineString');
      expect(feature.geometry.coordinates).toEqual(
        line?.path.map((p) => [p.longitude, p.latitude]),
      );
      expect(feature.properties).toEqual({
        kind: line?.kind,
        aboveHorizon: line?.aboveHorizon,
        label: line?.label,
      });
    });
  });
});

describe('lineLengthKm', () => {
  /** A view of ±dLat × ±dLon degrees centred on Paris. */
  const around = (dLat: number, dLon: number) => ({
    north: PARIS.latitude + dLat,
    south: PARIS.latitude - dLat,
    east: PARIS.longitude + dLon,
    west: PARIS.longitude - dLon,
  });

  it('reaches 1.5× past the farthest corner', () => {
    const view = around(0.1, 0.15);
    const corners = [
      { latitude: view.north, longitude: view.west },
      { latitude: view.north, longitude: view.east },
      { latitude: view.south, longitude: view.east },
      { latitude: view.south, longitude: view.west },
    ];
    expect(lineLengthKm(PARIS, view)).toBeCloseTo(
      1.5 * Math.max(...corners.map((c) => geodesicDistanceKm(PARIS, c))),
      9,
    );
  });

  it('uses the farthest corner when the observer is off-centre', () => {
    const view = { north: 49.5, south: 48.85, east: 4, west: 2.35 };
    expect(lineLengthKm(PARIS, view)).toBeCloseTo(
      1.5 * geodesicDistanceKm(PARIS, { latitude: 49.5, longitude: 4 }),
      9,
    );
  });

  it('is at least 1 km when zoomed right in', () => {
    expect(lineLengthKm(PARIS, around(0.0001, 0.0001))).toBe(1);
  });

  it('is at most 5000 km, at world zoom', () => {
    const world = { north: 85, south: -85, east: 180, west: -180 };
    expect(lineLengthKm({ latitude: 0, longitude: 0 }, world)).toBe(5000);
  });

  it('copes with an unrolled east edge beyond 180°', () => {
    const fiji = { latitude: -17.7, longitude: 178 };
    const view = { north: -17.6, south: -17.8, east: 182, west: 177.9 };
    const farthest = Math.max(
      geodesicDistanceKm(fiji, { latitude: -17.6, longitude: -178 }),
      geodesicDistanceKm(fiji, { latitude: -17.8, longitude: -178 }),
    );
    expect(lineLengthKm(fiji, view)).toBeCloseTo(1.5 * farthest, 9);
  });
});
