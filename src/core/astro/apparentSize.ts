/** Mean lunar radius, km: the value astronomy-engine uses for its own apparent diameter. */
const MOON_MEAN_RADIUS_KM = 1737.4;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Apparent angular diameter of the Moon, in degrees, seen from `distanceKm` (centre to centre).
 * Pass the topocentric distance for what an observer actually sees: about 1.7 % larger with the
 * Moon overhead than on the horizon.
 */
export function moonApparentDiameterDeg(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= MOON_MEAN_RADIUS_KM) {
    throw new RangeError(`distanceKm must be a finite distance beyond the Moon's surface`);
  }
  return 2 * Math.asin(MOON_MEAN_RADIUS_KM / distanceKm) * RAD_TO_DEG;
}

/** Width (same unit as `distance`) that an angle spans at `distance`: 2·d·tan(angle / 2). */
export function chordM(distance: number, angleDeg: number): number {
  return 2 * distance * Math.tan((angleDeg / 2) * (Math.PI / 180));
}
