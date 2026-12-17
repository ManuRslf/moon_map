import type { TrackPoint } from '../astro/track';
import { geodesicInverse } from '../geo/geodesic';
import type { Observer } from '../types';
import { closestApproach, heatWeight, MOON_RADIUS_DEG, skySeparationDeg } from './alignment';
import { sphereDistanceM, SPHERE_SLACK } from './reach';
import {
  apparentElevationDeg,
  EYE_HEIGHT_M,
  eyeHeightM,
  maxSightDistanceM,
  sightLine,
  type SightLine,
  type Visibility,
} from './sight';
import {
  coarseSteps,
  heightsFromTiles,
  MissingTileError,
  sightGuards,
  sightSteps,
  tileId,
  tilesAlong,
  tilesFor,
  zoomBandsFrom,
  zoomForDistance,
  type SightSample,
  type TileKey,
} from './terrain';
import type { Approach, PlacedSummit, Summit } from './types';

/** Summits closer than this are the one you stand on (or a bump of it): left out. */
export const SUMMIT_GUARD_M = 200;

/** The summits above the observer's horizon, terrain aside, with where they appear. */
export function placeSummits(
  observer: Observer,
  refraction: boolean,
  summits: readonly Summit[],
): PlacedSummit[] {
  const eye = observer.elevationM + EYE_HEIGHT_M;
  const placed: PlacedSummit[] = [];
  for (const summit of summits) {
    const maxM = maxSightDistanceM(eye, summit.heightM, refraction);
    // On the sphere first (cheap, with slack): GeographicLib only for those that may be in range.
    if (sphereDistanceM(observer, summit) * (1 - SPHERE_SLACK) > maxM) continue;
    const { distanceKm, azimuthDeg } = geodesicInverse(observer, summit);
    const distanceM = distanceKm * 1000;
    if (distanceM < SUMMIT_GUARD_M || distanceM > maxM) continue;
    const altitudeDeg = apparentElevationDeg(distanceM, summit.heightM, eye, refraction);
    placed.push({ ...summit, distanceM, azimuthDeg, altitudeDeg });
  }
  return placed;
}

/** Every how many track samples the first, coarse search looks. */
const COARSE_STEP = 10;

/** A summit the Moon passes near during the track, with its closest pass and heat. */
export interface Candidate {
  summit: PlacedSummit;
  approach: Approach;
  weight: number;
}

/**
 * The summits the Moon passes within twice `aroundDeg` of along `track` (one sample a minute),
 * terrain aside, and not behind them at that pass (see `MOON_RADIUS_DEG`): a coarse pass every `COARSE_STEP` samples (skipping samples whose altitude
 * alone is too far), then `closestApproach` on the minutes around the coarse best.
 */
export function dayCandidates(input: {
  track: readonly TrackPoint[];
  aroundDeg: number;
  summits: readonly PlacedSummit[];
}): Candidate[] {
  const { track, aroundDeg } = input;
  if (track.length === 0) return [];
  const coarse: { index: number; point: TrackPoint }[] = [];
  for (let index = 0; index < track.length; index += COARSE_STEP) {
    const point = track[index];
    if (point) coarse.push({ index, point });
  }
  // The coarse search can miss the true minimum by the Moon's motion between its samples: the
  // nearest pass in front may be where the Moon comes out from behind, between two samples.
  let slack = 0;
  for (let k = 1; k < coarse.length; k += 1) {
    const [a, b] = [coarse[k - 1], coarse[k]];
    if (a && b) slack = Math.max(slack, skySeparationDeg(a.point, b.point));
  }
  const reach = 2 * aroundDeg + slack;

  const candidates: Candidate[] = [];
  for (const summit of input.summits) {
    let best = Infinity;
    let bestIndex = -1;
    for (const { index, point } of coarse) {
      // The separation is at least the difference in altitude: most samples stop here.
      if (Math.abs(point.altitudeDeg - summit.altitudeDeg) > reach) continue;
      // A Moon lower than the summit by more than half its width is behind the mountain.
      if (point.altitudeDeg < summit.altitudeDeg - MOON_RADIUS_DEG) continue;
      const separation = skySeparationDeg(point, summit);
      if (separation < best) [best, bestIndex] = [separation, index];
    }
    if (best > reach) continue;
    const around = track.slice(
      Math.max(0, bestIndex - COARSE_STEP),
      Math.min(track.length, bestIndex + COARSE_STEP + 1),
    );
    const approach = closestApproach(around, summit, true);
    const weight = heatWeight(approach.separationDeg, aroundDeg);
    if (weight > 0) candidates.push({ summit, approach, weight });
  }
  return candidates;
}

/** A sight line being walked from the observer towards one summit. */
interface Ray {
  target: PlacedSummit;
  guards: { guardStartM: number; guardEndM: number };
  steps: Iterator<SightSample, void>;
  /** A sample whose tile wasn't loaded yet: read first next time. */
  pending: SightSample | undefined;
  /** The line's judge, once the eye's height is known. */
  line: SightLine | undefined;
  /** Where the summit's own shoulders begin: terrain from here on is ignored. */
  endM: number;
  /** How far out this line's tiles have been asked for ahead of need. */
  plannedUntilM: number;
  result: Visibility | undefined;
}

