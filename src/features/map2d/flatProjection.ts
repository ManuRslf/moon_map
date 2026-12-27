import { onMercatorMap, toMercator } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import type { Point } from './labelLayout';

/** MapLibre's world is this many pixels wide at zoom 0. */
export const WORLD_PX = 512;

/**
 * From the world to the screen, for a flat map with `centre` at `middle` and the direction
 * `bearingDeg` up: a scale, a turn and a shift. The world repeats sideways: a point is taken where
 * `beside` is nearest to the centre (by default, where it is nearest itself), so that what belongs to
 * a place stays with it.
 */
export function flatProjection(centre: GeoPoint, middle: Point, zoom: number, bearingDeg = 0) {
  const from = toMercator(onMercatorMap(centre));
  const worldPx = WORLD_PX * 2 ** zoom;
  const cos = Math.cos((bearingDeg * Math.PI) / 180);
  const sin = Math.sin((bearingDeg * Math.PI) / 180);
  return (point: GeoPoint, beside: GeoPoint = point): Point => {
    const { x, y } = toMercator(onMercatorMap(point));
    const worlds = Math.round(toMercator(onMercatorMap(beside)).x - from.x);
    const east = (x - worlds - from.x) * worldPx;
    const south = (y - from.y) * worldPx;
    return { x: middle.x + east * cos + south * sin, y: middle.y - east * sin + south * cos };
  };
}
