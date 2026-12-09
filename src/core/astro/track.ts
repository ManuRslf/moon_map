import type { Observer } from '../types';
import { moonPosition } from './moon';

/** The Moon's direction at one sampled instant. */
export interface TrackPoint {
  time: Date;
  /** Degrees from true north, clockwise, [0, 360). */
  azimuthDeg: number;
  /** Degrees above the horizon (negative below). */
  altitudeDeg: number;
}

/** Upper bound on samples per call: a runaway window or step fails loudly instead of freezing. */
const MAX_SAMPLES = 5000;
const MINUTE_MS = 60_000;

/**
 * The Moon's path for `observer` from `start` to `end` inclusive: a `moonPosition` every
 * `stepMinutes` from `start`, plus `end` itself when the span is not a whole number of steps.
 * Every point is exact; anything drawn between points is only an interpolation.
 */
export function moonTrack(
  observer: Observer,
  start: Date,
  end: Date,
  stepMinutes: number,
  options: { refraction: boolean },
): TrackPoint[] {
  if (!Number.isFinite(stepMinutes) || stepMinutes <= 0) {
    throw new RangeError(`Step must be a positive number of minutes: ${stepMinutes}`);
  }
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (!(endMs >= startMs)) throw new RangeError('The track must not end before it starts');
  const stepMs = stepMinutes * MINUTE_MS;
  const samples = Math.ceil((endMs - startMs) / stepMs) + 1;
  if (samples > MAX_SAMPLES) {
    throw new RangeError(`A track of ${samples} samples exceeds ${MAX_SAMPLES}`);
  }

  const times = Array.from({ length: samples }, (_, k) => Math.min(startMs + k * stepMs, endMs));
  return times.map((ms) => {
    const time = new Date(ms);
    const { azimuthDeg, altitudeDeg } = moonPosition(observer, time, options);
    return { time, azimuthDeg, altitudeDeg };
  });
}
