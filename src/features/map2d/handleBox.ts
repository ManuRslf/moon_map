import type { Rect } from './freeRect';
import type { Point } from './labelLayout';

/** The handle's side and the gap to its label (MoonHandle.module.css), px. */
export const HANDLE_PX = 64;
export const LABEL_OFFSET = HANDLE_PX / 2 + 10;
/** The label at its largest, with the hint in it. */
const TIME_WIDTH = 184;
const TIME_HEIGHT = 48;

/** The room the label takes above or below the Moon at `at`: the same choice as `placeLabel`. */
export function timeBox({ x, y }: Point, free: Rect): Rect {
  const above = y - LABEL_OFFSET - TIME_HEIGHT;
  const top = above < free.top ? y + LABEL_OFFSET : above;
  return { left: x - TIME_WIDTH / 2, top, right: x + TIME_WIDTH / 2, bottom: top + TIME_HEIGHT };
}
