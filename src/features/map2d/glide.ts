import { turnBetween } from '../../core/geo/angles';

/** Long enough to see which way the Moon went, short enough not to wait for it. */
export const GLIDE_MS = 400;
/** A smaller turn is not worth a glide, degrees. */
const LEAST_DEG = 0.5;

/**
 * After a jump in time the Moon is seen gliding from its old direction to the new one, the short
 * way. Reports how far from its true direction it is shown, back to 0 at the end.
 */
export function createGlide(env: {
  now: () => number;
  requestFrame: (run: () => void) => number;
  cancelFrame: (id: number) => void;
  onOffset: (offsetDeg: number) => void;
}) {
  let offset = 0;
  let frame: number | undefined;

  function show(next: number) {
    if (next === offset) return;
    offset = next;
    env.onOffset(next);
  }

  function halt() {
    if (frame !== undefined) env.cancelFrame(frame);
    frame = undefined;
  }

  return {
    /** Time jumped: the Moon went from one direction to another. */
    jump(fromDeg: number, toDeg: number): void {
      halt();
      const start = turnBetween(toDeg, fromDeg + offset);
      if (Math.abs(start) < LEAST_DEG) {
        show(0);
        return;
      }
      const startedAt = env.now();
      const step = () => {
        const left = Math.max(0, 1 - (env.now() - startedAt) / GLIDE_MS);
        show(left > 0 ? start * left ** 3 : 0);
        frame = left > 0 ? env.requestFrame(step) : undefined;
      };
      show(start);
      frame = env.requestFrame(step);
    },
    stop(): void {
      halt();
      show(0);
    },
  };
}
