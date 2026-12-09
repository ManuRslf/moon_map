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

/** `instant` as a Temporal zoned date-time in `timeZone` (core-internal helper). */
export function toZoned(instant: Date, timeZone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(instant.getTime()).toZonedDateTimeISO(timeZone);
}

/** A Temporal zoned date-time as a JS Date (core-internal helper). */
export function fromZoned(zoned: Temporal.ZonedDateTime): Date {
  return new Date(zoned.epochMilliseconds);
}

/**
 * The app's one rule for wall times that don't map to exactly one instant (core-internal):
 * 'compatible' = the earlier of a repeated time, a skipped time shifted forward by the gap
 * (RFC 5545).
 */
export function resolveWallTime(
  wall: Temporal.PlainDateTime,
  timeZone: string,
): Temporal.ZonedDateTime {
  return wall.toZonedDateTime(timeZone, { disambiguation: 'compatible' });
}

export function wallTimeToInstant(
  wall: WallTime,
  timeZone: string,
): { instant: Date; resolution: WallTimeResolution } {
  const local = Temporal.PlainDateTime.from(wall, { overflow: 'reject' });
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: 'earlier' });
  const later = local.toZonedDateTime(timeZone, { disambiguation: 'later' });
  const chosen = resolveWallTime(local, timeZone);

  let resolution: WallTimeResolution = 'exact';
  if (earlier.epochMilliseconds !== later.epochMilliseconds) {
    const existsAsWritten = Temporal.PlainDateTime.compare(chosen.toPlainDateTime(), local) === 0;
    resolution = existsAsWritten ? 'ambiguous-earlier-chosen' : 'nonexistent-shifted-forward';
  }
  return { instant: fromZoned(chosen), resolution };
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
  return { start: fromZoned(start), end: fromZoned(end) };
}
