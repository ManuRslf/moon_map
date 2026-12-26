import type { MoonEvent } from '../../core/astro/moonEvents';

/** Two searches for the same event differ by less, ms. */
const SAME_MS = 60_000;

/** Whether a moonrise or a moonset lies between two times, told by what comes next after each. */
export function passedEvent(before: readonly MoonEvent[], after: readonly MoonEvent[]): boolean {
  const [was] = before;
  const [is] = after;
  if (!was || !is) return false;
  return Math.abs(was.time.getTime() - is.time.getTime()) > SAME_MS;
}
