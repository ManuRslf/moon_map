import { moonPosition, type MoonPosition } from '../../core/astro/moon';
import { moonEventsBetween, type MoonDayEvents } from '../../core/astro/moonEvents';
import { moonIllumination, type MoonIllumination } from '../../core/astro/phase';
import type { Observer } from '../../core/types';
import { localDayBounds } from '../../core/time/zone';

/** Everything the UI shows about the Moon for the current observer, instant and settings. */
export interface MoonSky {
  timeZone: string;
  position: MoonPosition;
  illumination: MoonIllumination;
  /** Rise / transit / set during the observer's local day containing the instant. */
  day: MoonDayEvents;
}

/**
 * Remembers the last call only: every component asking for the same inputs in a render gets the
 * same result object, computed once. Arguments compare by identity (the store replaces
 * `observer` / `instant` only when they change).
 */
function memoizeLast<A extends readonly unknown[], R>(compute: (...args: A) => R) {
  let last: { args: A; result: R } | undefined;
  return (...args: A): R => {
    if (!last?.args.every((arg, i) => Object.is(arg, args[i]))) {
      last = { args, result: compute(...args) };
    }
    return last.result;
  };
}

// The day's events are ~0.5–1 ms of searches and depend only on which local day it is, so they
// get their own memo; position and illumination are cheap (tens of µs).
const dayEvents = memoizeLast(
  (observer: Observer, startMs: number, endMs: number, refraction: boolean) =>
    moonEventsBetween(observer, new Date(startMs), new Date(endMs), { refraction }),
);

/**
 * The Moon for an observer, instant, refraction setting and the observer's time zone. Pure (no
 * store), memoised on the last call: `useMoonSky` uses it, and tests call it directly.
 */
export const moonSkyAt = memoizeLast(
  (observer: Observer, instant: Date, refraction: boolean, timeZone: string): MoonSky => {
    const { start, end } = localDayBounds(instant, timeZone);
    return {
      timeZone,
      position: moonPosition(observer, instant, { refraction }),
      illumination: moonIllumination(observer, instant),
      day: dayEvents(observer, start.getTime(), end.getTime(), refraction),
    };
  },
);
