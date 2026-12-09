import { describe, expect, it } from 'vitest';
import { geodesicDestination, geodesicDistanceKm } from '../../core/geo/geodesic';
import { PARIS, skyAt } from '../shared/testing/skyAt';
import { directions } from './directions';
import { directionLines, toFeatureCollection, viewLengths } from './mapData';

const VIEW = { lengthKm: 50, labelDistanceKm: 4 };
const evening = skyAt(PARIS, '2026-12-23T20:00:00Z', 'Europe/Paris');

describe('directionLines', () => {
  it('draws each direction, in order', () => {
    const lines = directionLines(PARIS, evening, VIEW);
    expect(
      lines.map(({ kind, aboveHorizon, azimuthDeg, label }) => ({
        kind,
        aboveHorizon,
        azimuthDeg,
        label,
      })),
    ).toEqual(directions(evening));
  });

  it('each line is a geodesic of the requested length starting at the observer', () => {
    for (const line of directionLines(PARIS, evening, VIEW)) {
      expect(line.path[0]).toEqual({ latitude: PARIS.latitude, longitude: PARIS.longitude });
      const end = line.path.at(-1) ?? PARIS;
      expect(geodesicDistanceKm(PARIS, end)).toBeCloseTo(VIEW.lengthKm, 6);
    }
  });

  it('stops a line at the edge of the Mercator world (±85.05°) instead of crossing the pole', () => {
    const northward = { ...evening, position: { ...evening.position, azimuthDeg: 0 } };
    const [moon] = directionLines(PARIS, northward, { lengthKm: 5000, labelDistanceKm: 4 });
    const latitudes = moon?.path.map((p) => p.latitude) ?? [];
    expect(Math.max(...latitudes)).toBeLessThanOrEqual(85.051129);
    expect(latitudes.at(-1)).toBeGreaterThan(84.9);
  });

  it('pins each label on its line at the label distance', () => {
    for (const line of directionLines(PARIS, evening, VIEW)) {
      expect(line.labelAt).toEqual(geodesicDestination(PARIS, line.azimuthDeg, 4));
    }
  });
});

describe('toFeatureCollection', () => {
  it('turns lines into GeoJSON LineStrings with [lon, lat] coordinates', () => {
    const lines = directionLines(PARIS, evening, VIEW);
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

describe('viewLengths', () => {
  /** A view of ±dLat × ±dLon degrees centred on Paris. */
  const around = (dLat: number, dLon: number) => ({
    north: PARIS.latitude + dLat,
    south: PARIS.latitude - dLat,
    east: PARIS.longitude + dLon,
    west: PARIS.longitude - dLon,
  });

  it('line reaches 1.5× past the farthest corner; labels sit 70 % of the way to the nearest edge', () => {
    const view = around(0.1, 0.15);
    const corners = [
      { latitude: view.north, longitude: view.west },
      { latitude: view.north, longitude: view.east },
      { latitude: view.south, longitude: view.east },
      { latitude: view.south, longitude: view.west },
    ];
    const edges = [
      { latitude: view.north, longitude: PARIS.longitude },
      { latitude: view.south, longitude: PARIS.longitude },
      { latitude: PARIS.latitude, longitude: view.east },
      { latitude: PARIS.latitude, longitude: view.west },
    ];
    const { lengthKm, labelDistanceKm } = viewLengths(PARIS, view);
    expect(lengthKm).toBeCloseTo(
      1.5 * Math.max(...corners.map((c) => geodesicDistanceKm(PARIS, c))),
      9,
    );
    expect(labelDistanceKm).toBeCloseTo(
      0.7 * Math.min(...edges.map((e) => geodesicDistanceKm(PARIS, e))),
      9,
    );
  });

  it('uses the farthest corner when the observer is off-centre', () => {
    const view = { north: 49.5, south: 48.85, east: 4, west: 2.35 };
    expect(viewLengths(PARIS, view).lengthKm).toBeCloseTo(
      1.5 * geodesicDistanceKm(PARIS, { latitude: 49.5, longitude: 4 }),
      9,
    );
  });

  it('line is at least 1 km when zoomed right in', () => {
    expect(viewLengths(PARIS, around(0.0001, 0.0001)).lengthKm).toBe(1);
  });

  it('line is at most 5000 km, and labels never beyond its end, at world zoom', () => {
    const world = { north: 85, south: -85, east: 180, west: -180 };
    expect(viewLengths({ latitude: 0, longitude: 0 }, world)).toEqual({
      lengthKm: 5000,
      labelDistanceKm: 5000,
    });
  });

  it('copes with an unrolled east edge beyond 180°', () => {
    const fiji = { latitude: -17.7, longitude: 178 };
    const view = { north: -17.6, south: -17.8, east: 182, west: 177.9 };
    const farthest = Math.max(
      geodesicDistanceKm(fiji, { latitude: -17.6, longitude: -178 }),
      geodesicDistanceKm(fiji, { latitude: -17.8, longitude: -178 }),
    );
    expect(viewLengths(fiji, view).lengthKm).toBeCloseTo(1.5 * farthest, 9);
  });
});
