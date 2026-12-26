import type { MoonEvent, nextRiseAndSet } from '../../core/astro/moonEvents';
import type { Observer } from '../../core/types';

/** The instant's local day and what the Moon does in it. */
interface Day {
  start: Date;
  end: Date;
  events: readonly MoonEvent[];
}

/** How far ahead `nextRiseAndSet` looks. */
const AHEAD_MS = 2 * 86_400_000;

/**
 * The next moonrise and moonset, searched for as rarely as possible: the last answer holds until
 * its first event, and back to the one before it, so that dragging the time to and fro searches
 * only when an event is passed.
 */
export function createUpcoming(search: typeof nextRiseAndSet) {
  let last:
    | { observer: Observer; refraction: boolean; fromMs: number; events: readonly MoonEvent[] }
    | undefined;

  /** Nothing rose or set between `ms` and the time the last answer was searched from. */
  function holdsBack(ms: number, fromMs: number, day: Day): boolean {
    if (fromMs >= day.end.getTime()) return false;
    return !day.events.some(({ kind, time }) => {
      const at = time.getTime();
      return kind !== 'transit' && at >= ms && at <= fromMs;
    });
  }

  return (
    observer: Observer,
    instant: Date,
    refraction: boolean,
    day: Day,
  ): readonly MoonEvent[] => {
    const ms = instant.getTime();
    const [first, second] = last?.events ?? [];
    // One of the two missing: it may come within reach at any other instant.
    if (last?.observer === observer && last.refraction === refraction && first && second) {
      const ahead = ms <= first.time.getTime() && second.time.getTime() - ms <= AHEAD_MS;
      if (ahead && ms >= last.fromMs) return last.events;
      if (ahead && holdsBack(ms, last.fromMs, day)) {
        last.fromMs = ms;
        return last.events;
      }
    }
    const events = search(observer, instant, { refraction });
    last = { observer, refraction, fromMs: ms, events };
    return events;
  };
}
