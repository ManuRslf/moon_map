import type { CoverSide } from './mapCover';

/** Less than this is a finger settling, px. */
const SLOP_PX = 3;
/** The part of its size a card must be pulled to close. */
const CLOSE_AT = 0.25;
/** A flick, px per ms. */
const FLICK = 0.4;

/** A finger's way so far toward the edge the card came from, px; negative the other way. */
export function toEdge(side: CoverSide, dx: number, dy: number): number {
  return { bottom: dy, top: -dy, left: -dx }[side];
}

/** What a finger that went `dx`, `dy` on a card is doing: pushing it away, or something else. */
export function swipeKind(side: CoverSide, dx: number, dy: number): 'unknown' | 'away' | 'other' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP_PX) return 'unknown';
  const across = side === 'left' ? Math.abs(dy) : Math.abs(dx);
  return toEdge(side, dx, dy) > across ? 'away' : 'other';
}

/** Whether a card let go `px` from its place, at `speed` px/ms toward the edge, closes. */
export function swipeCloses({ px, size, speed }: { px: number; size: number; speed: number }) {
  if (speed < -FLICK) return false;
  return speed > FLICK || px > size * CLOSE_AT;
}
