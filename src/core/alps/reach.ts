import { centralAngleDeg } from '../geo/angles';
import type { GeoPoint, Observer } from '../types';
import { EARTH_RADIUS_M, EYE_HEIGHT_M, maxSightDistanceM } from './sight';

// Kept apart from classify.ts: this runs in the main bundle, and must not pull in GeographicLib
// (CommonJS: bundled whole wherever its module is imported).

/** A 1° × 1° cell of the map holding summits, named by its south-west corner, with the highest. */
export interface SummitCell {
  south: number;
  west: number;
  maxHeightM: number;
}

/** The sphere's distances are within 0.6 % of the ellipsoid's: allow 1 % either way. */
export const SPHERE_SLACK = 0.01;

/** Great-circle distance on the mean sphere, metres. */
export function sphereDistanceM(a: GeoPoint, b: GeoPoint): number {
  const angleDeg = centralAngleDeg(a.latitude, a.longitude, b.latitude, b.longitude);
  return EARTH_RADIUS_M * angleDeg * (Math.PI / 180);
}

/**
 * Whether any summit in `cells` might top the observer's horizon: the same range rule as
 * `placeSummits`, taken from the nearest a cell can be (its centre less its farthest corner).
 * Never false when `placeSummits` would keep a summit of the cells from the given elevation (the
 * runner stands the eye on the terrain data where that is higher: a place outside every cell
 * whose elevation reads too low, a failed lookup, can be called out of range); cheap enough to decide,
 * without the summits themselves, that a place is out of range. Spherical distances (with slack),
 * not GeographicLib: this runs in the main bundle, where the ellipsoid isn't loaded.
 */
export function mayReach(
  observer: Observer,
  refraction: boolean,
  cells: readonly SummitCell[],
): boolean {
  const eyeHeightM = observer.elevationM + EYE_HEIGHT_M;
  return cells.some(({ south, west, maxHeightM }) => {
    const centre = { latitude: south + 0.5, longitude: west + 0.5 };
    const halfDiagonalM = Math.max(
      ...[south, south + 1].flatMap((latitude) =>
        [west, west + 1].map((longitude) => sphereDistanceM(centre, { latitude, longitude })),
      ),
    );
    const nearestM =
      sphereDistanceM(observer, centre) * (1 - SPHERE_SLACK) - halfDiagonalM * (1 + SPHERE_SLACK);
    return nearestM <= maxSightDistanceM(eyeHeightM, maxHeightM, refraction);
  });
}
