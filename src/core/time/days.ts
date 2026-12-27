import { Temporal } from 'temporal-polyfill';
import { fromZoned, resolveWallTime, toZoned, type WallTime } from './zone';

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const FIRST_DAY = Temporal.PlainDate.from('1970-01-01');

/** What the local clock is ahead of UTC at an instant, ms. */
const aheadMs = (instant: Date, timeZone: string) =>
  toZoned(instant, timeZone).offsetNanoseconds / 1e6;

/** The local date of an instant, as days since 1 January 1970. */
export function dayNumber(instant: Date, timeZone: string): number {
  return Math.floor((instant.getTime() + aheadMs(instant, timeZone)) / DAY_MS);
}

/** A clock time on the local date with this number, by the app's one rule for skipped times. */
export function onDay(
  day: number,
  { hour, minute }: Pick<WallTime, 'hour' | 'minute'>,
  timeZone: string,
): Date {
  const wall = FIRST_DAY.add({ days: day }).toPlainDateTime({ hour, minute });
  return fromZoned(resolveWallTime(wall, timeZone));
}

/** A whole hour of a local clock. */
export interface HourMark {
  ms: number;
  hour: number;
}

/**
 * Every moment in `[from, to)` where the local clock shows a whole hour. The hour the clocks skip
 * is not there; the one they repeat is there twice.
 */
export function hourMarks(from: Date, to: Date, timeZone: string): HourMark[] {
  const marks: HourMark[] = [];
  // Zones are whole quarters of an hour from UTC, or were on their own mean time long ago.
  let zoned = toZoned(from, timeZone);
  if (zoned.minute + zoned.second + zoned.millisecond > 0) {
    zoned = zoned.round({ smallestUnit: 'hour', roundingMode: 'ceil' });
  }
  const end = to.getTime();
  for (; zoned.epochMilliseconds < end; zoned = zoned.add({ hours: 1 })) {
    marks.push({ ms: zoned.epochMilliseconds, hour: zoned.hour });
  }
  return marks;
}

/** The nearest moment where the local clock shows a multiple of so many minutes. */
export function roundToMinutes(ms: number, minutes: number, timeZone: string): number {
  const ahead = aheadMs(new Date(ms), timeZone);
  const step = minutes * MINUTE_MS;
  return Math.round((ms + ahead) / step) * step - ahead;
}
