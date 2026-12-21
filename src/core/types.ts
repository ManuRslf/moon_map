/** A position on the WGS-84 ellipsoid, degrees. */
export interface GeoPoint {
  /** Geodetic latitude in degrees, north positive, [-90, 90]. */
  latitude: number;
  /** Longitude in degrees, east positive; [-180, 180] unless stated (paths may unroll it). */
  longitude: number;
}

/** A point on the Earth's surface from which the sky is observed. */
export interface Observer extends GeoPoint {
  /** Height above mean sea level in metres. */
  elevationM: number;
}

/** Accepted [min, max] range of each observer field: shared by URL parsing and the form. */
export const OBSERVER_LIMITS = {
  latitude: [-90, 90],
  longitude: [-180, 180],
  /** Dead Sea shore (−430 m) to above Everest (8849 m). */
  elevationM: [-500, 9000],
} as const satisfies Record<keyof Observer, readonly [number, number]>;

/** A direction in the observer's sky: azimuth from true north clockwise, altitude above the horizon. */
export interface HorizonDirection {
  azimuthDeg: number;
  altitudeDeg: number;
}

/** A vector in the observer's local east-north-up frame. */
export type Vec3 = readonly [east: number, north: number, up: number];
