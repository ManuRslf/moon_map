/** The edge of the screen a card is pushed to. */
export type SwipeEdge = 'top' | 'bottom';

/** Less than this is a finger settling, px. */
const SLOP_PX = 3;
/** The part of its height a card must be pulled to close. */
const CLOSE_AT = 0.25;
/** A flick, px per ms. */
const FLICK = 0.4;

/** A finger's way so far toward the edge the card came from, px; negative the other way. */
export const toEdge = (edge: SwipeEdge, dy: number): number => (edge === 'bottom' ? dy : -dy);

/** What a finger that went `dx`, `dy` on a card is doing: pushing it away, or something else. */
export function swipeKind(edge: SwipeEdge, dx: number, dy: number): 'unknown' | 'away' | 'other' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP_PX) return 'unknown';
  return toEdge(edge, dy) > Math.abs(dx) ? 'away' : 'other';
}

/** Whether a card let go `px` from its place, at `speed` px/ms toward the edge, closes. */
export function swipeCloses({ px, size, speed }: { px: number; size: number; speed: number }) {
  if (speed < -FLICK) return false;
  return speed > FLICK || px > size * CLOSE_AT;
}
