import type { Padding } from '../../app/mapCover';
import type { Point, Size } from './labelLayout';

/** Room the Moon needs around the place to be seen, px. */
const MOON_ROOM = 80;

const freeSize = ({ width, height }: Size, padding: Padding): Size => ({
  width: width - padding.left - padding.right,
  height: height - padding.top - padding.bottom,
});

/**
 * Whether a place in view at `at` (canvas pixels) under `before` would be hidden, or left without
 * room for the Moon beside it, under `after`. The map keeps its middle in the middle of what the
 * cards leave free, so a place near the middle needs nothing.
 */
export function losesPlace(at: Point, map: Size, before: Padding, after: Padding): boolean {
  const old = freeSize(map, before);
  const fromMiddle = {
    x: Math.abs(at.x - before.left - old.width / 2),
    y: Math.abs(at.y - before.top - old.height / 2),
  };
  if (fromMiddle.x > old.width / 2 || fromMiddle.y > old.height / 2) return false;
  const next = freeSize(map, after);
  if (next.width >= old.width && next.height >= old.height) return false;
  // On a small free map the Moon makes do with less.
  const reach = (side: number) => Math.max(side / 2 - MOON_ROOM, side / 8);
  return fromMiddle.x > reach(next.width) || fromMiddle.y > reach(next.height);
}
