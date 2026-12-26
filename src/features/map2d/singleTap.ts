import type { Point } from './labelLayout';

/** How long a tap waits before it counts as a single one. */
export const TAP_WAIT_MS = 250;
/** What the map takes for a second tap: within this time and distance of the first. */
const DOUBLE_MS = 500;
const DOUBLE_PX = 30;

export interface SingleTap<T> {
  /** A finger or the mouse goes down. `time` in ms, on any steady clock. */
  press: (at: Point, time: number) => void;
  /** It came up again without moving. */
  tap: (value: T) => void;
  /** The press turned into a drag of the map: it was no tap. */
  dragged: () => void;
  stop: () => void;
}

/**
 * Tells one tap from two. The map zooms on a double tap by itself; `act` runs only for a tap that
 * stays alone, `TAP_WAIT_MS` later.
 */
export function createSingleTap<T>(act: (value: T) => void): SingleTap<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: { at: Point; time: number } | null = null;
  let follows = false;
  return {
    press: (at, time) => {
      follows =
        last !== null &&
        time - last.time <= DOUBLE_MS &&
        Math.hypot(at.x - last.at.x, at.y - last.at.y) <= DOUBLE_PX;
      last = { at, time };
      if (follows) clearTimeout(timer);
    },
    tap: (value) => {
      if (follows) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        act(value);
      }, TAP_WAIT_MS);
    },
    dragged: () => {
      last = null;
    },
    stop: () => {
      clearTimeout(timer);
    },
  };
}
