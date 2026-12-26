import { normalizeAngle } from '../../core/geo/angles';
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
  rect: { left: number; top: number; right: number; bottom: number },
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

/** Something over the map, and the way an arrow's pill moves to stay off it. */
export interface Obstacle {
  left: number;
  top: number;
  right: number;
  bottom: number;
  move: 'left' | 'down';
}

const GAP = 8;

/** Where the pill goes so it covers none of `obstacles`, taken in order. */
export function keepClear(
  pill: { left: number; top: number; width: number; height: number },
  obstacles: readonly Obstacle[],
): { left: number; top: number } {
  let { left, top } = pill;
  for (const o of obstacles) {
    const meets =
      left < o.right && left + pill.width > o.left && top < o.bottom && top + pill.height > o.top;
    if (!meets) continue;
    if (o.move === 'left') left = o.left - GAP - pill.width;
    else top = o.bottom + GAP;
  }
  return { left, top };
}

/** Round the place, px: the Moon at its nearest, held by a finger (MoonLayer, MoonHandle). */
export const PLACE_ROOM = 68;

/**
 * Where the pill goes so the place, and the Moon beside it, keep their room: above or below, or
 * nowhere (null) on a map too small for them all.
 */
export function besidePlace(
  pill: { left: number; top: number; width: number; height: number },
  place: { x: number; y: number },
  rect: { top: number; bottom: number },
): { left: number; top: number } | null {
  const { left, top, width, height } = pill;
  const aside = Math.max(0, left - place.x, place.x - left - width);
  if (aside >= PLACE_ROOM) return { left, top };
  const room = Math.sqrt(PLACE_ROOM ** 2 - aside ** 2);
  const below = place.y + room;
  const above = place.y - room - height;
  if (top >= below || top <= above) return { left, top };
  const [nearest] = [below, above]
    .filter((at) => at >= rect.top && at + height <= rect.bottom)
    .sort((a, b) => Math.abs(a - top) - Math.abs(b - top));
  return nearest === undefined ? null : { left, top: nearest };
}
