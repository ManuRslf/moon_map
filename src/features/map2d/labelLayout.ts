import type { Rect } from './freeRect';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Something to write on the map (canvas pixels). */
export interface Wanted {
  size: Size;
  /** Where its middle may go on its line, best first. */
  places: readonly Point[];
  /** Its middle must stay on the line: it never slides sideways. */
  onLine?: boolean;
}

/** Which of its places it got, and how far it moved from there, sideways and down. */
export interface Placed {
  index: number;
  shift: number;
  lift: number;
}

/** Kept free between a label and the edge or its neighbour, px. */
const GAP = 8;
/** The Moon's distance from the place: this share of the way to the nearest edge… */
const RING_FRACTION = 0.7;
/** …but never on top of the place, px. */
const MIN_RING = 56;

export const boxAround = ({ x, y }: Point, { width, height }: Size): Rect => ({
  left: x - width / 2,
  top: y - height / 2,
  right: x + width / 2,
  bottom: y + height / 2,
});

export const meets = (a: Rect, b: Rect): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** How far from the place (`at`) the Moon and the labels sit, px. */
export function ringPx(at: Point, free: Rect): number {
  const nearest = Math.min(
    at.x - free.left,
    free.right - at.x,
    at.y - free.top,
    free.bottom - at.y,
  );
  return Math.max(MIN_RING, RING_FRACTION * nearest);
}

/** The shortest slide that takes the label off everything in `taken`, on the free map. */
function slide(at: Point, { size, onLine }: Wanted, free: Rect, taken: readonly Rect[]) {
  const half = size.width / 2;
  const inside = (x: number) => x - half >= free.left + GAP && x + half <= free.right - GAP;
  const clear = (x: number) => {
    const box = boxAround({ x, y: at.y }, size);
    return !taken.some((other) => meets(box, other));
  };
  if (onLine) return inside(at.x) && clear(at.x) ? 0 : null;
  const row = boxAround(at, size);
  const beside = taken
    .filter((other) => row.top < other.bottom && row.bottom > other.top)
    .flatMap((other) => [other.left - GAP - half, other.right + GAP + half]);
  const [best] = [at.x, free.left + GAP + half, free.right - GAP - half, ...beside]
    // Further than half its width and it would no longer touch its line.
    .filter((x) => Math.abs(x - at.x) <= half && inside(x) && clear(x))
    .sort((a, b) => Math.abs(a - at.x) - Math.abs(b - at.x));
  return best === undefined ? null : best - at.x;
}

/**
 * Finds a place for each label in turn, so that none covers what is `taken` or another label, and
 * none is cut by the edge of the free map. Null for one with no room: it is left out.
 */
export function layOut(
  free: Rect,
  taken: readonly Rect[],
  wanted: readonly Wanted[],
): (Placed | null)[] {
  const boxes = [...taken];
  return wanted.map((label) => {
    const { height } = label.size;
    // Half its height up or down at most: its edge still touches its line.
    const lifts = label.onLine ? [0] : [0, -height / 2, height / 2];
    for (const [index, { x, y }] of label.places.entries()) {
      for (const lift of lifts) {
        const at = { x, y: y + lift };
        if (at.y - height / 2 < free.top || at.y + height / 2 > free.bottom) continue;
        const shift = slide(at, label, free, boxes);
        if (shift === null) continue;
        boxes.push(boxAround({ x: x + shift, y: at.y }, label.size));
        return { index, shift, lift };
      }
    }
    return null;
  });
}
