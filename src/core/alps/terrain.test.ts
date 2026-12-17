import { describe, expect, it } from 'vitest';
import { geodesicDestination, geodesicInverse } from '../geo/geodesic';
import type { GeoPoint } from '../types';
import {
  coarseSteps,
  groundResolutionM,
  heightsFromTiles,
  MissingTileError,
  sightSamples,
  TILE_SIZE,
  tileId,
  tilesAlong,
  tilesFor,
  worldPixel,
  zoomBandsFrom,
  zoomForDistance,
} from './terrain';

const GENEVA = { latitude: 46.2096, longitude: 6.1503 };
const MONT_BLANC = { latitude: 45.8326, longitude: 6.8652 };

/** The point at a world pixel (Web Mercator, `TILE_SIZE` px tiles): the inverse of worldPixel. */
function pointAt(x: number, y: number, z: number): GeoPoint {
  const size = TILE_SIZE * 2 ** z;
  const n = Math.PI * (1 - (2 * y) / size);
  return {
    longitude: (x / size) * 360 - 180,
    latitude: (Math.atan(Math.sinh(n)) * 180) / Math.PI,
  };
}

/** A tile whose every pixel holds the world x of its centre. */
function gradientTile(tileX: number): Float32Array {
  const heights = new Float32Array(TILE_SIZE * TILE_SIZE);
  for (let row = 0; row < TILE_SIZE; row += 1) {
    for (let col = 0; col < TILE_SIZE; col += 1) {
      heights[row * TILE_SIZE + col] = tileX * TILE_SIZE + col + 0.5;
    }
  }
  return heights;
}

describe('worldPixel', () => {
  it('puts (0, 0) at the centre of the world at zoom 0', () => {
    const { x, y } = worldPixel({ latitude: 0, longitude: 0 }, 0);
    expect(x).toBeCloseTo(128, 9);
    expect(y).toBeCloseTo(128, 9);
  });

  it('puts the Mercator limit at the top edge', () => {
    expect(worldPixel({ latitude: 85.05112878, longitude: 0 }, 0).y).toBeCloseTo(0, 3);
  });

  it('round-trips with the inverse', () => {
    const { x, y } = worldPixel(MONT_BLANC, 12);
    const back = pointAt(x, y, 12);
    expect(back.latitude).toBeCloseTo(MONT_BLANC.latitude, 9);
    expect(back.longitude).toBeCloseTo(MONT_BLANC.longitude, 9);
  });
});

describe('groundResolutionM', () => {
  it('is 156 543 m a pixel at the equator at zoom 0, halving each zoom', () => {
    expect(groundResolutionM(0, 0)).toBeCloseTo(156_543.03392, 4);
    expect(groundResolutionM(0, 1)).toBeCloseTo(156_543.03392 / 2, 4);
    expect(groundResolutionM(60, 0)).toBeCloseTo(156_543.03392 / 2, 4);
  });
});

describe('zoomForDistance', () => {
  it.each([
    [0, 12],
    [10_000, 12],
    [10_001, 11],
    [30_000, 11],
    [30_001, 10],
    [80_000, 10],
    [80_001, 9],
    [150_000, 9],
    [150_001, 8],
    [400_000, 8],
  ])('%i m → zoom %i', (distance, zoom) => {
    expect(zoomForDistance(distance)).toBe(zoom);
  });
});

describe('sightSamples', () => {
  const { distanceKm, azimuthDeg } = geodesicInverse(GENEVA, MONT_BLANC);
  const distanceM = distanceKm * 1000;
  const samples = sightSamples(GENEVA, MONT_BLANC, distanceM);

  it('runs in order from just after the eye to just before the summit', () => {
    expect(samples.length).toBeGreaterThan(100);
    expect(samples[0]?.distanceM).toBeGreaterThan(0);
    expect(samples.at(-1)?.distanceM).toBeLessThan(distanceM);
    for (let k = 1; k < samples.length; k += 1) {
      const [a, b] = [samples[k - 1], samples[k]];
      if (!a || !b) throw new Error('missing sample');
      expect(b.distanceM).toBeGreaterThan(a.distanceM);
      // One pixel of the zoom used at that distance, at most.
      expect(b.distanceM - a.distanceM).toBeLessThanOrEqual(
        groundResolutionM(a.point.latitude, a.z) * 1.001,
      );
      expect(a.z).toBe(zoomForDistance(a.distanceM));
    }
  });

  it('follows the line to the summit', () => {
    const half = samples.reduce((best, s) =>
      Math.abs(s.distanceM - distanceM / 2) < Math.abs(best.distanceM - distanceM / 2) ? s : best,
    );
    const onGeodesic = geodesicDestination(GENEVA, azimuthDeg, half.distanceM / 1000);
    const offM = geodesicInverse(half.point, onGeodesic).distanceKm * 1000;
    expect(offM).toBeLessThan(100);
  });

  it('is empty when there is no distance to cover', () => {
    expect(sightSamples(GENEVA, GENEVA, 0)).toEqual([]);
  });
});

