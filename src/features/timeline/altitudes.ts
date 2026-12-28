/** Worked out so far apart, ms: a curve through these is right to a few hundredths of a degree. */
const STEP_MS = 30 * 60_000;
/** Then it starts over: months of sliding. */
const MOST = 6000;

/** An altitude at any moment, from ones worked out every half hour and kept: cheap in every frame. */
export function createAltitudes(altitudeAt: (ms: number) => number): (ms: number) => number {
  const known = new Map<number, number>();
  const sample = (i: number) => {
    let value = known.get(i);
    if (value === undefined) {
      if (known.size >= MOST) known.clear();
      value = altitudeAt(i * STEP_MS);
      known.set(i, value);
    }
    return value;
  };
  return (ms) => {
    const i = Math.floor(ms / STEP_MS);
    const t = ms / STEP_MS - i;
    const [a, b, c, d] = [sample(i - 1), sample(i), sample(i + 1), sample(i + 2)];
    // A smooth curve through all four (Catmull-Rom).
    return b + (t / 2) * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  };
}

/** How high to draw it over the hours, px down from the horizon: low altitudes get most of the room. */
export function altitudeY(altitudeDeg: number): number {
  if (altitudeDeg === 0) return 0;
  return altitudeDeg > 0
    ? (-76 * altitudeDeg) / (altitudeDeg + 28)
    : (-20 * altitudeDeg) / (8 - altitudeDeg);
}
