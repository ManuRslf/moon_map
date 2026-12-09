import { Temporal } from 'temporal-polyfill';
import { fromZoned, localDayBounds, resolveWallTime, toZoned } from './zone';

/** How much time the timeline shows at once. */
export type TimeSpan = '6h' | '1d' | '7d';

const MINUTE_MS = 60_000;
const BLOCK_HOURS = 6;

/**
 * The window of `span` containing `instant`, on the local clock of `timeZone`, half-open
 * `[start, end)`:
 * - `6h`: 00–06, 06–12, 12–18, 18–24 local;
 * - `1d`: local midnight to the next one (23 or 25 hours on DST days);
 * - `7d`: Monday 00:00 to the next Monday 00:00 (ISO week).
 */
export function timeWindow(
  instant: Date,
  span: TimeSpan,
  timeZone: string,
): { start: Date; end: Date } {
  if (span === '1d') return localDayBounds(instant, timeZone);
  const zoned = toZoned(instant, timeZone);
  const date = zoned.toPlainDate();
  if (span === '7d') {
    const monday = date.subtract({ days: zoned.dayOfWeek - 1 });
    return {
      start: fromZoned(monday.toZonedDateTime(timeZone)),
      end: fromZoned(monday.add({ days: 7 }).toZonedDateTime(timeZone)),
    };
  }
  const block = Math.floor(zoned.hour / BLOCK_HOURS);
  const boundary = (b: number) =>
    b === 0
      ? date.toZonedDateTime(timeZone)
      : b === 24 / BLOCK_HOURS
        ? date.add({ days: 1 }).toZonedDateTime(timeZone)
        : resolveWallTime(date.toPlainDateTime({ hour: b * BLOCK_HOURS }), timeZone);
  return { start: fromZoned(boundary(block)), end: fromZoned(boundary(block + 1)) };
}

const SHIFT: Record<TimeSpan, Temporal.DurationLike> = {
  '6h': { hours: BLOCK_HOURS },
  '1d': { days: 1 },
  '7d': { weeks: 1 },
};

/**
 * The same local time of day in the previous (`-1`) or next (`1`) window. Wall-clock arithmetic
 * keeps 21:30 at 21:30 across a DST change; the result is clamped into that window (its last
 * minute at most) so it can never skip or repeat a window.
 */
export function adjacentWindowInstant(
  instant: Date,
  span: TimeSpan,
  direction: 1 | -1,
  timeZone: string,
): Date {
  const here = timeWindow(instant, span, timeZone);
  const target =
    direction === 1
      ? timeWindow(here.end, span, timeZone)
      : timeWindow(new Date(here.start.getTime() - 1), span, timeZone);
  const wall = toZoned(instant, timeZone).toPlainDateTime();
  const moved = direction === 1 ? wall.add(SHIFT[span]) : wall.subtract(SHIFT[span]);
  const ms = resolveWallTime(moved, timeZone).epochMilliseconds;
  const last = target.end.getTime() - MINUTE_MS;
  return new Date(Math.min(Math.max(ms, target.start.getTime()), last));
}

/**
 * Instants in `[start, end)` where the local clock of `timeZone` shows a whole multiple of
 * `everyHours` (00:00, 03:00, … for 3), plus `start` itself. Each day's start stands for its
 * 00:00 (01:00 where clocks skip midnight). A skipped hour (DST gap) has no tick, and a repeated
 * hour (DST end) has two.
 */
export function localTicks(
  start: Date,
  end: Date,
  timeZone: string,
  everyHours: 1 | 3 | 6 | 24,
): Date[] {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const found = new Set<number>([startMs]);
  // The window is half-open: its last local date is the one just before `end`.
  const lastDate = toZoned(new Date(endMs - 1), timeZone).toPlainDate();
  for (
    let date = toZoned(start, timeZone).toPlainDate();
    Temporal.PlainDate.compare(date, lastDate) <= 0;
    date = date.add({ days: 1 })
  ) {
    // The day's first tick is its start, even where the clocks skip midnight itself.
    const dayStartMs = date.toZonedDateTime(timeZone).epochMilliseconds;
    if (dayStartMs >= startMs) found.add(dayStartMs);
    for (let hour = everyHours; hour < 24; hour += everyHours) {
      const wall = date.toPlainDateTime({ hour });
      for (const disambiguation of ['earlier', 'later'] as const) {
        const zoned = wall.toZonedDateTime(timeZone, { disambiguation });
        const ms = zoned.epochMilliseconds;
        const onTheHour = zoned.minute === 0 && zoned.second === 0;
        if (onTheHour && zoned.hour % everyHours === 0 && ms >= startMs && ms < endMs) {
          found.add(ms);
        }
      }
    }
  }
  return [...found].sort((a, b) => a - b).map((ms) => new Date(ms));
}
