import { moonPosition, type MoonPosition } from '../../core/astro/moon';
import { moonEventsBetween, type MoonDayEvents } from '../../core/astro/moonEvents';
import { moonIllumination, type MoonIllumination } from '../../core/astro/phase';
import type { TrackPoint } from '../../core/astro/track';
import type { Observer } from '../../core/types';
import { localDayBounds } from '../../core/time/zone';
import { memoizeLast } from './memoizeLast';
import { cachedMoonTrack, DAY_TRACK_STEP_MINUTES } from './moonTrack';

/** Everything the UI shows about the Moon for the current observer, instant and settings. */
export interface MoonSky {
  timeZone: string;
  position: MoonPosition;
  illumination: MoonIllumination;
  /** Rise / transit / set during the observer's local day containing the instant. */
  day: MoonDayEvents;
  /** The Moon's path across the sky over that same local day. */
  dayPath: readonly TrackPoint[];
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
      dayPath: cachedMoonTrack(
        observer,
        start.getTime(),
        end.getTime(),
        DAY_TRACK_STEP_MINUTES,
        refraction,
      ),
    };
  },
);
