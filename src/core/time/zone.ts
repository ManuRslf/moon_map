import tzLookup from '@photostructure/tz-lookup';
import { Temporal } from 'temporal-polyfill';

/** A local calendar date and clock time, without zone. Month is 1–12. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/**
 * How a wall time mapped onto the timeline:
 * - `exact`: one matching instant.
 * - `nonexistent-shifted-forward`: the time was skipped by a DST jump; moved forward by the gap.
 * - `ambiguous-earlier-chosen`: the time happened twice (DST end); the first occurrence was used.
 */
export type WallTimeResolution =
  'exact' | 'nonexistent-shifted-forward' | 'ambiguous-earlier-chosen';

/**
 * IANA time zone at a location (offline lookup; approximate near borders far from towns —
 * see @photostructure/tz-lookup README). Throws RangeError for invalid coordinates.
 */
export function timeZoneAt(latitude: number, longitude: number): string {
  if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) {
    throw new RangeError(`Invalid coordinates: ${latitude}, ${longitude}`);
  }
  return tzLookup(latitude, longitude);
}

function toZoned(instant: Date, timeZone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(timeZone);
}

export function wallTimeToInstant(
  wall: WallTime,
  timeZone: string,
): { instant: Date; resolution: WallTimeResolution } {
  const local = Temporal.PlainDateTime.from(wall, { overflow: 'reject' });
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' });
  const later = local.toZonedDateTime(timeZone, { disambiguation: 'later' });
  // 'compatible' = earlier for repeated times, shifted forward for skipped times (RFC 5545).
  const chosen = local.toZonedDateTime(timeZone, { disambiguation: 'compatible' });

  let resolution: WallTimeResolution = 'exact';
  if (earlier.epochMilliseconds !== later.epochMilliseconds) {
    const existsAsWritten = Temporal.PlainDateTime.compare(chosen.toPlainDateTime(), local) === 0;
    resolution = existsAsWritten ? 'ambiguous-earlier-chosen' : 'nonexistent-shifted-forward';
  }
  return { instant: new Date(chosen.epochMilliseconds), resolution };
}

export function instantToWallTime(
  instant: Date,
  timeZone: string,
): WallTime & { offsetMinutes: number } {
  const zoned = toZoned(instant, timeZone);
  return {
    year: zoned.year,
    month: zoned.month,
    day: zoned.day,
    hour: zoned.hour,
    minute: zoned.minute,
    offsetMinutes: zoned.offsetNanoseconds / 60e9,
  };
}

/** Start (local midnight) and end (next local midnight) of the local day containing `instant`. */
export function localDayBounds(instant: Date, timeZone: string): { start: Date; end: Date } {
  const start = toZoned(instant, timeZone).startOfDay();
  const end = start.add({ days: 1 }).startOfDay();
  return { start: new Date(start.epochMilliseconds), end: new Date(end.epochMilliseconds) };
}