export interface SightRun {
  /**
   * Walks every unfinished sight line as far as `tiles` allow. Returns the tiles still needed to
   * go on (never one already in `tiles`), or, once every line is decided, each summit's result.
   */
  advance: (
    tiles: ReadonlyMap<string, Float32Array>,
  ) => { need: TileKey[] } | { visibility: Map<number, Visibility> };
}

/** Zoom bands whose tiles a sight line asks for at once. */
const BANDS_AHEAD = 2;

/** The tiles a read at `sample` needs that `tiles` lacks. */
function missing(sample: SightSample, tiles: ReadonlyMap<string, Float32Array>): TileKey[] {
  return tilesFor([sample]).filter((key) => !tiles.has(tileId(key)));
}

/**
 * Whether the terrain hides each target, walking each sight line outwards from the observer and
 * stopping as soon as the terrain surely hides the summit (so the terrain behind a near ridge is
 * never needed). The eye stands on the terrain data (`eyeHeightM`); each line is judged by a
 * `sightLine` with the guards of `sightGuards`: the same rules as `lineOfSight`.
 */
export function createSightRun(input: {
  observer: Observer;
  refraction: boolean;
  targets: readonly PlacedSummit[];
}): SightRun {
  const { observer, refraction } = input;
  const nearest = zoomForDistance(0);
  const rays: Ray[] = input.targets.map((target) => {
    const guards = sightGuards(observer, target, target.distanceM);
    return {
      target,
      guards,
      steps: sightSteps(observer, target, target.distanceM),
      pending: undefined,
      line: undefined,
      endM: target.distanceM - guards.guardEndM,
      plannedUntilM: -Infinity,
      result: undefined,
    };
  });
  let eye: number | undefined;

  /**
   * Asks for the tiles of the rest of the zoom band at `fromM` and of the band after it: the next
   * band's tiles come while this one is walked, so a line takes about one round per two bands.
   */
  const planBands = (
    ray: Ray,
    fromM: number,
    tiles: ReadonlyMap<string, Float32Array>,
    need: Map<string, TileKey>,
  ): void => {
    const { target } = ray;
    for (const band of zoomBandsFrom(fromM).slice(0, BANDS_AHEAD)) {
      if (band.startM >= ray.endM) return;
      const endM = Math.min(ray.endM, band.endM);
      const ahead = coarseSteps(observer, target, target.distanceM, band.startM, endM, band.z);
      for (const key of tilesAlong(ahead)) {
        if (!tiles.has(tileId(key))) need.set(tileId(key), key);
      }
      ray.plannedUntilM = endM;
    }
  };

  const walk = (
    ray: Ray,
    line: SightLine,
    tiles: ReadonlyMap<string, Float32Array>,
    heightAt: ReturnType<typeof heightsFromTiles>,
    need: Map<string, TileKey>,
  ): void => {
    for (;;) {
      const sample = ray.pending ?? ray.steps.next().value;
      if (!sample || sample.distanceM >= ray.endM) {
        ray.result = line.result().visibility;
        return;
      }
      let heightM: number;
      try {
        heightM = heightAt(sample.point, sample.z);
      } catch (error) {
        if (!(error instanceof MissingTileError)) throw error;
        ray.pending = sample;
        for (const key of missing(sample, tiles)) need.set(tileId(key), key);
        if (sample.distanceM > ray.plannedUntilM) planBands(ray, sample.distanceM, tiles, need);
        return;
      }
      ray.pending = undefined;
      if (line.add(sample.distanceM, heightM)) {
        ray.result = 'hidden';
        return;
      }
    }
  };

  return {
    advance(tiles) {
      if (rays.length === 0) return { visibility: new Map() };
      const heightAt = heightsFromTiles(tiles);
      if (eye === undefined) {
        const here = { point: observer, distanceM: 0, z: nearest };
        try {
          eye = eyeHeightM(observer.elevationM, heightAt(observer, nearest));
        } catch (error) {
          if (!(error instanceof MissingTileError)) throw error;
          // Which tiles the first bands need doesn't depend on the eye's height: ask alongside.
          const need = new Map(missing(here, tiles).map((key) => [tileId(key), key]));
          for (const ray of rays) planBands(ray, 0, tiles, need);
          return { need: [...need.values()] };
        }
      }
      const need = new Map<string, TileKey>();
      for (const ray of rays) {
        if (ray.result) continue;
        ray.line ??= sightLine({
          targetDistanceM: ray.target.distanceM,
          targetHeightM: ray.target.heightM,
          eyeHeightM: eye,
          refraction,
          ...ray.guards,
        });
        walk(ray, ray.line, tiles, heightAt, need);
      }
      if (need.size > 0) return { need: [...need.values()] };
      return {
        visibility: new Map(rays.map((ray) => [ray.target.id, ray.result ?? 'hidden'])),
      };
    },
  };
}
