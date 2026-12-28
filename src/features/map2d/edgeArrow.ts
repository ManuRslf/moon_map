import { normalizeAngle } from '../../core/geo/angles';
import type { Rect } from './freeRect';

/** Which edge of the free map an arrow sits on. */
export type Side = 'top' | 'right' | 'bottom' | 'left';

export interface EdgeArrow {
  x: number;
  y: number;
  /** Screen direction to the target: 0° up, clockwise (90° right). */
  angleDeg: number;
  side: Side;
}

/**
 * Where to point at an off-screen `target` (screen pixels): the point where the line from the
 * centre of `rect` to the target leaves `rect` shrunk by `inset`. Null when the target is in view.
 */
export function edgeArrow(
  target: { x: number; y: number },
  rect: Rect,
  inset: number,
): EdgeArrow | null {
  const { x, y } = target;
  if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return null;
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;
  const dx = x - cx;
  const dy = y - cy;
  const halfWidth = Math.max(0, (rect.right - rect.left) / 2 - inset);
  const halfHeight = Math.max(0, (rect.bottom - rect.top) / 2 - inset);
  // How far along the line each pair of edges is reached; the nearer pair is where it leaves.
  const toSides = dx === 0 ? Infinity : halfWidth / Math.abs(dx);
  const toTopBottom = dy === 0 ? Infinity : halfHeight / Math.abs(dy);
  const scale = Math.min(toSides, toTopBottom);
  let side: Side;
  if (toSides <= toTopBottom) side = dx > 0 ? 'right' : 'left';
  else side = dy > 0 ? 'bottom' : 'top';
  const angleDeg = normalizeAngle((Math.atan2(dx, -dy) * 180) / Math.PI);
  return { x: cx + dx * scale, y: cy + dy * scale, angleDeg, side };
}

const GAP = 8;

/** Where the pill goes so it covers none of `obstacles`: to their left, taken in order. */
export function keepClear(
  pill: { left: number; top: number; width: number; height: number },
  obstacles: readonly Rect[],
): { left: number; top: number } {
  const { top } = pill;
  let { left } = pill;
  for (const o of obstacles) {
    const meets =
      left < o.right && left + pill.width > o.left && top < o.bottom && top + pill.height > o.top;
    if (meets) left = o.left - GAP - pill.width;
  }
  return { left, top };
}

/** Round the place, px: the Moon at its nearest, held by a finger (MoonLayer, MoonHandle). */
export const PLACE_ROOM = 68;

/**
 * Where the pill goes so the place, and the Moon beside it, keep their room, still clear of
 * `obstacles` there: above or below, else to the left or the right (a low map: a phone on its
 * side), or nowhere (null) on a map too small for them all.
 */
export function besidePlace(
  pill: { left: number; top: number; width: number; height: number },
  place: { x: number; y: number },
  rect: Rect,
  obstacles: readonly Rect[] = [],
): { left: number; top: number } | null {
  const { top, width, height } = pill;
  /** How far above or below the place it has to be, once `left` is there. */
  const room = (left: number) => {
    const aside = Math.max(0, left - place.x, place.x - left - width);
    return Math.sqrt(Math.max(0, PLACE_ROOM ** 2 - aside ** 2));
  };
  const below = (left: number) => place.y + room(left);
  const above = (left: number) => place.y - room(left) - height;
  if (room(pill.left) === 0 || top >= below(pill.left) || top <= above(pill.left))
    return { left: pill.left, top };
  const [nearest] = [below, above]
    .map((side) => {
      const { left } = keepClear({ ...pill, top: side(pill.left) }, obstacles);
      return { left, top: side(left) };
    })
    .filter((at) => at.top >= rect.top && at.top + height <= rect.bottom)
    .sort((a, b) => Math.abs(a.top - top) - Math.abs(b.top - top));
  if (nearest) return nearest;
  const [aside] = [place.x - PLACE_ROOM - width, place.x + PLACE_ROOM]
    .map((left) => keepClear({ ...pill, left }, obstacles))
    .filter(({ left }) => left >= rect.left && left + width <= rect.right && room(left) === 0)
    .sort((a, b) => Math.abs(a.left - pill.left) - Math.abs(b.left - pill.left));
  return aside ?? null;
}
