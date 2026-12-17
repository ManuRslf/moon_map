import { Geodesic } from 'geographiclib-geodesic';
import type { GeoPoint } from '../types';
import { normalizeAngle } from './angles';

/** Default spacing between path points, km. */
const DEFAULT_MAX_SEGMENT_KM = 10;
/** GeographicLib works in metres; the core boundary is km. */
const M_PER_KM = 1000;

/**
 * Points along the geodesic from `start` with initial azimuth `azimuthDeg` (true north,
 * clockwise; any value, wrapped by GeographicLib), `lengthKm` long, evenly spaced at most
 * `maxSegmentKm` apart. Longitudes are unrolled (continuous, may leave [-180, 180]) so a map
 * can draw the line across the antimeridian. The first point is `start` itself.
 */
export function geodesicPath(
  start: GeoPoint,
  azimuthDeg: number,
  lengthKm: number,
  { maxSegmentKm = DEFAULT_MAX_SEGMENT_KM }: { maxSegmentKm?: number } = {},
): GeoPoint[] {
  if (!(lengthKm >= 0 && Number.isFinite(lengthKm))) {
    throw new RangeError(`lengthKm must be finite and ≥ 0, got ${String(lengthKm)}`);
  }
  if (!(maxSegmentKm > 0 && Number.isFinite(maxSegmentKm))) {
    throw new RangeError(`maxSegmentKm must be finite and > 0, got ${String(maxSegmentKm)}`);
  }
  const path: GeoPoint[] = [{ latitude: start.latitude, longitude: start.longitude }];
  if (lengthKm === 0) return path;

  const line = Geodesic.WGS84.DirectLine(
    start.latitude,
    start.longitude,
    azimuthDeg,
    lengthKm * M_PER_KM,
  );
  const segments = Math.ceil(lengthKm / maxSegmentKm);
  for (let i = 1; i <= segments; i++) {
    const { lat2, lon2 } = line.Position(
      (lengthKm * M_PER_KM * i) / segments,
      Geodesic.STANDARD | Geodesic.LONG_UNROLL,
    );
    path.push({ latitude: required(lat2), longitude: required(lon2) });
  }
  return path;
}

/** The point `distanceKm` along the geodesic from `start` at `azimuthDeg`; longitude unrolled. */
export function geodesicDestination(
  start: GeoPoint,
  azimuthDeg: number,
  distanceKm: number,
): GeoPoint {
  const { lat2, lon2 } = Geodesic.WGS84.Direct(
    start.latitude,
    start.longitude,
    azimuthDeg,
    distanceKm * M_PER_KM,
    Geodesic.STANDARD | Geodesic.LONG_UNROLL,
  );
  return { latitude: required(lat2), longitude: required(lon2) };
}

/** Geodesic (shortest-path) distance between two points on the WGS-84 ellipsoid, km. */
export function geodesicDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const { s12 } = Geodesic.WGS84.Inverse(a.latitude, a.longitude, b.latitude, b.longitude);
  return required(s12) / M_PER_KM;
}

/**
 * Distance (km) along the geodesic from `a` to `b`, and the azimuth to set off at (degrees from
 * true north, clockwise, [0, 360)).
 */
export function geodesicInverse(
  a: GeoPoint,
  b: GeoPoint,
): { distanceKm: number; azimuthDeg: number } {
  const { s12, azi1 } = Geodesic.WGS84.Inverse(a.latitude, a.longitude, b.latitude, b.longitude);
  return { distanceKm: required(s12) / M_PER_KM, azimuthDeg: normalizeAngle(required(azi1)) };
}

/** GeographicLib types its outputs optional; the default/STANDARD outmasks always set them. */
function required(value: number | undefined): number {
  /* v8 ignore next -- defensive only: requested outputs are always present */
  if (value === undefined) throw new Error('GeographicLib omitted a requested output');
  return value;
}