describe('heightsFromTiles', () => {
  const z = 2;
  const tiles = new Map([
    [tileId({ z, x: 1, y: 1 }), gradientTile(1)],
    [tileId({ z, x: 2, y: 1 }), gradientTile(2)],
  ]);
  const heightAt = heightsFromTiles(tiles);
  const midRow = TILE_SIZE + TILE_SIZE / 2;

  it('interpolates exactly within a tile and across a tile edge', () => {
    for (const x of [300.25, 511.75, 512, 512.4]) {
      expect(heightAt(pointAt(x, midRow, z), z)).toBeCloseTo(x, 3);
    }
  });

  it('names the missing tile', () => {
    const read = () => heightAt(pointAt(3 * TILE_SIZE + 10, midRow, z), z);
    expect(read).toThrow(/2\/3\/1/);
    expect(read).toThrow(MissingTileError);
    try {
      read();
    } catch (error) {
      expect(error instanceof MissingTileError && error.key).toEqual({ z: 2, x: 3, y: 1 });
    }
  });
});

describe('tilesFor', () => {
  it('covers every pixel each sample interpolates from', () => {
    const { distanceKm } = geodesicInverse(GENEVA, MONT_BLANC);
    const samples = sightSamples(GENEVA, MONT_BLANC, distanceKm * 1000);
    const ids = new Set(tilesFor(samples).map(tileId));
    expect(ids.size).toBe(tilesFor(samples).length);
    for (const { point, z } of samples) {
      const { x, y } = worldPixel(point, z);
      for (const px of [Math.floor(x - 0.5), Math.floor(x - 0.5) + 1]) {
        for (const py of [Math.floor(y - 0.5), Math.floor(y - 0.5) + 1]) {
          const id = tileId({ z, x: Math.floor(px / TILE_SIZE), y: Math.floor(py / TILE_SIZE) });
          expect(ids.has(id)).toBe(true);
        }
      }
    }
  });
});

describe('zoomBandsFrom', () => {
  it('lists the zoom bands from a distance outwards, each ending where the zoom next changes', () => {
    expect(zoomBandsFrom(0)[0]).toEqual({ startM: 0, endM: 10_000, z: 12 });
    expect(zoomBandsFrom(29_999).slice(0, 2)).toEqual([
      { startM: 29_999, endM: 30_000, z: 11 },
      { startM: 30_000, endM: 80_000, z: 10 },
    ]);
    expect(zoomBandsFrom(200_000)).toEqual([{ startM: 200_000, endM: Infinity, z: 8 }]);
    for (const band of zoomBandsFrom(0)) {
      expect(zoomForDistance(band.startM + 1)).toBe(band.z);
      expect(zoomForDistance(band.endM)).toBe(band.z);
    }
  });
});

describe('coarseSteps', () => {
  const { distanceKm } = geodesicInverse(GENEVA, MONT_BLANC);
  const distanceM = distanceKm * 1000;
  const fine = sightSamples(GENEVA, MONT_BLANC, distanceM);
  const coarse = coarseSteps(GENEVA, MONT_BLANC, distanceM, 12_000, 30_000, 11);

  it('runs from start to end, both included, at most a quarter tile apart, at the given zoom', () => {
    expect(coarse[0]?.distanceM).toBe(12_000);
    expect(coarse.at(-1)?.distanceM).toBe(30_000);
    for (let k = 1; k < coarse.length; k += 1) {
      const [a, b] = [coarse[k - 1], coarse[k]];
      if (!a || !b) throw new Error('missing step');
      expect(b.distanceM).toBeGreaterThan(a.distanceM);
      expect(b.distanceM - a.distanceM).toBeLessThanOrEqual(
        ((groundResolutionM(a.point.latitude, 11) * TILE_SIZE) / 4) * 1.001,
      );
      expect(a.z).toBe(11);
    }
  });

  it('lies on the same line as the sight samples', () => {
    for (const step of coarse) {
      const near = fine.reduce((best, s) =>
        Math.abs(s.distanceM - step.distanceM) < Math.abs(best.distanceM - step.distanceM)
          ? s
          : best,
      );
      const gapM = Math.abs(near.distanceM - step.distanceM);
      expect(geodesicInverse(near.point, step.point).distanceKm * 1000).toBeLessThan(gapM + 1);
    }
  });

  it('is empty when there is nothing to cover', () => {
    expect(coarseSteps(GENEVA, GENEVA, 0, 0, 10_000, 12)).toEqual([]);
    expect(coarseSteps(GENEVA, MONT_BLANC, distanceM, 30_000, 20_000, 11)).toEqual([]);
  });
});

describe('tilesAlong', () => {
  it('covers every tile the sight samples between its steps read, whatever the bearing', () => {
    for (let bearing = 0; bearing < 360; bearing += 7.5) {
      const target = geodesicDestination(GENEVA, bearing, 40);
      const distanceM = geodesicInverse(GENEVA, target).distanceKm * 1000;
      for (const band of zoomBandsFrom(0).slice(0, 2)) {
        const endM = Math.min(band.endM, distanceM);
        const planned = new Set(
          tilesAlong(coarseSteps(GENEVA, target, distanceM, band.startM, endM, band.z)).map(tileId),
        );
        const fine = sightSamples(GENEVA, target, distanceM).filter(
          (s) => s.distanceM >= band.startM && s.distanceM <= endM,
        );
        const unplanned = tilesFor(fine).filter((key) => !planned.has(tileId(key)));
        expect(unplanned, `bearing ${String(bearing)}°, z${String(band.z)}`).toEqual([]);
      }
    }
  });
});
