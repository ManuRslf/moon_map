import { geodesicDestination } from '../../core/geo/geodesic';
import type { GeoPoint } from '../../core/types';

/** Points along the beam's far end: one every 2° at least. */
const ARC_STEP_DEG = 2;

/**
 * The compass beam as a closed ring: from the place, out along heading − half-width, round the
 * far end, back along heading + half-width. Edges are short enough on screen to draw straight.
 */
export function beamPolygon(
  from: GeoPoint,
  headingDeg: number,
  halfWidthDeg: number,
  lengthKm: number,
): GeoPoint[] {
  const steps = Math.max(1, Math.ceil((2 * halfWidthDeg) / ARC_STEP_DEG));
  const arc: GeoPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = headingDeg - halfWidthDeg + (2 * halfWidthDeg * i) / steps;
    arc.push(geodesicDestination(from, bearing, lengthKm));
  }
  return [from, ...arc, from];
}

/** The GeoJSON we emit for the beam (one polygon). */
export interface BeamFeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: { facing: boolean };
    geometry: { type: 'Polygon'; coordinates: [number, number][][] };
  }[];
}

export function toBeamCollection(ring: GeoPoint[], facing: boolean): BeamFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { facing },
        geometry: { type: 'Polygon', coordinates: [ring.map((p) => [p.longitude, p.latitude])] },
      },
    ],
  };
}
