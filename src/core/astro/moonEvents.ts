import { Body, SearchHourAngle, SearchRiseSet } from 'astronomy-engine';
import type { Observer } from '../types';
import { moonPosition, toAstroObserver } from './moon';

export type MoonEventKind = 'rise' | 'transit' | 'set';

export interface MoonEvent {
  kind: MoonEventKind;
  time: Date;
  /** Moon azimuth at the event, degrees from true north. */
  azimuthDeg: number;
  /** Moon centre altitude at the event (airless or refracted per options), degrees. */
  altitudeDeg: number;
}

export interface MoonDayEvents {
  /** Every rise, upper transit and set in the window, sorted by time. */
  events: MoonEvent[];
  /** `up-all-day` / `down-all-day` when the window holds neither a rise nor a set. */
  status: 'normal' | 'up-all-day' | 'down-all-day';
}

const DAY_MS = 86_400_000;
/** Step past a found event so the next search cannot return it again. */
const STEP_MS = 60_000;
/** How far back to look for the last rise/set when deciding up-all-day vs down-all-day. */
const LOOKBACK_DAYS = 30;

function eventAt(
  observer: Observer,
  kind: MoonEventKind,
  time: Date,
  options: { refraction: boolean },
): MoonEvent {
  const { azimuthDeg, altitudeDeg } = moonPosition(observer, time, options);
  return { kind, time, azimuthDeg, altitudeDeg };
}

/** How far ahead the next rise and set are looked for: they are at most about 25 hours apart. */
const AHEAD_DAYS = 2;

/**
 * The next moonrise and the next moonset from `from` on, soonest first, by the same definition as
 * `moonEventsBetween`. Without the ones more than two days away: near the poles the Moon can stay
 * up, or down, for days.
 */
export function nextRiseAndSet(
  observer: Observer,
  from: Date,
  options: { refraction: boolean },
): MoonEvent[] {
  const obs = toAstroObserver(observer);
  return ([1, -1] as const)
    .flatMap((direction) => {
      const found = SearchRiseSet(Body.Moon, obs, direction, from, AHEAD_DAYS);
      return found
        ? [eventAt(observer, direction === 1 ? 'rise' : 'set', found.date, options)]
        : [];
    })
    .sort((a, b) => a.time.getTime() - b.time.getTime());
}

/**
 * Moon rise / upper transit / set in `[start, end)`. Rise and set use astronomy-engine's
 * definition: upper limb on a sea-level geometric horizon with 34′ standard refraction.
 */
export function moonEventsBetween(
  observer: Observer,
  start: Date,
  end: Date,
  options: { refraction: boolean },
): MoonDayEvents {
  const obs = toAstroObserver(observer);
  const endMs = end.getTime();
  const times: { kind: MoonEventKind; ms: number }[] = [];

  const collect = (kind: MoonEventKind, next: (from: Date, limitDays: number) => Date | null) => {
    let cursor = start.getTime();
    while (cursor < endMs) {
      const found = next(new Date(cursor), (endMs - cursor) / DAY_MS);
      if (!found || found.getTime() >= endMs) return;
      times.push({ kind, ms: found.getTime() });
      cursor = found.getTime() + STEP_MS;
    }
  };

  collect('rise', (from, days) => SearchRiseSet(Body.Moon, obs, 1, from, days)?.date ?? null);
  collect('set', (from, days) => SearchRiseSet(Body.Moon, obs, -1, from, days)?.date ?? null);
  collect('transit', (from) => SearchHourAngle(Body.Moon, obs, 0, from, 1).time.date);

  const events = times
    .sort((a, b) => a.ms - b.ms)
    .map(({ kind, ms }) => eventAt(observer, kind, new Date(ms), options));

  let status: MoonDayEvents['status'] = 'normal';
  if (!events.some((e) => e.kind !== 'transit') && endMs > start.getTime()) {
    // The Moon crosses the horizon at least every ~14 days even at the poles, so both searches
    // always succeed within LOOKBACK_DAYS; the `?? 0` fallbacks are defensive only.
    /* v8 ignore start */
    const lastRise = SearchRiseSet(Body.Moon, obs, 1, start, -LOOKBACK_DAYS)?.date.getTime() ?? 0;
    const lastSet = SearchRiseSet(Body.Moon, obs, -1, start, -LOOKBACK_DAYS)?.date.getTime() ?? 0;
    /* v8 ignore stop */
    status = lastRise > lastSet ? 'up-all-day' : 'down-all-day';
  }
  return { events, status };
}
