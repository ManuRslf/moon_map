import { nextGoodTime, viewingSearchStart, type GoodTime } from '../../core/astro/viewing';
import type { Observer } from '../../core/types';

/** The last search, reused while the user scrubs. */
let last: { key: string; firstMs: number; found: GoodTime | null } | null = null;

/**
 * `nextGoodTime`, remembered across slider steps. The search depends on the start only through
 * its first 10-minute mark, so starts in the same 10 minutes share an answer (null included).
 * A great answer is the first great time after the last start, so a later start up to it gets the
 * same answer. A good one is not: a later start searches further ahead and may reach a great one.
 */
export function cachedNextGoodTime(
  observer: Observer,
  from: Date,
  refraction: boolean,
): GoodTime | null {
  const key = `${observer.latitude},${observer.longitude},${observer.elevationM},${refraction}`;
  const firstMs = viewingSearchStart(from);
  if (
    last?.key === key &&
    (firstMs === last.firstMs ||
      (last.found?.quality === 'great' &&
        firstMs > last.firstMs &&
        firstMs <= last.found.time.getTime()))
  ) {
    return last.found;
  }
  const found = nextGoodTime(observer, from, refraction);
  last = { key, firstMs, found };
  return found;
}
