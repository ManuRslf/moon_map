import { moonTrack, type TrackPoint } from '../../core/astro/track';
import type { Observer } from '../../core/types';

/** Sampling of a day's path: below a pixel of interpolation error on the dial and the chart. */
export const DAY_TRACK_STEP_MINUTES = 10;

/**
 * Windows remembered. The dial and the chart each want one, and scrubbing a week moves the dial
 * through seven days: 10 keeps all of them (about 10 kB each).
 */
export const TRACK_CACHE_SIZE = 10;
const cache = new Map<string, readonly TrackPoint[]>();

const HOUR_MS = 3_600_000;
/** The Moon goes round in under 25 hours: this far either way it passes every direction it can. */
const HALF_TURN_MS = 13 * HOUR_MS;
/** Paths around an instant start on such marks, so that nearby instants share one. */
const BLOCK_MS = 6 * HOUR_MS;

/** The Moon's path at least half a turn either side of `instant`. */
export function cachedTrackAround(
  observer: Observer,
  instant: Date,
  refraction: boolean,
): readonly TrackPoint[] {
  const block = Math.floor(instant.getTime() / BLOCK_MS) * BLOCK_MS;
  const startMs = block - HALF_TURN_MS;
  const endMs = block + BLOCK_MS + HALF_TURN_MS;
  return cachedMoonTrack(observer, startMs, endMs, DAY_TRACK_STEP_MINUTES, refraction);
}

/**
 * `moonTrack` remembered for the last few windows (least recently used goes first), so scrubbing
 * the time inside a window never recomputes its path.
 */
export function cachedMoonTrack(
  observer: Observer,
  startMs: number,
  endMs: number,
  stepMinutes: number,
  refraction: boolean,
): readonly TrackPoint[] {
  const { latitude, longitude, elevationM } = observer;
  const key = [latitude, longitude, elevationM, startMs, endMs, stepMinutes, refraction].join();
  let track = cache.get(key);
  if (track) {
    cache.delete(key); // re-inserted below as the most recent
  } else {
    track = moonTrack(observer, new Date(startMs), new Date(endMs), stepMinutes, { refraction });
    if (cache.size >= TRACK_CACHE_SIZE) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
  }
  cache.set(key, track);
  return track;
}
