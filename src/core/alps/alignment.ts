import type { TrackPoint } from '../astro/track';
import { centralAngleDeg, turnBetween } from '../geo/angles';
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
  const dAz = turnBetween(a.azimuthDeg, b.azimuthDeg);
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
  const lowest = inFront ? target.altitudeDeg - MOON_RADIUS_DEG : -Infinity;
  const separationTo = (point: TrackPoint) =>
    point.altitudeDeg < lowest ? Infinity : skySeparationDeg(point, target);
  let i = 0;
  let sample: Approach | undefined;
  for (const [k, point] of track.entries()) {
    const separationDeg = separationTo(point);
    if (!sample || separationDeg < sample.separationDeg) {
      i = k;
      sample = { time: point.time, separationDeg };
    }
  }
  if (!sample) throw new RangeError('The track has no samples');
  const [p0, p1, p2] = [track[i - 1], track[i], track[i + 1]];
  if (!p0 || !p1 || !p2) return sample; // at an end of the track

  const [t0, t1, t2] = [p0.time.getTime(), p1.time.getTime(), p2.time.getTime()];
  const [s0, s1, s2] = [separationTo(p0), sample.separationDeg, separationTo(p2)];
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

const HALF_MINUTE_MS = 30_000;

/**
 * The day's best alignment: the heaviest summit, ties to the highest; none above 0 → null. With
 * `from`, only among those still to come: an alignment lasts until the end of its minute, the
 * precision its time is shown with.
 */
export function bestAlignment(summits: readonly DaySummit[], from?: Date): DaySummit | null {
  const earliest = from ? from.getTime() - HALF_MINUTE_MS : -Infinity;
  let best: DaySummit | null = null;
  for (const summit of summits) {
    if (summit.weight <= 0 || summit.approach.time.getTime() < earliest) continue;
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
