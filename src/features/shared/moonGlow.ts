/** Below this lit fraction the Moon is too faint to light anything. */
const MIN_FRACTION = 0.2;
/** The light fades in over the first degrees above the horizon instead of switching on. */
const FADE_IN_DEG = 5;

/** How strongly the Moon lights the glass, 0–1: the lit fraction, once it is up. */
export function moonGlowStrength(altitudeDeg: number, illuminatedFraction: number): number {
  if (altitudeDeg <= 0 || illuminatedFraction < MIN_FRACTION) return 0;
  return illuminatedFraction * Math.min(1, altitudeDeg / FADE_IN_DEG);
}
