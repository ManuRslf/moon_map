import { turnBetween } from '../geo/angles';
import type { TrackPoint } from './track';

const MINUTE_MS = 60_000;
const toMinute = (ms: number) => new Date(Math.round(ms / MINUTE_MS) * MINUTE_MS);

const HOUR_MS = 3_600_000;

/**
 * How far one move of the pointer may take time. The Moon goes round at about 15° an hour, faster
 * or slower near its highest point: allow half as much again, and 6 hours for the smallest move.
 */
const reachMs = (turnedDeg: number) => Math.max(6, (1.5 * Math.abs(turnedDeg)) / 15) * HOUR_MS;

/**
 * When the Moon lies in the direction `azimuthDeg`, to the minute: of all such moments on `track`,
 * the one closest to `near`. Null when there is none within reach of a pointer that has turned by
 * `turnedDeg`: in the tropics the Moon can skip half the sky, and passing over that half would
 * otherwise leap from moonrise to moonset.
 */
export function timeAtAzimuth(
  track: readonly TrackPoint[],
  azimuthDeg: number,
  near: Date,
  turnedDeg: number,
): Date | null {
  if (track.length === 0) throw new RangeError('The Moon’s path has no points');
  const nearMs = near.getTime();
  let best = Infinity;
  for (const [k, point] of track.entries()) {
    const next = track[k + 1];
    if (!next) break;
    const ms = point.time.getTime();
    // The Moon turns by `moved` in this step: does it sweep over the direction asked for?
    const turn = turnBetween(point.azimuthDeg, azimuthDeg);
    const moved = turnBetween(point.azimuthDeg, next.azimuthDeg);
    const share = turn === 0 ? 0 : turn / moved;
    if (!(share >= 0 && share <= 1)) continue;
    const at = ms + share * (next.time.getTime() - ms);
    if (Math.abs(at - nearMs) < Math.abs(best - nearMs)) best = at;
  }
  return Math.abs(best - nearMs) <= reachMs(turnedDeg) ? toMinute(best) : null;
}
