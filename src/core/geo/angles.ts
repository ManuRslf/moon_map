/** Wrap an angle into [0, period): degrees by default, or e.g. 24 for hours of right ascension. */
export function normalizeAngle(value: number, period = 360): number {
  return ((value % period) + period) % period;
}

const DEG = Math.PI / 180;

/**
 * Angle between two points on a sphere given by latitude and longitude (or altitude and azimuth
 * on the sky), degrees. Haversine: exact for small angles too.
 */
export function centralAngleDeg(latA: number, lonA: number, latB: number, lonB: number): number {
  const h =
    Math.sin(((latB - latA) * DEG) / 2) ** 2 +
    Math.cos(latA * DEG) * Math.cos(latB * DEG) * Math.sin(((lonB - lonA) * DEG) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / DEG;
}

/** How far to turn from one direction to another, the short way: [−180, 180), clockwise positive. */
export const turnBetween = (fromDeg: number, toDeg: number) =>
  normalizeAngle(toDeg - fromDeg + 180) - 180;
