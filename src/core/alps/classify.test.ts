import { describe, expect, it } from 'vitest';
import { moonPosition } from '../astro/moon';
import { moonTrack, type TrackPoint } from '../astro/track';
import { geodesicDestination } from '../geo/geodesic';
import { localDayBounds } from '../time/zone';
import type { GeoPoint, Observer } from '../types';
import { closestApproach, directionAt, heatWeight, MOON_RADIUS_DEG } from './alignment';
import { createSightRun, dayCandidates, placeSummits, SUMMIT_GUARD_M } from './classify';
import { EYE_HEIGHT_M, lineOfSight } from './sight';
import {
  groundResolutionM,
  heightsFromTiles,
  sightSamples,
  TILE_SIZE,
  tileId,
  zoomBandsFrom,
  zoomForDistance,
  type TileKey,
} from './terrain';
import type { PlacedSummit, Summit } from './types';

const GENEVA: Observer = { latitude: 46.2096, longitude: 6.1503, elevationM: 375 };
const PARIS: Observer = { latitude: 48.8566, longitude: 2.3522, elevationM: 35 };
const MONT_BLANC: Summit = {
  id: 1,
  name: 'Mont Blanc',
  latitude: 45.8326,
  longitude: 6.8652,
  heightM: 4806,
};

/** A deterministic stream of numbers in [0, 1). */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/** A tile whose heights are `height(point)` at each pixel's centre. */
function tileFrom({ z, x, y }: TileKey, height: (p: GeoPoint) => number): Float32Array {
  const heights = new Float32Array(TILE_SIZE * TILE_SIZE);
  const size = TILE_SIZE * 2 ** z;
  for (let row = 0; row < TILE_SIZE; row += 1) {
    const n = Math.PI * (1 - (2 * (y * TILE_SIZE + row + 0.5)) / size);
    const latitude = (Math.atan(Math.sinh(n)) * 180) / Math.PI;
    for (let col = 0; col < TILE_SIZE; col += 1) {
      const longitude = ((x * TILE_SIZE + col + 0.5) / size) * 360 - 180;
      heights[row * TILE_SIZE + col] = height({ latitude, longitude });
    }
  }
  return heights;
}

/** Runs a sight run to the end, serving every tile it asks for from `height`. */
function runToEnd(
  run: ReturnType<typeof createSightRun>,
  height: (p: GeoPoint) => number,
): { visibility: Map<number, string>; requested: TileKey[]; rounds: number } {
  const tiles = new Map<string, Float32Array>();
  const requested: TileKey[] = [];
  for (let rounds = 1; rounds < 200; rounds += 1) {
    const step = run.advance(tiles);
    if ('visibility' in step) return { visibility: step.visibility, requested, rounds };
    expect(step.need.length).toBeGreaterThan(0);
    for (const key of step.need) {
      expect(tiles.has(tileId(key))).toBe(false);
      requested.push(key);
      tiles.set(tileId(key), tileFrom(key, height));
    }
  }
  throw new Error('the run never finished');
}

function placed(observer: Observer, summit: Summit): PlacedSummit {
  const [found] = placeSummits(observer, true, [summit]);
  if (!found) throw new Error(`${summit.name} is not in range`);
  return found;
}

describe('placeSummits', () => {
  it('places Mont Blanc from Geneva, south-east and a little above the horizon', () => {
    const montBlanc = placed(GENEVA, MONT_BLANC);
    expect(montBlanc.distanceM / 1000).toBeCloseTo(69.5, 0);
    expect(montBlanc.azimuthDeg).toBeGreaterThan(120);
    expect(montBlanc.azimuthDeg).toBeLessThan(135);
    expect(montBlanc.altitudeDeg).toBeGreaterThan(3);
    expect(montBlanc.altitudeDeg).toBeLessThan(4);
  });

  it('leaves out summits beyond the horizon: Mont Blanc from Paris', () => {
    expect(placeSummits(PARIS, true, [MONT_BLANC])).toEqual([]);
  });

  it('skips the summit you stand on, and still places its neighbours', () => {
    const onTop: Observer = { latitude: 45.8326, longitude: 6.8652, elevationM: 4806 };
    const neighbour: Summit = {
      ...MONT_BLANC,
      id: 2,
      name: 'Mont Maudit',
      latitude: 45.8494,
      longitude: 6.8775,
      heightM: 4465,
    };
    const near = {
      ...MONT_BLANC,
      id: 3,
      ...geodesicDestination(onTop, 90, (SUMMIT_GUARD_M - 50) / 1000),
    };
    const result = placeSummits(onTop, true, [MONT_BLANC, neighbour, near]);
    expect(result.map((s) => s.id)).toEqual([2]);
    expect(Number.isFinite(result[0]?.altitudeDeg)).toBe(true);
  });
});

