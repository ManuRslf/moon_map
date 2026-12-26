import type { GeoPoint } from '../types';

/**
 * Web Mercator as map tiles use it: x from 0 (180° W) to 1 (180° E), y from 0 (the map's north
 * edge) to 1 (its south edge).
 */

/** The map's north and south edge. */
export const MERCATOR_MAX_LATITUDE = 85.05112877980659;

const DEG = Math.PI / 180;

/** The nearest place the map can show: a pole is drawn at its edge. */
export function onMercatorMap(at: GeoPoint): GeoPoint {
  if (Math.abs(at.latitude) <= MERCATOR_MAX_LATITUDE) return at;
  return { ...at, latitude: Math.sign(at.latitude) * MERCATOR_MAX_LATITUDE };
}

export function toMercator({ latitude, longitude }: GeoPoint): { x: number; y: number } {
  const phi = latitude * DEG;
  return {
    x: (longitude + 180) / 360,
    y: (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2,
  };
}

/** The point at (x, y); `x` may lie on a neighbouring copy of the world. Longitude in [−180, 180). */
export function fromMercator({ x, y }: { x: number; y: number }): GeoPoint {
  return {
    latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / DEG,
    longitude: (x - Math.floor(x)) * 360 - 180,
  };
}
