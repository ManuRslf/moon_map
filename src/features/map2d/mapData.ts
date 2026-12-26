import { geodesicDistanceKm, geodesicPath } from '../../core/geo/geodesic';
import { MERCATOR_MAX_LATITUDE } from '../../core/geo/mercator';
import type { GeoPoint } from '../../core/types';
import type { Direction } from './directions';

/** A direction drawn on the map: a geodesic from the observer along its azimuth. */
export interface DirectionLine extends Direction {
  path: GeoPoint[];
}

/** Point spacing: 10 km close up, coarser when zoomed out (still far below a pixel's span). */
const MIN_SEGMENT_KM = 10;
const MAX_SEGMENTS = 200;
/** The path up to where it leaves the Mercator world (lines past a pole would smear along its edge). */
function withinMercator(path: GeoPoint[]): GeoPoint[] {
  const outside = path.findIndex((p) => Math.abs(p.latitude) > MERCATOR_MAX_LATITUDE);
  return outside === -1 ? path : path.slice(0, outside);
}

/** The geodesic from the observer along an azimuth. */
export const linePath = (observer: GeoPoint, azimuthDeg: number, lengthKm: number): GeoPoint[] =>
  withinMercator(
    geodesicPath(observer, azimuthDeg, lengthKm, {
      maxSegmentKm: Math.max(MIN_SEGMENT_KM, lengthKm / MAX_SEGMENTS),
    }),
  );

export const directionLine = (
  observer: GeoPoint,
  direction: Direction,
  lengthKm: number,
): DirectionLine => ({
  ...direction,
  path: linePath(observer, direction.azimuthDeg, lengthKm),
});

/**
 * The GeoJSON subset we emit (RFC 7946 FeatureCollection of LineStrings). Declared here because
 * `@types/geojson` is only a transitive dependency of maplibre-gl, not resolvable from `src`.
 */
export interface DirectionFeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    geometry: { type: 'LineString'; coordinates: [longitude: number, latitude: number][] };
    properties: Pick<DirectionLine, 'kind' | 'aboveHorizon' | 'label'>;
  }[];
}

/** GeoJSON for a MapLibre source: one LineString per line, coordinates `[lon, lat]`. */
export function toFeatureCollection(lines: readonly DirectionLine[]): DirectionFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: lines.map(({ kind, aboveHorizon, label, path }) => ({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: path.map((p) => [p.longitude, p.latitude]) },
      properties: { kind, aboveHorizon, label },
    })),
  };
}

const MIN_LINE_KM = 1;
/** Longer great circles would curl around the globe: past any useful "look this way". */
const MAX_LINE_KM = 5000;
/** Lines reach this far past the farthest corner, so their ends are never in view. */
const LINE_MARGIN = 1.5;

/** The visible map area, degrees; `east` may exceed 180 when the view crosses the antimeridian. */
export interface ViewBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** How long to draw the lines: past the farthest visible corner (×1.5), within [1 km, 5000 km]. */
export function lineLengthKm(observer: GeoPoint, { north, south, east, west }: ViewBounds): number {
  const corners = [
    { latitude: north, longitude: west },
    { latitude: north, longitude: east },
    { latitude: south, longitude: east },
    { latitude: south, longitude: west },
  ].map((corner) => geodesicDistanceKm(observer, corner));
  return Math.min(MAX_LINE_KM, Math.max(MIN_LINE_KM, LINE_MARGIN * Math.max(...corners)));
}