describe('dayCandidates', () => {
  const { start, end } = localDayBounds(new Date('2027-03-10T12:00:00Z'), 'Europe/Zurich');
  const track = moonTrack(GENEVA, start, end, 1, { refraction: true });

  it('keeps exactly the summits a brute-force search keeps, with the same pass', () => {
    const next = random(7);
    const summits: PlacedSummit[] = Array.from({ length: 400 }, (_, id) => ({
      ...MONT_BLANC,
      id,
      distanceM: 50_000,
      azimuthDeg: next() * 360,
      altitudeDeg: next() * 30 - 2,
    }));
    for (const aroundDeg of [1, 3, 6]) {
      const fast = new Map(
        dayCandidates({ track, aroundDeg, summits }).map((c) => [c.summit.id, c]),
      );
      for (const summit of summits) {
        // The nearest pass while the Moon is in front (not behind the mountain).
        const brute = closestApproach(track, summit, true);
        const weight = heatWeight(brute.separationDeg, aroundDeg);
        const found = fast.get(summit.id);
        if (weight > 0.001) {
          expect(found, `summit ${String(summit.id)} at ${String(aroundDeg)}°`).toBeDefined();
          expect(found?.weight).toBeCloseTo(weight, 3);
        } else if (weight === 0) {
          expect(found).toBeUndefined();
        }
      }
    }
  });

  it('keeps a summit the rising Moon passes below, from when it is level beside the summit', () => {
    // The Moon rises on a slant. Its nearest pass to a summit 1° to the left of its path is below
    // the summit, so it is behind there; a few minutes later it is beside it, in front.
    const k = track.findIndex((p, i) => p.altitudeDeg >= 3 && (track[i - 1]?.altitudeDeg ?? 3) < 3);
    const level = track[k];
    if (!level) throw new Error('the Moon never rises that day');
    const summit: PlacedSummit = {
      ...MONT_BLANC,
      distanceM: 50_000,
      azimuthDeg: level.azimuthDeg - 1,
      altitudeDeg: level.altitudeDeg,
    };
    const nearest = closestApproach(track, summit);
    expect(directionAt(track, nearest.time).altitudeDeg).toBeLessThan(
      summit.altitudeDeg - MOON_RADIUS_DEG,
    );

    const [found] = dayCandidates({ track, aroundDeg: 1, summits: [summit] });
    expect(found?.approach.separationDeg).toBeLessThan(1);
    const moon = directionAt(track, found?.approach.time ?? nearest.time);
    expect(moon.altitudeDeg).toBeGreaterThanOrEqual(summit.altitudeDeg - MOON_RADIUS_DEG);
  });

  it('finds an alignment at 23:30 on the 25-hour fall-back day', () => {
    const zone = 'Europe/Zurich';
    const at = new Date('2026-10-25T22:30:00Z'); // 23:30 CET, after the clocks went back
    const day = localDayBounds(at, zone);
    expect(day.end.getTime() - day.start.getTime()).toBe(25 * 3_600_000);
    const moon = moonPosition(GENEVA, at, { refraction: true });
    const summit: PlacedSummit = {
      ...MONT_BLANC,
      distanceM: 50_000,
      azimuthDeg: moon.azimuthDeg,
      altitudeDeg: moon.altitudeDeg,
    };
    const dayTrack = moonTrack(GENEVA, day.start, day.end, 1, { refraction: true });
    const [found] = dayCandidates({ track: dayTrack, aroundDeg: 3, summits: [summit] });
    expect(found?.approach.separationDeg).toBeLessThan(0.01);
    expect(Math.abs((found?.approach.time.getTime() ?? 0) - at.getTime())).toBeLessThan(60_000);
  });

  it('finds nothing on an empty track', () => {
    expect(dayCandidates({ track: [] as TrackPoint[], aroundDeg: 3, summits: [] })).toEqual([]);
  });
});

