/**
 * The lit part of a Moon of radius `r` around 0 0, lit on the right, from the illuminated fraction
 * `k`: a semicircle on the lit side closed by the terminator, an ellipse with half-width |1 − 2k|·r.
 */
export function litPath(k: number, r: number): string {
  const rx = (Math.abs(1 - 2 * k) * r).toFixed(2);
  return `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${k > 0.5 ? 1 : 0} 0 ${-r} Z`;
}

/** Which side is lit: observers south of the equator see it mirrored. */
export const litOnRight = (waxing: boolean, southernHemisphere: boolean) =>
  waxing !== southernHemisphere;
