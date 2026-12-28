import { instantToWallTime } from '../../core/time/zone';

export type TickKind = 'day' | 'hour' | 'quarter';

const HALF_DAY_MS = 12 * 3_600_000;

/** What the time slid past on its way: another day, a full hour, a quarter, or nothing to hear. */
export function tickBetween(from: Date, to: Date, timeZone: string): TickKind | null {
  if (Math.abs(to.getTime() - from.getTime()) > HALF_DAY_MS) return 'day';
  const [a, b] = [instantToWallTime(from, timeZone), instantToWallTime(to, timeZone)];
  if (a.hour !== b.hour) return 'hour';
  return Math.floor(a.minute / 15) === Math.floor(b.minute / 15) ? null : 'quarter';
}