describe('createSightRun', () => {
  const observer: Observer = { latitude: 46, longitude: 7, elevationM: 500 };
  const due = (bearing: number, km: number, heightM: number, id: number): PlacedSummit =>
    placed(observer, {
      id,
      name: `S${String(id)}`,
      heightM,
      ...geodesicDestination(observer, bearing, km),
    });

  it('sees summits over flat ground, asking for each tile once', () => {
    const targets = [due(0, 40, 2500, 1), due(90, 60, 3000, 2)];
    const { visibility } = runToEnd(
      createSightRun({ observer, refraction: true, targets }),
      () => 400,
    );
    expect(Object.fromEntries(visibility)).toEqual({ 1: 'visible', 2: 'visible' });
  });

  it("never lets the summit's own crown hide it", () => {
    // A 2500 m summit on a dome whose last 300 m stand within 10 m of the top, over 400 m plains.
    const target = due(60, 30, 2500, 1);
    const kmTo = (p: GeoPoint) =>
      Math.hypot(
        (p.latitude - target.latitude) * 111.2,
        (p.longitude - target.longitude) * 111.2 * Math.cos((target.latitude * Math.PI) / 180),
      );
    const { visibility } = runToEnd(
      createSightRun({ observer, refraction: true, targets: [target] }),
      (p) => (kmTo(p) < 0.3 ? 2490 : 400),
    );
    expect(visibility.get(1)).toBe('visible');
  });

  it("asks for a long ray's tiles a zoom band at a time: few rounds", () => {
    // 120 km over flat ground crosses four zoom bands (z12 … z9), asked for two at a time (the
    // first two with the eye's own tile: which tiles they need doesn't depend on the eye's
    // height), then the call that answers.
    const { visibility, rounds } = runToEnd(
      createSightRun({ observer, refraction: true, targets: [due(90, 120, 4000, 1)] }),
      () => 400,
    );
    expect(visibility.get(1)).toBe('visible');
    expect(rounds).toBeLessThanOrEqual(3);
  });

  it('stands the eye on the terrain data when the given elevation is below it', () => {
    // The place says 500 m; the terrain data says 510 m all around. Over flat ground, the
    // summit is in plain view: the ground beside the observer must not hide it.
    const target = due(30, 40, 2500, 1);
    const { visibility } = runToEnd(
      createSightRun({ observer, refraction: true, targets: [target] }),
      () => 510,
    );
    expect(visibility.get(1)).toBe('visible');
  });

  it('stops at a ridge near the observer: nothing past the next zoom band is fetched', () => {
    // A 3000 m wall 5 km north; a 2500 m summit 55 km behind it.
    const wall = (p: GeoPoint) => (p.latitude > 46.04 && p.latitude < 46.05 ? 3000 : 500);
    const target = due(0, 60, 2500, 1);
    const { visibility, requested } = runToEnd(
      createSightRun({ observer, refraction: true, targets: [target] }),
      wall,
    );
    expect(visibility.get(1)).toBe('hidden');
    const nextBand = zoomBandsFrom(0)[1]?.z ?? 0;
    expect(requested.every((key) => key.z >= nextBand)).toBe(true);
  });

  it('agrees with lineOfSight on the same terrain', () => {
    // Rolling hills up to 1400 m, watched from 1500 m: some summits clear them, some don't.
    const hill: Observer = { ...observer, elevationM: 1500 };
    const bumpy = (p: GeoPoint) =>
      600 + 800 * Math.sin(p.latitude * 40) * Math.cos(p.longitude * 37) ** 2;
    const next = random(11);
    const summitAt = (id: number, bearing: number, km: number, heightM: number) =>
      placed(hill, {
        id,
        name: `S${String(id)}`,
        heightM,
        ...geodesicDestination(hill, bearing, km),
      });
    const targets = [
      ...Array.from({ length: 24 }, (_, id) =>
        summitAt(id, next() * 360, 5 + next() * 90, 1500 + next() * 2000),
      ),
      // Far and low: below the hills' skyline. Near and high: above it.
      summitAt(100, 45, 90, 1000),
      summitAt(101, 225, 8, 3500),
    ];
    const { visibility } = runToEnd(
      createSightRun({ observer: hill, refraction: true, targets }),
      bumpy,
    );
    const tiles = new Map<string, Float32Array>();
    const heightAt = (p: GeoPoint, z: number) => {
      for (;;) {
        try {
          return heightsFromTiles(tiles)(p, z);
        } catch (error) {
          if (!(error instanceof Error) || !('key' in error)) throw error;
          const key = error.key as TileKey;
          tiles.set(tileId(key), tileFrom(key, bumpy));
        }
      }
    };
    const ground = heightAt(hill, zoomForDistance(0));
    const eyeHeightM = Math.max(hill.elevationM, ground) + EYE_HEIGHT_M;
    const kinds = new Set<string>();
    for (const target of targets) {
      const profile = sightSamples(hill, target, target.distanceM).map((s) => ({
        distanceM: s.distanceM,
        heightM: heightAt(s.point, s.z),
      }));
      const expected = lineOfSight({
        profile,
        targetDistanceM: target.distanceM,
        targetHeightM: target.heightM,
        eyeHeightM,
        refraction: true,
        guardStartM: groundResolutionM(hill.latitude, zoomForDistance(0)),
        guardEndM: 2 * groundResolutionM(target.latitude, zoomForDistance(target.distanceM)),
      }).visibility;
      expect(visibility.get(target.id), `target ${String(target.id)}`).toBe(expected);
      kinds.add(expected);
    }
    // The terrain is rough enough to test both outcomes.
    expect(kinds).toContain('hidden');
    expect(kinds).toContain('visible');
  });

  it('fails on a damaged tile, at the observer or on the way, rather than judging without it', () => {
    const run = () =>
      createSightRun({ observer, refraction: true, targets: [due(0, 40, 2500, 1)] });
    const first = run().advance(new Map());
    const keys = 'need' in first ? first.need.map(tileId) : [];
    const [eye, ...further] = keys;
    const whole = new Float32Array(TILE_SIZE ** 2).fill(400);
    const damaged = new Float32Array(10);
    expect(further.length).toBeGreaterThan(0);
    expect(() => run().advance(new Map([[eye ?? '', damaged]]))).toThrow(/Short terrain tile/);
    const onTheWay = new Map(keys.map((key) => [key, key === eye ? whole : damaged]));
    expect(() => run().advance(onTheWay)).toThrow(/Short terrain tile/);
  });

  it('finishes at once with no targets', () => {
    const run = createSightRun({ observer, refraction: true, targets: [] });
    expect(run.advance(new Map())).toEqual({ visibility: new Map() });
  });
});
