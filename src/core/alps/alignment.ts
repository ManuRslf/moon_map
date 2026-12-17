import type { TrackPoint } from '../astro/track';
import { centralAngleDeg, normalizeAngle } from '../geo/angles';
import type { Approach, DaySummit, SeenSummit } from './types';

/** How close the Moon must be to a summit to be "around" it, by the user's setting (degrees). */
export type Closeness = 'close' | 'around' | 'nearby';

/** Close: touching it (two Moon widths); around: beside it (one telephoto frame); nearby: same view. */
export const CLOSENESS_DEG: Record<Closeness, number> = { close: 1, around: 3, nearby: 6 };

/** A stored closeness setting; anything else (nothing stored, an old value) means 'around'. */
export function parseCloseness(raw: string | null): Closeness {
  return raw === 'close' || raw === 'nearby' ? raw : 'around';
}

/** A direction on the sky: degrees from true north clockwise, degrees above the horizon. */
export interface SkyDirection {
  azimuthDeg: number;
  altitudeDeg: number;
}

/** Angle between two directions on the sky, degrees. */
export function skySeparationDeg(a: SkyDirection, b: SkyDirection): number {
  return centralAngleDeg(a.altitudeDeg, a.azimuthDeg, b.altitudeDeg, b.azimuthDeg);
}

/**
 * Half the Moon's width, degrees. A Moon lower than a summit's apparent altitude by more than this
 * is behind the mountain: no alignment to see.
 */
export const MOON_RADIUS_DEG = 0.25;

/** A summit's heat for the Moon's closest pass: 1 on it, ½ at the closeness, 0 at twice that. */
export function heatWeight(separationDeg: number, aroundDeg: number): number {
  return Math.max(0, 1 - separationDeg / (2 * aroundDeg));
}

/** The Moon's direction between two samples, by linear interpolation (azimuth the short way). */
function between(a: TrackPoint, b: TrackPoint, timeMs: number): SkyDirection {
  const span = b.time.getTime() - a.time.getTime();
  const f = span > 0 ? (timeMs - a.time.getTime()) / span : 0;
  const dAz = normalizeAngle(b.azimuthDeg - a.azimuthDeg + 180) - 180;
  return {
    azimuthDeg: a.azimuthDeg + f * dAz,
    altitudeDeg: a.altitudeDeg + f * (b.altitudeDeg - a.altitudeDeg),
  };
}

/** The Moon's direction at `time` along a sampled track: between the samples around it. */
export function directionAt(track: readonly TrackPoint[], time: Date): SkyDirection {
  const [first] = track;
  if (!first) throw new RangeError('The track has no samples');
  const t = time.getTime();
  if (t <= first.time.getTime()) return first;
  for (let k = 1; k < track.length; k += 1) {
    const [a, b] = [track[k - 1], track[k]];
    if (a && b && t <= b.time.getTime()) return between(a, b, t);
  }
  return track.at(-1) ?? first;
}

/**
 * The Moon's closest pass by `target` along a sampled track: the nearest sample, then the time a
 * parabola through it and its neighbours puts the minimum at, measured there. Never beyond the
 * track's ends. `inFront`: only while the Moon is in front of the target, not lower than it by more
 * than half its width (behind the mountain); `separationDeg` is Infinity if it never is.
 */
export function closestApproach(
  track: readonly TrackPoint[],
  target: SkyDirection,
  inFront = false,
): Approach {
  if (track.length === 0) throw new RangeError('The track has no samples');
  const lowest = inFront ? target.altitudeDeg - MOON_RADIUS_DEG : -Infinity;
  const separations = track.map((point) =>
    point.altitudeDeg < lowest ? Infinity : skySeparationDeg(point, target),
  );
  let i = 0;
  for (let k = 1; k < separations.length; k += 1) {
    if ((separations[k] ?? Infinity) < (separations[i] ?? Infinity)) i = k;
  }
  const at = (k: number): TrackPoint => {
    const point = track[k];
    if (!point) throw new RangeError(`No sample ${String(k)}`);
    return point;
  };
  const sample: Approach = { time: at(i).time, separationDeg: separations[i] ?? Infinity };
  if (i === 0 || i === track.length - 1) return sample;

  const [p0, p1, p2] = [at(i - 1), at(i), at(i + 1)];
  const [t0, t1, t2] = [p0.time.getTime(), p1.time.getTime(), p2.time.getTime()];
  const [s0, s1, s2] = [separations[i - 1] ?? 0, sample.separationDeg, separations[i + 1] ?? 0];
  // Next to where the Moon goes behind: the sample is the nearest it is in front.
  if (!Number.isFinite(s0) || !Number.isFinite(s2)) return sample;
  const num = (t1 - t0) ** 2 * (s1 - s2) - (t1 - t2) ** 2 * (s1 - s0);
  const den = (t1 - t0) * (s1 - s2) - (t1 - t2) * (s1 - s0);
  if (den === 0) return sample;
  const vertex = Math.min(t2, Math.max(t0, t1 - num / (2 * den)));
  const moon = vertex < t1 ? between(p0, p1, vertex) : between(p1, p2, vertex);
  const refined = skySeparationDeg(moon, target);
  return refined < sample.separationDeg
    ? { time: new Date(Math.round(vertex)), separationDeg: refined }
    : sample;
}

/**
 * The summits the Moon is around now: within `aroundDeg`, nearest first, then the highest. Not
 * those it is behind (lower than by more than half its width).
 */
export function summitsAround<T extends SeenSummit>(
  moon: SkyDirection,
  summits: readonly T[],
  aroundDeg: number,
): T[] {
  return (
    summits
      // The separation is at least the difference in altitude: most summits stop here.
      .filter(
        (summit) =>
          moon.altitudeDeg >= summit.altitudeDeg - MOON_RADIUS_DEG &&
          Math.abs(summit.altitudeDeg - moon.altitudeDeg) <= aroundDeg,
      )
      .map((summit) => ({ summit, separation: skySeparationDeg(moon, summit) }))
      .filter(({ separation }) => separation <= aroundDeg)
      .sort((a, b) => a.separation - b.separation || b.summit.heightM - a.summit.heightM)
      .map(({ summit }) => summit)
  );
}

/** The day's best alignment: the heaviest summit, ties to the highest; none above 0 → null. */
export function bestAlignment(summits: readonly DaySummit[]): DaySummit | null {
  let best: DaySummit | null = null;
  for (const summit of summits) {
    if (summit.weight <= 0) continue;
    if (
      !best ||
      summit.weight > best.weight ||
      (summit.weight === best.weight && summit.heightM > best.heightM)
    ) {
      best = summit;
    }
  }
  return best;
}
