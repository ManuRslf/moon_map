/** The shortest flight and the longest, and what each doubling of the way adds, ms. */
const LEAST_MS = 1200;
const MOST_MS = 3200;
const DOUBLING_MS = 200;

/**
 * How long the map flies to a place so many pixels away. MapLibre's own flights keep one speed: two
 * countries further that took 7 seconds, to the other side of the world 9.
 */
export const flightMs = (wayPx: number, screenPx: number): number =>
  Math.min(MOST_MS, LEAST_MS + DOUBLING_MS * Math.log2(1 + wayPx / screenPx));
