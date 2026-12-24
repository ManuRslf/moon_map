import { moonPosition, type MoonPosition } from '../../core/astro/moon';
import {
  moonEventsBetween,
  nextRiseAndSet,
  type MoonDayEvents,
  type MoonEvent,
} from '../../core/astro/moonEvents';
import { moonIllumination, type MoonIllumination } from '../../core/astro/phase';
import { sunAltitude } from '../../core/astro/sun';
import type { TrackPoint } from '../../core/astro/track';
import type { Observer } from '../../core/types';
import { localDayBounds } from '../../core/time/zone';
import { memoizeLast } from './memoizeLast';
import { cachedMoonTrack, DAY_TRACK_STEP_MINUTES } from './moonTrack';

/**
 * Everything the UI shows about the Moon for the current observer, instant and settings, and the
 * Sun's altitude (day or night).
 */
export interface MoonSky {
  instant: Date;
  timeZone: string;
  position: MoonPosition;
  illumination: MoonIllumination;
  /** The Sun's geometric altitude: whether it is day, twilight or night. */
  sunAltitudeDeg: number;
  /** Rise / transit / set during the observer's local day containing the instant. */
  day: MoonDayEvents;
  /** The next moonrise and moonset, soonest first; without any more than two days away. */
  next: readonly MoonEvent[];
  /** The Moon's path across the sky over that same local day. */
  dayPath: readonly TrackPoint[];
}

// The day's events are ~0.5–1 ms of searches and depend only on which local day it is, so they
// get their own memo; position, illumination and the Sun are cheap (tens of µs).
const dayEvents = memoizeLast(
  (observer: Observer, startMs: number, endMs: number, refraction: boolean) =>
    moonEventsBetween(observer, new Date(startMs), new Date(endMs), { refraction }),
);

/** The last answer: it stays the same until its first event, so scrubbing time rarely searches. */
let upcoming: {
  observer: Observer;
  refraction: boolean;
  fromMs: number;
  events: readonly MoonEvent[];
} | null = null;

function cachedNextRiseAndSet(
  observer: Observer,
  instant: Date,
  refraction: boolean,
): readonly MoonEvent[] {
  const ms = instant.getTime();
  const [first] = upcoming?.events ?? [];
  if (
    upcoming?.observer === observer &&
    upcoming.refraction === refraction &&
    // One of the two missing: it may come within reach at any later instant.
    upcoming.events.length === 2 &&
    first &&
    ms >= upcoming.fromMs &&
    ms <= first.time.getTime()
  ) {
    return upcoming.events;
  }
  const events = nextRiseAndSet(observer, instant, { refraction });
  upcoming = { observer, refraction, fromMs: ms, events };
  return events;
}

/**
 * The Moon for an observer, instant, refraction setting and the observer's time zone. Pure (no
 * store), memoised on the last call: `useMoonSky` uses it, and tests call it directly.
 */
export const moonSkyAt = memoizeLast(
  (observer: Observer, instant: Date, refraction: boolean, timeZone: string): MoonSky => {
    const { start, end } = localDayBounds(instant, timeZone);
    return {
      instant,
      timeZone,
      position: moonPosition(observer, instant, { refraction }),
      illumination: moonIllumination(observer, instant),
      sunAltitudeDeg: sunAltitude(observer, instant),
      day: dayEvents(observer, start.getTime(), end.getTime(), refraction),
      next: cachedNextRiseAndSet(observer, instant, refraction),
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
