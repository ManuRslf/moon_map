import { geodesicDestination, geodesicDistanceKm, geodesicPath } from '../../core/geo/geodesic';
import type { GeoPoint, Observer } from '../../core/types';
import type { MoonSky } from '../shared/moonSkyAt';
import { directions, type Direction } from './directions';

/** A direction drawn on the map: a geodesic from the observer along its azimuth. */
export interface DirectionLine extends Direction {
  path: GeoPoint[];
  /** Where the line's label (or the phase disk) goes: on the line, inside the view. */
  labelAt: GeoPoint;
}

/** How far to draw the lines and where to pin their labels, for the current view. */
export interface ViewLengths {
  lengthKm: number;
  labelDistanceKm: number;
}

/** Point spacing: 10 km close up, coarser when zoomed out (still far below a pixel's span). */
const MIN_SEGMENT_KM = 10;
const MAX_SEGMENTS = 200;
/** Web Mercator's latitude limit: points beyond it all project onto the map's top/bottom edge. */
const MERCATOR_MAX_LATITUDE = 85.051129;

/** The path up to where it leaves the Mercator world (lines past a pole would smear along its edge). */
function withinMercator(path: GeoPoint[]): GeoPoint[] {
  const outside = path.findIndex((p) => Math.abs(p.latitude) > MERCATOR_MAX_LATITUDE);
  return outside === -1 ? path : path.slice(0, outside);
}

/** Each direction as a geodesic from the observer, long enough to leave the view. */
export function directionLines(
  observer: Observer,
  sky: MoonSky,
  { lengthKm, labelDistanceKm }: ViewLengths,
): DirectionLine[] {
  return directions(sky).map((direction) => ({
    ...direction,
    path: withinMercator(
      geodesicPath(observer, direction.azimuthDeg, lengthKm, {
        maxSegmentKm: Math.max(MIN_SEGMENT_KM, lengthKm / MAX_SEGMENTS),
      }),
    ),
    labelAt: geodesicDestination(observer, direction.azimuthDeg, labelDistanceKm),
  }));
}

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
export function toFeatureCollection(lines: DirectionLine[]): DirectionFeatureCollection {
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
/** Labels sit this fraction of the way to the nearest view edge: visible in any direction. */
const LABEL_FRACTION = 0.7;

/** The visible map area, degrees; `east` may exceed 180 when the view crosses the antimeridian. */
export interface ViewBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/**
 * Line length: past the farthest visible corner (×1.5), clamped to [1 km, 5000 km].
 * Label distance: 70 % of the way to the nearest view edge, never beyond the line's end.
 */
export function viewLengths(
  observer: GeoPoint,
  { north, south, east, west }: ViewBounds,
): ViewLengths {
  const distancesTo = (points: [latitude: number, longitude: number][]) =>
    points.map(([latitude, longitude]) => geodesicDistanceKm(observer, { latitude, longitude }));
  const corners = distancesTo([
    [north, west],
    [north, east],
    [south, east],
    [south, west],
  ]);
  const { latitude, longitude } = observer;
  const edges = distancesTo([
    [north, longitude],
    [south, longitude],
    [latitude, east],
    [latitude, west],
  ]);
  const lengthKm = Math.min(MAX_LINE_KM, Math.max(MIN_LINE_KM, LINE_MARGIN * Math.max(...corners)));
  return { lengthKm, labelDistanceKm: Math.min(lengthKm, LABEL_FRACTION * Math.min(...edges)) };
}
