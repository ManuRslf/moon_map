/** Wrap an angle into [0, period): degrees by default, or e.g. 24 for hours of right ascension. */
export function normalizeAngle(value: number, period = 360): number {
  return ((value % period) + period) % period;
}
