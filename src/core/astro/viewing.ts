import type { Observer } from '../types';
import { moonPosition } from './moon';
import { moonIllumination } from './phase';
import { skyOf, sunAltitude, type Sky } from './sun';

/** Below these the Moon is hard to see: hidden by the landscape, or too thin a crescent. */
const MIN_ALTITUDE_DEG = 5;
const MIN_FRACTION = 0.1;
/** A great view: clear of the horizon haze and at least half lit, outside daylight. */
export const GREAT_ALTITUDE_DEG = 15;
const GREAT_FRACTION = 0.5;

export interface Conditions {
  moonAltitudeDeg: number;
  illuminatedFraction: number;
  sunAltitudeDeg: number;
}

export type PoorReason = 'below' | 'low' | 'thin';

export type ViewingQuality =
  { quality: 'poor'; reason: PoorReason } | { quality: 'good' | 'great'; sky: Sky };

/** How well the Moon can be seen (weather aside): poor, good, or great outside daylight. */
export function viewingQuality({
  moonAltitudeDeg,
  illuminatedFraction,
  sunAltitudeDeg,
}: Conditions): ViewingQuality {
  if (moonAltitudeDeg < 0) return { quality: 'poor', reason: 'below' };
  if (moonAltitudeDeg < MIN_ALTITUDE_DEG) return { quality: 'poor', reason: 'low' };
  if (illuminatedFraction < MIN_FRACTION) return { quality: 'poor', reason: 'thin' };
  const sky = skyOf(sunAltitudeDeg);
  const great =
    sky !== 'day' && moonAltitudeDeg >= GREAT_ALTITUDE_DEG && illuminatedFraction >= GREAT_FRACTION;
  return { quality: great ? 'great' : 'good', sky };
}

const MINUTE_MS = 60_000;
/** Answers fall on whole 10 minutes of UTC. */
export const VIEWING_STEP_MS = 10 * MINUTE_MS;
const COARSE_MS = 60 * MINUTE_MS;
const SEARCH_MS = 30 * 24 * COARSE_MS;

type Target = 'great' | 'good';

/** A time worth looking: the first great view (`great`), or failing that the first good one. */
export interface GoodTime {
  time: Date;
  quality: Target;
  /** A clear sky is forecast, or there is no forecast for it. */
  clouds: 'clear' | 'unknown';
}

/** Is a clear sky forecast (true), clouds (false), or is there no forecast (null)? */
export type ClearAt = (time: Date) => boolean | null;

/**
 * The quality at `at` outside daylight, or null in daylight or when poor. Cheapest test first:
 * the Sun rules out most of the day before any Moon computation.
 */
function darkQuality(observer: Observer, at: Date, refraction: boolean): Target | null {
  const sunAltitudeDeg = sunAltitude(observer, at);
  if (skyOf(sunAltitudeDeg) === 'day') return null;
  const moonAltitudeDeg = moonPosition(observer, at, { refraction }).altitudeDeg;
  if (moonAltitudeDeg < MIN_ALTITUDE_DEG) return null;
  const { illuminatedFraction } = moonIllumination(observer, at);
  const verdict = viewingQuality({ moonAltitudeDeg, illuminatedFraction, sunAltitudeDeg });
  return verdict.quality === 'poor' ? null : verdict.quality;
}

const meets = (quality: Target | null, target: Target) =>
  quality === 'great' || (quality === 'good' && target === 'good');

/** The first 10-minute mark after `from`: where the search starts. */
export function viewingSearchStart(from: Date): number {
  return Math.floor(from.getTime() / VIEWING_STEP_MS) * VIEWING_STEP_MS + VIEWING_STEP_MS;
}

/**
 * The first time after `from`, within 30 days and on a 10-minute grid, with a great view outside
 * daylight; failing that, the first good one outside daylight; null if neither exists (e.g. the
 * midnight sun). Cloudy times are skipped, and a time forecast clear, even a merely good one,
 * beats any later time without a forecast. Hourly search, then refined inside the hour it lands in.
 * Depends on `from` only through `viewingSearchStart(from)`.
 */
export function nextGoodTime(
  observer: Observer,
  from: Date,
  refraction: boolean,
  clearAt: ClearAt = () => null,
): GoodTime | null {
  const firstMs = viewingSearchStart(from);
  const refine = (coarseMs: number, quality: Target, clouds: GoodTime['clouds']): GoodTime => {
    const wanted = clouds === 'clear' ? true : null;
    let time = new Date(coarseMs);
    for (
      let t = Math.max(firstMs, coarseMs - COARSE_MS + VIEWING_STEP_MS);
      t < coarseMs;
      t += VIEWING_STEP_MS
    ) {
      const at = new Date(t);
      if (clearAt(at) === wanted && meets(darkQuality(observer, at, refraction), quality)) {
        time = at;
        break;
      }
    }
    return { time, quality, clouds };
  };

  let clearMs: number | null = null;
  let unknownMs: number | null = null;
  for (let t = firstMs; t < firstMs + SEARCH_MS; t += COARSE_MS) {
    const at = new Date(t);
    const clear = clearAt(at);
    if (clear === false) continue;
    const quality = darkQuality(observer, at, refraction);
    if (quality === null) continue;
    if (clear) {
      if (quality === 'great') return refine(t, 'great', 'clear');
      clearMs ??= t;
    } else {
      if (clearMs !== null) break;
      if (quality === 'great') return refine(t, 'great', 'unknown');
      unknownMs ??= t;
    }
  }
  if (clearMs !== null) return refine(clearMs, 'good', 'clear');
  return unknownMs === null ? null : refine(unknownMs, 'good', 'unknown');
}
